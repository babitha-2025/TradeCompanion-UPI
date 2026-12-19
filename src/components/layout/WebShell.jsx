import React from 'react';
import {
  Home,
  ReceiptText,
  Sparkles,
  QrCode,
  Search,
  Wallet,
  Database,
  Menu,
  X,
  Languages,
  MessageSquare,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import LetterAvatar from '../common/LetterAvatar';

export default function WebShell({
  view,
  onNavigate,
  onOpenScanQR,
  onOpenPayAnyone,
  onOpenBankBalance,
  children,
}) {
  const { state, uiLang, setUiLang, t, activeMerchant } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const accountLabel = activeMerchant?.businessName || state.accountHolder.name || 'A';
  const totalRows = activeMerchant
    ? Number(activeMerchant.fullYearStats?.totalRows || 0)
    : Number(state.datasetMeta?.totalRowsInCsv || state.ledgerTotals?.totalCount || 0);

  const navItems = [
    { id: 'home', label: t('navHome'), icon: Home, badge: null },
    {
      id: 'transactions',
      label: t('navTransactions'),
      icon: ReceiptText,
      badge: totalRows >= 1000 ? `${Math.round(totalRows / 1000)}k` : totalRows > 0 ? String(totalRows) : null,
    },
    {
      id: 'tradecompanion',
      label: t('navTradeCompanion'),
      icon: Sparkles,
      badge: 'AI',
      highlight: true,
    },
    {
      id: 'user-portal',
      label: uiLang === 'kn' ? 'ಗ್ರಾಹಕ ಪೋರ್ಟಲ್ (UPI)' : 'User Portal (Pay)',
      icon: UserCheck,
      badge: 'UPI',
    },
  ];

  const handleNav = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#121212] text-[#E8EAED] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 bg-[#16171A] border-r border-white/8 sticky top-0 h-screen">
        {/* Brand (click to return to PayPulse Landing Page) */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="px-5 py-5 border-b border-white/8 flex items-center gap-3 text-left hover:bg-white/[0.02] transition"
        >
          <div className="w-10 h-10 rounded-2xl bg-[#1A73E8] flex items-center justify-center shadow-lg shadow-[#1A73E8]/30 shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-white font-display leading-tight truncate">
              {t('brandTitle')}
            </h1>
            <p className="text-[11px] text-[#9AA0A6] truncate">{t('brandSub')}</p>
          </div>
        </button>

        {/* Navigation Links */}
        <nav className="flex-1 px-3.5 py-5 space-y-1.5">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-[#9AA0A6] mb-2">
            {t('workspace')}
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl text-sm font-medium transition ${
                  active
                    ? item.highlight
                      ? 'bg-[#1A73E8] text-white shadow-lg shadow-[#1A73E8]/25'
                      : 'bg-[#1A73E8]/18 text-white border border-[#1A73E8]/40'
                    : item.highlight
                      ? 'bg-gradient-to-r from-[#1A73E8]/15 to-transparent border border-[#8AB4F8]/30 text-white hover:border-[#8AB4F8]/70'
                      : 'text-[#9AA0A6] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-white' : item.highlight ? 'text-[#8AB4F8]' : 'text-[#9AA0A6]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.highlight
                        ? active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#1A73E8] text-white'
                        : 'bg-white/10 text-[#E8EAED]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-4">
            <button
              type="button"
              onClick={onOpenScanQR}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#1A73E8] hover:bg-[#1967D2] active:scale-[0.99] text-white text-sm font-semibold shadow-lg shadow-[#1A73E8]/25 transition"
            >
              <QrCode className="w-4 h-4" />
              <span>{t('scanQrPay')}</span>
            </button>
          </div>
        </nav>

        {/* Bottom Status & Account Card */}
        <div className="p-4 border-t border-white/8 space-y-3">
          {/* Sidebar Website Language Toggle */}
          <div className="rounded-2xl bg-[#1E1E1E] border border-white/10 p-2 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setUiLang('en')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                uiLang === 'en' ? 'bg-[#1A73E8] text-white' : 'text-[#9AA0A6] hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setUiLang('kn')}
              className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                uiLang === 'kn' ? 'bg-[#1A73E8] text-white' : 'text-[#9AA0A6] hover:text-white'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          <div className="rounded-2xl bg-[#1E1E1E] border border-white/8 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                {t('pythonLive')}
              </span>
              <Database className="w-3.5 h-3.5 text-[#9AA0A6]" />
            </div>
            <p className="text-[11px] text-[#9AA0A6] truncate">
              {totalRows > 0
                ? `${totalRows.toLocaleString('en-IN')} ${t('recordsIndexed')}`
                : t('readyForDataset')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleNav('tradecompanion')}
            className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/[0.04] transition text-left"
          >
            <LetterAvatar name={accountLabel} size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {activeMerchant ? activeMerchant.businessName : state.accountHolder.name}
              </p>
              <p className="text-[11px] text-[#9AA0A6] truncate">
                {activeMerchant ? activeMerchant.upiId : state.accountHolder.upiId}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Website Navbar */}
        <header className="sticky top-0 z-30 bg-[#121212]/90 backdrop-blur-md border-b border-white/8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            {/* Mobile Brand + Menu Button */}
            <div className="flex items-center gap-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="p-2 -ml-2 rounded-xl hover:bg-white/10 text-white"
                aria-label="Toggle navigation"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#1A73E8] flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-bold text-white font-display">TradeCompanion</span>
              </div>
            </div>

            {/* Global Search Bar */}
            <button
              type="button"
              onClick={onOpenPayAnyone}
              className="hidden md:flex flex-1 max-w-lg items-center gap-3 h-10 px-4 rounded-full bg-[#1E1E1E] border border-white/10 hover:border-white/20 text-left transition"
            >
              <Search className="w-4 h-4 text-[#9AA0A6] shrink-0" />
              <span className="text-xs sm:text-sm text-[#9AA0A6] truncate">
                {t('searchPlaceholder')}
              </span>
            </button>

            {/* Right Header Actions: Prominent Full-Website Language Switcher (English | ಕನ್ನಡ) */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-full bg-[#1E1E1E] border border-[#8AB4F8]/35 shadow-sm"
                role="group"
                aria-label="Website Language Switcher"
              >
                <Languages className="w-3.5 h-3.5 text-[#8AB4F8] ml-2 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => setUiLang('en')}
                  className={`px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition ${
                    uiLang === 'en'
                      ? 'bg-[#1A73E8] text-white shadow'
                      : 'text-[#9AA0A6] hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setUiLang('kn')}
                  className={`px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold transition ${
                    uiLang === 'kn'
                      ? 'bg-[#1A73E8] text-white shadow'
                      : 'text-[#9AA0A6] hover:text-white'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenBankBalance}
                className="hidden xl:inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#1E1E1E] hover:bg-[#26272B] border border-white/10 text-xs font-medium text-[#E8EAED] transition"
              >
                <Wallet className="w-3.5 h-3.5 text-[#8AB4F8]" />
                <span>{t('bankBalance')}</span>
              </button>

              <button
                type="button"
                onClick={onOpenScanQR}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] text-white text-xs font-semibold transition"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('scanQr')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleNav('tradecompanion')}
                title={activeMerchant ? activeMerchant.businessName : t('tcPortalTitle')}
                className="rounded-full ring-2 ring-[#1A73E8]/40 hover:ring-[#8AB4F8] transition"
              >
                <LetterAvatar name={accountLabel} size="sm" />
              </button>
            </div>
          </div>

          {/* Mobile Collapsible Nav */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-white/8 bg-[#16171A] px-4 py-3 space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      active ? 'bg-[#1A73E8] text-white' : 'text-[#E8EAED] hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/15">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Page View Container */}
        <div className="flex-1">{children}</div>
      </div>

      {/* Floating Scan QR Pill on UPI Home */}
      {view === 'home' && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 lg:left-auto lg:translate-x-0 lg:right-8 z-30 flex items-center gap-2.5">
          {activeMerchant && (
            <button
              type="button"
              onClick={() => onNavigate('tradecompanion')}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#1E1E1E] hover:bg-[#26272B] text-white font-semibold text-sm shadow-2xl border border-[#8AB4F8]/45 transition"
            >
              <MessageSquare className="w-4 h-4 text-[#8AB4F8]" />
              <span>{t('floatingAiLabel')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenScanQR}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#1A73E8] hover:bg-[#1967D2] active:scale-95 text-white font-semibold text-sm shadow-2xl shadow-[#1A73E8]/40 border border-[#8AB4F8]/35 transition"
          >
            <QrCode className="w-5 h-5" />
            <span>{t('scanQr')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
