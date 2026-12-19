/**
 * Crystal-Clear Bilingual Voice Engine (English & Kannada)
 * 1. Primary: Studio Neural MP3 via Python backend POST /api/tts (edge-tts: en-IN-NeerjaNeural & kn-IN-SapnaNeural)
 *    — Zero stuttering, zero Chrome cutoff bugs, authentic Kannada & Indian English pronunciation!
 * 2. Fallback: Fixed chunked browser Web Speech API if backend TTS is offline.
 */

let currentAudio = null;
let currentAudioUrl = null;
let currentFetchController = null;
let speechSeqId = 0;

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined';
}

export function isSpeechRecognitionSupported() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  );
}

export function cleanTextForSpeech(text = '', lang = 'en') {
  let cleaned = String(text || '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/•/g, ', ')
    .replace(/·/g, ', ')
    .replace(/#+\s*/g, '')
    .replace(/👋|🎙️|✨|→/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (lang === 'kn') {
    cleaned = cleaned.replace(/₹/g, 'ರೂಪಾಯಿ ');
  } else {
    cleaned = cleaned.replace(/₹/g, 'rupees ');
  }
  return cleaned;
}

export function stopSpeaking() {
  speechSeqId += 1;

  if (currentFetchController) {
    try {
      currentFetchController.abort();
    } catch {
      // ignore
    }
    currentFetchController = null;
  }

  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.src = '';
    } catch {
      // ignore
    }
    currentAudio = null;
  }

  if (currentAudioUrl) {
    try {
      URL.revokeObjectURL(currentAudioUrl);
    } catch {
      // ignore
    }
    currentAudioUrl = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

function splitIntoChunks(text, maxLen = 140) {
  const sentences = text.split(/(?<=[.!?।])\s+/).filter(Boolean);
  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + ' ' + s).trim().length <= maxLen) {
      buf = (buf + ' ' + s).trim();
    } else {
      if (buf) chunks.push(buf);
      buf = s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length ? chunks : [text];
}

function fallbackBrowserSpeak(text, { lang = 'en', seq, onStart, onEnd }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  const bcp47 = lang === 'kn' ? 'kn-IN' : 'en-IN';
  const cleaned = cleanTextForSpeech(text, lang);
  const chunks = splitIntoChunks(cleaned, 140);

  const voices = window.speechSynthesis.getVoices();
  const shortCode = lang === 'kn' ? 'kn' : 'en';
  const chosenVoice =
    voices.find((v) => v.lang?.toLowerCase() === bcp47.toLowerCase()) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(shortCode)) ||
    null;

  // Delay 70ms after any prior cancel() to avoid Chrome's broken-audio race condition
  setTimeout(() => {
    if (seq !== speechSeqId) return;
    let idx = 0;

    const speakNext = () => {
      if (seq !== speechSeqId) return;
      if (idx >= chunks.length) {
        onEnd?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      utter.lang = bcp47;
      utter.rate = 0.98;
      if (chosenVoice) utter.voice = chosenVoice;

      // Hold global ref so Chrome never garbage-collects mid-sentence!
      window.__tcActiveUtter = utter;

      if (idx === 0) {
        utter.onstart = () => {
          if (seq === speechSeqId) onStart?.();
        };
      }
      utter.onend = () => {
        idx += 1;
        speakNext();
      };
      utter.onerror = () => {
        onEnd?.();
      };

      window.speechSynthesis.speak(utter);
    };

    speakNext();
  }, 70);
}

/**
 * Speaks text smoothly using Python Neural TTS (MP3), falling back to chunked browser TTS if offline.
 */
export async function speakText(text, { lang = 'en', onStart, onEnd, onError } = {}) {
  stopSpeaking();
  const seq = speechSeqId;
  const normLang = lang === 'kn' ? 'kn' : 'en';
  const cleaned = cleanTextForSpeech(text, normLang);
  if (!cleaned) {
    onEnd?.();
    return;
  }

  const controller = new AbortController();
  currentFetchController = controller;
  // Fast 2.5s timeout so voice NEVER stalls on slow internet — seamlessly uses instant local voice fallback
  const fetchTimeout = setTimeout(() => {
    try {
      controller.abort();
    } catch {
      // ignore
    }
  }, 2500);

  // Create Audio element synchronously inside the user-click call stack so Chrome preserves autoplay permission
  const audio = new Audio();
  audio.preload = 'auto';
  currentAudio = audio;

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleaned, lang: normLang }),
      signal: controller.signal,
    });
    clearTimeout(fetchTimeout);

    if (seq !== speechSeqId) return;
    if (!res.ok) throw new Error('Neural TTS unavailable');

    const blob = await res.blob();
    if (seq !== speechSeqId) return;

    const url = URL.createObjectURL(blob);
    currentAudioUrl = url;
    audio.src = url;

    audio.onplay = () => {
      if (seq === speechSeqId) onStart?.();
    };
    audio.onended = () => {
      if (seq === speechSeqId) {
        onEnd?.();
      }
      if (currentAudioUrl === url) {
        URL.revokeObjectURL(url);
        currentAudioUrl = null;
      }
    };
    audio.onerror = () => {
      if (seq === speechSeqId) {
        fallbackBrowserSpeak(cleaned, { lang: normLang, seq, onStart, onEnd });
      }
    };

    await audio.play();
  } catch (err) {
    clearTimeout(fetchTimeout);
    if (seq !== speechSeqId) return;
    // Whether timed out or offline, seamlessly use instant local voice (zero long waiting!)
    fallbackBrowserSpeak(cleaned, { lang: normLang, seq, onStart, onEnd });
    if (err?.name !== 'AbortError') {
      onError?.(err);
    }
  }
}

