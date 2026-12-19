
import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Sparkles,
  X,
  Minus,
  Languages,
  RotateCcw,
  Square,
} from 'lucide-react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  startVoiceRecognition,
  stopSpeaking,
} from '../../utils/voiceEngine';
import { formatTime } from '../../utils/formatters';
import AssistantVisualCard from './AssistantVisualCard';

const PROMPT_CHIPS = {
  en: [
    'How are my sales, profit, and expenses today?',
    'Compare Google Pay vs Paytm today',
    'What business problems were detected today?',
    'What stock should I prepare for the upcoming festival?',
  ],
  kn: [
    'ಇಂದು ನನ್ನ ಮಾರಾಟ, ಲಾಭ ಮತ್ತು ಖರ್ಚು ಹೇಗಿದೆ?',
    'Google Pay ಮತ್ತು Paytm ಎಷ್ಟು ಬಂದಿದೆ?',
    'ಇಂದು ವ್ಯಾಪಾರದಲ್ಲಿ ಏನು ಸಮಸ್ಯೆಗಳಿವೆ?',
    'ಮುಂಬರುವ ಹಬ್ಬಕ್ಕೆ ಯಾವ ಸ್ಟಾಕ್ ಸಿದ್ಧಪಡಿಸಬೇಕು?',
  ],
};

function FormattedText({ text }) {
  const lines = String(text || '').split('\n');

  const renderInline = (line) =>
    line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((tok, i) => {
      if (tok.startsWith('**') && tok.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-[#202124]">
            {tok.slice(2, -2)}
          </strong>
        );
      }

      if (tok.startsWith('*') && tok.endsWith('*')) {
        return (
          <em key={i} className="italic text-[#1A73E8]">
            {tok.slice(1, -1)}
          </em>
        );
      }

      return <React.Fragment key={i}>{tok}</React.Fragment>;
    });

  return (
    <div className="space-y-1">
      {lines.map((line, i) =>
        line.trim() ? (
          <p key={i} className="leading-relaxed">
            {renderInline(line)}
          </p>
        ) : (
          <div key={i} className="h-1" />
        )
      )}
    </div>
  );
}

/**
 * TradeCompanion AI Voice & Chat Assistant
 * - Automatically speaks greeting after merchant login
 * - Supports English and Kannada voice input
 * - Supports English, Kannada and mixed-language queries
 * - Supports automatic AI voice output
 */
