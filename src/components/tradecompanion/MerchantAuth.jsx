
import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  ShieldCheck,
  LogIn,
  Store,
  Languages,
  Upload,
  Mic,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

const BUSINESS_CATEGORIES = [
  'Grocery',
  'Food',
  'Shopping',
  'Fuel',
  'Utilities',
  'Transport',
  'Entertainment',
  'Healthcare',
  'Education',
  'General Retail',
];

const KANNADA_CATEGORIES = {
  Grocery: 'ದಿನಸಿ',
  Food: 'ಆಹಾರ',
  Shopping: 'ಖರೀದಿ',
  Fuel: 'ಇಂಧನ',
  Utilities: 'ಉಪಯುಕ್ತ ಸೇವೆಗಳು',
  Transport: 'ಸಾರಿಗೆ',
  Entertainment: 'ಮನರಂಜನೆ',
  Healthcare: 'ಆರೋಗ್ಯ ಸೇವೆ',
  Education: 'ಶಿಕ್ಷಣ',
  'General Retail': 'ಸಾಮಾನ್ಯ ಚಿಲ್ಲರೆ ವ್ಯಾಪಾರ',
};

export default function MerchantAuth({
  onOpenUpload,
  onBackToUpi,
  onLoginSuccess,
}) {
  const {
    state,
    uiLang,
    setUiLang,
    registerMerchant,
    loginMerchant,
    deleteMerchant,
  } = useApp();

  const isKn = uiLang === 'kn';

  const [mode, setMode] = useState('login');
  const [showAllHubs, setShowAllHubs] = useState(false);

  const [selectedMerchantId, setSelectedMerchantId] = useState(
    state.merchants[0]?.id || ''
  );

  const [merchantSearch, setMerchantSearch] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deletingMerchantId, setDeletingMerchantId] = useState('');
  const [deleteMessage, setDeleteMessage] = useState('');

  // Store registration fields
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState(BUSINESS_CATEGORIES[0]);
  const [upiId, setUpiId] = useState('');
  const [initialFloat, setInitialFloat] = useState('');
  const [dailyTarget, setDailyTarget] = useState('');
  const [regPasscode, setRegPasscode] = useState('');

  const words = isKn
    ? {
        workspace: 'ವ್ಯಾಪಾರಿ ಕಾರ್ಯಕ್ಷೇತ್ರ',
        home: 'ಮುಖಪುಟ',
        heading: 'ನಿಮ್ಮ ಅಂಗಡಿಯನ್ನು ಸುಗಮವಾಗಿ ನಿರ್ವಹಿಸಿ.',
        headingBlue: 'ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ.',
        description:
          'ಮಾರಾಟವನ್ನು ಗಮನಿಸಿ, ನಗದು ಸ್ವೀಕೃತಿಯನ್ನು ದಾಖಲಿಸಿ ಮತ್ತು ನಿಮ್ಮ ವ್ಯಾಪಾರದ ಬೆಳವಣಿಗೆಯನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ.',
        sales: 'ಮಾರಾಟ ವಿಶ್ಲೇಷಣೆ',
        salesDescription: 'ದೈನಂದಿನ ಮಾರಾಟ ಮತ್ತು ವ್ಯಾಪಾರದ ಪ್ರವೃತ್ತಿಗಳನ್ನು ತಿಳಿಯಿರಿ.',
        cash: 'ನಗದು ನಿರ್ವಹಣೆ',
        cashDescription: 'ಸ್ವೀಕರಿಸಿದ ನಗದು ಮೊತ್ತವನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಿಸಿ.',
        access: 'ವ್ಯಾಪಾರಿ ಪ್ರವೇಶ',
        accessDescription: 'ನಿಮ್ಮ ನೋಂದಾಯಿತ ಅಂಗಡಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು 6 ಅಂಕಿಯ PIN ಬಳಸಿ ಪ್ರವೇಶಿಸಿ.',
        voice: 'ಲಾಗಿನ್ ಆದ ನಂತರ AI ಧ್ವನಿ ಸಹಾಯಕ ನಿಮ್ಮ ಆಯ್ಕೆಮಾಡಿದ ಭಾಷೆಯಲ್ಲಿ ಸಹಾಯ ಮಾಡುತ್ತದೆ.',
        accounts: 'ನೋಂದಾಯಿತ ವ್ಯಾಪಾರಿ ಖಾತೆಗಳು',
        dataset: 'ಡೇಟಾಸೆಟ್',
        loading: 'SQLite ನಿಂದ ವ್ಯಾಪಾರಿ ಖಾತೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗುತ್ತಿದೆ...',
        noAccounts: 'ಯಾವುದೇ ವ್ಯಾಪಾರಿ ಖಾತೆಗಳಿಲ್ಲ. ಡೇಟಾಸೆಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಅಂಗಡಿಯನ್ನು ನೋಂದಾಯಿಸಿ.',
        selectAccount: 'ವ್ಯಾಪಾರಿ ಖಾತೆಯನ್ನು ಹುಡುಕಿ ಅಥವಾ ಆಯ್ಕೆಮಾಡಿ',
        searchPlaceholder: 'ಅಂಗಡಿ ಹೆಸರು ಅಥವಾ UPI ID ನಮೂದಿಸಿ',
        accountHint: 'ಅಂಗಡಿಯ ಹೆಸರನ್ನು ಟೈಪ್ ಮಾಡಿ ಮತ್ತು ಪಟ್ಟಿಯಿಂದ ಆಯ್ಕೆಮಾಡಿ.',
        showLess: 'ಕಡಿಮೆ ತೋರಿಸಿ',
        viewAll: 'ಎಲ್ಲಾ ಖಾತೆಗಳನ್ನು ನೋಡಿ',
        login: 'ವ್ಯಾಪಾರಿ ಲಾಗಿನ್',
        register: 'ಅಂಗಡಿ ನೋಂದಣಿ',
        account: 'ವ್ಯಾಪಾರಿ ಖಾತೆ',
        pin: '6 ಅಂಕಿಯ PIN',
        pinPlaceholder: '6 ಅಂಕಿಯ PIN ನಮೂದಿಸಿ',
        signingIn: 'ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...',
        signIn: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಪ್ರವೇಶಿಸಿ',
        businessName: 'ವ್ಯಾಪಾರದ ಹೆಸರು *',
        businessPlaceholder: 'ಉದಾ: ಶ್ರೀ ಲಕ್ಷ್ಮೀ ಸೂಪರ್‌ಮಾರ್ಕೆಟ್',
        category: 'ವ್ಯಾಪಾರದ ವರ್ಗ',
        merchantUpi: 'ವ್ಯಾಪಾರಿ UPI ID',
        upiPlaceholder: 'store@okaxis',
        initialFloat: 'ಆರಂಭಿಕ ಬಂಡವಾಳ (₹)',
        dailyTarget: 'ದೈನಂದಿನ ಗುರಿ (₹)',
        createPin: '6 ಅಂಕಿಯ PIN ರಚಿಸಿ',
        createPlaceholder: 'ಹೊಸ 6 ಅಂಕಿಯ PIN ನಮೂದಿಸಿ',
        createStore: 'ಅಂಗಡಿ ನೋಂದಾಯಿಸಿ ಮತ್ತು ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ',
        creating: 'ಅಂಗಡಿ ರಚಿಸಲಾಗುತ್ತಿದೆ...',
        validPin: 'ದಯವಿಟ್ಟು ನಿಖರವಾಗಿ 6 ಅಂಕಿಯ PIN ನಮೂದಿಸಿ.',
        enterBusiness: 'ದಯವಿಟ್ಟು ವ್ಯಾಪಾರದ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.',
        validUpi: 'ದಯವಿಟ್ಟು ಸರಿಯಾದ UPI ID ನಮೂದಿಸಿ.',
        chooseAccount: 'ದಯವಿಟ್ಟು ವ್ಯಾಪಾರಿ ಖಾತೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        accountNotFound: 'ಹೊಂದಾಣಿಕೆಯ ವ್ಯಾಪಾರಿ ಖಾತೆ ಕಂಡುಬಂದಿಲ್ಲ. ಪಟ್ಟಿಯಿಂದ ಖಾತೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
        datasetEmpty: 'ವ್ಯಾಪಾರಿ ಡೇಟಾ ಲಭ್ಯವಿಲ್ಲ.',
        transaction: 'ವಹಿವಾಟುಗಳು',
        delete: 'ಅಳಿಸಿ',
        deleting: 'ಅಳಿಸಲಾಗುತ್ತಿದೆ...',
        deleteConfirm: 'ಈ ವ್ಯಾಪಾರಿ ಖಾತೆಯನ್ನು ಅಳಿಸಲು ನೀವು ಖಚಿತವಾಗಿ ಬಯಸುವಿರಾ? ಸಂಬಂಧಿತ ವ್ಯಾಪಾರ ದಾಖಲೆಗಳೂ ಅಳಿಸಲ್ಪಡುತ್ತವೆ.',
        enterDeletePin: 'ಈ ಖಾತೆಯನ್ನು ಅಳಿಸಲು ನಿಮ್ಮ 6 ಅಂಕಿಯ ವ್ಯಾಪಾರಿ PIN ನಮೂದಿಸಿ:',
        deleteSuccess: 'ವ್ಯಾಪಾರಿ ಖಾತೆ ಯಶಸ್ವಿಯಾಗಿ ಅಳಿಸಲಾಗಿದೆ.',
        deleteCancelled: 'ಅಳಿಸುವಿಕೆ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
      }
    : {
        workspace: 'MERCHANT WORKSPACE',
        home: 'Home',
        heading: 'Run your shop.',
        headingBlue: 'Understand your business.',
        description:
          'Monitor sales, record cash received, understand payment trends and get useful business insights from your TradeCompanion dashboard.',
        sales: 'Sales analytics',
        salesDescription: 'Understand daily sales and business trends.',
        cash: 'Cash management',
        cashDescription: 'Record cash received separately.',
        access: 'Merchant access',
        accessDescription: 'Select your registered store and sign in using your 6-digit PIN.',
        voice: 'Your AI voice assistant can help you in your selected language after sign in.',
        accounts: 'Registered merchant accounts',
        dataset: 'Dataset',
        loading: 'Loading merchant accounts from SQLite...',
        noAccounts: 'No merchant accounts found. Upload a dataset or register a store.',
        selectAccount: 'Search or select merchant account',
        searchPlaceholder: 'Type store name or UPI ID',
        accountHint: 'Type a store name and select a matching suggestion.',
        showLess: 'Show less',
        viewAll: 'View all accounts',
        login: 'Merchant Login',
        register: 'Register Store',
        account: 'Merchant account',
        pin: '6-digit PIN',
        pinPlaceholder: 'Enter your 6-digit PIN',
        signingIn: 'Signing in...',
        signIn: 'Sign In to Dashboard',
        businessName: 'Business Name *',
        businessPlaceholder: 'e.g. Sri Lakshmi Supermart',
        category: 'Business Category',
        merchantUpi: 'Merchant UPI ID',
        upiPlaceholder: 'store@okaxis',
        initialFloat: 'Initial Float (₹)',
        dailyTarget: 'Daily Target (₹)',
        createPin: 'Create 6-digit PIN',
        createPlaceholder: 'Enter a new 6-digit PIN',
        createStore: 'Create Store & Launch Dashboard',
        creating: 'Creating store...',
        validPin: 'Please enter exactly 6 digits.',
        enterBusiness: 'Please enter your business name.',
        validUpi: 'Please enter a valid UPI ID.',
        chooseAccount: 'Please select a merchant account.',
        accountNotFound: 'No matching merchant found. Select an account from the suggestions.',
        datasetEmpty: 'No merchant data is available.',
        transaction: 'transactions',
        delete: 'Delete',
        deleting: 'Deleting...',
        deleteConfirm: 'Are you sure you want to delete this merchant account? Its associated business records will also be deleted.',
        enterDeletePin: 'Enter this merchant account’s 6-digit PIN to confirm deletion:',
        deleteSuccess: 'Merchant account deleted successfully.',
        deleteCancelled: 'Deletion cancelled.',
      };

  // Select the first merchant when accounts finish loading.
  useEffect(() => {
    if (state.merchants.length > 0 && !selectedMerchantId) {
      const first = state.merchants[0];
      setSelectedMerchantId(first.id);
      setMerchantSearch(`${first.businessName} (${first.upiId})`);
    }
  }, [state.merchants, selectedMerchantId]);

  const selectedMerchant =
    state.merchants.find((m) => m.id === selectedMerchantId) || null;

  const visibleMerchants = showAllHubs
    ? state.merchants
    : state.merchants.slice(0, 2);

  const handleMerchantSearch = (value) => {
    setMerchantSearch(value);
    setPasscode('');
    setError('');

    const normalized = value.trim().toLowerCase();

    const match = state.merchants.find((merchant) => {
      const fullName = `${merchant.businessName} (${merchant.upiId})`.toLowerCase();

      return (
        fullName === normalized ||
        merchant.businessName.toLowerCase() === normalized ||
        (merchant.upiId || '').toLowerCase() === normalized
      );
    });

    setSelectedMerchantId(match?.id || '');
  };

  const handleSelectMerchant = (merchant) => {
    setSelectedMerchantId(merchant.id);
    setMerchantSearch(`${merchant.businessName} (${merchant.upiId})`);
    setPasscode('');
    setError('');
  };

  // Delete a merchant account after confirmation and PIN verification.
  const handleDeleteMerchant = async (merchant) => {
    if (merchant.fromDataset) return;

    const confirmed = window.confirm(
      words.deleteConfirm
    );

    if (!confirmed) return;

    const pin = window.prompt(words.enterDeletePin);

    if (pin === null) return;

    if (!/^\d{6}$/.test(pin.trim())) {
      setDeleteMessage(
        isKn
          ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ 6 ಅಂಕಿಯ PIN ನಮೂದಿಸಿ.'
          : 'Please enter a valid 6-digit PIN.'
      );
      return;
    }

    setDeletingMerchantId(merchant.id);
    setDeleteMessage('');
    setError('');

    try {
      await deleteMerchant(merchant.id, pin.trim());

      if (selectedMerchantId === merchant.id) {
        setSelectedMerchantId('');
        setMerchantSearch('');
        setPasscode('');
      }

      setDeleteMessage(words.deleteSuccess);
    } catch (err) {
      setDeleteMessage(
        err.message ||
          (isKn
            ? 'ಖಾತೆಯನ್ನು ಅಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
            : 'Unable to delete merchant account.')
      );
    } finally {
      setDeletingMerchantId('');
    }
  };

  const doSignIn = async (merchantId, pin) => {
    setError('');
    setSubmitting(true);

    try {
      const res = await loginMerchant(merchantId, pin);

      if (!res.ok) {
        setError(
          res.error ||
            (isKn ? 'ಲಾಗಿನ್ ವಿಫಲವಾಗಿದೆ. PIN ಪರಿಶೀಲಿಸಿ.' : 'Login failed. Check your PIN.')
        );
      } else {
        onLoginSuccess?.(res.merchant);
      }
    } catch (err) {
      setError(
        err.message ||
          (isKn ? 'ಲಾಗಿನ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to sign in.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();

    if (!selectedMerchant) {
      setError(words.chooseAccount);
      return;
    }

    if (!/^\d{6}$/.test(passcode)) {
      setError(words.validPin);
      return;
    }

    await doSignIn(selectedMerchant.id, passcode);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!businessName.trim()) {
      setError(words.enterBusiness);
      return;
    }

    if (!/^\d{6}$/.test(regPasscode)) {
      setError(words.validPin);
      return;
    }

    if (upiId.trim() && !upiId.includes('@')) {
      setError(words.validUpi);
      return;
    }

    setSubmitting(true);

    try {
      const created = await registerMerchant({
        businessName: businessName.trim(),
        category,
        upiId: upiId.trim(),
        dailyTarget: Number(dailyTarget) || 0,
        initialFloat: Number(initialFloat) || 0,
        passcode: regPasscode,
      });

      onLoginSuccess?.(created);
    } catch (err) {
      setError(
        err.message ||
          (isKn ? 'ಅಂಗಡಿ ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ.' : 'Store registration failed.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top navigation */}
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1A73E8]/10 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-[#1A73E8]" />
            </div>
            <div>
              <span className="text-base font-bold text-slate-900">
                TradeCompanion
              </span>
              <p className="text-[9px] tracking-wider text-slate-400">
                {words.workspace}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100 border border-slate-200">
              <Languages className="w-3.5 h-3.5 text-[#1A73E8] ml-1.5 hidden sm:block" />

              <button
                type="button"
                onClick={() => setUiLang('en')}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                  uiLang === 'en'
                    ? 'bg-[#1A73E8] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>

              <button
                type="button"
                onClick={() => setUiLang('kn')}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                  isKn
                    ? 'bg-[#1A73E8] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ಕನ್ನಡ
              </button>
            </div>

            <button
              type="button"
              onClick={onBackToUpi}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{words.home}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

          {/* Left side */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#1A73E8]">
                {words.workspace}
              </p>

              <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                {words.heading}
                <span className="block text-[#1A73E8] mt-2">
                  {words.headingBlue}
                </span>
              </h1>

              <p className="text-sm text-slate-600 leading-relaxed">
                {words.description}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200/70 text-xs font-medium text-[#1557B0]">
              <Mic className="w-4 h-4 text-[#1A73E8] shrink-0" />
              <span>{words.voice}</span>
            </div>

            {/* Merchant account cards */}
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {words.accounts}
                </span>

                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1A73E8] hover:underline"
                >
                  <Upload className="w-3 h-3" />
                  {words.dataset}
                </button>
              </div>

              {state.merchants.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {state.datasetLoading ? words.loading : words.noAccounts}
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {visibleMerchants.map((merchant) => {
                      const isSelected =
                        selectedMerchant?.id === merchant.id;

                      return (
                        <div
                          key={merchant.id}
                          className={`relative p-3.5 rounded-xl border transition ${
                            isSelected
                              ? 'bg-blue-50/70 border-[#1A73E8] shadow-xs'
                              : 'bg-slate-50 border-slate-200 hover:border-[#1A73E8]/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectMerchant(merchant)}
                            className="w-full text-left"
                          >
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {merchant.businessName}
                            </p>

                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {isKn
                                ? KANNADA_CATEGORIES[merchant.category] || merchant.category
                                : merchant.category}

                              {merchant.fullYearStats?.totalRows
                                ? ` · ${merchant.fullYearStats.totalRows.toLocaleString('en-IN')} ${words.transaction}`
                                : ''}
                            </p>

                            <p className="text-[11px] font-medium text-[#1A73E8] truncate mt-1">
                              {merchant.upiId}
                            </p>
                          </button>

                          {/* DELETE BUTTON */}
                          {!merchant.fromDataset && (
                            <button
                              type="button"
                              disabled={deletingMerchantId === merchant.id}
                              onClick={() => handleDeleteMerchant(merchant)}
                              className="mt-3 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:border-red-300 disabled:opacity-50 text-[11px] font-semibold transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {deletingMerchantId === merchant.id
                                ? words.deleting
                                : words.delete}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {deleteMessage && (
                    <p className={`text-xs font-medium ${
                      deleteMessage === words.deleteSuccess
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}>
                      {deleteMessage}
                    </p>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                    <span>{words.accessDescription}</span>

                    {state.merchants.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setShowAllHubs((value) => !value)}
                        className="font-semibold text-[#1A73E8] hover:underline"
                      >
                        {showAllHubs ? words.showLess : words.viewAll}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Feature cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <BarChart2 className="w-5 h-5 text-[#1A73E8] mb-2" />
                <h3 className="text-sm font-semibold">{words.sales}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {words.salesDescription}
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4">
                <Store className="w-5 h-5 text-emerald-600 mb-2" />
                <h3 className="text-sm font-semibold">{words.cash}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {words.cashDescription}
                </p>
              </div>
            </div>
          </div>

          {/* Right side: Login and registration */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xl shadow-slate-200/60 p-6 sm:p-8 max-w-md mx-auto">

              <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900">
                  {mode === 'login'
                    ? isKn
                      ? 'ಮತ್ತೆ ಸ್ವಾಗತ'
                      : 'Welcome back'
                    : isKn
                      ? 'ನಿಮ್ಮ ಅಂಗಡಿಯನ್ನು ನೋಂದಾಯಿಸಿ'
                      : 'Register your store'}
                </h2>

                <p className="text-sm text-slate-500 mt-1">
                  {mode === 'login'
                    ? isKn
                      ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಪ್ರವೇಶಿಸಿ.'
                      : 'Sign in to your merchant dashboard.'
                    : isKn
                      ? 'ನಿಮ್ಮ ವ್ಯಾಪಾರದ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ.'
                      : 'Enter your business details to get started.'}
                </p>
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setPasscode('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition ${
                    mode === 'login'
                      ? 'bg-[#1A73E8] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{words.login}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setRegPasscode('');
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold transition ${
                    mode === 'register'
                      ? 'bg-[#1A73E8] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>{words.register}</span>
                </button>
              </div>

              {/* Login form */}
              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {words.selectAccount}
                    </label>

                    <input
                      type="text"
                      list="merchant-account-suggestions"
                      value={merchantSearch}
                      onChange={(e) => handleMerchantSearch(e.target.value)}
                      placeholder={words.searchPlaceholder}
                      autoComplete="off"
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white transition"
                    />

                    <datalist id="merchant-account-suggestions">
                      {state.merchants.map((merchant) => (
                        <option
                          key={merchant.id}
                          value={`${merchant.businessName} (${merchant.upiId})`}
                        />
                      ))}
                    </datalist>

                    <p className="text-[11px] text-slate-500 mt-1.5">
                      {words.accountHint}
                    </p>
                  </div>

                  {selectedMerchant && (
                    <div className="rounded-xl bg-blue-50 border border-blue-100 p-3">
                      <p className="text-xs font-bold text-blue-900">
                        {selectedMerchant.businessName}
                      </p>
                      <p className="text-[11px] text-blue-700 mt-1">
                        {selectedMerchant.upiId}
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {words.pin}
                    </label>

                    <input
                      type="password"
                      value={passcode}
                      maxLength={6}
                      inputMode="numeric"
                      autoComplete="current-password"
                      onChange={(e) =>
                        setPasscode(
                          e.target.value.replace(/\D/g, '').slice(0, 6)
                        )
                      }
                      placeholder={words.pinPlaceholder}
                      className="w-full px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 tracking-[0.5em] focus:outline-none focus:border-[#1A73E8] focus:bg-white transition"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-600 font-medium">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !selectedMerchant ||
                      !/^\d{6}$/.test(passcode)
                    }
                    className="w-full py-3.5 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-50 text-white font-semibold text-sm shadow-lg shadow-[#1A73E8]/25 transition active:scale-[0.99] mt-2"
                  >
                    {submitting ? words.signingIn : words.signIn}
                  </button>
                </form>
              ) : (
                /* Registration form */
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {words.businessName}
                    </label>

                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder={words.businessPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {words.category}
                    </label>

                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                    >
                      {BUSINESS_CATEGORIES.map((item) => (
                        <option key={item} value={item}>
                          {isKn ? KANNADA_CATEGORIES[item] : item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {words.merchantUpi}
                    </label>

                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder={words.upiPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {words.initialFloat}
                      </label>

                      <input
                        type="number"
                        min="0"
                        value={initialFloat}
                        onChange={(e) => setInitialFloat(e.target.value)}
                        placeholder="25000"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {words.dailyTarget}
                      </label>

                      <input
                        type="number"
                        min="0"
                        value={dailyTarget}
                        onChange={(e) => setDailyTarget(e.target.value)}
                        placeholder="15000"
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {words.createPin}
                    </label>

                    <input
                      type="password"
                      value={regPasscode}
                      maxLength={6}
                      inputMode="numeric"
                      autoComplete="new-password"
                      onChange={(e) =>
                        setRegPasscode(
                          e.target.value.replace(/\D/g, '').slice(0, 6)
                        )
                      }
                      placeholder={words.createPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 tracking-[0.5em] focus:outline-none focus:border-[#1A73E8] focus:bg-white"
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-600 font-medium">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || regPasscode.length !== 6}
                    className="w-full py-3.5 rounded-xl bg-[#1A73E8] hover:bg-[#1557B0] disabled:opacity-50 text-white font-semibold text-sm shadow-lg shadow-[#1A73E8]/25 transition mt-1"
                  >
                    {submitting ? words.creating : words.createStore}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
