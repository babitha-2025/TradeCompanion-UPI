
import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Sparkles,
  Languages,
  RotateCcw,
  AlertTriangle,
  Calendar,
  BarChart3,
  Bot,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../utils/api';
import { useApp } from '../../context/AppContext';
import { formatINR, formatShortDate, formatTime } from '../../utils/formatters';
import AssistantVisualCard from './AssistantVisualCard';

const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'kn', label: 'ಕನ್ನಡ' },
];

const SUGGESTED_BY_LANG = {
  en: [
    'Analyze my sales, revenue, profit, and expenses today',
    'How much did I receive via Google Pay vs Paytm today?',
    'What business problems were detected today and how do I fix them?',
    'What stock should I prepare for the upcoming Indian festival?',
    'Compare today against my 14-day trend and full dataset totals',
  ],
  kn: [
    'ಇಂದು ನನ್ನ ಮಾರಾಟ, ಲಾಭ ಮತ್ತು ಖರ್ಚು ಎಷ್ಟಾಗಿದೆ?',
    'Google Pay ಮತ್ತು Paytm ಮೂಲಕ ಎಷ್ಟು ಹಣ ಬಂದಿದೆ?',
    'ಇಂದು ವ್ಯಾಪಾರದಲ್ಲಿ ಏನು ಸಮಸ್ಯೆಗಳಿವೆ ಮತ್ತು ಪರಿಹಾರ ಏನು?',
    'ಮುಂಬರುವ ಹಬ್ಬಕ್ಕೆ ಯಾವ ಸ್ಟಾಕ್ ಸಿದ್ಧಪಡಿಸಬೇಕು?',
    'ನನ್ನ ಪ್ರಮುಖ ಗ್ರಾಹಕರು ಮತ್ತು ನಗದು ಹರಿವು ತೋರಿಸಿ',
  ],
};

/**
 * Lightweight inline Markdown renderer
 * Supports bold, italic and line breaks.
 */
