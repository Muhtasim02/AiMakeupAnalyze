import { Router, Response } from 'express';
import { optionalAuth, AuthRequest } from '../middleware/auth';
import { AssistantService } from '../services/assistantService';

const router = Router();

// POST /api/assistant/chat - Per-user conversational beauty advisor grounded on real catalog, orders, and features
router.post('/chat', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { message, history, userContext, catalogProducts } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Please enter a message for Aria.',
      });
    }

    const result = await AssistantService.chatWithUserAssistant({
      userId: req.user?.userId || null,
      message: message.trim(),
      history: Array.isArray(history) ? history : [],
      userContext: userContext || {},
      catalogProducts: Array.isArray(catalogProducts) ? catalogProducts : [],
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('[assistantRoutes /chat error]:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to generate assistant response.',
    });
  }
});

// POST /api/assistant/suggestion - Proactive/random beauty suggestion tailored to user skin tone & undertone
router.post('/suggestion', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { userContext, catalogProducts, excludeProductIds } = req.body || {};

    const result = await AssistantService.generateProactiveSuggestion({
      userId: req.user?.userId || null,
      userContext: userContext || {},
      catalogProducts: Array.isArray(catalogProducts) ? catalogProducts : [],
      excludeProductIds: Array.isArray(excludeProductIds) ? excludeProductIds : [],
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('[assistantRoutes /suggestion error]:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to generate suggestion.',
    });
  }
});

// POST /api/assistant/speak - Female AI Voice synthesis (Gemini Kore + safe browser voice fallback flag)
router.post('/speak', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const { text } = req.body || {};

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Text is required for speech synthesis.',
      });
    }

    const audioResult = await AssistantService.synthesizeFemaleVoice(text);
    return res.json({
      success: true,
      data: audioResult,
    });
  } catch (err: any) {
    console.error('[assistantRoutes /speak error]:', err);
    return res.status(200).json({
      success: true,
      data: {
        voiceName: 'Kore',
        cleanText: String(req.body?.text || ''),
        fallbackToBrowserTts: true,
      },
    });
  }
});

export default router;
