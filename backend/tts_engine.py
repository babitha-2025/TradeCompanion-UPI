"""
Crystal-Clear Neural Text-to-Speech Engine (Python edge-tts)
- Indian English: en-IN-NeerjaNeural
- Kannada (ಕನ್ನಡ): kn-IN-SapnaNeural
Produces smooth, uninterrupted MP3 audio with in-memory caching.
"""
import asyncio
import hashlib
import re

try:
    import edge_tts
except ImportError:
    edge_tts = None

VOICE_MAP = {
    "en": "en-IN-NeerjaNeural",
    "kn": "kn-IN-SapnaNeural",
}

_TTS_CACHE = {}
_MAX_CACHE = 80


def clean_speech_text(text: str, lang: str = "en") -> str:
    s = str(text or "")
    s = re.sub(r"\*\*", "", s)
    s = re.sub(r"\*", "", s)
    s = re.sub(r"#+\s*", "", s)
    s = s.replace("•", ", ").replace("·", ", ").replace("→", ", ")
    s = re.sub(r"[👋🎙️✨📊🔥✅⚠️]", "", s)
    if lang == "kn":
        s = s.replace("₹", "ರೂಪಾಯಿ ")
    else:
        s = s.replace("₹", "rupees ")
    s = re.sub(r"\n+", ". ", s)
    s = re.sub(r"\s{2,}", " ", s).strip()
    # Keep spoken audio crisp and smooth (max ~600 chars)
    if len(s) > 600:
        cut = s[:600]
        last_dot = max(cut.rfind("."), cut.rfind("?"), cut.rfind("!"))
        s = cut[: last_dot + 1] if last_dot > 200 else cut
    return s


async def _generate_mp3_async(text: str, voice: str) -> bytes:
    communicate = edge_tts.Communicate(text=text, voice=voice, rate="+0%")
    chunks = []
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.append(chunk["data"])
    return b"".join(chunks)


def synthesize_mp3(text: str, lang: str = "en") -> bytes:
    if edge_tts is None:
        raise RuntimeError("edge-tts is not installed")

    norm_lang = "kn" if str(lang).lower().startswith("kn") else "en"
    cleaned = clean_speech_text(text, norm_lang)
    if not cleaned:
        raise ValueError("Empty text for TTS")

    cache_key = hashlib.sha256(f"{norm_lang}::{cleaned}".encode("utf-8")).hexdigest()
    if cache_key in _TTS_CACHE:
        return _TTS_CACHE[cache_key]

    voice = VOICE_MAP[norm_lang]
    loop = asyncio.new_event_loop()
    try:
        audio_bytes = loop.run_until_complete(
            asyncio.wait_for(_generate_mp3_async(cleaned, voice), timeout=4.0)
        )
    finally:
        loop.close()

    if not audio_bytes:
        raise RuntimeError("TTS returned empty audio")

    if len(_TTS_CACHE) >= _MAX_CACHE:
        _TTS_CACHE.pop(next(iter(_TTS_CACHE)))
    _TTS_CACHE[cache_key] = audio_bytes
    return audio_bytes