export function startVoiceRecognition({ lang = 'en', onReady, onInterim, onResult, onError, onEnd }) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    onError?.('Voice input requires Chrome or Edge browser.');
    return null;
  }

  const recognition = new SpeechRec();
  recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
  // continuous = false is Chrome/Edge's fastest low-latency mode (~200ms streaming, zero buffering lag)
  // Manual send only — never auto-submits!
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finalTranscript = '';
  let latestText = '';
  let noSpeechTimer = null;

  const clearTimers = () => {
    if (noSpeechTimer) {
      clearTimeout(noSpeechTimer);
      noSpeechTimer = null;
    }
  };

  recognition.onstart = () => {
    onReady?.();
    noSpeechTimer = setTimeout(() => {
      if (!latestText && !finalTranscript) {
        try {
          recognition.stop();
        } catch {
          // ignore
        }
        onError?.(
          lang === 'kn'
            ? 'ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ — ಮೈಕ್ ಒತ್ತಿ ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ.'
            : "Didn't hear anything — tap the mic and speak clearly."
        );
      }
    }, 6500);
  };

  recognition.onresult = (event) => {
    clearTimers();

    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const chunk = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript = `${finalTranscript} ${chunk}`.trim();
      } else {
        interim = `${interim} ${chunk}`.trim();
      }
    }

    latestText = `${finalTranscript} ${interim}`.trim();
    if (latestText) {
      onInterim?.(latestText);
    }
  };

  recognition.onerror = (event) => {
    clearTimers();
    if (event.error === 'aborted') return;
    if (event.error === 'no-speech') {
      onError?.(
        lang === 'kn'
          ? 'ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ — ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'No speech detected — tap the mic and try again.'
      );
      return;
    }
    if (event.error === 'network') {
      onError?.(
        lang === 'kn'
          ? 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ನಿಧಾನವಾಗಿದೆ — ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ.'
          : 'Browser speech service needs internet — you can type your question directly.'
      );
      return;
    }
    onError?.(
      event.error === 'not-allowed'
        ? 'Microphone permission denied. Allow mic access in browser address bar.'
        : `Voice error: ${event.error}`
    );
  };

  recognition.onend = () => {
    clearTimers();
    const text = (finalTranscript || latestText).trim();
    if (text) {
      onResult?.(text);
    }
    onEnd?.();
  };

  try {
    recognition.start();
  } catch (err) {
    clearTimers();
    onError?.(err.message || 'Could not start microphone.');
    return null;
  }

  return {
    stop: () => {
      clearTimers();
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
    abort: () => {
      clearTimers();
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}
