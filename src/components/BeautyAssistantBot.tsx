import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Send,
  Volume2,
  VolumeX,
  Square,
  X,
  Mic,
  MicOff,
  Wand2,
  ArrowRight,
  Star,
  MessageCircleHeart,
} from 'lucide-react';
import { Product, SkinAnalysisResult, UserProfile } from '../types';
import {
  AssistantSuggestedProduct,
  chatWithAssistant,
  getRandomAssistantSuggestion,
  speakAssistantText,
} from '../services/api';

interface BotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  suggestedProducts?: AssistantSuggestedProduct[];
  quickAction?: {
    label: string;
    page: string;
  };
  isProactiveTip?: boolean;
}

interface BeautyAssistantBotProps {
  user: UserProfile;
  products: Product[];
  recentAnalysis: SkinAnalysisResult;
  favoriteIds: string[];
  onNavigate: (page: string) => void;
  onSelectProduct: (productId: string) => void;
}

function pickFemaleBrowserVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferredFemaleNames = [
    'samantha',
    'google uk english female',
    'google us english',
    'microsoft aria',
    'microsoft jenny',
    'microsoft zira',
    'victoria',
    'karen',
    'moira',
    'tessa',
    'ava',
    'allison',
    'serena',
    'female',
    'woman',
  ];

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const nameHint of preferredFemaleNames) {
    const found = pool.find((v) => v.name.toLowerCase().includes(nameHint));
    if (found) return found;
  }

  return pool[0] || null;
}

