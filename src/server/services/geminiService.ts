import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import { classifySkinFromHex } from '../../utils/skinColorPalette';

dotenv.config();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  return new GoogleGenAI({
    apiKey: apiKey || '',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Track per-model 429 / RESOURCE_EXHAUSTED cooldowns to avoid hammering exhausted free-tier quotas
const modelCooldownUntil = new Map<string, number>();

function isQuotaError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return err?.status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded');
}

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function markModelQuotaCooldown(model: string, err: any) {
  const msg = String(err?.message || err || '');
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  const parsedSec = retryMatch ? Number(retryMatch[1]) : 900;
  // Clamp cooldown between 5 minutes and 6 hours in memory
  const cooldownMs = Math.max(5 * 60 * 1000, Math.min(6 * 60 * 60 * 1000, parsedSec * 1000));
  const firstNotice = !isModelCoolingDown(model);
  modelCooldownUntil.set(model, Date.now() + cooldownMs);
  if (firstNotice) {
    console.warn(`[GeminiService] Free-tier quota exhausted for ${model}; pausing calls to it for ${Math.round(cooldownMs / 60000)}m and using fallback.`);
  }
}

export interface GeminiAnalysisResult {
  skinTone: 'Very Fair' | 'Fair' | 'Light' | 'Medium' | 'Tan' | 'Deep' | 'Unknown';
  undertone: 'Cool' | 'Warm' | 'Neutral' | 'Olive' | 'Unknown';
  confidence: number;
  explanation?: string;
  hexColor?: string;
  source?: 'multimodal' | 'chromatic_colorimetry' | 'unverified';
  modelUsed?: string;
  thinkingLevel?: string;
}

function parseBase64Part(input?: string, fallbackMime = 'image/jpeg'): { data: string; mimeType: string } | null {
  if (!input || typeof input !== 'string') return null;
  if (input.includes(';base64,')) {
    const parts = input.split(';base64,');
    const match = parts[0].match(/data:(image\/[a-zA-Z0-9+.-]+)/);
    const data = parts[1]?.trim();
    if (data && data.length > 50) {
      return { data, mimeType: match ? match[1] : fallbackMime };
    }
  } else if (!input.startsWith('http://') && !input.startsWith('https://') && input.length > 50) {
    return { data: input.trim(), mimeType: fallbackMime };
  }
  return null;
}

export class GeminiService {
  /**
   * Analyze visible facial skin using Gemini 4 Hydrogen with MAXIMUM thinking depth (ThinkingLevel.XHIGH).
   * Receives:
   * - Full face photograph (for global white balance, sclera/teeth neutral anchors, and shadow context)
   * - Extracted 4-Zone Pure Skin Composite image (Forehead, Left Cheek, Right Cheek, Upper Chin with Eyes/Lips/Beard stripped)
   * - Per-zone & combined CIELAB (L*, a*, b*, ITA°) photometric telemetry
   */
  static async analyzeSkinImage(
    imageBase64: string,
    mimeType: string = 'image/jpeg',
    clientColorimetry?: any,
    compositePatchBase64?: string
  ): Promise<GeminiAnalysisResult> {
    if (clientColorimetry && clientColorimetry.faceDetected === false) {
      return {
        skinTone: 'Unknown',
        undertone: 'Unknown',
        confidence: 0,
        explanation: 'Fail to analysis: No human face detected in the image.',
        source: 'unverified',
      };
    }

    const apiKey = process.env.GEMINI_API_KEY;

    let cleanBase64 = '';
    let detectedMime = mimeType;

    if (imageBase64.startsWith('http://') || imageBase64.startsWith('https://')) {
      try {
        const res = await fetch(imageBase64);
        const buf = await res.arrayBuffer();
        cleanBase64 = Buffer.from(buf).toString('base64');
        detectedMime = res.headers.get('content-type') || mimeType;
      } catch {
        cleanBase64 = '';
      }
    } else {
      const parsedMain = parseBase64Part(imageBase64, mimeType);
      if (parsedMain) {
        cleanBase64 = parsedMain.data;
        detectedMime = parsedMain.mimeType;
      }
    }

    const parsedComposite = parseBase64Part(
      compositePatchBase64 || clientColorimetry?.compositePatchDataUrl,
      'image/jpeg'
    );

    let lastGeminiError = '';

    if (apiKey && cleanBase64 && cleanBase64.length > 50) {
      const ai = getGeminiClient();

      const systemPrompt = `You are a world-class clinical cosmetic colorimetrist and master makeup shade diagnostician.
Your task is to determine the EXACT true natural facial Skin Tone Depth, Undertone, and Balanced Hex Color of the person shown.

YOU RECEIVE UP TO TWO IMAGES + CIELAB TELEMETRY:
- IMAGE 1: The original portrait/selfie (use this to inspect room lighting color cast, neutral white anchors like eye sclera/teeth/walls/clothing, shadow direction, and overall complexion appearance).
- IMAGE 2 (if provided): A 4-zone pure skin pixel composite extracted via MediaPipe 468-landmark face segmentation from the Forehead, Left Cheek, Right Cheek, and Upper Chin — with Eyes, Eyebrows, Lips, and Beard/Stubble already stripped out — plus the combined CIELAB average swatch.

CRITICAL ACCURACY PROTOCOL (THINK DEEPLY STEP BY STEP):
1. WHITE-BALANCE & EXPOSURE NORMALIZATION (STOP LIGHTING ERRORS):
   - Examine whites of the eyes (sclera), teeth, bright highlights, and neutral background in Image 1.
   - If the room has warm yellow/tungsten lighting, Image 2's raw pixels will look artificially warm/orange/golden -> mentally subtract that orange cast before deciding Warm vs Neutral vs Cool!
   - If the camera is underexposed / dim indoor lighting, raw pixel brightness (L*) drops by 8–15 points, making Fair or Light skin look like Medium or Tan! Judge true melanin depth against the brightness of white sclera/background, NOT raw dark pixels alone.
   - Conversely, if a bright ring-light or direct sun washes out the cheeks, check the mid-forehead, side-cheeks, and neck transition so Medium/Tan skin is NOT wrongly pushed into Fair/Light.
2. STRICTLY EXCLUDE NON-SKIN ARTIFACTS:
   - Never let beards, moustaches, stubble, eyebrows, eye shadows, lipstick, or dark shadows beneath the nose/chin bias your depth or undertone reading.
   - Rely on clean Forehead, Left Cheek, Right Cheek, and (only if beard-free) Upper Chin patches in Image 2 combined with Image 1 context.
3. CALIBRATED 6-TIER SKIN TONE DEPTH USING CIELAB L* & REFERENCE HEX RANGES (ONLY these 6 categories):
   - "Very Fair": CIELAB L* 82–100 | Reference HEX #F8E4D6 – #FFF1E1
   - "Fair": CIELAB L* 76–81 | Reference HEX #E6C9A8 – #F3D7C0
   - "Light": CIELAB L* 69–75 | Reference HEX #D1AC8A – #E1B792
   - "Medium": CIELAB L* 58–68 | Reference HEX #B98C6B – #C69C6D
   - "Tan": CIELAB L* 48–57 | Reference HEX #8F6B4A – #A67C52
   - "Deep": CIELAB L* Below 48 | Reference HEX #5A3E2B – #70452F
   - "Unknown": ONLY if no human face is visible, face is completely silhouetted/obscured, or monochrome/neon filtering makes real skin color impossible.
4. CALIBRATED UNDERTONE CLASSIFICATION (closest CIELAB a*/b* to reference anchors):
   - "Warm" (#D4A373): Golden, yellow, peachy, amber, or warm honey glow across clean cheek/neck transition (after neutralizing warm indoor light).
   - "Cool" (#EBC0C6): Pink, rosy, bluish-red, or cool cocoa/berry-plum subsurface tint (remember: yellow bulbs can hide pink undertones — check sclera!).
   - "Olive" (#B7A87F): Muted greenish-yellow, khaki, or cool-golden neutral cast along cheeks/jaw/neck (common in Light, Medium, and Tan complexions).
   - "Neutral" (#D7B896): Balanced equilibrium between subtle pink and subtle golden warmth with neither dominating.
5. OUTPUT BALANCED NATURAL HEX COLOR:
   - Return "hexColor" as a realistic #RRGGBB representing the person's TRUE balanced facial skin color after normalizing lighting (which maps directly via CIELAB L* and closest undertone anchor hex to the final Skin Tone and Undertone).`;

      const zoneTelemetryText = Array.isArray(clientColorimetry?.zones)
        ? clientColorimetry.zones
            .map(
              (z: any) =>
                `  * ${z.name}: ${z.included ? `${z.pixelCount} clean pixels, hex ${z.hexColor}, CIELAB (L*=${z.lab?.L}, a*=${z.lab?.a}, b*=${z.lab?.b})` : `EXCLUDED (${z.exclusionReason})`}`
            )
            .join('\n')
        : '';

      const sensorSummary =
        clientColorimetry && clientColorimetry.skinTone && clientColorimetry.skinTone !== 'Unknown'
          ? `\n\nLOCAL MEDIAPIPE + CIELAB 4-ZONE PHOTOMETRIC REPORT:
- Total Pure Facial Skin Pixels Analyzed: ${clientColorimetry.totalSkinPixels || 'N/A'}
- Combined CIELAB: L*=${clientColorimetry.lab?.L ?? 'N/A'}, a*=${clientColorimetry.lab?.a ?? 'N/A'}, b*=${clientColorimetry.lab?.b ?? 'N/A'}
- Clinical ITA°=${clientColorimetry.ita ?? 'N/A'}° | Balanced Hex: ${clientColorimetry.hexColor || 'N/A'}
- Illuminant Note: ${clientColorimetry.lightingNote || 'Neutral Light'} (Shadow Asymmetry: ${clientColorimetry.shadowAsymmetry ?? 0})
- Photometric Baseline Classification: ${clientColorimetry.skinTone} / ${clientColorimetry.undertone}
${zoneTelemetryText ? `- Zone Breakdown:\n${zoneTelemetryText}` : ''}
Evaluate this physical CIELAB pixel evidence critically alongside BOTH images. Agree with it when lighting is balanced, or override it whenever you visually verify dim exposure, flash glare, or strong room color cast in Image 1.`
          : '';

      const userPrompt = `Analyze Image 1 (full face) ${parsedComposite ? 'and Image 2 (extracted Forehead, Left Side, Right Side, Upper Chin pure skin composite)' : ''} using maximum reasoning depth to determine the person's exact true Skin Tone Depth, Undertone, and Balanced Natural Hex Color.${sensorSummary}`;

      const parts: any[] = [
        {
          inlineData: {
            mimeType: detectedMime,
            data: cleanBase64,
          },
        },
      ];

      if (parsedComposite) {
        parts.push({
          inlineData: {
            mimeType: parsedComposite.mimeType,
            data: parsedComposite.data,
          },
        });
      }

      parts.push({ text: userPrompt });

      const modelCandidates: Array<{
        model: string;
        thinkingLevel: ThinkingLevel;
        thinkingLabel: string;
      }> = [
        {
          model: 'gemini-4-hydrogen',
          thinkingLevel: (ThinkingLevel as any).XHIGH ?? ('XHIGH' as ThinkingLevel),
          thinkingLabel: 'XHIGH',
        },
        {
          model: 'gemini-3.1-flash-lite',
          thinkingLevel: ThinkingLevel.HIGH,
          thinkingLabel: 'HIGH',
        },
      ];

      for (const candidate of modelCandidates) {
        if (isModelCoolingDown(candidate.model)) {
          lastGeminiError = `status=429 model=${candidate.model} in quota cooldown`;
          continue;
        }

        try {
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${candidate.model} vision analysis timed out`)), 35000)
          );

          const call = ai.models.generateContent({
            model: candidate.model,
            contents: { parts },
            config: {
              systemInstruction: systemPrompt,
              thinkingConfig: {
                thinkingLevel: candidate.thinkingLevel,
              },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  skinTone: {
                    type: Type.STRING,
                    description: 'Exact class: Very Fair, Fair, Light, Medium, Tan, Deep, or Unknown',
                  },
                  undertone: {
                    type: Type.STRING,
                    description: 'Exact class: Cool, Warm, Neutral, Olive, or Unknown',
                  },
                  confidence: {
                    type: Type.NUMBER,
                    description: 'Confidence score from 0.0 to 1.0',
                  },
                  hexColor: {
                    type: Type.STRING,
                    description: 'Calibrated balanced natural skin hex color e.g. #D49567',
                  },
                  explanation: {
                    type: Type.STRING,
                    description: 'Concise explanation citing the facial zones analyzed, CIELAB/lighting compensation, and undertone cues.',
                  },
                },
                required: ['skinTone', 'undertone', 'confidence', 'hexColor', 'explanation'],
              },
            },
          });

          const response: any = await Promise.race([call, timeoutPromise]);
          const text = response?.text?.trim();

          if (text) {
            const parsed = JSON.parse(text) as GeminiAnalysisResult;
            const allowedTones = ['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep', 'Unknown'];
            const allowedUndertones = ['Cool', 'Warm', 'Neutral', 'Olive', 'Unknown'];

            if (allowedTones.includes(parsed.skinTone) && allowedUndertones.includes(parsed.undertone)) {
              const validHex =
                parsed.hexColor && /^#[0-9A-Fa-f]{6}$/.test(parsed.hexColor.trim())
                  ? parsed.hexColor.trim()
                  : clientColorimetry?.hexColor || '#B98C6B';

              const hexMatched =
                parsed.skinTone === 'Unknown' ? null : classifySkinFromHex(validHex);

              return {
                skinTone: hexMatched ? hexMatched.skinTone : parsed.skinTone,
                undertone: hexMatched ? hexMatched.undertone : parsed.undertone,
                confidence:
                  typeof parsed.confidence === 'number'
                    ? Math.max(0.1, Math.min(1, parsed.confidence))
                    : 0.92,
                hexColor: validHex,
                explanation: parsed.explanation,
                source: parsed.skinTone === 'Unknown' ? 'unverified' : 'multimodal',
                modelUsed: candidate.model,
                thinkingLevel: candidate.thinkingLabel,
              };
            }
            lastGeminiError = `Unexpected schema enum values: ${text.slice(0, 200)}`;
          } else {
            lastGeminiError = `Empty response text from ${candidate.model}`;
          }
        } catch (err: any) {
          lastGeminiError = `status=${err?.status || 'n/a'} model=${candidate.model} msg=${String(err?.message || err).slice(0, 220)}`;
          if (isQuotaError(err)) {
            markModelQuotaCooldown(candidate.model, err);
            continue;
          }
          console.warn(`[GeminiService ${candidate.model} Notice]:`, lastGeminiError);
          if (err?.status === 401 || err?.status === 403) {
            break;
          }
        }
      }

      if (lastGeminiError) {
        console.warn('[GeminiService.analyzeSkinImage] Using 4-zone CIELAB colorimetry fallback:', lastGeminiError);
      }
    } else {
      console.warn('[GeminiService.analyzeSkinImage] Skipped Gemini call:', {
        hasApiKey: Boolean(apiKey),
        cleanBase64Len: cleanBase64?.length || 0,
      });
    }

    // Photometric MediaPipe 4-Zone CIELAB fallback (strictly requires detected face + valid hex)
    if (
      clientColorimetry &&
      clientColorimetry.faceDetected !== false &&
      clientColorimetry.skinTone &&
      clientColorimetry.skinTone !== 'Unknown' &&
      clientColorimetry.hexColor &&
      /^#[0-9A-Fa-f]{6}$/.test(clientColorimetry.hexColor.trim())
    ) {
      const hex = clientColorimetry.hexColor.trim();
      const hexMatched = classifySkinFromHex(hex);

      return {
        skinTone: hexMatched.skinTone,
        undertone: hexMatched.undertone,
        confidence: clientColorimetry.confidence
          ? clientColorimetry.confidence <= 1
            ? clientColorimetry.confidence
            : clientColorimetry.confidence / 100
          : 0.88,
        hexColor: hex,
        explanation:
          clientColorimetry.explanation ||
          `Analyzed via MediaPipe 468-landmark face detection (${clientColorimetry.totalSkinPixels || 'multi-zone'} clean skin pixels, hex ${hex}; ${clientColorimetry.lightingNote || 'balanced lighting'}).`,
        source: 'chromatic_colorimetry',
      };
    }

    return {
      skinTone: 'Unknown',
      undertone: 'Unknown',
      confidence: 0,
      explanation: lastGeminiError.includes('429')
        ? 'AI vision quota limit reached temporarily and clear facial pixels were insufficient. Please upload a clearer color selfie.'
        : 'The image does not provide sufficient reliable facial skin information.',
      source: 'unverified',
    };
  }

  /**
   * Extract verified e-commerce product details (name, brand, category, price, pics, shades)
   * using Gemini 4 Hydrogen with Google Search Grounding for live web accuracy.
   */
  static async extractProductDataWithAi(
    targetUrl: string,
    extractedSnippet?: string
  ): Promise<{
    productName: string;
    brandName: string;
    categoryName: string;
    price: number;
    currency: string;
    imageUrl?: string;
    description?: string;
    country?: string;
    shades?: Array<{
      shadeName: string;
      swatchHex?: string;
      imageUrl?: string;
    }>;
  } | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;

    try {
      const ai = getGeminiClient();

      const prompt = `You are an expert e-commerce cosmetic and beauty product indexing system.
Analyze this product link and any provided snippet to extract real, authentic product information:
Target URL: ${targetUrl}
${extractedSnippet ? `Page Content Excerpt:\n${extractedSnippet.slice(0, 3000)}\n` : ''}

Extract and return ONLY a valid JSON object with the following fields:
- "productName": Exact official product formulation title (e.g., "Fit Me Matte + Poreless Liquid Foundation")
- "brandName": Authentic brand manufacturer (e.g., "Maybelline New York", "e.l.f. Cosmetics", "L'Oreal Paris", "Fenty Beauty", "NARS", "MAC Cosmetics", etc.)
- "categoryName": Choose EXACTLY ONE from this list: "Foundation", "Concealer", "Setting Powder", "Compact Powder", "BB Cream", "CC Cream", "Tinted Moisturizer", "Primer", "Bronzer", "Highlighter", "Blush", "Lipstick", "Lip Gloss", "Mascara", "Eyeliner", "Eyeshadow", "Body Cream".
- "price": Actual numeric retail price (e.g., 1150 or 24.00). If the URL is from Bangladesh (.bd, daraz.com.bd, shajgoj.com), provide the price in Bangladeshi Taka (BDT).
- "currency": Currency symbol: "৳" for Bangladesh/BDT, "$" for USD, "£" for GBP, "€" for EUR, "₹" for INR.
- "imageUrl": Direct link to high-resolution product photography (full bottle/tube on clean background).
- "description": 1-2 sentence factual summary of the formula, finish, and key ingredients.
- "country": "Bangladesh" if from a Bangladeshi retailer/URL or formulation, else country of origin or "Global".
- "shades": Array of authentic shades available for this product with accurate color hex codes, e.g.:
  [
    { "shadeName": "115 Ivory", "swatchHex": "#F9EAD9" },
    { "shadeName": "120 Classic Ivory", "swatchHex": "#F3DFC8" },
    { "shadeName": "128 Warm Nude", "swatchHex": "#DDBB97" },
    { "shadeName": "220 Natural Beige", "swatchHex": "#D4A373" }
  ]

Output format:
\`\`\`json
{
  "productName": "...",
  "brandName": "...",
  "categoryName": "...",
  "price": 0,
  "currency": "৳",
  "imageUrl": "https://...",
  "description": "...",
  "country": "...",
  "shades": [...]
}
\`\`\``;

      for (const modelName of ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']) {
        if (isModelCoolingDown(modelName)) continue;
        try {
          const call = ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: {
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
              tools: [{ googleSearch: {} }],
            },
          });

          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('AI extraction timeout')), 15000)
          );

          const response: any = await Promise.race([call, timeoutPromise]);
          const text = response?.text?.trim();
          if (!text) continue;

          const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || text.match(/(\{[\s\S]*\})/);
          const jsonStr = jsonMatch ? jsonMatch[1] : text;
          const parsed = JSON.parse(jsonStr);

          if (parsed && parsed.productName) {
            return {
              productName: String(parsed.productName).trim(),
              brandName: String(parsed.brandName || '').trim(),
              categoryName: String(parsed.categoryName || 'Foundation').trim(),
              price: typeof parsed.price === 'number' && parsed.price > 0 ? parsed.price : 1450,
              currency: String(parsed.currency || (targetUrl.includes('.bd') ? '৳' : '৳')),
              imageUrl: parsed.imageUrl ? String(parsed.imageUrl).trim() : undefined,
              description: parsed.description ? String(parsed.description).trim() : undefined,
              country: parsed.country || (targetUrl.includes('.bd') ? 'Bangladesh' : 'Global'),
              shades: Array.isArray(parsed.shades)
                ? parsed.shades
                    .map((s: any) => ({
                      shadeName: String(s.shadeName || s.name || '').trim(),
                      swatchHex: s.swatchHex || s.hex || undefined,
                      imageUrl: s.imageUrl || undefined,
                    }))
                    .filter((s: any) => s.shadeName.length > 0)
                : [],
            };
          }
        } catch (modelErr: any) {
          if (isQuotaError(modelErr)) {
            markModelQuotaCooldown(modelName, modelErr);
            continue;
          }
          console.warn(`[Gemini Product Extraction Notice (${modelName})]:`, modelErr?.message || modelErr);
        }
      }
      return null;
    } catch (err: any) {
      console.warn('[Gemini Product Extraction Notice]:', err?.message || err);
      return null;
    }
  }
}
