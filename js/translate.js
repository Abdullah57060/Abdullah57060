/* English → Arabic translation of chapter content, so English books can be read and heard in Arabic.
   Tries, in order:
   1. Claude (if the user added a Claude API key): best for medical wording.
   2. The browser's built-in on-device translator (Chrome on computers): free and private.
   3. MyMemory's free online translation service: works everywhere, with a small daily limit. */
(function () {
  const PT = (window.PT = window.PT || {});
  const T = (s, v) => (PT.t ? PT.t(s, v) : s);
  const MYMEMORY = "https://api.mymemory.translated.net/get";

  // Resolve with the promise's value, or with `fallback` if it takes longer than ms.
  const within = (promise, ms, fallback = null) => Promise.race([promise, new Promise((r) => setTimeout(() => r(fallback), ms))]);

  async function chromeTranslator(onStatus) {
    if (!("Translator" in self)) return null;
    try {
      const opts = { sourceLanguage: "en", targetLanguage: "ar" };
      // Some browsers expose the API but never answer: don't wait for them.
      const av = await within(self.Translator.availability(opts), 3000, "unavailable");
      if (av === "unavailable") return null;
      let lastProgress = Date.now();
      const created = self.Translator.create({
        ...opts,
        monitor(m) {
          m.addEventListener("downloadprogress", (e) => {
            lastProgress = Date.now();
            onStatus && onStatus(T("Downloading the Arabic translation model… {p}%", { p: Math.round((e.loaded || 0) * 100) }));
          });
        }
      });
      created.catch(() => {});
      // Wait while the model is ready or still downloading; give up after 10 s without progress.
      for (;;) {
        const tr = await within(created, 1000, null);
        if (tr) return tr;
        if (Date.now() - lastProgress > 10000) return null;
      }
    } catch (_) {
      return null;
    }
  }

  // MyMemory accepts up to 500 characters per request, so split long passages at sentence ends.
  function pieces(text, max = 450) {
    const parts = String(text).match(/[^.!?;\n]+[.!?;\n]*\s*/g) || [text];
    const out = [];
    let cur = "";
    for (const p of parts) {
      if ((cur + p).length > max && cur) { out.push(cur); cur = ""; }
      if (p.length > max) { for (let i = 0; i < p.length; i += max) out.push(p.slice(i, i + max)); continue; }
      cur += p;
    }
    if (cur) out.push(cur);
    return out;
  }

  async function myMemory(text) {
    const res = await fetch(`${MYMEMORY}?langpair=en|ar&q=${encodeURIComponent(text)}`);
    const j = await res.json().catch(() => ({}));
    const out = (j.responseData && j.responseData.translatedText) || "";
    if (j.responseStatus == 429 || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(out)) {
      throw new Error(T("The free translation service's daily limit has been reached. Try again tomorrow, use Chrome on a computer, or add a Claude API key in Settings."));
    }
    if (!res.ok || j.responseStatus >= 400) throw new Error(T("Translation failed. Check your internet connection and try again."));
    return out;
  }

  /* texts: array of English strings. Returns { out: array of Arabic strings, method }. */
  async function toArabic(texts, onProgress, onStatus) {
    const items = texts.map((x) => String(x || "").trim());
    let lastErr = null;
    onStatus && onStatus(T("Translating… {p}%", { p: 0 }));

    if (PT.AI && PT.AI.hasKey()) {
      try {
        onStatus && onStatus(T("Translating with Claude…"));
        return { out: await PT.AI.translate(items, onProgress), method: "claude" };
      } catch (e) { lastErr = e; }
    }

    const tr = await chromeTranslator(onStatus);
    if (tr) {
      try {
        onStatus && onStatus(T("Translating on this device…"));
        const out = [];
        for (let i = 0; i < items.length; i++) {
          const ar = items[i] ? await within(tr.translate(items[i]), 30000, null) : "";
          if (ar === null) throw new Error(T("Translation failed. Check your internet connection and try again."));
          out.push(ar);
          onProgress && onProgress((i + 1) / items.length);
        }
        return { out, method: "device" };
      } catch (e) { lastErr = e; }
    }

    try {
      onStatus && onStatus(T("Translating online…"));
      const out = [];
      for (let i = 0; i < items.length; i++) {
        let ar = "";
        for (const p of items[i] ? pieces(items[i]) : []) ar += (await myMemory(p)) + " ";
        out.push(ar.trim());
        onProgress && onProgress((i + 1) / items.length);
      }
      return { out, method: "online" };
    } catch (e) {
      throw lastErr && !/daily limit/.test(e.message) ? lastErr : e;
    }
  }

  PT.Translate = { toArabic, pieces };
})();
