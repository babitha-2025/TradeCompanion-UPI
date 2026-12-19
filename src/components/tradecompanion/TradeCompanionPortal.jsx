
import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Sparkles,
  Bot,
  FileText,
  MessageSquare,
  Upload,
  LogOut,
  Mic,
  SlidersHorizontal,
} from 'lucide-react';

import { useApp } from '../../context/AppContext';
import { api } from '../../utils/api';
import LetterAvatar from '../common/LetterAvatar';
import MerchantAuth from './MerchantAuth';
import DatasetUploadModal from './DatasetUploadModal';
import OverviewCharts from './OverviewCharts';
import GrowthAndAdvisory from './GrowthAndAdvisory';
import ActionAgentPanel from './ActionAgentPanel';
import ReportsPanel from './ReportsPanel';
import AskBusinessChat from './AskBusinessChat';
import VoiceAssistantPopup from './VoiceAssistantPopup';
import ManualBusinessPanel from './ManualBusinessPanel';

export default function TradeCompanionPortal({ onBack }) {
  const {
    state,
    t,
    uiLang,
    activeMerchant,
    logoutMerchant,
    voicePopupOpen,
    setVoicePopupOpen,
    voiceAutoGreetCounter,
  } = useApp();

  const [activeTab, setActiveTab] = useState('overview');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  const [dataScope, setDataScope] = useState('all');
  const [dashboard, setDashboard] = useState(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [liveTick, setLiveTick] = useState(0);

  const tabs = [
    {
      id: 'overview',
      label: uiLang === 'kn' ? 'ಸಾರಾಂಶ & ಚಾರ್ಟ್' : 'Overview',
      icon: BarChart3,
    },
    {
      id: 'manual',
      label: uiLang === 'kn' ? 'ಸ್ವಯಂ ನಮೂದು' : 'Manual Entry',
      icon: SlidersHorizontal,
    },
    {
      id: 'advisory',
      label: uiLang === 'kn' ? 'ಬೆಳವಣಿಗೆ & ನಗದು' : 'Growth & Cash',
      icon: Sparkles,
    },
    {
      id: 'agent',
      label: uiLang === 'kn' ? 'AI ಕ್ರಿಯೆಗಳು' : 'AI Actions',
      icon: Bot,
    },
    {
      id: 'reports',
      label: uiLang === 'kn' ? 'ವರದಿಗಳು' : 'Reports',
      icon: FileText,
    },
    {
      id: 'chat',
      label: uiLang === 'kn' ? 'AI ಸಹಾಯಕ' : 'AI Chat',
      icon: MessageSquare,
    },
  ];

  const handleMerchantLoginSuccess = () => {
    setActiveTab('overview');
  };

  // Reset the selected date and old dashboard whenever
  // the merchant, dataset version or data scope changes.
  useEffect(() => {
    setSelectedDate('');
    setDashboard(null);
    setDashboardError('');
  }, [activeMerchant?.id, state.dataVersion, dataScope]);

  // Real-time background sync.
  useEffect(() => {
    if (!activeMerchant?.id) return undefined;

    const triggerRefresh = () => {
      if (document.visibilityState === 'visible') {
        setLiveTick((n) => n + 1);
      }
    };

    const timer = window.setInterval(triggerRefresh, 6000);

    window.addEventListener('focus', triggerRefresh);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', triggerRefresh);
    };
  }, [activeMerchant?.id]);

  // Fetch fresh Python + SQLite analytics.
  useEffect(() => {
    if (!activeMerchant?.id) {
      setDashboard(null);
      setLoadingDash(false);
      return undefined;
    }

    let cancelled = false;

    setLoadingDash(true);
    setDashboardError('');

    api
      .getMerchantDashboard(
        activeMerchant.id,
        selectedDate,
        dataScope
      )
      .then((data) => {
        if (cancelled) return;

        setDashboard(data);

        if (
          data.selectedDate &&
          data.selectedDate !== selectedDate
        ) {
          setSelectedDate(data.selectedDate);
        }
      })
      .catch((err) => {
        if (cancelled) return;

        console.error('Dashboard refresh failed:', err);

        setDashboardError(
          err.message || 'Unable to load the latest dashboard analysis.'
        );

        setDashboard(null);
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDash(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeMerchant?.id,
    selectedDate,
    dataScope,
    state.dataVersion,
    liveTick,
  ]);

  const availableDates = dashboard?.availableDates || [];
  const resolvedDate = dashboard?.selectedDate || selectedDate || '';
  const dailyMetrics = dashboard?.dailyMetrics || null;
  const multiDayTrends = dashboard?.multiDayTrends || null;
  const anomalies = dashboard?.anomalies || [];
  const advisory = dashboard?.advisory || null;
  const culturalSuggestions = dashboard?.culturalSuggestions || [];
  const proposals = dashboard?.proposals || [];
  const recentLivePayments = dashboard?.recentLivePayments || [];
  const dataSourceSummary = dashboard?.dataSourceSummary || null;
  const businessProfile = dashboard?.businessProfile || null;

  // Merchant login screen.
  if (!activeMerchant) {
    return (
      <>
        <MerchantAuth
          onOpenUpload={() => setUploadOpen(true)}
          onBackToUpi={onBack}
          onLoginSuccess={handleMerchantLoginSuccess}
        />

        <DatasetUploadModal
          isOpen={uploadOpen}
          onClose={() => setUploadOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F3F6FC] pb-12 text-[#202124]">

      {/* MERCHANT HEADER */}

      <header className="border-b border-[#E1E7EF] bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6 lg:px-8">

          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] p-2.5 text-[#687385] transition hover:border-blue-200 hover:bg-[#E8F0FE] hover:text-[#1A73E8]"
              aria-label="Back to landing page"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <LetterAvatar
              name={activeMerchant.businessName}
              size="sm"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate font-display text-lg font-bold text-[#202124]">
                  {activeMerchant.businessName}
                </h1>

                <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  {uiLang === 'kn' ? 'ನೇರ' : 'Live'}
                </span>
              </div>

              <p className="truncate text-xs text-[#687385]">
                {activeMerchant.category} · {activeMerchant.upiId}
              </p>
            </div>
          </div>

          {/* HEADER ACTIONS */}

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setVoicePopupOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1A73E8] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1967D2] active:scale-95"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>
                {uiLang === 'kn' ? 'AI ಕೇಳಿ' : 'Ask AI'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3ED] bg-white px-3.5 py-2 text-xs font-medium text-[#344054] transition hover:border-blue-200 hover:bg-[#F8FAFD]"
            >
              <Upload className="h-3.5 w-3.5 text-[#1A73E8]" />
              <span>
                {uiLang === 'kn' ? 'ಡೇಟಾ ಅಪ್‌ಲೋಡ್' : 'Upload Data'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVoicePopupOpen(false);
                logoutMerchant();
              }}
              title={t('switchMerchant')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E7EF] bg-white px-3 py-2 text-xs font-medium text-[#687385] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {uiLang === 'kn' ? 'ಲಾಗ್ ಔಟ್' : 'Logout'}
              </span>
            </button>
          </div>
        </div>

        {/* NAVIGATION TABS */}

        <nav className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex items-center gap-2 whitespace-nowrap px-4 py-3 text-xs font-semibold transition ${
                  isActive
                    ? 'text-[#1A73E8]'
                    : 'text-[#687385] hover:text-[#202124]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${
                    isActive ? 'text-[#1A73E8]' : 'text-[#929BA9]'
                  }`}
                />

                <span>{tab.label}</span>

                {isActive && (
                  <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#1A73E8]" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN DASHBOARD CONTENT */}

      <main className="mx-auto max-w-6xl px-4 pt-7 sm:px-6 lg:px-8">

        {dashboardError && (
          <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {dashboardError}
          </div>
        )}

        {activeTab === 'chat' && (
          <AskBusinessChat
            merchant={activeMerchant}
            selectedDate={resolvedDate}
            availableDates={availableDates}
            onSelectDate={setSelectedDate}
            dailyMetrics={dailyMetrics}
            anomalies={anomalies}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab !== 'chat' && loadingDash && !dashboard ? (
          <div className="rounded-3xl border border-[#E1E7EF] bg-white py-12 text-center text-xs text-[#687385] shadow-sm">
            {t('analyzingData')}
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewCharts
                availableDates={availableDates}
                selectedDate={resolvedDate}
                onSelectDate={setSelectedDate}
                dailyMetrics={dailyMetrics}
                multiDayTrends={multiDayTrends}
                anomalies={anomalies}
                recentLivePayments={recentLivePayments}
                dataScope={dataScope}
                onChangeScope={setDataScope}
                dataSourceSummary={dataSourceSummary}
                businessProfile={businessProfile}
                onOpenUpload={() => setUploadOpen(true)}
                onOpenManualEntry={() => setActiveTab('manual')}
              />
            )}

            {activeTab === 'manual' && (
              <ManualBusinessPanel
                merchant={activeMerchant}
                recentLivePayments={recentLivePayments}
                onAfterSave={(newDash) => {
                  if (newDash) {
                    setDashboard(newDash);

                    if (newDash.selectedDate) {
                      setSelectedDate(newDash.selectedDate);
                    }
                  }
                }}
                onOpenCharts={() => setActiveTab('overview')}
                onOpenAssistant={() => setVoicePopupOpen(true)}
              />
            )}

            {activeTab === 'advisory' && (
              <GrowthAndAdvisory
                merchant={activeMerchant}
                selectedDate={resolvedDate}
                dailyMetrics={dailyMetrics}
                advisory={advisory}
                culturalSuggestions={culturalSuggestions}
                onOpenUpload={() => setUploadOpen(true)}
              />
            )}

            {activeTab === 'agent' && (
              <ActionAgentPanel
                proposals={proposals}
                onOpenUpload={() => setUploadOpen(true)}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsPanel
                merchant={activeMerchant}
                selectedDate={resolvedDate}
                onOpenUpload={() => setUploadOpen(true)}
              />
            )}
          </>
        )}
      </main>

      {/* VOICE ASSISTANT */}

      <VoiceAssistantPopup
        merchant={activeMerchant}
        selectedDate={resolvedDate}
        isOpen={voicePopupOpen}
        onOpen={() => setVoicePopupOpen(true)}
        onClose={() => setVoicePopupOpen(false)}
        autoGreetTrigger={voiceAutoGreetCounter}
      />

      <DatasetUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
      />
    </div>
  );
}
