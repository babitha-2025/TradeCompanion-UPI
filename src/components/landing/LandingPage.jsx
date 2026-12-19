
import React from 'react';

import {
  Zap,
  ArrowRight,
  Languages,
  UserRound,
  Store,
} from 'lucide-react';

import { useApp } from '../../context/AppContext';

export default function LandingPage({
  onOpenMerchantPortal,
  onOpenUserPortal,
}) {
  const { uiLang, setUiLang } = useApp();
  const isKn = uiLang === 'kn';

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-50 via-white to-blue-50 text-slate-900 flex flex-col">

      <div className="absolute top-[-150px] left-[-100px] w-96 h-96 rounded-full bg-blue-200/40 blur-3xl pointer-events-none" />

      <div className="absolute bottom-[-150px] right-[-100px] w-96 h-96 rounded-full bg-cyan-100/60 blur-3xl pointer-events-none" />

      <header className="relative z-10 w-full px-5 sm:px-10 py-5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">

          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Zap className="w-5 h-5 text-white fill-white" />
            </div>

            <span className="text-sm sm:text-base font-bold tracking-tight">
              Trade<span className="text-blue-600">Companion</span>
            </span>
          </div>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full p-1.5 shadow-sm">

            <Languages className="w-4 h-4 text-slate-500 mx-1 hidden sm:block" />

            <button
              type="button"
              onClick={() => setUiLang('en')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                uiLang === 'en'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              English
            </button>

            <button
              type="button"
              onClick={() => setUiLang('kn')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                uiLang === 'kn'
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              ಕನ್ನಡ
            </button>

          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-16 sm:py-20">

        <div className="w-full max-w-xl mx-auto flex flex-col items-center text-center">

          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-xl shadow-blue-500/20 border border-white mb-6">
            <Zap className="w-11 h-11 sm:w-14 sm:h-14 text-white fill-white" />
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight font-display">
            Trade<span className="text-blue-600">Companion</span>
          </h1>

          <p className="mt-3 text-[10px] sm:text-xs font-bold tracking-[0.2em] text-slate-500 uppercase">
            {isKn ? 'ಯುಪಿಐ ಮತ್ತು ವ್ಯಾಪಾರಿ AI' : 'UPI & MERCHANT AI'}
          </p>

          <p className="mt-5 max-w-md text-sm sm:text-base leading-7 text-slate-600">
            {isKn
              ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಮತ್ತು ಪಾವತಿಗಳನ್ನು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ನಿರ್ವಹಿಸಿ.'
              : 'Manage your business and payments in one simple place.'}
          </p>

          <div className="mt-10 w-full max-w-md grid grid-cols-1 sm:grid-cols-2 gap-3">

            <button
              type="button"
              onClick={onOpenUserPortal}
              className="group min-h-[58px] flex items-center justify-between gap-3 px-5 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <span className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                  <UserRound className="w-4 h-4" />
                </span>

                <span className="text-sm font-bold">
                  {isKn ? 'ಗ್ರಾಹಕರ ಲಾಗಿನ್' : 'Customer Login'}
                </span>
              </span>

              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            <button
              type="button"
              onClick={onOpenMerchantPortal}
              className="group min-h-[58px] flex items-center justify-between gap-3 px-5 py-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <span className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
                  <Store className="w-4 h-4" />
                </span>

                <span className="text-sm font-bold">
                  {isKn ? 'ವ್ಯಾಪಾರಿ ಲಾಗಿನ್' : 'Merchant Login'}
                </span>
              </span>

              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

          </div>

        </div>
      </main>

      <footer className="relative z-10 py-5 text-center text-xs text-slate-400">
        TradeCompanion UPI · Merchant Management System
      </footer>

    </div>
  );
}