function stripSpeechFormatting(input: string): string {
  return input
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const BeautyAssistantBot: React.FC<BeautyAssistantBotProps> = ({
  user,
  products,
  recentAnalysis,
  favoriteIds,
  onNavigate,
  onSelectProduct,
}) => {
  const userSlug = (user.email || user.id || 'guest').toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
  const chatStorageKey = `makeupmatch_bot_chat_${userSlug}`;
  const autoVoiceKey = `makeupmatch_bot_autovoice_${userSlug}`;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<BotMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [autoVoice, setAutoVoice] = useState<boolean>(() => {
    const saved = localStorage.getItem(autoVoiceKey);
    return saved === null ? true : saved === 'true';
  });
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [floatingTip, setFloatingTip] = useState<BotMessage | null>(null);
  const [hasUnreadTip, setHasUnreadTip] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const lastAnalysisStampRef = useRef<string | undefined>(recentAnalysis?.analyzedAt);
  const lastShownProductIdsRef = useRef<string[]>([]);

  const effectiveSkinTone =
    recentAnalysis?.skinTone && recentAnalysis.skinTone !== 'Unknown'
      ? recentAnalysis.skinTone
      : user.skinTone || 'Medium';

  const effectiveUndertone =
    recentAnalysis?.undertone && recentAnalysis.undertone !== 'Unknown'
      ? recentAnalysis.undertone
      : user.undertone || 'Warm';

  const buildUserContextPayload = useCallback(
    () => ({
      name: user.name || 'User',
      email: user.email,
      skinTone: effectiveSkinTone,
      undertone: effectiveUndertone,
      budget: user.budget,
      country: user.country,
      favoriteIds,
      recentAnalysis:
        recentAnalysis?.skinTone && recentAnalysis.skinTone !== 'Unknown'
          ? {
              skinTone: recentAnalysis.skinTone,
              undertone: recentAnalysis.undertone,
              hexColor: recentAnalysis.standardHexColor || recentAnalysis.hexColor,
              standardToneName: recentAnalysis.standardToneName,
              confidence: recentAnalysis.confidence,
            }
          : undefined,
    }),
    [user, effectiveSkinTone, effectiveUndertone, favoriteIds, recentAnalysis]
  );

  // Compact catalog fallback payload (up to 40 products)
  const buildCatalogPayload = useCallback(
    () =>
      products.slice(0, 40).map((p) => ({
        id: p.id,
        productId: p.productId,
        name: p.name,
        brand: p.brand,
        category: p.category,
        price: p.price,
        localPrice: p.localPrice,
        currency: p.currency,
        localCurrency: p.localCurrency,
        shade: p.shade,
        shadeHex: p.shadeHex,
        skinTone: p.skinTone,
        undertone: p.undertone,
        rating: p.rating,
        reviewsCount: p.reviewsCount,
        availability: p.availability,
        imageUrl: p.imageUrl || p.image,
        variants: p.variants?.slice(0, 6),
      })),
    [products]
  );

  const stopSpeech = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const speakWithBrowserFemaleVoice = useCallback(
    (messageId: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingMessageId(null);
        return;
      }

      const clean = stripSpeechFormatting(text);
      if (!clean) {
        setSpeakingMessageId(null);
        return;
      }

      const startUtterance = () => {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(clean);
        const femaleVoice = pickFemaleBrowserVoice();
        if (femaleVoice) {
          utterance.voice = femaleVoice;
        }
        utterance.pitch = 1.08;
        utterance.rate = 1.0;
        utterance.volume = 1.0;
        utterance.onend = () => setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
        utterance.onerror = () => setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
        setSpeakingMessageId(messageId);
        window.speechSynthesis.speak(utterance);
      };

      if (window.speechSynthesis.getVoices().length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.onvoiceschanged = null;
          startUtterance();
        };
        setTimeout(startUtterance, 120);
      } else {
        startUtterance();
      }
    },
    []
  );

  const speakMessage = useCallback(
    async (messageId: string, text: string) => {
      if (speakingMessageId === messageId) {
        stopSpeech();
        return;
      }

      stopSpeech();
      setSpeakingMessageId(messageId);

      try {
        const res = await speakAssistantText(text);
        if (res?.audioBase64 && !res.fallbackToBrowserTts) {
          const audio = new Audio(`data:${res.mimeType || 'audio/wav'};base64,${res.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => {
            audioRef.current = null;
            setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
          };
          audio.onerror = () => {
            audioRef.current = null;
            speakWithBrowserFemaleVoice(messageId, res.cleanText || text);
          };
          await audio.play().catch(() => {
            audioRef.current = null;
            speakWithBrowserFemaleVoice(messageId, res.cleanText || text);
          });
          return;
        }

        speakWithBrowserFemaleVoice(messageId, res?.cleanText || text);
      } catch {
        speakWithBrowserFemaleVoice(messageId, text);
      }
    },
    [speakingMessageId, stopSpeech, speakWithBrowserFemaleVoice]
  );

  // Load this user's own conversation history whenever user switches
  useEffect(() => {
    stopSpeech();
    setFloatingTip(null);
    setHasUnreadTip(false);

    const savedAuto = localStorage.getItem(autoVoiceKey);
    setAutoVoice(savedAuto === null ? true : savedAuto === 'true');

    try {
      const stored = localStorage.getItem(chatStorageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          return;
        }
      }
    } catch {
      // Ignore corrupted local history
    }

    const firstName = (user.name || 'there').split(' ')[0];
    const welcome: BotMessage = {
      id: `welcome_${Date.now()}`,
      role: 'assistant',
      text: `Hi ${firstName}! I'm Aria, your personal AI MakeupMatch beauty advisor. I'm tuned to your ${effectiveSkinTone} skin with ${effectiveUndertone} undertones—ask me about any product shade, price, reviews, or tap Random Pick anytime!`,
      timestamp: new Date().toISOString(),
      quickAction: { label: 'View My Matches', page: 'recommendations' },
    };
    setMessages([welcome]);
  }, [chatStorageKey, autoVoiceKey]);

  // Persist per-user chat history
  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem(chatStorageKey, JSON.stringify(messages.slice(-30)));
      } catch {
        // Ignore quota exceeded
      }
    }
  }, [messages, chatStorageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isLoading]);

  const toggleAutoVoice = () => {
    const next = !autoVoice;
    setAutoVoice(next);
    localStorage.setItem(autoVoiceKey, String(next));
    if (!next) stopSpeech();
  };

  const triggerRandomSuggestion = useCallback(
    async (options?: { showFloatingToast?: boolean; speakResult?: boolean }) => {
      try {
        const data = await getRandomAssistantSuggestion({
          userContext: buildUserContextPayload(),
          catalogProducts: buildCatalogPayload(),
          excludeProductIds: lastShownProductIdsRef.current.slice(-6),
        });

        if (data.suggestedProducts?.length) {
          lastShownProductIdsRef.current.push(...data.suggestedProducts.map((p) => p.id));
        }

        const msg: BotMessage = {
          id: `tip_${Date.now()}`,
          role: 'assistant',
          text: data.reply,
          timestamp: new Date().toISOString(),
          suggestedProducts: data.suggestedProducts,
          quickAction: data.quickAction,
          isProactiveTip: true,
        };

        setMessages((prev) => [...prev, msg]);
        if (options?.showFloatingToast && !isOpen) {
          setFloatingTip(msg);
          setHasUnreadTip(true);
        }
        if (options?.speakResult && autoVoice) {
          speakMessage(msg.id, msg.text);
        }
      } catch {
        // Silent failure on proactive tip
      }
    },
    [buildUserContextPayload, buildCatalogPayload, isOpen, autoVoice, speakMessage]
  );

  // Trigger a fresh tailored proactive suggestion whenever the user completes a new skin analysis
  useEffect(() => {
    if (
      recentAnalysis?.analyzedAt &&
      recentAnalysis.analyzedAt !== lastAnalysisStampRef.current &&
      recentAnalysis.skinTone !== 'Unknown'
    ) {
      lastAnalysisStampRef.current = recentAnalysis.analyzedAt;
      const t = setTimeout(() => {
        triggerRandomSuggestion({ showFloatingToast: true, speakResult: false });
      }, 1500);
      return () => clearTimeout(t);
    }
  }, [recentAnalysis?.analyzedAt, recentAnalysis?.skinTone, triggerRandomSuggestion]);

  // Occasional proactive beauty tip once per browser session shortly after login
  useEffect(() => {
    const sessionTipKey = `makeupmatch_session_tip_${userSlug}`;
    if (sessionStorage.getItem(sessionTipKey)) return;

    const timer = setTimeout(() => {
      sessionStorage.setItem(sessionTipKey, 'shown');
      triggerRandomSuggestion({ showFloatingToast: true, speakResult: false });
    }, 9000);

    return () => clearTimeout(timer);
  }, [userSlug, triggerRandomSuggestion]);

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText !== undefined ? overrideText : inputText).trim();
    if (!text || isLoading) return;

    const userMsg: BotMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg].slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined) setInputText('');
    setIsLoading(true);
    setFloatingTip(null);
    setHasUnreadTip(false);

    try {
      const response = await chatWithAssistant({
        message: text,
        history: nextHistory,
        userContext: buildUserContextPayload(),
        catalogProducts: buildCatalogPayload(),
      });

      const assistantMsg: BotMessage = {
        id: `bot_${Date.now()}`,
        role: 'assistant',
        text: response.reply,
        timestamp: new Date().toISOString(),
        suggestedProducts: response.suggestedProducts,
        quickAction: response.quickAction,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (autoVoice) {
        speakMessage(assistantMsg.id, assistantMsg.text);
      }
    } catch {
      const errMsg: BotMessage = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        text: "I'm having a quick connection hiccup. Please ask me again in a moment!",
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript;
        if (transcript) {
          handleSendMessage(transcript);
        }
      };
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const hasMicSupport =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const quickPrompts = [
    `Best shade for ${effectiveSkinTone} ${effectiveUndertone}?`,
    'Show my personalized recommendations',
    'How does live face scan work?',
    'Top rated foundation price?',
  ];

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col items-start gap-2.5 max-w-[calc(100vw-2rem)]">
      {/* Proactive Floating Bubble when chat is minimized */}
      {!isOpen && floatingTip && (
        <div className="bg-white/95 backdrop-blur-md border border-[#FFE5D9] rounded-2xl shadow-xl p-3.5 max-w-xs sm:max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A8585D]">
              <Sparkles className="w-3.5 h-3.5 text-[#E5989B]" />
              <span>Aria • Tip for {effectiveSkinTone} {effectiveUndertone}</span>
            </div>
            <button
              onClick={() => setFloatingTip(null)}
              className="text-stone-400 hover:text-stone-700 cursor-pointer"
              aria-label="Dismiss tip"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-stone-700 leading-relaxed line-clamp-3">{floatingTip.text}</p>
          <div className="flex items-center gap-2 mt-2.5">
            <button
              onClick={() => speakMessage(floatingTip.id, floatingTip.text)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFE5D9]/50 hover:bg-[#FFE5D9] text-[#A8585D] text-[11px] font-semibold cursor-pointer transition-colors"
            >
              {speakingMessageId === floatingTip.id ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop Voice</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3 h-3" />
                  <span>Listen</span>
                </>
              )}
            </button>
            <button
              onClick={() => {
                setFloatingTip(null);
                setHasUnreadTip(false);
                setIsOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white text-[11px] font-semibold cursor-pointer"
            >
              <span>Open Assistant</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* Expanded Assistant Chat Window */}
      {isOpen && (
        <div className="w-[92vw] sm:w-[390px] h-[520px] max-h-[78vh] bg-[#FDF9F7] border border-[#FFE5D9] rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#241B1D] via-[#342327] to-[#241B1D] text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#E5989B] to-[#FFB4A2] flex items-center justify-center shadow-sm shrink-0 relative">
                <Sparkles className="w-4 h-4 text-white" />
                {speakingMessageId && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#241B1D] animate-pulse" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-serif-display font-bold tracking-tight flex items-center gap-1.5">
                  <span>Aria AI Advisor</span>
                  <span className="text-[9px] font-sans uppercase tracking-wider bg-white/15 text-[#FFE5D9] px-1.5 py-0.5 rounded-full">
                    Voice
                  </span>
                </div>
                <div className="text-[10px] text-[#FFE5D9]/80 truncate">
                  {user.name || 'Member'} • {effectiveSkinTone} / {effectiveUndertone}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={toggleAutoVoice}
                title={autoVoice ? 'Auto Female Voice ON (click to mute)' : 'Auto Female Voice OFF (click to enable)'}
                className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1 ${
                  autoVoice
                    ? 'bg-[#E5989B]/25 text-[#FFE5D9] hover:bg-[#E5989B]/40'
                    : 'bg-white/10 text-stone-300 hover:bg-white/20'
                }`}
              >
                {autoVoice ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="text-[10px] font-semibold">{autoVoice ? 'ON' : 'OFF'}</span>
              </button>

              <button
                onClick={() => triggerRandomSuggestion({ speakResult: true })}
                title="Get a random product suggestion for your skin tone"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FFB4A2] transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  stopSpeech();
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg text-[#FFE5D9]/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close Aria assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Prompt Bar */}
          <div className="px-3 py-2 bg-white border-b border-[#FFE5D9] flex items-center gap-1.5 overflow-x-auto shrink-0">
            <button
              onClick={() => triggerRandomSuggestion({ speakResult: true })}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAD2E1]/50 hover:bg-[#FAD2E1] text-[#A8585D] text-[10px] font-bold cursor-pointer transition-colors"
            >
              <Wand2 className="w-3 h-3" />
              <span>Random Pick</span>
            </button>
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                onClick={() => handleSendMessage(prompt)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#FDF9F7] hover:bg-[#FFE5D9]/50 border border-[#FFE5D9] text-stone-700 text-[10px] font-medium cursor-pointer transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSpeaking = speakingMessageId === msg.id;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      isUser
                        ? 'bg-gradient-to-r from-[#C97A7E] to-[#A8585D] text-white rounded-br-xs'
                        : 'bg-white border border-[#FFE5D9] text-stone-800 rounded-bl-xs'
                    }`}
                  >
                    {msg.isProactiveTip && (
                      <div className="text-[9px] font-bold uppercase tracking-wider text-[#A8585D] mb-1 flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Curated For {effectiveSkinTone} {effectiveUndertone}</span>
                      </div>
                    )}

                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {/* Voice Playback Control on Assistant Messages */}
                    {!isUser && (
                      <div className="flex flex-wrap items-center gap-2 mt-2 pt-1.5 border-t border-[#FFE5D9]/60">
                        <button
                          onClick={() => speakMessage(msg.id, msg.text)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer transition-colors ${
                            isSpeaking
                              ? 'bg-[#A8585D] text-white'
                              : 'bg-[#FFE5D9]/50 text-[#A8585D] hover:bg-[#FFE5D9]'
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <Square className="w-2.5 h-2.5 fill-current" />
                              <span>Speaking... Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-2.5 h-2.5" />
                              <span>Play Voice</span>
                            </>
                          )}
                        </button>

                        {msg.quickAction && (
                          <button
                            onClick={() => onNavigate(msg.quickAction!.page)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-800 text-[10px] font-semibold cursor-pointer transition-colors"
                          >
                            <span>{msg.quickAction.label}</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Clickable Product Suggestion Cards */}
                  {!isUser && msg.suggestedProducts && msg.suggestedProducts.length > 0 && (
                    <div className="mt-2 space-y-1.5 w-[88%]">
                      {msg.suggestedProducts.map((prod) => (
                        <div
                          key={`${msg.id}_${prod.id}`}
                          className="bg-white border border-[#FFE5D9] hover:border-[#E5989B] rounded-xl p-2 flex items-center justify-between gap-2 shadow-2xs transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-7 h-7 rounded-lg border border-[#FFE5D9] shrink-0 flex items-center justify-center overflow-hidden bg-[#FDF9F7]"
                              style={prod.shadeHex ? { backgroundColor: prod.shadeHex } : undefined}
                            >
                              {!prod.shadeHex && prod.imageUrl && (
                                <img
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-stone-900 truncate">
                                {prod.name}
                              </div>
                              <div className="text-[10px] text-stone-500 truncate flex items-center gap-1.5">
                                <span>{prod.brand}</span>
                                <span>•</span>
                                <span className="font-semibold text-[#A8585D]">
                                  {prod.currency}
                                  {prod.price}
                                </span>
                                {prod.rating > 0 && (
                                  <span className="inline-flex items-center gap-0.5 text-amber-600">
                                    <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                    {prod.rating}
                                  </span>
                                )}
                              </div>
                              <div className="text-[9px] text-stone-400 truncate">
                                Shade: {prod.shade} • {prod.availability}
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              onSelectProduct(prod.id);
                              setIsOpen(false);
                            }}
                            className="shrink-0 px-2.5 py-1 rounded-lg bg-[#FFE5D9]/60 hover:bg-[#E5989B] hover:text-white text-[#A8585D] text-[10px] font-bold cursor-pointer transition-colors"
                          >
                            View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-[#FFE5D9] rounded-2xl rounded-bl-xs px-3.5 py-2.5 text-xs text-stone-500 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5989B] animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C97A7E] animate-bounce [animation-delay:0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FFB4A2] animate-bounce [animation-delay:0.3s]" />
                  <span className="text-[11px]">Aria is checking matches...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-2.5 bg-white border-t border-[#FFE5D9] flex items-center gap-1.5 shrink-0"
          >
            {hasMicSupport && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                title={isListening ? 'Listening... tap to stop' : 'Speak your question'}
                className={`p-2 rounded-xl transition-colors cursor-pointer shrink-0 ${
                  isListening
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-[#FDF9F7] text-[#A8585D] hover:bg-[#FFE5D9]/60 border border-[#FFE5D9]'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask about shades, prices, reviews..."
              className="flex-1 text-xs bg-[#FDF9F7] border border-[#FFE5D9] focus:border-[#E5989B] focus:outline-hidden rounded-xl px-3 py-2 text-stone-900 placeholder:text-stone-400"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isLoading}
              className="p-2 rounded-xl bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:opacity-95 disabled:opacity-40 text-white cursor-pointer transition-all shrink-0 shadow-xs"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        onClick={() => {
          setIsOpen((prev) => !prev);
          setFloatingTip(null);
          setHasUnreadTip(false);
        }}
        className="group relative inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-[#241B1D] via-[#3A282C] to-[#241B1D] text-white border border-[#FFE5D9]/30 shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all cursor-pointer"
        aria-label="Open AI Beauty Assistant Aria"
      >
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#E5989B] to-[#FFB4A2] flex items-center justify-center shrink-0">
          <MessageCircleHeart className="w-4 h-4 text-white" />
        </div>
        <div className="text-left pr-1">
          <div className="text-xs font-bold leading-tight flex items-center gap-1.5">
            <span>Ask Aria AI</span>
            {speakingMessageId && (
              <Volume2 className="w-3 h-3 text-[#FFB4A2] animate-pulse" />
            )}
          </div>
          <div className="text-[10px] text-[#FFE5D9]/80 leading-tight hidden sm:block">
            {effectiveSkinTone} • {effectiveUndertone} Voice Bot
          </div>
        </div>

        {hasUnreadTip && !isOpen && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#E5989B] border-2 border-white animate-pulse" />
        )}
      </button>
    </div>
  );
};