export default function VoiceAssistantPopup({
  merchant,
  selectedDate,
  isOpen,
  onOpen,
  onClose,
  autoGreetTrigger,
}) {
  const { uiLang, setUiLang, state, setPreferredLanguage } = useApp();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [interimVoice, setInterimVoice] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceError, setVoiceError] = useState('');
  const [followups, setFollowups] = useState([]);

  const recognitionRef = useRef(null);
  const greetedForRef = useRef('');
  const bottomRef = useRef(null);

  const activeLang = uiLang === 'kn' ? 'kn' : 'en';

  const getSpokenGreeting = () => {
    const name = merchant?.businessName || 'Merchant';

    if (activeLang === 'kn') {
      return `ನಮಸ್ಕಾರ ${name}! ನಾನು ನಿಮ್ಮ TradeCompanion AI ಧ್ವನಿ ಸಹಾಯಕ. ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?`;
    }

    return `Hello ${name}! I am your TradeCompanion AI Assistant. How can I help you today? What are you looking for?`;
  };

  // Load persisted chat history.
  useEffect(() => {
    if (!merchant?.id) return;

    let cancelled = false;

    api
      .getChatHistory(merchant.id, activeLang)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages || []);
      })
      .catch(() => {
        if (!cancelled) {
          setMessages([
            {
              id: 'welcome-local',
              role: 'assistant',
              text: getSpokenGreeting(),
              language: activeLang,
              mode: 'welcome',
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchant?.id, activeLang, state.dataVersion]);

  // Automatically speak greeting after login.
  useEffect(() => {
    if (!isOpen || !merchant?.id) return;

    const greetKey = `${merchant.id}::${autoGreetTrigger}::${activeLang}`;

    if (greetedForRef.current === greetKey) return;

    greetedForRef.current = greetKey;

    if (autoSpeak && isSpeechSynthesisSupported()) {
      const greeting = getSpokenGreeting();

      speakText(greeting, {
        lang: activeLang,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, merchant?.id, autoGreetTrigger, activeLang]);

  // Stop voice when popup closes.
  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      recognitionRef.current?.abort?.();
      setIsListening(false);
      setIsSpeaking(false);
    }
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, interimVoice]);

  const sendQuestion = async (questionText) => {
    const q = String(questionText || '').trim();

    if (!q || loading || !merchant?.id) return;

    if (isListening) {
      recognitionRef.current?.abort?.();
      setIsListening(false);
    }

    stopSpeaking();
    setVoiceError('');

    const optimistic = {
      id: `u-opt-${Date.now()}`,
      role: 'user',
      text: q,
      language: activeLang,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    setInterimVoice('');
    setLoading(true);

    try {
      const res = await api.askMerchant(merchant.id, {
        question: q,
        date: selectedDate,
        language: activeLang,
      });

      const assistantMsg = res.assistantMessage || {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.text,
        language: res.detectedLanguage,
        mode: res.mode,
        visual: res.visual || null,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimistic.id),
        res.userMessage || optimistic,
        assistantMsg,
      ]);

      if (Array.isArray(res.suggestedFollowups)) {
        setFollowups(res.suggestedFollowups);
      }

      if (autoSpeak && isSpeechSynthesisSupported()) {
        const replyLang = res.detectedLanguage === 'kn' ? 'kn' : 'en';

        speakText(assistantMsg.text, {
          lang: replyLang,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Could not reach Python AI backend: ${err.message}`,
          mode: 'error',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleMic = () => {
    setVoiceError('');

    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    stopSpeaking();
    setIsSpeaking(false);
    setInterimVoice('');
    setMicReady(false);

    const rec = startVoiceRecognition({
      lang: activeLang,

      onReady: () => setMicReady(true),

      onInterim: (txt) => {
        setInterimVoice(txt);
        setInput(txt);
      },

      onResult: (finalTxt) => {
        setInterimVoice('');
        setInput(finalTxt);
      },

      onError: (msg) => {
        setVoiceError(msg);
        setIsListening(false);
        setMicReady(false);
      },

      onEnd: () => {
        setIsListening(false);
        setMicReady(false);
        setInterimVoice('');
      },
    });

    if (rec) {
      recognitionRef.current = rec;
      setIsListening(true);
    }
  };

  const handleReplayGreeting = () => {
    speakText(getSpokenGreeting(), {
      lang: activeLang,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const handleClearChat = async () => {
    if (!merchant?.id) return;

    stopSpeaking();

    try {
      const res = await api.clearChatHistory(merchant.id, activeLang);
      setMessages(res.messages || []);
      setFollowups([]);
    } catch {
      // Ignore clear history errors.
    }
  };

  if (!merchant) return null;

  const chips = followups.length > 0 ? followups : PROMPT_CHIPS[activeLang];

  // Minimized floating voice assistant launcher.
  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <button
          type="button"
          onClick={onOpen}
          className="group flex items-center gap-3 pl-3.5 pr-5 py-3 rounded-full bg-white hover:bg-[#F8FAFD] text-[#202124] shadow-lg border border-[#DCE3ED] transition active:scale-95"
        >
          <span className="w-9 h-9 rounded-full bg-[#1A73E8] flex items-center justify-center shadow-sm">
            <Mic className="w-4 h-4 text-white" />
          </span>

          <div className="text-left leading-tight">
            <p className="text-xs font-bold text-[#202124]">
              {uiLang === 'kn' ? 'AI ಧ್ವನಿ ಸಹಾಯಕ' : 'AI Voice Assistant'}
            </p>

            <p className="text-[10px] text-[#687385]">
              {uiLang === 'kn' ? 'ಮಾತನಾಡಿ ಅಥವಾ ಕೇಳಿ' : 'Speak or type (EN · ಕನ್ನಡ)'}
            </p>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:justify-end p-0 sm:p-6">

      {/* Main Voice Assistant Popup */}
      <div className="w-full sm:w-[460px] md:w-[500px] h-[88vh] sm:h-[680px] max-h-[92vh] bg-white border border-[#E1E7EF] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-4 py-3.5 bg-white border-b border-[#E1E7EF] space-y-2.5">

          <div className="flex items-center justify-between gap-2">

            <div className="flex items-center gap-2.5 min-w-0">

              <div
                className={`w-10 h-10 rounded-2xl bg-[#1A73E8] flex items-center justify-center shadow-sm shrink-0 ${
                  isSpeaking || isListening
                    ? 'ring-4 ring-blue-100 animate-pulse'
                    : ''
                }`}
              >
                {isListening ? (
                  <Mic className="w-5 h-5 text-white" />
                ) : (
                  <Sparkles className="w-5 h-5 text-white" />
                )}
              </div>

              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#202124] font-display truncate">
                  {uiLang === 'kn'
                    ? 'TradeCompanion AI ಧ್ವನಿ ಸಹಾಯಕ'
                    : 'TradeCompanion AI Voice Assistant'}
                </h3>

                <p className="text-[11px] text-[#1A73E8] truncate">
                  {isListening
                    ? uiLang === 'kn'
                      ? 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ... ಈಗ ಮಾತನಾಡಿ'
                      : 'Listening... speak now'
                    : isSpeaking
                      ? uiLang === 'kn'
                        ? 'ಮಾತನಾಡುತ್ತಿದೆ...'
                        : 'Speaking...'
                      : `${merchant.businessName} · TradeCompanion AI`}
                </p>
              </div>
            </div>

            {/* Header Actions */}
            <div className="flex items-center gap-1 shrink-0">

              <button
                type="button"
                onClick={() => {
                  const next = !autoSpeak;
                  setAutoSpeak(next);
                  if (!next) {
                    stopSpeaking();
                    setIsSpeaking(false);
                  }
                }}
                title={autoSpeak ? 'Mute AI voice' : 'Unmute AI voice'}
                className={`p-2 rounded-full border transition ${
                  autoSpeak
                    ? 'bg-[#E8F0FE] border-[#C9DCF8] text-[#1A73E8]'
                    : 'bg-[#F8FAFD] border-[#E1E7EF] text-[#687385]'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClearChat}
                title="Reset conversation"
                className="p-2 rounded-full bg-[#F8FAFD] hover:bg-[#E8F0FE] border border-[#E1E7EF] text-[#687385] hover:text-[#1A73E8] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onClose}
                title="Minimize"
                className="p-2 rounded-full bg-[#F8FAFD] hover:bg-[#E8F0FE] border border-[#E1E7EF] text-[#687385] hover:text-[#1A73E8] transition"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                title="Close popup"
                className="p-2 rounded-full bg-[#F8FAFD] hover:bg-rose-50 border border-[#E1E7EF] text-[#687385] hover:text-rose-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Language Selector */}
          <div className="flex items-center justify-between gap-2">

            <div className="flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-[#1A73E8] shrink-0" />

              {[
                { id: 'en', label: 'English' },
                { id: 'kn', label: 'ಕನ್ನಡ' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setUiLang(opt.id);
                    setPreferredLanguage(opt.id);
                    setFollowups([]);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap transition ${
                    activeLang === opt.id
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : 'bg-[#F8FAFD] border-[#E1E7EF] text-[#687385] hover:bg-[#E8F0FE] hover:text-[#1A73E8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {isSpeaking ? (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-semibold shrink-0"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReplayGreeting}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E8F0FE] hover:bg-[#DCE9FC] text-[10px] font-semibold text-[#1A73E8] shrink-0 transition"
              >
                <Volume2 className="w-3 h-3" />
                {uiLang === 'kn' ? 'ಧ್ವನಿ ಕೇಳಿ' : 'Speak'}
              </button>
            )}
          </div>
        </div>

        {/* Greeting Banner */}
        <div className="px-4 py-3 bg-[#E8F0FE] border-b border-[#DCE6F5]">
          <p className="text-xs font-bold text-[#202124] leading-snug">
            {uiLang === 'kn'
              ? `ನಮಸ್ಕಾರ ${merchant.businessName}! ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?`
              : `Hello ${merchant.businessName}! How can I help you today? What are you looking for?`}
          </p>

          <p className="text-[11px] text-[#687385] mt-0.5">
            {activeLang === 'kn'
              ? 'ಮೈಕ್ ಒತ್ತಿ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಪ್ರಶ್ನೆ ಟೈಪ್ ಮಾಡಿ.'
              : 'Tap the mic to speak or type your question in English.'}
          </p>
        </div>

        {/* Chat Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F3F6FC]">

          {messages.map((msg) => {
            const isUser = msg.role === 'user';

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-xs ${
                    isUser
                      ? 'max-w-[85%] bg-[#1A73E8] text-white rounded-br-sm shadow-sm'
                      : 'w-full max-w-[95%] bg-white border border-[#E1E7EF] text-[#374151] rounded-bl-sm shadow-sm'
                  }`}
                >
                  {!isUser && msg.visual && (
                    <AssistantVisualCard
                      visual={msg.visual}
                      lang={msg.language || activeLang}
                    />
                  )}

                  <FormattedText text={msg.text} />

                  {!isUser && (
                    <div className="mt-2 pt-1.5 border-t border-[#E9EDF3] flex items-center justify-between gap-2 text-[10px] text-[#687385]">
                      <span>
                        {msg.mode === 'gemini-api'
                          ? 'Gemini Backend'
                          : 'TradeCompanion AI'}
                      </span>

                      {isSpeechSynthesisSupported() && (
                        <button
                          type="button"
                          onClick={() =>
                            speakText(msg.text, {
                              lang:
                                msg.language === 'kn' || uiLang === 'kn'
                                  ? 'kn'
                                  : 'en',
                              onStart: () => setIsSpeaking(true),
                              onEnd: () => setIsSpeaking(false),
                            })
                          }
                          className="inline-flex items-center gap-1 text-[#1A73E8] hover:text-[#0D47A1] transition"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>
                            {uiLang === 'kn' ? 'ಕೇಳಿ' : 'Listen'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {msg.timestamp && (
                  <span className="text-[9.5px] text-[#8A94A3] mt-0.5 px-1">
                    {formatTime(msg.timestamp)}
                  </span>
                )}
              </div>
            );
          })}

          {/* Interim Voice Recognition Text */}
          {interimVoice && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl px-3.5 py-2 text-xs bg-[#E8F0FE] border border-[#C9DCF8] text-[#1A73E8] italic">
                🎙️ {interimVoice}...
              </div>
            </div>
          )}

          {/* AI Typing Indicator */}
          {loading && (
            <div className="flex items-start">
              <div className="rounded-2xl bg-white border border-[#E1E7EF] px-3.5 py-2.5 flex items-center gap-2.5 shadow-sm">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1A73E8] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1A73E8] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#1A73E8] animate-bounce" />
                </div>

                <span className="text-[11px] text-[#687385]">
                  {uiLang === 'kn'
                    ? 'ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...'
                    : 'Analyzing your data...'}
                </span>
              </div>
            </div>
          )}

          {/* Voice Error */}
          {voiceError && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {voiceError}
            </p>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Suggested Questions */}
        <div className="px-3.5 py-2 bg-white border-t border-[#E1E7EF] flex gap-1.5 overflow-x-auto">
          {chips.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => sendQuestion(prompt)}
              className="px-3 py-1.5 rounded-full bg-[#F8FAFD] hover:bg-[#E8F0FE] border border-[#E1E7EF] hover:border-[#B8D1F5] text-[11px] text-[#374151] whitespace-nowrap transition disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Live Listening Status */}
        {isListening && (
          <div className="px-4 py-2 bg-rose-50 border-t border-rose-200 flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-2 text-rose-700 font-medium truncate">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />

              <span className="truncate">
                {interimVoice
                  ? `“${interimVoice}”`
                  : !micReady
                    ? activeLang === 'kn'
                      ? 'ಮೈಕ್ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ...'
                      : 'Starting microphone...'
                    : activeLang === 'kn'
                      ? 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ... ಈಗ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ'
                      : 'Listening — speak now (press Send when ready)'}
              </span>
            </span>

            <button
              type="button"
              onClick={toggleMic}
              className="px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shrink-0"
            >
              {activeLang === 'kn' ? 'ಮೈಕ್ ನಿಲ್ಲಿಸಿ' : 'Stop Mic'}
            </button>
          </div>
        )}

        {/* Bottom Voice + Text Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-3 bg-white border-t border-[#E1E7EF] flex items-center gap-2"
        >
          {isSpeechRecognitionSupported() && (
            <button
              type="button"
              onClick={toggleMic}
              title={isListening ? 'Stop listening' : 'Tap to speak'}
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition ${
                isListening
                  ? 'bg-rose-600 text-white ring-4 ring-rose-100 animate-pulse'
                  : 'bg-[#E8F0FE] hover:bg-[#DCE9FC] border border-[#C9DCF8] text-[#1A73E8]'
              }`}
              aria-label="Voice microphone"
            >
              {isListening ? (
                <MicOff className="w-5 h-5" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              activeLang === 'kn'
                ? 'ಮಾತನಾಡಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...'
                : 'Speak or type your question in English...'
            }
            className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-[#F8FAFD] border border-[#DCE3ED] text-xs text-[#202124] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/10"
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition"
            aria-label="Send"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
