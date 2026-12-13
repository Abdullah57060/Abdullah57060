/* Optional AI tutor. Calls the Claude Messages API directly from the browser with the
   user's own API key (stored only in this browser's localStorage). Raw fetch is used
   because this is a no-build static app with no bundler for the SDK. */
(function () {
  const PT = (window.PT = window.PT || {});
  const ENDPOINT = "https://api.anthropic.com/v1/messages";
  const MODEL = "claude-opus-5-5";

  const SYSTEM = `You are an expert physical therapy educator and clinical tutor inside a "Physical Therapy Library" app.
You explain textbook content to physiotherapy students, clinicians and patients.
Write in clear, warm, plain language; define every technical term the first time you use it.
Use short Markdown sections with headings (##), bullet points and **bold** key terms. No tables.
Be evidence-based: prefer current clinical practice guidelines, systematic reviews and RCTs, and name the key source (author, journal, year) when you state a recommendation. Give the strength of evidence (strong / moderate / limited or expert opinion).
If the provided text makes a claim that conflicts with current evidence or is outdated, point this out politely and explain the current view.
For every exercise you mention, state its purpose and why it helps (the mechanism or evidence).
Never invent references; if you are not sure of a source, describe the evidence without citing it.
Base your explanation on the provided text; when you add widely accepted clinical knowledge, say so.
Always remind that the content is educational and not a substitute for an in-person assessment when giving clinical advice.`;

  const MODES = {
    explain: "Explain this chapter simply, as if teaching a first-year physiotherapy student. Include: ## Big picture, ## Explained step by step, ## Key terms in plain words, ## Remember this (3–5 bullets).",
    clinical: "Turn this chapter into clinical application. Include: ## Clinical reasoning, ## Assessment (history, special tests, outcome measures), ## Differential diagnosis to consider (with distinguishing features), ## Treatment & exercise prescription (with dosage), ## Red flags & when to refer.",
    patient: "Rewrite the key messages of this chapter for a patient with no medical background, at about a 12-year-old reading level. Include: ## What this means for you, ## What you can do (simple exercises and advice), ## When to get help.",
    exam: "Create exam revision material from this chapter: ## 10 multiple-choice questions (4 options each, mark the answer and explain why), ## 3 short clinical case questions with model answers.",
    audio: "Write a friendly spoken audio-lesson script (about 400–600 words) that teaches this chapter. No Markdown, no headings, no bullet points — just natural spoken paragraphs that will be read aloud."
  };

  const T = (s) => (PT.t ? PT.t(s) : s);
  const ARABIC_NOTE = "\n\nWrite your whole answer in clear Modern Standard Arabic (العربية الفصحى), whatever the language of the chapter. The first time you use a medical term, give the common English term in brackets after the Arabic, e.g. الرباط الصليبي الأمامي (ACL). Follow the requested format, translating any headings into Arabic.";

  async function stream({ chapterTitle, bookTitle, text, mode, question, onText, lang }) {
    const key = PT.Store.getApiKey();
    if (!key) throw new Error(T("Add your Claude API key in Settings to use the AI tutor."));
    const task = (question
      ? `Answer this question about the chapter: ${question}`
      : MODES[mode] || MODES.explain) + (lang === "ar" ? ARABIC_NOTE : "");

    let res;
    try {
      res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2026-10-21",
        "anthropic-beta": "server-side-fallback-2026-07-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 16000,
        stream: true,
        output_config: { effort: "medium" },
        fallbacks: "default",
        system: SYSTEM,
        messages: [{
          role: "user",
          content: `<book title="${bookTitle}">\n<chapter title="${chapterTitle}">\n${text}\n</chapter>\n</book>\n\n${task}`
        }]
      })
      });
    } catch (netErr) {
      throw new Error(T("Couldn't reach the Claude API from this page. If you're viewing the app inside a hosted preview, network calls are blocked there; open your own copy of the app (see README) to use the AI tutor."));
    }

    if (!res.ok) {
      let msg = res.status + " " + res.statusText;
      try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (_) {}
      if (res.status === 401) msg = T("Invalid API key. Check it in Settings.");
      if (res.status === 429) msg = T("Rate limited — please wait a moment and try again.");
      throw new Error(msg);
    }

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", full = "", stopReason = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue;
        let ev;
        try { ev = JSON.parse(line.slice(5)); } catch (_) { continue; }
        if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") {
          full += ev.delta.text;
          onText && onText(full);
        } else if (ev.type === "message_delta" && ev.delta) {
          stopReason = ev.delta.stop_reason || stopReason;
        } else if (ev.type === "error") {
          throw new Error((ev.error && ev.error.message) || "Stream error");
        }
      }
    }
    if (stopReason === "refusal") throw new Error(T("The AI declined this request. Try a different chapter or question."));
    if (stopReason === "max_tokens") full += "\n\n" + T("*(Response was cut off — try a smaller section.)*");
    return full;
  }

  /* Translate a list of English passages into Arabic with Claude. Returns an array of the same length. */
  const TR_SYSTEM = `You translate physiotherapy and medical study material from English into clear Modern Standard Arabic for Arabic-speaking physiotherapy students and patients.
Keep the meaning exact and complete; do not summarise, add or drop information.
Keep numbers, units, abbreviations (ACL, MRI, ROM) and named areas (e.g. Brodmann area 44) as they are.
The first time a technical term appears in a passage, write the Arabic term followed by the English term in brackets, e.g. التلفيف الجبهي السفلي (inferior frontal gyrus).
You receive a JSON array of strings. Reply with only a JSON array of the Arabic translations: same length, same order, no other text.`;

  async function translate(texts, onProgress) {
    const key = PT.Store.getApiKey();
    if (!key) throw new Error(T("Add your Claude API key in Settings to use the AI tutor."));
    // Batch passages so each request stays well within the output limit.
    const batches = [];
    let cur = [], size = 0;
    texts.forEach((x, i) => {
      if (cur.length && size + x.length > 6000) { batches.push(cur); cur = []; size = 0; }
      cur.push(i); size += x.length;
    });
    if (cur.length) batches.push(cur);
    const out = new Array(texts.length).fill("");
    let done = 0;
    for (const idxs of batches) {
      let res;
      try {
        res = await fetch(ENDPOINT, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2026-10-21",
            "anthropic-beta": "server-side-fallback-2026-07-01",
            "anthropic-dangerous-direct-browser-access": "true"
          },
          body: JSON.stringify({
            model: MODEL,
            max_tokens: 16000,
            output_config: { effort: "low" },
            fallbacks: "default",
            system: TR_SYSTEM,
            messages: [{ role: "user", content: JSON.stringify(idxs.map((i) => texts[i])) }]
          })
        });
      } catch (netErr) {
        throw new Error(T("Couldn't reach the Claude API from this page. If you're viewing the app inside a hosted preview, network calls are blocked there; open your own copy of the app (see README) to use the AI tutor."));
      }
      if (!res.ok) {
        let msg = res.status + " " + res.statusText;
        try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (_) {}
        if (res.status === 401) msg = T("Invalid API key. Check it in Settings.");
        if (res.status === 429) msg = T("Rate limited — please wait a moment and try again.");
        throw new Error(msg);
      }
      const j = await res.json();
      if (j.stop_reason === "refusal") throw new Error(T("The AI declined this request. Try a different chapter or question."));
      const txt = (j.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
      let arr;
      try { arr = JSON.parse(txt.slice(txt.indexOf("["), txt.lastIndexOf("]") + 1)); } catch (_) { arr = null; }
      if (!Array.isArray(arr) || arr.length !== idxs.length) throw new Error(T("Translation came back incomplete."));
      idxs.forEach((i, k) => (out[i] = String(arr[k] || "")));
      done += idxs.length;
      onProgress && onProgress(done / texts.length);
    }
    return out;
  }

  /* Very small Markdown renderer (headings, bullets, numbered lists, bold, italics). Input is escaped first. */
  function md(src) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>");
    const out = [];
    let list = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (const raw of src.split("\n")) {
      const line = raw.trimEnd();
      let m;
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { close(); const l = Math.min(4, m[1].length + 1); out.push(`<h${l}>${inline(m[2])}</h${l}>`); }
      else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push(`<li>${inline(m[1])}</li>`); }
      else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push(`<li>${inline(m[1])}</li>`); }
      else if (!line.trim()) { close(); }
      else { close(); out.push(`<p>${inline(line)}</p>`); }
    }
    close();
    return out.join("\n");
  }

  PT.AI = { stream, translate, md, MODES, hasKey: () => !!PT.Store.getApiKey() };
})();
