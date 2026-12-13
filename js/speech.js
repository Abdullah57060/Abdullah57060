/* Audio narration. Two engines:
   - "device": the browser's built-in Web Speech API (free, works offline on most devices).
   - "eleven": ElevenLabs natural voices, called from the browser with the user's own API key
     (stored only in this browser's localStorage). Generated clips are saved in the browser's
     Cache Storage so listening to the same text again uses no credits. If ElevenLabs fails
     (bad key, out of credits, offline) narration carries on with the device voice. */
(function () {
  const PT = (window.PT = window.PT || {});
  const synth = window.speechSynthesis;
  const EL_API = "https://api.elevenlabs.io/v1";
  const EL_KEY = "pt.elevenKey";
  const CACHE = "pt-tts-v1";
  const EL_MODELS = [
    { id: "eleven_flash_v2_5", name: "Flash: fast and uses half the credits" },
    { id: "eleven_multilingual_v2", name: "Multilingual v2: richest, most natural" }
  ];
  // ElevenLabs default voices, used when the voice list can't be loaded (e.g. a key without "Voices: read").
  const EL_DEFAULT_VOICES = [
    { voice_id: "JBFqnCBsd6RMkjVDRZzb", name: "George", labels: { accent: "british" } },
    { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", labels: { accent: "american" } },
    { voice_id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", labels: { accent: "british" } },
    { voice_id: "nPczCjzI2devNBz1zQrb", name: "Brian", labels: { accent: "american" } }
  ];

  let queue = [], pos = 0, playing = false, paused = false, listeners = [];
  let engine = "device";   // engine for the current playback (may fall back mid-way)
  let token = 0;           // bumps on stop/skip so late network replies are ignored
  let notice = "";         // message for the UI, e.g. why ElevenLabs was skipped
  const audio = typeof Audio !== "undefined" ? new Audio() : null;
  const clips = new Map(); // in-memory: cache key -> Promise<object URL>

  let settings = {};
  try { settings = JSON.parse(localStorage.getItem("pt.voice") || "{}") || {}; } catch { settings = {}; }
  settings.rate = settings.rate || 1;
  settings.engine = settings.engine || "device";
  settings.elModel = settings.elModel || EL_MODELS[0].id;
  settings.elVoice = settings.elVoice || EL_DEFAULT_VOICES[0].voice_id;

  const T = (s) => (PT.t ? PT.t(s) : s);
  const ARABIC = /[\u0600-\u06FF]/g;
  // A chunk counts as Arabic when it has more Arabic letters than Latin ones.
  const isArabic = (s) => (String(s).match(ARABIC) || []).length > (String(s).match(/[A-Za-z]/g) || []).length;
  const elKey = () => localStorage.getItem(EL_KEY) || "";
  const elReady = () => settings.engine === "eleven" && !!elKey() && !!audio;

  function emit() {
    const state = { playing, paused, pos, total: queue.length, current: queue[pos] && queue[pos].label, engine, notice };
    listeners.forEach((fn) => fn(state));
  }

  function voices() {
    return synth ? synth.getVoices() : [];
  }

  function chunk(text, max) {
    // Short chunks avoid Chrome cutting off long utterances; ElevenLabs gets longer ones
    // for better flow and fewer requests.
    const parts = String(text).replace(/\s+/g, " ").match(/[^.!?؟]+[.!?؟]*\s*/g) || [text];
    const out = [];
    let cur = "";
    for (const p of parts) {
      if ((cur + p).length > max && cur) { out.push(cur.trim()); cur = ""; }
      cur += p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function buildQueue(sections, eleven) {
    const q = [];
    sections.forEach((s) => {
      const parts = chunk(s.text, eleven ? 900 : 220);
      if (s.label) {
        if (eleven && parts.length) parts[0] = s.label + ". " + parts[0];
        else q.push({ label: s.label, text: s.label + "." });
      }
      parts.forEach((c) => q.push({ label: s.label, text: c }));
    });
    return q;
  }

  /* ---------- Device voice ---------- */
  function speakDevice() {
    if (!synth) { stop(); return; }
    const item = queue[pos];
    const u = new SpeechSynthesisUtterance(item.text);
    u.rate = settings.rate;
    const all = voices();
    let v;
    if (isArabic(item.text)) {
      // Arabic text: the chosen Arabic voice, else any Arabic voice on the device.
      v = all.find((x) => x.voiceURI === settings.arVoice) || all.find((x) => /^ar[-_]SA/i.test(x.lang)) || all.find((x) => /^ar\b/i.test(x.lang));
      u.lang = v ? v.lang : "ar-SA";
    } else {
      v = all.find((x) => x.voiceURI === settings.voice);
      if (!v && all.some((x) => x.default && /^ar\b/i.test(x.lang))) { v = all.find((x) => /^en\b/i.test(x.lang)); }
    }
    if (v) { u.voice = v; u.lang = v.lang; }
    u.onend = () => { if (!playing) return; pos++; emit(); speakNext(); };
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") { pos++; speakNext(); } };
    synth.speak(u);
    emit();
  }

  /* ---------- ElevenLabs ---------- */
  async function hash(s) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return "h" + (h >>> 0) + "-" + s.length;
  }

  class ElevenError extends Error {
    constructor(message, fatal) { super(message); this.fatal = fatal; }
  }

  async function explain(res) {
    let detail = "";
    try { const j = await res.json(); detail = (j.detail && (j.detail.message || j.detail.status || j.detail)) || ""; } catch { /* not JSON */ }
    detail = typeof detail === "string" ? detail : "";
    if (res.status === 401) return new ElevenError(T("ElevenLabs didn't accept the API key") + (detail ? `: ${detail}` : T(". Check it in Settings.")), true);
    if (res.status === 402 || /quota|credit/i.test(detail)) return new ElevenError(T("Your ElevenLabs credits have run out for this month."), true);
    if (res.status === 429) return new ElevenError(T("ElevenLabs is busy (too many requests). Try again in a moment."), false);
    return new ElevenError(T("ElevenLabs error ") + res.status + (detail ? `: ${detail}` : ""), false);
  }

  async function fetchClip(text, voiceId, modelId, key) {
    const id = await hash([voiceId, modelId, text].join("|"));
    const cacheUrl = "https://pt-library.local/tts/" + id + ".mp3";
    let store = null;
    try { store = window.caches ? await caches.open(CACHE) : null; } catch { store = null; }
    if (store) {
      const hit = await store.match(cacheUrl);
      if (hit) return URL.createObjectURL(await hit.blob());
    }
    let res;
    try {
      res = await fetch(`${EL_API}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": key, accept: "audio/mpeg" },
        // Flash v2.5 accepts a language hint, which helps short Arabic clips; other models detect it.
        body: JSON.stringify(Object.assign({ text, model_id: modelId }, modelId === "eleven_flash_v2_5" && isArabic(text) ? { language_code: "ar" } : {}))
      });
    } catch {
      throw new ElevenError(T("Couldn't reach ElevenLabs. Check your internet connection."), false);
    }
    if (!res.ok) throw await explain(res);
    const blob = await res.blob();
    if (store) { try { await store.put(cacheUrl, new Response(blob, { headers: { "content-type": "audio/mpeg" } })); } catch { /* storage full */ } }
    return URL.createObjectURL(blob);
  }

  function clip(i) {
    const item = queue[i];
    if (!item) return null;
    const k = [settings.elVoice, settings.elModel, item.text].join("|");
    if (!clips.has(k)) {
      const p = fetchClip(item.text, settings.elVoice, settings.elModel, elKey());
      p.catch(() => clips.delete(k));
      clips.set(k, p);
      if (clips.size > 80) {
        const [oldKey, old] = clips.entries().next().value;
        clips.delete(oldKey);
        old.then((u) => setTimeout(() => URL.revokeObjectURL(u), 60000), () => {});
      }
    }
    return clips.get(k);
  }

  function fallBack(err) {
    notice = err.message.replace(/[.!?؟]?$/, ".") + T(" Using the device voice instead.");
    engine = "device";
    // Re-split the rest of the narration into device-sized chunks.
    const rest = queue.slice(pos);
    const sections = [];
    rest.forEach((it) => {
      const last = sections[sections.length - 1];
      if (last && last.label === it.label) last.text += " " + it.text; else sections.push({ label: "", text: it.text, _label: it.label });
    });
    queue = [];
    sections.forEach((s) => chunk(s.text, 220).forEach((c) => queue.push({ label: s._label, text: c })));
    pos = 0;
    speakDevice();
  }

  function speakEleven() {
    const my = ++token;
    emit();
    const p = clip(pos);
    clip(pos + 1); // fetch the next part while this one plays
    p.then((url) => {
      if (my !== token || !playing) return;
      audio.src = url;
      audio.playbackRate = settings.rate;
      audio.onended = () => { if (my !== token || !playing) return; pos++; emit(); speakNext(); };
      audio.onerror = () => { if (my !== token || !playing) return; pos++; speakNext(); };
      if (!paused) audio.play().catch((e) => {
        if (my !== token) return;
        // Autoplay was blocked: show as paused so one tap on ▶ resumes.
        if (e && e.name === "NotAllowedError") { paused = true; emit(); }
      });
    }, (err) => {
      if (my !== token || !playing) return;
      if (synth) fallBack(err);
      else { notice = err.message; stop(); }
    });
  }

  // A tiny silent WAV, played inside the tap that starts narration, so iPhone Safari lets
  // the same <audio> element keep playing the clips that arrive later from the network.
  const SILENCE = (() => {
    const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    const w = (o, s) => [...s].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
    v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true); b.fill(128, 44);
    let s = ""; b.forEach((x) => (s += String.fromCharCode(x)));
    return "data:audio/wav;base64," + btoa(s);
  })();

  /* ---------- Shared controls ---------- */
  function speakNext() {
    if (!playing) return;
    if (pos >= queue.length) { stop(); return; }
    if (engine === "eleven") speakEleven(); else speakDevice();
  }

  /* sections: [{label, text}] */
  function play(sections) {
    stop();
    notice = "";
    engine = elReady() ? "eleven" : "device";
    if (engine === "device" && !synth) return;
    if (engine === "eleven") { audio.src = SILENCE; audio.play().catch(() => {}); }
    queue = buildQueue(sections, engine === "eleven");
    pos = 0; playing = true; paused = false;
    speakNext();
  }

  function pause() {
    if (!playing) return;
    if (engine === "eleven") {
      if (paused) { paused = false; audio.play().catch(() => {}); } else { paused = true; audio.pause(); }
    } else if (paused) { synth.resume(); paused = false; } else { synth.pause(); paused = true; }
    emit();
  }

  function stop() {
    playing = false; paused = false;
    token++;
    if (synth) synth.cancel();
    if (audio) { audio.pause(); audio.onended = audio.onerror = null; }
    emit();
  }

  function skip(delta) {
    if (!playing) return;
    pos = Math.max(0, Math.min(queue.length - 1, pos + delta));
    paused = false;
    if (engine === "eleven") { token++; audio.pause(); speakNext(); return; }
    synth.cancel();
    setTimeout(speakNext, 50);
  }

  function setRate(r) {
    settings.rate = r; save();
    if (audio && engine === "eleven") audio.playbackRate = r;
  }
  function setVoice(uri) { settings.voice = uri; save(); }
  function setArabicVoice(uri) { settings.arVoice = uri; save(); }
  function setEngine(e) { settings.engine = e === "eleven" ? "eleven" : "device"; save(); }
  function setElevenVoice(id) { settings.elVoice = id; save(); }
  function setElevenModel(id) { settings.elModel = id; save(); }
  function setElevenKey(k) { k ? localStorage.setItem(EL_KEY, k) : localStorage.removeItem(EL_KEY); }
  function save() { localStorage.setItem("pt.voice", JSON.stringify(settings)); }

  /* Voices on the user's ElevenLabs account. Falls back to the default voices. */
  async function elevenVoices(key = elKey()) {
    if (!key) return { voices: EL_DEFAULT_VOICES, error: "" };
    try {
      const res = await fetch(`${EL_API}/voices`, { headers: { "xi-api-key": key } });
      if (res.status === 401) {
        const err = await explain(res);
        // A key restricted to text-to-speech can't list voices but still works.
        if (/permission/i.test(err.message)) return { voices: EL_DEFAULT_VOICES, error: "" };
        return { voices: EL_DEFAULT_VOICES, error: err.message };
      }
      if (!res.ok) return { voices: EL_DEFAULT_VOICES, error: (await explain(res)).message };
      const j = await res.json();
      const list = (j.voices || []).map((v) => ({ voice_id: v.voice_id, name: v.name, labels: v.labels || {} }));
      return { voices: list.length ? list : EL_DEFAULT_VOICES, error: "" };
    } catch {
      return { voices: EL_DEFAULT_VOICES, error: T("Couldn't reach ElevenLabs. Check your internet connection.") };
    }
  }

  async function clearSavedAudio() {
    clips.clear();
    if (window.caches) await caches.delete(CACHE);
  }

  PT.Speech = { play, pause, stop, skip, setRate, setVoice, setArabicVoice, voices, settings, supported: !!synth || !!audio,
    deviceSupported: !!synth, onChange: (fn) => listeners.push(fn),
    setEngine, setElevenVoice, setElevenModel, setElevenKey, elevenKey: elKey, elevenVoices,
    elevenModels: EL_MODELS, clearSavedAudio, _buildQueue: buildQueue };
})();
