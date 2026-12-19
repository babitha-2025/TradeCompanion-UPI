
import React, { useState } from 'react';
import {
  ArrowLeft,
  LockKeyhole,
  UserRound,
  UserPlus,
} from 'lucide-react';

import { useApp } from '../../context/AppContext';

export default function UserAuth({ onBack }) {
  const {
    uiLang,
    setUiLang,
    registerUser,
    loginUser,
  } = useApp();

  const isKn = uiLang === 'kn';

  const [mode, setMode] = useState('login');
  const [pin, setPin] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [upiId, setUpiId] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const words = isKn
    ? {
        back: 'ಹಿಂದೆ',
        title: 'ಗ್ರಾಹಕ ಪೋರ್ಟಲ್',
        loginHint: 'ನಿಮ್ಮ 6 ಅಂಕಿಯ PIN ನಮೂದಿಸಿ',
        registerHint: 'ಹೊಸ ಗ್ರಾಹಕ ಖಾತೆಯನ್ನು ರಚಿಸಿ',
        login: 'ಲಾಗಿನ್',
        register: 'ನೋಂದಣಿ',
        pin: '6 ಅಂಕಿಯ ಗ್ರಾಹಕ PIN',
        createPin: '6 ಅಂಕಿಯ PIN ರಚಿಸಿ',
        name: 'ಪೂರ್ಣ ಹೆಸರು',
        phone: 'ದೂರವಾಣಿ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ)',
        upi: 'UPI ID (ಐಚ್ಛಿಕ)',
        create: 'ಖಾತೆ ರಚಿಸಿ',
        signIn: 'ಲಾಗಿನ್ ಮಾಡಿ',
        wait: 'ದಯವಿಟ್ಟು ಕಾಯಿರಿ...',
      }
    : {
        back: 'Back',
        title: 'Customer Portal',
        loginHint: 'Enter your 6-digit PIN to continue',
        registerHint: 'Create a new customer account',
        login: 'Login',
        register: 'Register',
        pin: '6-digit customer PIN',
        createPin: 'Create 6-digit PIN',
        name: 'Full name',
        phone: 'Phone number (optional)',
        upi: 'UPI ID (optional)',
        create: 'Create account',
        signIn: 'Login',
        wait: 'Please wait...',
      };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setPin('');
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!/^\d{6}$/.test(pin)) {
      setError('Please enter exactly 6 digits.');
      return;
    }

    setBusy(true);

    try {
      const result = await loginUser({ pin });

      if (!result.ok) {
        setError(result.error || 'Login failed.');
      }
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!/^\d{6}$/.test(pin)) {
      setError('Customer PIN must contain exactly 6 digits.');
      return;
    }

    const cleanUpi =
      upiId.trim() ||
      `${fullName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'customer'}@okaxis`;

    if (!cleanUpi.includes('@')) {
      setError('Please enter a valid UPI ID.');
      return;
    }

    setBusy(true);

    try {
      await registerUser({
        fullName: fullName.trim(),
        phone: phone.trim(),
        upiId: cleanUpi,
        pin,
      });
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-4 text-slate-900">
      <section className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8">

        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <button
            type="button"
            onClick={onBack}
            className="text-sm text-slate-600 flex items-center gap-2"
          >
            <ArrowLeft size={16} />
            {words.back}
          </button>

          <div className="flex gap-1 text-xs">
            <button
              type="button"
              onClick={() => setUiLang('en')}
              className={`px-2 py-1 rounded ${
                uiLang === 'en'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100'
              }`}
            >
              English
            </button>

            <button
              type="button"
              onClick={() => setUiLang('kn')}
              className={`px-2 py-1 rounded ${
                isKn
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <UserRound />
          </div>

          <h1 className="text-2xl font-bold">
            {words.title}
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            {mode === 'login'
              ? words.loginHint
              : words.registerHint}
          </p>
        </div>

        {/* Login / Register tabs */}
        <div className="grid grid-cols-2 gap-2 bg-slate-100 rounded-xl p-1 mb-5">
          <button
            type="button"
            onClick={() => changeMode('login')}
            className={`rounded-lg py-2 text-sm font-semibold ${
              mode === 'login'
                ? 'bg-white shadow text-blue-700'
                : 'text-slate-600'
            }`}
          >
            <LockKeyhole size={14} className="inline mr-1" />
            {words.login}
          </button>

          <button
            type="button"
            onClick={() => changeMode('register')}
            className={`rounded-lg py-2 text-sm font-semibold ${
              mode === 'register'
                ? 'bg-white shadow text-blue-700'
                : 'text-slate-600'
            }`}
          >
            <UserPlus size={14} className="inline mr-1" />
            {words.register}
          </button>
        </div>

        {/* Login */}
        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <label className="block text-sm font-medium">
              {words.pin}

              <input
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                maxLength={6}
                value={pin}
                onChange={(e) =>
                  setPin(
                    e.target.value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                placeholder="••••••"
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 tracking-[0.6em] text-center text-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busy || pin.length !== 6}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3"
            >
              {busy ? words.wait : words.signIn}
            </button>
          </form>
        )}

        {/* Registration */}
        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={words.name}
              className="w-full rounded-xl border border-slate-300 p-3"
              required
            />

            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={words.phone}
              className="w-full rounded-xl border border-slate-300 p-3"
            />

            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder={words.upi}
              className="w-full rounded-xl border border-slate-300 p-3"
            />

            <label className="block text-sm font-medium">
              {words.createPin}

              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={6}
                value={pin}
                onChange={(e) =>
                  setPin(
                    e.target.value.replace(/\D/g, '').slice(0, 6)
                  )
                }
                placeholder="••••••"
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 tracking-[0.6em] text-center text-lg"
              />
            </label>

            <button
              type="submit"
              disabled={busy || pin.length !== 6}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold py-3"
            >
              {busy ? words.wait : words.create}
            </button>
          </form>
        )}

        {/* Error */}
        {error && (
          <p className="mt-4 rounded-lg bg-red-50 text-red-700 text-sm p-3">
            {error}
          </p>
        )}

      </section>
    </main>
  );
}
