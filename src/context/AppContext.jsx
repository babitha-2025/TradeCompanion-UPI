
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { api } from '../utils/api';
import { translate } from '../i18n/translations';

const UI_LANG_KEY = 'tradecompanion_ui_lang';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [accountHolder] = useState({
  name: 'My Account',
  upiId: 'user@okaxis',
  bankName: 'Primary UPI Bank Account',
  accountLast4: '4821',
});

  const [bankBalance, setBankBalance] = useState(0);
  const [hasConfiguredBalance, setHasConfiguredBalance] = useState(true);

  const [transactions, setTransactions] = useState([]);

  const [ledgerTotals, setLedgerTotals] = useState({
    totalCount: 0,
    gpayReceived: 0,
    paytmReceived: 0,
    totalReceived: 0,
    totalSent: 0,
  });

  const [merchants, setMerchants] = useState([]);
  const [activeMerchantId, setActiveMerchantId] = useState(null);

  const [users, setUsers] = useState([]);
  const [activeUserId, setActiveUserId] = useState(null);

  const [voicePopupOpen, setVoicePopupOpen] = useState(false);
  const [voiceAutoGreetCounter, setVoiceAutoGreetCounter] = useState(0);

  const [datasetMeta, setDatasetMeta] = useState(null);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [backendError, setBackendError] = useState('');

  const [agentAuditLogs, setAgentAuditLogs] = useState([]);
  const [agentDecisions, setAgentDecisions] = useState({});

  const [uiLang, setUiLangState] = useState(() => {
    try {
      return localStorage.getItem(UI_LANG_KEY) === 'kn' ? 'kn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [preferredLanguage, setPreferredLanguage] = useState(() => {
    try {
      return localStorage.getItem(UI_LANG_KEY) === 'kn' ? 'kn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [dataVersion, setDataVersion] = useState(0);

  const setUiLang = useCallback((lang) => {
    const next = lang === 'kn' ? 'kn' : 'en';

    setUiLangState(next);
    setPreferredLanguage(next);

    try {
      localStorage.setItem(UI_LANG_KEY, next);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const t = useCallback(
    (key) => translate(uiLang, key),
    [uiLang]
  );

  const refreshBootstrap = useCallback(async () => {
    setDatasetLoading(true);
    setBackendError('');

    try {
      const data = await api.bootstrap();

      setBankBalance(Number(data.bankBalance || 0));
      setHasConfiguredBalance(true);

      setMerchants(data.merchants || []);
      setUsers(data.users || []);

      setTransactions(data.recentTransactions || []);

      setLedgerTotals(
        data.ledgerTotals || {
          totalCount: 0,
          gpayReceived: 0,
          paytmReceived: 0,
          totalReceived: 0,
          totalSent: 0,
        }
      );

      setDatasetMeta(data.datasetMeta || null);
      setAgentAuditLogs(data.agentAuditLogs || []);
      setAgentDecisions(data.agentDecisions || {});

      setActiveMerchantId((prev) =>
        prev && (data.merchants || []).some((m) => m.id === prev)
          ? prev
          : null
      );

      setDataVersion((v) => v + 1);
    } catch (err) {
      setBackendError(
        err.message || 'Could not reach Python backend on port 5000.'
      );
    } finally {
      setDatasetLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  const activeMerchant = useMemo(
    () => merchants.find((m) => m.id === activeMerchantId) || null,
    [merchants, activeMerchantId]
  );

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) || null,
    [users, activeUserId]
  );

  const recentContacts = useMemo(() => {
    const seen = new Map();

    const scoped = activeMerchantId
      ? transactions.filter((t) => t.merchantId === activeMerchantId)
      : transactions;

    for (let i = 0; i < scoped.length; i += 1) {
      const txn = scoped[i];
      const key = (txn.upiId || txn.counterparty || '').toLowerCase();

      if (!key || seen.has(key)) continue;

      seen.set(key, {
        name: txn.counterparty,
        upiId: txn.upiId,
        lastApp: txn.paymentApp,
        lastAmount: txn.amount,
      });

      if (seen.size >= 16) break;
    }

    return Array.from(seen.values());
  }, [transactions, activeMerchantId]);

  const setAccountBalance = async (amount) => {
    const num = Number(amount);

    if (!Number.isFinite(num) || num < 0) return;

    if (activeMerchantId) {
      const res = await api.updateMerchantBalance(activeMerchantId, num);

      if (res.merchant) {
        setMerchants((prev) =>
          prev.map((m) =>
            m.id === activeMerchantId ? res.merchant : m
          )
        );
      }

      setDataVersion((v) => v + 1);
      return;
    }

    const res = await api.updateBalance(num);
    setBankBalance(Number(res.bankBalance));
  };

  const recordTransaction = async (payload) => {
    const targetMid =
      payload.merchantId !== undefined
        ? payload.merchantId
        : activeMerchantId || merchants[0]?.id || null;

    const res = await api.createTransaction({
      ...payload,
      merchantId: targetMid,
    });

    const txn = res.transaction;

    setBankBalance(Number(res.bankBalance));
    setTransactions((prev) => [txn, ...prev]);

    if (targetMid) {
      setMerchants((prev) =>
        prev.map((m) => {
          if (m.id !== targetMid) return m;

          const stats = m.fullYearStats || {};

          return {
            ...m,
            fullYearStats: {
              ...stats,
              totalRows: (stats.totalRows || 0) + 1,
              inflowTotal:
                (stats.inflowTotal || 0) +
                (txn.direction === 'received' ? txn.amount : 0),
              outflowTotal:
                (stats.outflowTotal || 0) +
                (txn.direction === 'sent' ? txn.amount : 0),
            },
          };
        })
      );
    }

    setLedgerTotals((prev) => ({
      ...prev,
      totalCount: prev.totalCount + 1,
      totalReceived:
        prev.totalReceived +
        (txn.direction === 'received' ? txn.amount : 0),
      totalSent:
        prev.totalSent +
        (txn.direction === 'sent' ? txn.amount : 0),
      gpayReceived:
        prev.gpayReceived +
        (txn.direction === 'received' && txn.paymentApp === 'Google Pay'
          ? txn.amount
          : 0),
      paytmReceived:
        prev.paytmReceived +
        (txn.direction === 'received' && txn.paymentApp === 'Paytm'
          ? txn.amount
          : 0),
    }));

    setDataVersion((v) => v + 1);

    return txn;
  };

  const registerMerchant = async (payload) => {
    const res = await api.registerMerchant(payload);
    const merchant = res.merchant;

    setMerchants((prev) => [merchant, ...prev]);
    setActiveMerchantId(merchant.id);
    setActiveUserId(null);

    setVoicePopupOpen(true);
    setVoiceAutoGreetCounter((c) => c + 1);

    if (merchant.initialFloat > 0 && bankBalance === 0) {
      setBankBalance(merchant.initialFloat);
    }

    setDataVersion((v) => v + 1);
    await refreshBootstrap();

    return merchant;
  };

 const loginMerchant = async (merchantId, passcode) => {
  try {
    const res = await api.loginMerchant({ merchantId, passcode });

    setActiveMerchantId(res.merchant.id);
    setActiveUserId(null);

    await refreshBootstrap();

    setVoicePopupOpen(true);
    setVoiceAutoGreetCounter((c) => c + 1);

    return { ok: true, merchant: res.merchant };
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Login failed.',
    };
  }
};

  const logoutMerchant = async () => {
    try {
      await api.logoutMerchant();
    } catch (err) {
      console.error('Merchant logout failed:', err);
    } finally {
      setVoicePopupOpen(false);
      setActiveMerchantId(null);
      await refreshBootstrap();
    }
  };

  const deleteMerchant = async (merchantId, passcode) => {
    if (!merchantId) {
      throw new Error('Merchant account not found.');
    }

    const result = await api.deleteMerchant(merchantId, passcode);

    setMerchants((prev) =>
      prev.filter((merchant) => merchant.id !== merchantId)
    );

    setTransactions((prev) =>
      prev.filter((transaction) => transaction.merchantId !== merchantId)
    );

    setAgentAuditLogs((prev) =>
      prev.filter((log) => log.merchantId !== merchantId)
    );

    if (activeMerchantId === merchantId) {
      setActiveMerchantId(null);
      setVoicePopupOpen(false);
      setVoiceAutoGreetCounter(0);
    }

    setDataVersion((v) => v + 1);

    await refreshBootstrap();

    return result;
  };

  const registerUser = async (payload) => {
    const res = await api.registerUser(payload);
    const user = res.user;

    setUsers((prev) => [user, ...prev]);
    setActiveUserId(user.id);
    setActiveMerchantId(null);
    await refreshBootstrap();

    return user;
  };

  const loginUser = async ({ pin }) => {
    try {
      const res = await api.loginUser({ pin });

      setUsers((prev) =>
        prev.some((u) => u.id === res.user.id)
          ? prev
          : [res.user, ...prev]
      );

      setActiveUserId(res.user.id);
      setActiveMerchantId(null);
      await refreshBootstrap();

      return { ok: true, user: res.user };
    } catch (err) {
      return {
        ok: false,
        error: err.message || 'Customer login failed.',
      };
    }
  };

  const upgradeUserPin = async ({ upiId, legacyPin, pin }) => {
    const res = await api.upgradeUserPin({
      upiId,
      legacyPin,
      pin,
    });

    const user = res.user;

    setUsers((prev) => [
      user,
      ...prev.filter((item) => item.id !== user.id),
    ]);

    setActiveUserId(user.id);
    setActiveMerchantId(null);

    return user;
  };

 const logoutUser = async () => {
  try {
    await api.logoutUser();
  } catch (err) {
    console.error('Customer logout failed:', err);
  } finally {
    setActiveUserId(null);
    await refreshBootstrap();
  }
};

  const uploadDatasetFile = async (file) => {
    if (!file) {
      throw new Error('Please select a dataset file.');
    }

    try {
      const result = await api.uploadDatasetFile(file, activeMerchantId);

      await refreshBootstrap();

      return result;
    } catch (err) {
      setBackendError(err.message || 'Dataset upload failed.');
      throw err;
    }
  };

  const reloadDefaultDataset = async () => {
    await api.reloadDefaultDataset();
    await refreshBootstrap();
  };

  const clearDataset = async () => {
    await api.clearDataset();
    await refreshBootstrap();
  };

  const handleAgentDecision = async (proposal, decision) => {
    const res = await api.agentDecision({
      proposal,
      decision,
      merchantId: activeMerchantId,
    });

    setAgentDecisions((prev) => ({
      ...prev,
      [proposal.id]: decision,
    }));

    setAgentAuditLogs((prev) => [res.log, ...prev]);

    if (res.transaction) {
      setTransactions((prev) => [res.transaction, ...prev]);
      setBankBalance(Number(res.bankBalance));
      setDataVersion((v) => v + 1);
    }

    return res.log;
  };

  const state = useMemo(
    () => ({
      accountHolder,
      bankBalance,
      hasConfiguredBalance,
      transactions,
      ledgerTotals,
      merchants,
      activeMerchantId,
      users,
      activeUserId,
      datasetMeta,
      datasetLoading,
      backendError,
      agentAuditLogs,
      agentDecisions,
      uiLang,
      preferredLanguage,
      dataVersion,
    }),
    [
      accountHolder,
      bankBalance,
      hasConfiguredBalance,
      transactions,
      ledgerTotals,
      merchants,
      activeMerchantId,
      users,
      activeUserId,
      datasetMeta,
      datasetLoading,
      backendError,
      agentAuditLogs,
      agentDecisions,
      uiLang,
      preferredLanguage,
      dataVersion,
    ]
  );

  const value = {
    state,
    uiLang,
    setUiLang,
    t,
    activeMerchant,
    activeUser,
    voicePopupOpen,
    setVoicePopupOpen,
    voiceAutoGreetCounter,
    recentContacts,
    refreshBootstrap,
    setAccountBalance,
    setPreferredLanguage,
    recordTransaction,
    registerMerchant,
    loginMerchant,
    logoutMerchant,
    deleteMerchant,
    registerUser,
    loginUser,
    upgradeUserPin,
    logoutUser,
    uploadDatasetFile,
    reloadDefaultDataset,
    clearDataset,
    handleAgentDecision,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);

  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }

  return ctx;
}
