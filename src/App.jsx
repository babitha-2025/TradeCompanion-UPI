
import React, { useState } from 'react';

import { AppProvider } from './context/AppContext';

import LandingPage from './components/landing/LandingPage';
import TradeCompanionPortal from './components/tradecompanion/TradeCompanionPortal';
import UserPortal from './components/user/UserPortal';

function AppShell() {
  const [view, setView] = useState('landing');

  if (view === 'landing') {
    return (
      <LandingPage
        onOpenUserPortal={() => setView('user-portal')}
        onOpenMerchantPortal={() => setView('tradecompanion')}
      />
    );
  }

  if (view === 'user-portal') {
    return (
      <UserPortal onBack={() => setView('landing')} />
    );
  }

  if (view === 'tradecompanion') {
    return (
      <TradeCompanionPortal onBack={() => setView('landing')} />
    );
  }

  return null;
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