function FormattedMessage({ text }) {
  const lines = String(text || '').split('\n');

  const renderInline = (line) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);

    return tokens.map((tok, i) => {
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
  };

  return (
    <div className="space-y-1.5">
      {lines.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-1" />;

        return (
          <p key={idx} className="leading-relaxed">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}

export default function AskBusinessChat({
  merchant,
  selectedDate,
  availableDates = [],
  onSelectDate,
  dailyMetrics,
  anomalies = [],
  onNavigateTab,
}) {
  const { state, uiLang, setUiLang, t } = useApp();

  const language = uiLang === 'kn' ? 'kn' : 'en';
  const setLanguage = setUiLang;

  const [messages, setMessages] = useState([]);
  const [followups, setFollowups] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const bottomRef = useRef(null);

  // Load persisted SQLite chat history
  useEffect(() => {
    if (!merchant?.id) return;

    let cancelled = false;

    setLoadingHistory(true);
    setFollowups([]);

    api
      .getChatHistory(merchant.id, language)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages || []);
      })
      .catch(() => {
        if (!cancelled) {
          setMessages([
            {
              id: 'welcome-fallback',
              role: 'assistant',
              text: `Welcome, **${merchant.businessName}**!\n\n**English:** How can I help you today? What are you looking for?\n**ಕನ್ನಡ:** ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?`,
              mode: 'welcome',
              language: 'bilingual',
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [merchant?.id, merchant?.businessName, language, state.dataVersion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendQuestion = async (questionText) => {
    const q = String(questionText || '').trim();

    if (!q || loading || !merchant?.id) return;

    const optimisticUser = {
      id: `temp-${Date.now()}`,
      role: 'user',
      text: q,
      language,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticUser]);
    setInput('');
    setLoading(true);

    try {
      const result = await api.askMerchant(merchant.id, {
        question: q,
        date: selectedDate,
        language,
      });

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        result.userMessage || optimisticUser,
        result.assistantMessage || {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.text,
          language: result.detectedLanguage,
          mode: result.mode,
          visual: result.visual || null,
          timestamp: new Date().toISOString(),
        },
      ]);

      if (
        Array.isArray(result.suggestedFollowups) &&
        result.suggestedFollowups.length > 0
      ) {
        setFollowups(result.suggestedFollowups);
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

  const handleClearChat = async () => {
    if (!merchant?.id || loading) return;

    try {
      const res = await api.clearChatHistory(merchant.id, language);
      setMessages(res.messages || []);
      setFollowups([]);
    } catch {
      // Ignore clear history errors.
    }
  };

  const activeSuggestions =
    followups.length > 0
      ? followups
      : SUGGESTED_BY_LANG[language] || SUGGESTED_BY_LANG.en;

  const langTagLabel = (code) =>
    code === 'kn' ? 'ಕನ್ನಡ' : 'English';

  return (
    <div className="space-y-5">

      {/* Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#E8F0FE] via-white to-[#F3F6FC] border border-[#DCE6F5] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3.5 min-w-0">

          <div className="w-11 h-11 rounded-2xl bg-[#1A73E8] flex items-center justify-center shadow-md shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>

          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1A73E8]">
              {uiLang === 'kn'
                ? `ಸ್ವಾಗತ, ${merchant?.businessName}`
                : `Welcome, ${merchant?.businessName}`}
            </p>

            <h2 className="text-base sm:text-lg font-bold text-[#202124] font-display leading-snug">
              {uiLang === 'kn'
                ? 'ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?'
                : 'How can I help you today? What are you looking for?'}
            </h2>

            <p className="text-xs text-[#687385]">
              {uiLang === 'kn'
                ? 'How can I help you today? What are you looking for? (ಕನ್ನಡ ಮತ್ತು English)'
                : 'ನಾನು ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನೀವು ಏನನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ? (English & ಕನ್ನಡ)'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

        {/* LEFT: Chat Workspace */}
        <div className="lg:col-span-8 rounded-3xl bg-white border border-[#E1E7EF] overflow-hidden flex flex-col h-[640px] shadow-sm">

          {/* Chat Header */}
          <div className="px-5 py-4 bg-white border-b border-[#E1E7EF] space-y-3">

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">

                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#1A73E8] to-[#0D47A1] flex items-center justify-center shadow-sm shrink-0">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>

                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[#202124] font-display truncate">
                    {t('aiTitle')}
                  </h2>

                  <p className="text-[11px] text-[#687385] truncate">
                    {t('aiSub')} · {merchant?.businessName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Start fresh conversation"
                  className="p-2 rounded-full bg-[#F3F6FC] hover:bg-[#E8F0FE] border border-[#E1E7EF] text-[#687385] hover:text-[#1A73E8] transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Language Selector */}
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-[#687385] shrink-0">
                <Languages className="w-3.5 h-3.5 text-[#1A73E8]" />
                {t('chatModeLabel')}
              </span>

              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLanguage(opt.id);
                    setFollowups([]);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition ${
                    language === opt.id
                      ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                      : 'bg-[#F8FAFD] border-[#E1E7EF] text-[#687385] hover:bg-[#E8F0FE] hover:text-[#1A73E8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#F3F6FC]">

            {loadingHistory ? (
              <div className="py-12 text-center text-xs text-[#687385]">
                Loading your conversation history...
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-xs sm:text-[13px] ${
                        isUser
                          ? 'max-w-[85%] sm:max-w-[78%] bg-[#1A73E8] text-white rounded-br-sm shadow-sm'
                          : 'w-full max-w-[94%] sm:max-w-[88%] bg-white border border-[#E1E7EF] text-[#374151] rounded-bl-sm shadow-sm'
                      }`}
                    >
                      {!isUser && msg.visual && (
                        <AssistantVisualCard
                          visual={msg.visual}
                          lang={msg.language || language}
                        />
                      )}

                      <FormattedMessage text={msg.text} />

                      {!isUser && msg.mode && msg.mode !== 'welcome' && (
                        <div className="mt-2.5 pt-2 border-t border-[#E9EDF3] flex items-center justify-between gap-3 text-[10px] text-[#687385]">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                msg.mode === 'gemini-api'
                                  ? 'bg-emerald-500'
                                  : 'bg-[#1A73E8]'
                              }`}
                            />

                            {msg.mode === 'gemini-api'
                              ? 'Gemini 2.5 Flash (Backend)'
                              : 'Python Bilingual SQLite AI'}
                          </span>

                          <span className="px-1.5 py-0.5 rounded bg-[#F3F6FC] text-[#687385]">
                            {langTagLabel(msg.language)}
                          </span>
                        </div>
                      )}
                    </div>

                    {msg.timestamp && (
                      <span className="text-[10px] text-[#8A94A3] mt-1 px-1">
                        {formatTime(msg.timestamp)}
                      </span>
                    )}
                  </div>
                );
              })
            )}

            {/* Typing Indicator */}
            {loading && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-white border border-[#E1E7EF] px-4 py-3 flex items-center gap-3 shadow-sm">

                  <div className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#1A73E8] animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 rounded-full bg-[#1A73E8] animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-[#1A73E8] animate-bounce" />
                  </div>

                  <span className="text-xs text-[#687385]">
                    {language === 'kn'
                      ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರದ ಡೇಟಾ ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...'
                      : 'Analyzing your business data...'}
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Suggested Questions */}
          <div className="px-4 py-2.5 bg-white border-t border-[#E1E7EF] flex gap-2 overflow-x-auto">
            {activeSuggestions.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => sendQuestion(prompt)}
                className="px-3.5 py-1.5 rounded-full bg-[#F8FAFD] hover:bg-[#E8F0FE] border border-[#E1E7EF] hover:border-[#B8D1F5] text-[11.5px] text-[#374151] whitespace-nowrap transition disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3.5 bg-white border-t border-[#E1E7EF] flex items-center gap-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'kn'
                  ? 'ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ (ಉದಾ: ಇಂದು ಮಾರಾಟ ಹೇಗಿದೆ?)'
                  : 'Ask your question in English (e.g., "How are my sales today?")...'
              }
              className="flex-1 min-w-0 px-4 py-3 rounded-full bg-[#F8FAFD] border border-[#DCE3ED] text-xs sm:text-sm text-[#202124] placeholder:text-[#8A94A3] focus:outline-none focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/10"
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="w-11 h-11 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] disabled:opacity-40 text-white flex items-center justify-center shadow-sm transition shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* RIGHT: Business Context */}
        <aside className="lg:col-span-4 space-y-4">

          {/* Active Date Selector */}
          <div className="rounded-3xl bg-white border border-[#E1E7EF] p-4 space-y-3 shadow-sm">

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#202124]">
                <Calendar className="w-4 h-4 text-[#1A73E8]" />
                {t('activeDate')}
              </span>

              <span className="text-[11px] text-[#687385]">
                {availableDates.length} {t('daysInDb')}
              </span>
            </div>

            {availableDates.length > 0 && (
              <select
                value={selectedDate}
                onChange={(e) => onSelectDate?.(e.target.value)}
                className="w-full bg-[#F8FAFD] border border-[#DCE3ED] rounded-xl px-3 py-2 text-xs text-[#202124] focus:outline-none focus:border-[#1A73E8]"
              >
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {formatShortDate(d)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Live Data Context */}
          {dailyMetrics && (
            <div className="rounded-3xl bg-white border border-[#E1E7EF] p-4 space-y-3.5 shadow-sm">

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
                  {t('liveContext')} ({formatShortDate(selectedDate)})
                </h3>

                <p className="text-[11px] text-[#687385] mt-0.5">
                  {t('liveContextSub')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">

                <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3">
                  <p className="text-[10.5px] text-[#687385]">
                    {t('dayRevenue')}
                  </p>

                  <p className="text-base font-bold text-emerald-600 mt-0.5 font-display">
                    {formatINR(dailyMetrics.inflowTotal)}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3">
                  <p className="text-[10.5px] text-[#687385]">
                    {t('netProfit')}
                  </p>

                  <p className="text-base font-bold text-[#202124] mt-0.5 font-display">
                    {formatINR(dailyMetrics.netCashFlow, { showSign: true })}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3">
                  <p className="text-[10.5px] text-[#1A73E8]">
                    Google Pay
                  </p>

                  <p className="text-sm font-bold text-[#202124] mt-0.5 font-display">
                    {dailyMetrics.sourceSplit.gpaySharePct}% (
                    {formatINR(dailyMetrics.sourceSplit.gpayAmount)})
                  </p>
                </div>

                <div className="rounded-2xl bg-[#F8FAFD] border border-[#E1E7EF] p-3">
                  <p className="text-[10.5px] text-sky-700">
                    Paytm
                  </p>

                  <p className="text-sm font-bold text-[#202124] mt-0.5 font-display">
                    {dailyMetrics.sourceSplit.paytmSharePct}% (
                    {formatINR(dailyMetrics.sourceSplit.paytmAmount)})
                  </p>
                </div>
              </div>

              {/* Anomaly Alerts */}
              {anomalies.length > 0 && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 space-y-1">

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {anomalies.length} {t('issuesFlagged')}
                    </span>
                  </div>

                  <p className="text-[11px] text-amber-800/90 leading-snug">
                    {anomalies[0].title} ({anomalies[0].metric})
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Quick Module Navigation */}
          <div className="rounded-3xl bg-white border border-[#E1E7EF] p-4 space-y-2 shadow-sm">

            <p className="text-xs font-semibold text-[#202124] mb-2">
              {t('exploreModules')}
            </p>

            {[
              { id: 'overview', label: t('tabCharts'), icon: BarChart3 },
              { id: 'advisory', label: t('tabGrowth'), icon: TrendingUp },
              { id: 'agent', label: t('tabAgent'), icon: Bot },
              { id: 'reports', label: t('tabReports'), icon: FileText },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateTab?.(item.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#F8FAFD] hover:bg-[#E8F0FE] border border-[#E1E7EF] text-xs font-medium text-[#374151] transition text-left"
                >
                  <Icon className="w-4 h-4 text-[#1A73E8]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
