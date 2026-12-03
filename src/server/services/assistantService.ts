import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import dotenv from 'dotenv';
import { ProductService } from './productService';

dotenv.config();

export interface AssistantUserContext {
  name?: string;
  email?: string;
  skinTone?: string;
  undertone?: string;
  budget?: number;
  country?: string;
  favoriteIds?: string[];
  recentAnalysis?: {
    skinTone?: string;
    undertone?: string;
    hexColor?: string;
    standardToneName?: string;
    confidence?: number;
  };
}

export interface AssistantProductSummary {
  id: string;
  productId?: number;
  name: string;
  brand: string;
  category: string;
  price: number;
  currency: string;
  shade: string;
  shadeHex?: string;
  skinTone?: string;
  undertone?: string;
  rating: number;
  reviewsCount: number;
  availability: string;
  description?: string;
  imageUrl?: string;
  variants?: Array<{
    shadeName: string;
    swatchHex?: string;
    skinTone?: string;
    undertone?: string;
  }>;
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface AssistantResponse {
  reply: string;
  suggestedProducts: AssistantProductSummary[];
  quickAction?: {
    label: string;
    page: string;
  };
  source: 'gemini' | 'assistant-engine';
}

const assistantCooldownUntil = new Map<string, number>();

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isQuotaError(err: any): boolean {
  const msg = String(err?.message || err || '');
  return err?.status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded');
}

function isModelCoolingDown(model: string): boolean {
  const until = assistantCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    assistantCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function markCooldown(model: string, err: any) {
  const msg = String(err?.message || err || '');
  const retryMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/);
  const parsedSec = retryMatch ? Number(retryMatch[1]) : 900;
  const cooldownMs = Math.max(5 * 60 * 1000, Math.min(6 * 60 * 60 * 1000, parsedSec * 1000));
  const firstNotice = !isModelCoolingDown(model);
  assistantCooldownUntil.set(model, Date.now() + cooldownMs);
  if (firstNotice) {
    console.warn(`[AssistantService] Quota limit for ${model}; using smart grounded fallback for ${Math.round(cooldownMs / 60000)}m.`);
  }
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[#*_~|>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 750);
}

function normalizeProduct(p: any): AssistantProductSummary {
  const variants = Array.isArray(p.variants)
    ? p.variants.map((v: any) => ({
        shadeName: String(v.shadeName || v.shade || p.shade || 'Classic'),
        swatchHex: v.swatchHex || p.shadeHex,
        skinTone: v.skinTone || p.skinTone,
        undertone: v.undertone || p.undertone,
      }))
    : [];

  return {
    id: String(p.id || `prod_${p.productId}`),
    productId: p.productId,
    name: String(p.name || p.productName || 'Beauty Product'),
    brand: String(p.brand || 'Cosmetics'),
    category: String(p.category || 'Makeup'),
    price: Number(p.localPrice || p.price || 0),
    currency: String(p.localCurrency || p.currency || '৳'),
    shade: String(p.shadeName || p.shade || variants[0]?.shadeName || 'Signature Shade'),
    shadeHex: p.shadeHex || variants[0]?.swatchHex,
    skinTone: p.skinTone,
    undertone: p.undertone,
    rating: Number(p.rating || 0),
    reviewsCount: Number(p.reviewsCount || 0),
    availability: String(p.availability || 'In Stock'),
    description: p.description ? String(p.description) : undefined,
    imageUrl: p.imageUrl || p.image,
    variants,
  };
}

function scoreProductForUserAndQuery(
  p: AssistantProductSummary,
  queryLower: string,
  skinTone: string,
  undertone: string,
  budget?: number
): number {
  let score = 0;
  const hay = `${p.name} ${p.brand} ${p.category} ${p.shade} ${p.description || ''} ${
    p.variants?.map((v) => v.shadeName).join(' ') || ''
  }`.toLowerCase();

  const words = queryLower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['the', 'and', 'for', 'with', 'what', 'how', 'can', 'you', 'tell', 'about', 'cost', 'price', 'review', 'shade', 'product', 'order', 'does'].includes(w));

  for (const w of words) {
    if (p.name.toLowerCase().includes(w)) score += 30;
    else if (p.brand.toLowerCase().includes(w)) score += 24;
    else if (p.category.toLowerCase().includes(w)) score += 20;
    else if (p.shade.toLowerCase().includes(w)) score += 18;
    else if (hay.includes(w)) score += 10;
  }

  const toneLower = (skinTone || '').toLowerCase();
  const underLower = (undertone || '').toLowerCase();

  if (toneLower && p.skinTone?.toLowerCase() === toneLower) score += 15;
  if (underLower && p.undertone?.toLowerCase() === underLower) score += 12;

  if (
    p.variants?.some(
      (v) =>
        (!toneLower || v.skinTone?.toLowerCase() === toneLower || v.skinTone?.toLowerCase() === 'universal') &&
        (!underLower || v.undertone?.toLowerCase() === underLower || v.undertone?.toLowerCase() === 'neutral')
    )
  ) {
    score += 14;
  }

  if (budget && p.price > 0 && p.price <= budget) score += 6;
  if (p.rating > 0) score += p.rating * 2;
  if (p.availability.toLowerCase().includes('stock') && !p.availability.toLowerCase().includes('out')) score += 4;

  return score;
}

async function loadCatalogProducts(
  fallbackCatalog?: any[]
): Promise<AssistantProductSummary[]> {
  let dbProducts: any[] = [];

  try {
    dbProducts = await ProductService.getProducts({});
  } catch (err) {
    console.warn('[AssistantService] Could not read DB products:', (err as any)?.message);
  }

  const rawList = dbProducts.length > 0 ? dbProducts : Array.isArray(fallbackCatalog) ? fallbackCatalog : [];
  return rawList.map(normalizeProduct);
}

function buildGroundedFallbackReply(params: {
  message: string;
  userName: string;
  skinTone: string;
  undertone: string;
  budget?: number;
  country?: string;
  products: AssistantProductSummary[];
  rankedProducts: AssistantProductSummary[];
}): AssistantResponse {
  const { message, userName, skinTone, undertone, budget, products, rankedProducts } = params;
  const q = message.toLowerCase();

  // 2. App features inquiry
  if (/\b(camera|live|scan|scanner|mediapipe|selfie|face shape|green line|skin analysis|analyze|feature|how to|apk|download|mobile|app|compare|favorite)\b/.test(q)) {
    if (/\b(apk|download|mobile|install|phone|android|ios)\b/.test(q)) {
      return {
        reply: `Tap the "Download App" button in the top navigation bar to install AI MakeupMatch directly onto your Android or iPhone home screen, or export the Android APK build manifest configured for this deployment.`,
        suggestedProducts: [],
        source: 'assistant-engine',
      };
    }
    if (/\b(compare|side by side|versus)\b/.test(q)) {
      return {
        reply: `You can tap the Compare icon on up to 3 products anywhere in the catalog to open our Side-by-Side Comparison view and check prices, finishes, undertone compatibility, and shades together.`,
        suggestedProducts: rankedProducts.slice(0, 2),
        quickAction: { label: 'Open Compare', page: 'compare' },
        source: 'assistant-engine',
      };
    }
    if (/\b(favorite|favorites|wishlist|save|saved)\b/.test(q)) {
      return {
        reply: `Tap the heart icon on any shade or formula to save it to your Favorites list—it syncs directly to your account so you can revisit it anytime.`,
        suggestedProducts: rankedProducts.slice(0, 2),
        quickAction: { label: 'View Favorites', page: 'favorites' },
        source: 'assistant-engine',
      };
    }
    return {
      reply: `Our Live Skin Scanner uses MediaPipe 468-landmark face tracking to lock your face contour and sample 4 shadow-free facial zones (forehead, both cheeks, and chin) in CIELAB color space, generating your exact hex shade, skin tone (${skinTone}), and undertone (${undertone}).`,
      suggestedProducts: rankedProducts.slice(0, 2),
      quickAction: { label: 'Open Skin Scanner', page: 'analyze-selfie' },
      source: 'assistant-engine',
    };
  }

  // 3. Specific product / price / cost / shade / review inquiry
  const top = rankedProducts.slice(0, 3);
  if (top.length > 0) {
    const primary = top[0];
    const shadeList =
      primary.variants && primary.variants.length > 0
        ? primary.variants
            .slice(0, 4)
            .map((v) => `${v.shadeName}${v.swatchHex ? ` (${v.swatchHex})` : ''}`)
            .join(', ')
        : primary.shade;

    const reviewText =
      primary.reviewsCount > 0
        ? `rated ${primary.rating}/5 across ${primary.reviewsCount} review(s)`
        : 'ready for community reviews';

    const priceAdvice = budget
      ? primary.price <= budget
        ? `It fits comfortably inside your ${primary.currency}${budget} budget.`
        : `It is slightly above your ${primary.currency}${budget} budget, so let me also show an affordable alternative.`
      : '';

    const reply = `For your ${skinTone} ${undertone} complexion, I recommend ${primary.name} by ${primary.brand} (${primary.category}) at ${primary.currency}${primary.price} — ${primary.availability}, ${reviewText}. Best shade options include ${shadeList}. ${priceAdvice}`.trim();

    return {
      reply,
      suggestedProducts: top,
      quickAction: { label: 'See All Matches', page: 'recommendations' },
      source: 'assistant-engine',
    };
  }

  return {
    reply: `Hi ${userName}! I'm Aria, your personal AI MakeupMatch advisor tuned for ${skinTone} skin with ${undertone} undertones. Ask me about product prices, shades, reviews, or tap Random Tip for a curated pick!`,
    suggestedProducts: products.slice(0, 2),
    quickAction: { label: 'View Recommendations', page: 'recommendations' },
    source: 'assistant-engine',
  };
}

export class AssistantService {
  static async chatWithUserAssistant(params: {
    userId?: number | null;
    message: string;
    history?: AssistantChatMessage[];
    userContext?: AssistantUserContext;
    catalogProducts?: any[];
  }): Promise<AssistantResponse> {
    const { userId, message, history = [], userContext = {}, catalogProducts = [] } = params;
    const cleanMessage = String(message || '').trim();
    if (!cleanMessage) {
      throw new Error('Message cannot be empty.');
    }

    const userName = userContext.name || 'Beauty Lover';
    const skinTone = userContext.recentAnalysis?.skinTone && userContext.recentAnalysis.skinTone !== 'Unknown'
      ? userContext.recentAnalysis.skinTone
      : userContext.skinTone || 'Medium';
    const undertone = userContext.recentAnalysis?.undertone && userContext.recentAnalysis.undertone !== 'Unknown'
      ? userContext.recentAnalysis.undertone
      : userContext.undertone || 'Warm';
    const budget = userContext.budget;
    const country = userContext.country || 'Bangladesh';

    const products = await loadCatalogProducts(catalogProducts);
    const queryLower = cleanMessage.toLowerCase();

    const rankedProducts = [...products]
      .sort(
        (a, b) =>
          scoreProductForUserAndQuery(b, queryLower, skinTone, undertone, budget) -
          scoreProductForUserAndQuery(a, queryLower, skinTone, undertone, budget)
      )
      .slice(0, 8);

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const ai = getGeminiClient();

      const catalogContext = rankedProducts
        .map(
          (p) =>
            `- ID:${p.id} | ${p.name} by ${p.brand} (${p.category}) | Price: ${p.currency}${p.price} | Primary Shade: ${p.shade}${p.shadeHex ? ` (${p.shadeHex})` : ''} | Skin: ${p.skinTone}/${p.undertone} | Rating: ${p.rating}/5 (${p.reviewsCount} reviews) | ${p.availability} | Shades: ${
              p.variants?.slice(0, 5).map((v) => `${v.shadeName}${v.swatchHex ? ` ${v.swatchHex}` : ''}`).join(', ') || p.shade
            }`
        )
        .join('\n');

      const recentHistoryText = history
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'User' : 'Aria'}: ${h.text}`)
        .join('\n');

      const systemInstruction = `You are Aria, a warm, knowledgeable female AI beauty advisor inside the AI MakeupMatch app for ${userName}.
Keep responses concise, natural, conversational, and voice-friendly (2–4 crisp sentences, NO markdown bullet clutter or asterisks).
Always answer accurately using the user's real complexion and catalog data below.

USER PROFILE:
- Name: ${userName}
- Detected/Saved Skin Tone: ${skinTone}
- Undertone: ${undertone}
- Detected Hex: ${userContext.recentAnalysis?.hexColor || 'Not scanned yet'}
- Budget: ${budget ? `${budget} (${country})` : country}

APP FEATURES GUIDE:
- Live Camera & Selfie Skin Analysis (/analyze-selfie): MediaPipe 468-landmark face scan + 4-zone CIELAB colorimetry for accurate skin hex, depth, and undertone.
- Recommendations (/recommendations): Shade-matched products ranked to ${skinTone} ${undertone} and user budget.
- Catalog (/products): Filter by category, brand, stock, and shades.
- Compare (/compare): Side-by-side comparison for up to 3 products.
- Favorites (/favorites): Saved wishlist synced to account.
- Plans (/plans): Normal, Premium, and Elite subscription tiers for daily skin analysis and live camera usage.
- Download App: Top bar "Download App" button lets users install mobile standalone app (Android/iOS) or export Android APK TWA config.

TOP RELEVANT PRODUCTS IN CATALOG:
${catalogContext || 'Catalog currently loading.'}`;

      const prompt = `${recentHistoryText ? `RECENT CHAT:\n${recentHistoryText}\n\n` : ''}USER MESSAGE: "${cleanMessage}"

Respond as Aria with accurate product prices, shades, reviews, or app feature guidance, and pick up to 3 relevant product IDs from the catalog above if appropriate.`;

      for (const model of ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']) {
        if (isModelCoolingDown(model)) continue;

        try {
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`${model} assistant timeout`)), 15000)
          );

          const call = ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              systemInstruction,
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  reply: {
                    type: Type.STRING,
                    description: 'Conversational, friendly 2-4 sentence spoken-style answer as Aria (no markdown symbols).',
                  },
                  suggestedProductIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Up to 3 matching product IDs from catalog context (e.g. prod_1).',
                  },
                  quickActionPage: {
                    type: Type.STRING,
                    description: 'Optional route slug: analyze-selfie, recommendations, products, plans, favorites, compare, or profile.',
                  },
                  quickActionLabel: {
                    type: Type.STRING,
                    description: 'Optional short button label like Open Scanner or View Matches.',
                  },
                },
                required: ['reply'],
              },
            },
          });

          const response: any = await Promise.race([call, timeoutPromise]);
          const rawText = response?.text?.trim();
          if (rawText) {
            const parsed = JSON.parse(rawText);
            const cleanReply = stripMarkdownForSpeech(String(parsed.reply || ''));
            const ids: string[] = Array.isArray(parsed.suggestedProductIds) ? parsed.suggestedProductIds : [];
            const matched = ids
              .map((id) => products.find((p) => p.id === id || `prod_${p.productId}` === id))
              .filter(Boolean) as AssistantProductSummary[];

            const finalProducts = matched.length > 0 ? matched.slice(0, 3) : rankedProducts.slice(0, 2);

            const validPages = new Set([
              'analyze-selfie',
              'recommendations',
              'products',
              'plans',
              'favorites',
              'compare',
              'profile',
              'home',
            ]);
            const quickAction =
              parsed.quickActionPage && validPages.has(parsed.quickActionPage)
                ? {
                    label: String(parsed.quickActionLabel || 'Open Page'),
                    page: String(parsed.quickActionPage),
                  }
                : undefined;

            return {
              reply: cleanReply || rawText,
              suggestedProducts: finalProducts,
              quickAction,
              source: 'gemini',
            };
          }
        } catch (err: any) {
          if (isQuotaError(err)) {
            markCooldown(model, err);
            continue;
          }
          console.warn(`[AssistantService ${model} notice]:`, err?.message || err);
        }
      }
    }

    return buildGroundedFallbackReply({
      message: cleanMessage,
      userName,
      skinTone,
      undertone,
      budget,
      country,
      products,
      rankedProducts,
    });
  }

  static async generateProactiveSuggestion(params: {
    userId?: number | null;
    userContext?: AssistantUserContext;
    catalogProducts?: any[];
    excludeProductIds?: string[];
  }): Promise<AssistantResponse> {
    const { userContext = {}, catalogProducts = [], excludeProductIds = [] } = params;
    const userName = userContext.name || 'friend';
    const skinTone = userContext.recentAnalysis?.skinTone && userContext.recentAnalysis.skinTone !== 'Unknown'
      ? userContext.recentAnalysis.skinTone
      : userContext.skinTone || 'Medium';
    const undertone = userContext.recentAnalysis?.undertone && userContext.recentAnalysis.undertone !== 'Unknown'
      ? userContext.recentAnalysis.undertone
      : userContext.undertone || 'Warm';

    const products = await loadCatalogProducts(catalogProducts);

    // Prioritize products matching user's skinTone + undertone, excluding recently shown picks
    const matching = products.filter(
      (p) =>
        !excludeProductIds.includes(p.id) &&
        ((p.skinTone?.toLowerCase() === skinTone.toLowerCase() &&
          (p.undertone?.toLowerCase() === undertone.toLowerCase() || p.undertone?.toLowerCase() === 'neutral')) ||
          p.variants?.some(
            (v) =>
              v.skinTone?.toLowerCase() === skinTone.toLowerCase() &&
              (v.undertone?.toLowerCase() === undertone.toLowerCase() || v.undertone?.toLowerCase() === 'neutral')
          ))
    );

    const pool = matching.length > 0 ? matching : products.filter((p) => !excludeProductIds.includes(p.id));
    const candidates = pool.length > 0 ? pool : products;
    const picked = candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : null;

    const tipIntros = [
      `Hey ${userName}! Here is a fresh beauty pick for your ${skinTone} ${undertone} complexion:`,
      `Just for your ${skinTone} skin with ${undertone} undertones, ${userName}—check this out:`,
      `Beauty tip from Aria: pairing ${undertone.toLowerCase()} pigments keeps ${skinTone.toLowerCase()} complexions looking radiant without grey cast.`,
      `Looking to refresh your makeup bag, ${userName}? This formula matches your ${skinTone} ${undertone} tone beautifully:`,
    ];
    const intro = tipIntros[Math.floor(Math.random() * tipIntros.length)];

    if (picked) {
      const matchedVariant =
        picked.variants?.find(
          (v) =>
            v.skinTone?.toLowerCase() === skinTone.toLowerCase() &&
            (v.undertone?.toLowerCase() === undertone.toLowerCase() || v.undertone?.toLowerCase() === 'neutral')
        ) || picked.variants?.[0];

      const shadeNote = matchedVariant?.shadeName || picked.shade;
      const ratingNote = picked.reviewsCount > 0 ? ` Rated ${picked.rating}/5.` : '';
      return {
        reply: `${intro} Try ${picked.name} by ${picked.brand} in shade "${shadeNote}" for ${picked.currency}${picked.price}.${ratingNote}`,
        suggestedProducts: [picked],
        quickAction: { label: 'View Shade Match', page: 'recommendations' },
        source: 'assistant-engine',
      };
    }

    return {
      reply: `Hey ${userName}! Try our Live Camera Skin Scanner in bright indirect daylight to fine-tune your ${skinTone} ${undertone} hex match and unlock tailored foundation shades.`,
      suggestedProducts: [],
      quickAction: { label: 'Open Live Scanner', page: 'analyze-selfie' },
      source: 'assistant-engine',
    };
  }

  /**
   * Generate natural female AI speech audio using Gemini TTS (`gemini-3.8-flash-lite-tts`, voice `Kore`).
   * Unary generateContent returns a complete WAV file (`audio/wav`).
   */
  static async synthesizeFemaleVoice(text: string): Promise<{
    audioBase64?: string;
    mimeType?: string;
    voiceName: string;
    cleanText: string;
    fallbackToBrowserTts: boolean;
  }> {
    const cleanText = stripMarkdownForSpeech(text);
    const voiceName = 'Kore';

    if (!cleanText) {
      return { voiceName, cleanText: '', fallbackToBrowserTts: true };
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const ttsModel = 'gemini-3.8-flash-lite-tts';

    if (!apiKey || isModelCoolingDown(ttsModel)) {
      return { voiceName, cleanText, fallbackToBrowserTts: true };
    }

    try {
      const ai = getGeminiClient();
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini TTS timeout')), 14000)
      );

      const call = ai.models.generateContent({
        model: ttsModel,
        contents: cleanText,
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
          speechMetadata: {
            style: 'Warm, friendly, natural female beauty advisor',
          },
        } as any,
      });

      const response: any = await Promise.race([call, timeoutPromise]);
      const part = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = part?.data;
      const mimeType = part?.mimeType || 'audio/wav';

      if (audioBase64 && audioBase64.length > 100) {
        return {
          audioBase64,
          mimeType,
          voiceName,
          cleanText,
          fallbackToBrowserTts: false,
        };
      }
    } catch (err: any) {
      if (isQuotaError(err)) {
        markCooldown(ttsModel, err);
      } else {
        console.warn('[AssistantService TTS Notice]:', err?.message || err);
      }
    }

    return { voiceName, cleanText, fallbackToBrowserTts: true };
  }
}
