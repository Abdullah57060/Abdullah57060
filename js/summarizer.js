/* Offline book analysis: chapter detection, extractive summary, key points,
   keywords, glossary explanations, cross-links and quiz generation. */
(function (root) {
  const PT = (root.PT = root.PT || {});

  const STOP = new Set(("a about above after again against all also am an and any are aren't as at be because been before being below between both but by can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself yourselves may might must will shall often usually typically called such however also one two three first second within without per via e.g i.e etc much many well use used using include includes including like can may become becomes based new commonly common chapter part section people person patients patient").split(/\s+/));

  // Common Arabic function words (compared after removing diacritics).
  ("في من إلى الى على عن مع أن ان إن كان كانت يكون تكون هذا هذه ذلك تلك التي الذي الذين هو هي هم هن نحن أنت انت ما لا لم لن قد ثم أو او بل كل بعض غير بين عند حتى إذا اذا كما أي اي أيضا ايضا وهو وهي وقد ولا وفي ومن لكن لدى منذ خلال حول ضد تحت فوق بعد قبل حيث مثل عدة كثير جدا يتم تم يمكن وهذا وهذه والتي والذي عليه عليها فيه فيها منه منها إليه اليه له لها لهم به بها الفصل الباب القسم المريض المرضى").split(/\s+/).forEach((w) => STOP.add(w));
  const AR = "\u0621-\u064A\u0671-\u06D3"; // Arabic letters
  const AR_MARKS = /[\u064B-\u0652\u0670\u0640]/g; // diacritics (tashkeel) and tatweel
  const WORD_RE = new RegExp("[a-z" + AR + "][a-z" + AR + "'-]+", "g");
  const isArabic = (t) => (String(t).match(new RegExp("[" + AR + "]", "g")) || []).length > (String(t).match(/[A-Za-z]/g) || []).length;
  // Word boundaries that also work for Arabic (\b only knows ASCII letters).
  const B1 = "(?<![\\p{L}\\p{N}])", B2 = "(?![\\p{L}\\p{N}])";
  const AR_SIGNALS = /(يجب|ينبغي|يوصى|يُوصى|توصي|ننصح|من المهم|مهم|أساسي|الأهم|أفضل|الأدلة|دليل|تشخيص|إحالة|تجنب|تجنّب|طوارئ|فعال|فعّال|الخط الأول|علامة مميزة)/;
  const SIGNALS = /\b(should|must|recommended|recommend|key|essential|important|most|first-line|hallmark|best|strongly|evidence|diagnos|refer|avoid|emergency|predict|effective|core)\w*/i;
  const signal = (t) => SIGNALS.test(t) || AR_SIGNALS.test(t.replace(AR_MARKS, ""));

  function normalise(text) {
    return String(text || "")
      .replace(/\r\n?/g, "\n")
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/-\n(?=[a-z])/g, "") // de-hyphenate PDF line breaks
      .replace(/[ \t]+/g, " ");
  }

  function paragraphs(text) {
    return normalise(text)
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
      .filter(Boolean);
  }

  function splitSentences(text) {
    const out = [];
    paragraphs(text).forEach((para, pIdx) => {
      const parts = para
        .replace(/\b(e\.g|i\.e|etc|vs|Dr|Mr|Mrs|Ms|Fig|approx)\./gi, "$1\u0000")
        .split(new RegExp("(?<=[.!?؟])\\s+(?=[\"'(\\[«]?[A-Z0-9" + AR + "\u0660-\u0669])"));
      parts.forEach((s, i) => {
        const clean = s.replace(/\u0000/g, ".").trim();
        if (clean.length >= 25 && new RegExp("[a-z" + AR + "]", "i").test(clean)) out.push({ text: clean, para: pIdx, posInPara: i });
      });
    });
    return out;
  }

  function tokens(text) {
    return (text.toLowerCase().replace(AR_MARKS, "").match(WORD_RE) || [])
      .map((w) => w.replace(/'s$/, ""))
      .filter((w) => w.length > 2 && !STOP.has(w));
  }

  function freq(list) {
    const f = new Map();
    for (const w of list) f.set(w, (f.get(w) || 0) + 1);
    return f;
  }

  function looksLikeHeading(t) {
    const words = t.split(/\s+/).filter((w) => /^[A-Za-z]{3,}/.test(w));
    if (words.length < 3) return false;
    const caps = words.filter((w) => /^[A-Z]/.test(w)).length;
    return caps / words.length > 0.6 || /^\d+(\.\d+)*\s+[A-Z]/.test(t);
  }

  function rankSentences(text) {
    const sents = splitSentences(text);
    if (!sents.length) return [];
    const f = freq(tokens(text));
    const max = Math.max(1, ...f.values());
    sents.forEach((s, idx) => {
      const tk = tokens(s.text);
      const uniq = [...new Set(tk)];
      let score = uniq.reduce((a, w) => a + (f.get(w) || 0) / max, 0);
      score = score / Math.pow(Math.max(tk.length, 4), 0.6);
      if (s.posInPara === 0) score *= 1.25; // topic sentences
      if (idx === 0) score *= 1.15;
      if (signal(s.text)) score *= 1.2;
      if (s.text.length > 320) score *= 0.75;
      if (looksLikeHeading(s.text)) score *= 0.1; // title lines, running headers, author lines
      s.score = score;
      s.index = idx;
    });
    return sents;
  }

  function summarize(text, opts = {}) {
    const sents = rankSentences(text);
    if (!sents.length) return [];
    const n = Math.max(opts.min || 3, Math.min(opts.max || 7, Math.round(sents.length * (opts.ratio || 0.28))));
    return [...sents]
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .sort((a, b) => a.index - b.index)
      .map((s) => s.text);
  }

  function keyPoints(text, max = 6) {
    const sents = rankSentences(text).filter((s) => signal(s.text) && !looksLikeHeading(s.text));
    return sents
      .sort((a, b) => b.score - a.score)
      .slice(0, max)
      .sort((a, b) => a.index - b.index)
      .map((s) => s.text);
  }

  /* keywords with optional corpus (array of other texts) for IDF */
  function keywords(text, corpus = [], max = 12) {
    const docTokens = tokens(text);
    const tf = freq(docTokens);
    // bigrams
    const words = (text.toLowerCase().replace(AR_MARKS, "").match(WORD_RE) || []).map((w) => w.replace(/'s$/, ""));
    for (let i = 0; i < words.length - 1; i++) {
      const a = words[i], b = words[i + 1];
      if (a.length > 2 && b.length > 2 && !STOP.has(a) && !STOP.has(b)) {
        const k = a + " " + b;
        tf.set(k, (tf.get(k) || 0) + 1.6);
      }
    }
    const docs = corpus.map((t) => t.toLowerCase().replace(AR_MARKS, ""));
    const N = docs.length + 1;
    const scored = [];
    for (const [term, c] of tf) {
      if (c < 2) continue;
      const df = 1 + docs.filter((d) => d.includes(term)).length;
      scored.push({ term, score: c * Math.log(1 + N / df) });
    }
    scored.sort((a, b) => b.score - a.score);
    const picked = [];
    for (const s of scored) {
      const words = s.term.split(" ");
      if (picked.some((p) => p.term.includes(s.term) || s.term.includes(p.term) ||
        (words.length > 1 && p.term.includes(" ") && words.some((w) => p.term.split(" ").includes(w))))) continue;
      picked.push(s);
      if (picked.length >= max) break;
    }
    return picked.map((p) => p.term);
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function glossaryMatches(text, glossary = PT.GLOSSARY || []) {
    const lower = " " + normalise(text).toLowerCase() + " ";
    return glossary.filter((g) => g.aliases.some((a) => new RegExp("[^a-z]" + escapeRe(a) + "[^a-z]").test(lower)));
  }

  function matchersFor(name, id) {
    const base = name.toLowerCase().replace(/\s*\(.*?\)\s*/g, " ").replace(/[–—]/g, "-").trim();
    const m = new Set([base]);
    const paren = name.match(/\(([^)]+)\)/);
    if (paren) paren[1].split(/[\/,]/).map((x) => x.trim().toLowerCase()).filter((x) => x.length > 4 && !/refer|urgent|emergency/.test(x)).forEach((x) => m.add(x));
    if (id) m.add(id.replace(/-/g, " "));
    m.add(base.replace(/\s+(syndrome|disorder|rupture|tear)$/, "")); // "cauda equina" matches "Cauda Equina Syndrome"
    base.split(/\s*\/\s*/).forEach((x) => x.length > 4 && m.add(x));
    return [...m].filter((x) => x.length > 4);
  }

  function crossLinks(text) {
    const lower = normalise(text).toLowerCase().replace(/-/g, " ");
    const has = (k) => lower.includes(k.replace(/-/g, " "));
    const exercises = (PT.EXERCISES || []).filter((e) => matchersFor(e.name, e.id).some(has));
    const conditions = (PT.CONDITIONS || []).filter((c) => matchersFor(c.name).some(has));
    return { exercises, conditions };
  }

  function quiz(text, max = 5) {
    const gloss = glossaryMatches(text);
    const kws = keywords(text, [], 25);
    const sents = rankSentences(text).sort((a, b) => b.score - a.score);
    const used = new Set();
    const overlaps = (t) => [...used].some((u) => u.split(" ").some((w) => t.split(" ").includes(w)));
    const qs = [];
    for (const s of sents) {
      if (qs.length >= max) break;
      const plain = s.text.replace(AR_MARKS, "");
      const lower = plain.toLowerCase();
      let answer = null;
      for (const g of gloss) {
        const a = g.aliases.find((al) => al.length > 3 && new RegExp("\\b" + escapeRe(al) + "\\b").test(lower));
        if (a && !overlaps(a)) { answer = a; break; }
      }
      if (!answer) answer = kws.find((k) => k.length > 4 && !overlaps(k) && new RegExp(B1 + escapeRe(k) + B2, "u").test(lower));
      if (!answer) continue;
      used.add(answer);
      const re = new RegExp(B1 + escapeRe(answer) + B2, "iu");
      const original = plain.match(re)[0];
      qs.push({ question: plain.replace(re, "_____"), answer: original });
    }
    return qs;
  }

  const NUM_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty";
  const AR_ORD = "الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي عشر|الثاني عشر|الثالث عشر|الرابع عشر|الخامس عشر";
  const HEADING_RE = new RegExp("^[ \\t]*(?:(?:chapter|part|section|unit|lesson|module)\\s+(?:\\d+|[ivxlc]+|" + NUM_WORDS + ")\\b|(?:الفصل|الباب|الوحدة|الجزء|الدرس|القسم|المحاضرة)[ \\t]+(?:\\d+|[\u0660-\u0669]+|" + AR_ORD + ")(?![\\p{L}])).*$", "gimu");

  /* Headings such as "1 The Bobath Concept" or "2. Assessment" on their own line, numbered in order.
     Lines close together (a table of contents) are skipped by requiring real text between headings. */
  function numberedHeadings(text) {
    const re = /^[ \t]*(\d{1,2})\.?[ \t]+([A-Z][^\n]{3,90})$/gm;
    const out = [];
    let m, expect = null;
    while ((m = re.exec(text))) {
      const n = parseInt(m[1], 10), title = m[2].trim();
      if (/[.,;]$/.test(title) || title.split(/\s+/).length > 14) continue;
      const last = out[out.length - 1];
      if (expect === null ? n <= 2 : n === expect) {
        if (last && m.index - last.idx < 1500) out.pop(); // too close: table of contents entry, keep the later one
        out.push({ idx: m.index, title: m[0].trim(), n });
        expect = n + 1;
      } else if (n === 1 && out.length <= 1) {
        // Numbering restarted at 1 after a table of contents (whose entries collapsed into one): start from the real chapter 1
        out.length = 0;
        out.push({ idx: m.index, title: m[0].trim(), n });
        expect = 2;
      }
    }
    return out.length >= 3 ? out : [];
  }

  function previewTitle(chunk) {
    const first = chunk.split(/\n/).map((l) => l.trim()).find((l) => l.length > 3) || "";
    const words = first.split(/\s+/).slice(0, 7).join(" ");
    return words.length < first.length ? words + "…" : words;
  }

  /* Split a whole book into chapters. */
  function splitChapters(raw, fallbackWords = 1500) {
    const text = normalise(raw).trim();
    const heads = [];
    let m;
    HEADING_RE.lastIndex = 0;
    while ((m = HEADING_RE.exec(text))) {
      if (m[0].length < 120) heads.push({ idx: m.index, title: m[0].trim() });
    }
    // Drop table-of-contents style duplicates (headings very close together)
    let filtered = heads.filter((h, i) => {
      const next = heads[i + 1];
      return !next || next.idx - h.idx > 400;
    });
    if (filtered.length < 2) filtered = numberedHeadings(text);
    if (filtered.length >= 2) {
      const chapters = [];
      const pre = text.slice(0, filtered[0].idx).trim();
      if (pre.split(/\s+/).length > 150) chapters.push({ title: isArabic(pre) ? "مقدمة" : "Introduction", text: pre });
      filtered.forEach((h, i) => {
        const end = i + 1 < filtered.length ? filtered[i + 1].idx : text.length;
        const body = text.slice(h.idx + h.title.length, end).trim();
        if (body.length > 50) chapters.push({ title: h.title, text: body });
      });
      if (chapters.length) return chapters;
    }
    // Fallback: chunk by paragraphs
    const paras = text.split(/\n\s*\n/);
    const chunks = [];
    let cur = [], count = 0;
    for (const p of paras) {
      const wc = p.split(/\s+/).length;
      if (count + wc > fallbackWords && cur.length) {
        chunks.push(cur.join("\n\n"));
        cur = []; count = 0;
      }
      cur.push(p); count += wc;
    }
    if (cur.length) chunks.push(cur.join("\n\n"));
    const ar = isArabic(text);
    return chunks.map((c, i) => ({ title: chunks.length === 1 ? (ar ? "النص الكامل" : "Full text") : (ar ? "الجزء " : "Part ") + (i + 1) + ": " + previewTitle(c), text: c }));
  }

  function wordCount(text) {
    return (String(text).match(/\S+/g) || []).length;
  }

  /* Full analysis for one chapter. */
  function analyse(text, corpus = []) {
    return {
      summary: summarize(text),
      keyPoints: keyPoints(text),
      keywords: keywords(text, corpus),
      glossary: glossaryMatches(text),
      links: crossLinks(text),
      quiz: quiz(text),
      words: wordCount(text),
      minutes: Math.max(1, Math.round(wordCount(text) / 200))
    };
  }

  PT.Summarizer = { isArabic, normalise, paragraphs, splitSentences, tokens, summarize, keyPoints, keywords, glossaryMatches, crossLinks, quiz, splitChapters, analyse, wordCount };
  if (typeof module !== "undefined") module.exports = PT.Summarizer;
})(typeof window !== "undefined" ? window : globalThis);
