
/**
 * TradeCompanion UPI — Flask Backend API Client
 */


async function requestJson(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();

  const headers = {
    ...(options.body instanceof FormData
      ? {}
      : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  // Fetch CSRF token before every request that changes data
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfRes = await fetch('/api/csrf-token', {
      method: 'GET',
      credentials: 'include',
    });

    const csrfData = await csrfRes.json().catch(() => ({}));

    console.log('CSRF status:', csrfRes.status);
console.log('CSRF response:', csrfData);
console.log(
  'CSRF cookies:',
  document.cookie
);

    if (!csrfRes.ok || !csrfData.csrfToken) {
      throw new Error(
        csrfData.error || 'Unable to obtain CSRF security token.'
      );
    }

    headers['X-CSRF-Token'] = csrfData.csrfToken;
  }

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data;
}


export const api = {
  bootstrap: () => requestJson('/api/bootstrap'),

  updateBalance: (balance) =>
    requestJson('/api/balance', {
      method: 'POST',
      body: JSON.stringify({ balance }),
    }),

  updateMerchantBalance: (merchantId, initialFloat) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/balance`,
      {
        method: 'POST',
        body: JSON.stringify({ initialFloat }),
      }
    ),

  listTransactions: ({
    source = 'All',
    direction = 'All',
    merchantId = '',
    q = '',
    limit = 50,
    offset = 0,
  } = {}) => {
    const params = new URLSearchParams({
      source,
      direction,
      q,
      limit: String(limit),
      offset: String(offset),
    });

    if (merchantId) params.set('merchantId', merchantId);

    return requestJson(`/api/transactions?${params.toString()}`);
  },

  createTransaction: (payload) =>
    requestJson('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerMerchant: (payload) =>
    requestJson('/api/merchants/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginMerchant: ({ merchantId, passcode }) =>
    requestJson('/api/merchants/login', {
      method: 'POST',
      body: JSON.stringify({ merchantId, passcode }),
    }),
    
      logoutMerchant: () =>
    requestJson('/api/merchants/logout', {
      method: 'POST',
    }),

  logoutUser: () =>
    requestJson('/api/users/logout', {
      method: 'POST',
    }),

  // Delete a registered merchant after verifying their six-digit PIN.
  deleteMerchant: (merchantId, passcode) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}`,
      {
        method: 'DELETE',
        body: JSON.stringify({ passcode }),
      }
    ),

  registerUser: (payload) =>
    requestJson('/api/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginUser: ({ pin }) =>
    requestJson('/api/users/login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  upgradeUserPin: ({ upiId, legacyPin, pin }) =>
    requestJson('/api/users/upgrade-pin', {
      method: 'POST',
      body: JSON.stringify({ upiId, legacyPin, pin }),
    }),

  getMerchantDashboard: (merchantId, date = '', scope = 'all') => {
    const params = new URLSearchParams();

    if (date) params.set('date', date);
    if (scope && scope !== 'all') params.set('scope', scope);

    const qs = params.toString() ? `?${params.toString()}` : '';

    return requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/dashboard${qs}`
    );
  },

  getMerchantReport: (merchantId, period = 'daily', date = '') => {
    const params = new URLSearchParams({ period });

    if (date) params.set('date', date);

    return requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/report?${params.toString()}`
    );
  },

  getAiStatus: () => requestJson('/api/ai/status'),

  setBackendGeminiKey: (apiKey) =>
    requestJson('/api/ai/config', {
      method: 'POST',
      body: JSON.stringify({ apiKey }),
    }),

  getChatHistory: (merchantId, lang = 'en') =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/chat/history?lang=${encodeURIComponent(lang)}`
    ),

  clearChatHistory: (merchantId, language = 'en') =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/chat/clear`,
      {
        method: 'POST',
        body: JSON.stringify({ language }),
      }
    ),

  askMerchant: (merchantId, {
    question,
    date = '',
    language = 'en',
  }) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/ask`,
      {
        method: 'POST',
        body: JSON.stringify({ question, date, language }),
      }
    ),

  agentDecision: ({ proposal, decision, merchantId }) =>
    requestJson('/api/agent/decision', {
      method: 'POST',
      body: JSON.stringify({ proposal, decision, merchantId }),
    }),

  uploadDatasetFile: (file, merchantId = null) => {
    const fd = new FormData();
    fd.append('file', file);

    if (merchantId) fd.append('merchantId', merchantId);

    return requestJson('/api/dataset/upload', {
      method: 'POST',
      body: fd,
    });
  },

  reloadDefaultDataset: () =>
    requestJson('/api/dataset/reload', {
      method: 'POST',
    }),

  clearDataset: () =>
    requestJson('/api/dataset/clear', {
      method: 'POST',
    }),

  getManualProfile: (merchantId) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/manual-profile`
    ),

  saveManualBusinessEntry: (merchantId, payload) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/manual-entry`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  deleteManualEntry: (merchantId, txnId) =>
    requestJson(
      `/api/merchants/${encodeURIComponent(merchantId)}/manual-entry/${encodeURIComponent(txnId)}`,
      {
        method: 'DELETE',
      }
    ),
};
