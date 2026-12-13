/* PT Library — main app controller (hash router + views). */
(function () {
  const PT = window.PT;
  const S = PT.Summarizer;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const view = $("#view");
  const t = PT.t;
  const list = (arr) => arr.join(t(", "));
  // English content inside an Arabic sentence: isolate it so its punctuation stays in place.
  const bi = (html) => `<bdi>${html}</bdi>`;
  // Spoken labels follow the language of the text being read, not the interface.
  const say = (sample, en, vars) => PT.I18n.tIn(S.isArabic(sample) ? "ar" : "en", en, vars);

  const state = {
    books: [],
    analysis: new Map(), // key bookId:chIdx -> analysis
    readerTab: "summary",
    ai: new Map(), // key bookId:chIdx:mode -> text
    tr: new Map(), // key pt.tr:bookId:chIdx -> Arabic translation of a chapter's summary etc.
    trShow: true,
    dx: { region: "lumbar", selected: new Set() },
    exFilter: { q: "", region: "", category: "", level: "" }
  };

  const REGION_ICON = { cervical: "🦒", shoulder: "💪", "elbow-wrist": "✋", thoracic: "🫁", lumbar: "🧍", hip: "🦴", knee: "🦵", "ankle-foot": "🦶", balance: "⚖️" };
  const regionName = (id) => t((PT.REGIONS.find((r) => r.id === id) || {}).name || id);
  const exById = (id) => PT.EXERCISES.find((e) => e.id === id);
  const evOf = (id) => (PT.EXERCISE_EVIDENCE || {})[id] || { purpose: "", why: "", level: "Limited", refs: [] };
  const LEVEL_CLASS = { Strong: "", Moderate: "warn", Limited: "grey" };
  const levelChip = (lvl) => `<span class="chip ${LEVEL_CLASS[lvl] || "grey"}" title="${t("Strength of evidence")}">${esc(t("Evidence: {lvl}", { lvl: t(lvl) }))}</span>`;
  const isWide = () => window.matchMedia("(min-width: 861px)").matches;
  const condById = (id) => PT.CONDITIONS.find((c) => c.id === id);

  /* ---------------- Boot ---------------- */
  async function boot() {
    let userBooks = [];
    try { userBooks = await PT.Store.allBooks(); } catch (e) { console.warn("IndexedDB unavailable", e); }
    state.books = [...PT.STARTER_BOOKS, ...userBooks.sort((a, b) => (b.added || "").localeCompare(a.added || ""))];
    setupPlayer();
    $("#modal-close").onclick = closeModal;
    $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
    window.addEventListener("hashchange", route);
    $("#lang-btn").onclick = () => PT.I18n.setLang(PT.I18n.isAr() ? "en" : "ar");
    window.addEventListener("pt:lang", () => { closeModal(); route(); });
    updateProgCount();
    route();
  }

  function route() {
    const hash = location.hash.replace(/^#\/?/, "") || "library";
    const [name, ...args] = hash.split("/").map(decodeURIComponent);
    $$("#tabs a").forEach((a) => a.classList.toggle("active", a.dataset.tab === (name === "book" ? "library" : name === "exercise" ? "exercises" : name)));
    const views = { library: renderLibrary, book: renderReader, exercises: renderExercises, exercise: (id) => { renderExercises(); showExercise(id); }, diagnosis: renderDiagnosis, programme: renderProgramme, settings: renderSettings };
    (views[name] || renderLibrary)(...args);
    if (name !== "book" || !isWide()) window.scrollTo(0, 0);
  }

  /* ---------------- Modal ---------------- */
  /* In-page confirm dialog (native confirm/alert are blocked in sandboxed hosts). */
  function ask(message, okLabel = "OK") {
    return new Promise((resolve) => {
      openModal(`<p style="margin-block:8px 20px;margin-inline-end:40px">${esc(message)}</p>
        <div class="row"><span class="spacer"></span><button class="btn" id="ask-no">${t("Cancel")}</button><button class="btn primary" id="ask-yes">${esc(t(okLabel))}</button></div>`);
      $("#ask-yes").onclick = () => { closeModal(); resolve(true); };
      $("#ask-no").onclick = () => { closeModal(); resolve(false); };
    });
  }
  function toast(message) {
    const t = document.createElement("div");
    t.className = "toast"; t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  function openModal(html) { $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); }
  function closeModal() {
    if ($("#modal").classList.contains("hidden")) return;
    $("#modal").classList.add("hidden");
    if (location.hash.startsWith("#/exercise/")) history.replaceState(null, "", "#/exercises");
  }

  /* ---------------- Audio player ---------------- */
  function setupPlayer() {
    $("#pl-pause").onclick = () => PT.Speech.pause();
    $("#pl-stop").onclick = () => PT.Speech.stop();
    $("#pl-next").onclick = () => PT.Speech.skip(1);
    $("#pl-prev").onclick = () => PT.Speech.skip(-1);
    $("#pl-rate").value = String(PT.Speech.settings.rate);
    $("#pl-rate").onchange = (e) => PT.Speech.setRate(parseFloat(e.target.value));
    let shownNotice = "";
    PT.Speech.onChange((s) => {
      if (s.notice && s.notice !== shownNotice) toast(s.notice);
      shownNotice = s.notice;
      $("#player").classList.toggle("hidden", !s.playing);
      $("#player-label").textContent = t(s.paused ? "Paused — " : "Playing — ") + (s.current || "");
      $("#pl-pause").textContent = s.paused ? "▶" : "⏸";
      $("#pl-bar").style.width = s.total ? Math.round((s.pos / s.total) * 100) + "%" : "0";
    });
  }
  function listen(sections) { PT.Speech.play(sections.filter((s) => s.text && s.text.trim())); }

  /* ---------------- Library ---------------- */
  function coverColor(id) {
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${h} 55% 38%), hsl(${(h + 40) % 360} 60% 50%))`;
  }

  function renderLibrary() {
    const prog = PT.Store.getProgress();
    view.innerHTML = `
      <div class="hero">
        <div>
          <h1>${t("Physical Therapy Library")}</h1>
          <p>${t("Add any physiotherapy book or notes (PDF, text, Word-exported HTML or pasted text). Each chapter is explained with a summary, key points, plain-language term explanations, a quiz and audio narration — plus links to matching exercises and conditions.")}</p>
        </div>
        <input type="search" id="book-search" placeholder="${t("Search books…")}" aria-label="${t("Search books…")}">
      </div>
      <div class="grid" id="book-grid">
        <div class="card add-book dropzone" id="dropzone">
          <div>
            <div style="font-size:2.2rem">➕</div>
            <h3>${t("Add a book")}</h3>
            <p class="muted small">${t("Drop a PDF / TXT / MD / HTML file here")}</p>
            <div class="row" style="justify-content:center">
              <label class="btn primary">${t("Upload file")}<input type="file" id="file-in" accept=".pdf,.txt,.md,.html,.htm,application/pdf,text/plain" hidden></label>
              <button class="btn" id="paste-btn">${t("Paste text")}</button>
            </div>
            <p class="small muted" id="import-status"></p>
          </div>
        </div>
        ${state.books.map((b) => {
          const done = (prog[b.id] || []).length, total = b.chapters.length;
          return `<div class="card book" data-id="${esc(b.id)}" data-title="${esc((b.title + " " + (b.author || "")).toLowerCase())}">
            <div class="cover" style="background:${coverColor(b.id)}">📘</div>
            <h3 dir="auto">${esc(b.title)}</h3>
            <div class="small muted">${esc(b.author || "")} · ${total === 1 ? t("1 chapter") : t("{n} chapters", { n: total })}</div>
            <div class="progress" title="${t("{done}/{total} chapters studied", { done, total })}"><div style="width:${total ? (done / total) * 100 : 0}%"></div></div>
            <div class="row">
              ${b.builtIn ? `<span class="chip grey">${t("Starter")}</span>` : `<button class="btn small danger" data-del="${esc(b.id)}">${t("Delete")}</button>`}
              <span class="spacer"></span><span class="small muted">${t("{done}/{total} studied", { done, total })}</span>
            </div>
          </div>`;
        }).join("")}
      </div>`;

    $$(".book").forEach((el) => el.addEventListener("click", (e) => {
      if (e.target.dataset.del) return;
      location.hash = "#/book/" + encodeURIComponent(el.dataset.id) + "/0";
    }));
    $$("[data-del]").forEach((btn) => btn.onclick = async (e) => {
      e.stopPropagation();
      if (!(await ask(t("Delete this book from your library?"), "Delete"))) return;
      await PT.Store.deleteBook(btn.dataset.del);
      state.books = state.books.filter((b) => b.id !== btn.dataset.del);
      renderLibrary();
    });
    $("#book-search").oninput = (e) => {
      const q = e.target.value.toLowerCase();
      $$(".book").forEach((el) => el.classList.toggle("hidden", !el.dataset.title.includes(q)));
    };
    $("#file-in").onchange = (e) => e.target.files[0] && importFile(e.target.files[0]);
    $("#paste-btn").onclick = pasteDialog;
    const dz = $("#dropzone");
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("drag"); };
    dz.ondragleave = () => dz.classList.remove("drag");
    dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove("drag"); if (e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]); };
  }

  async function importFile(file) {
    const status = $("#import-status");
    status.innerHTML = `<span class="spinner"></span> ${esc(t("Reading {name}…", { name: file.name }))}`;
    try {
      const text = await PT.Importer.fileToText(file, (p) => (status.innerHTML = `<span class="spinner"></span> ${t("Reading pages… {p}%", { p: Math.round(p * 100) })}`));
      if (S.wordCount(text) < 30) throw new Error(t("No readable text found. If this is a scanned PDF, run it through OCR first."));
      await addBook({ title: file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), text });
    } catch (err) {
      status.innerHTML = `<span style="color:var(--danger)">${esc(err.message || err)}</span>`;
    }
  }

  function pasteDialog() {
    openModal(`<h2>${t("Paste book text")}</h2>
      <p class="muted small">${t("Tip: lines starting with “Chapter 1”, “Part 2”, “Section 3”… are detected as chapters automatically.")}</p>
      <div class="row"><input type="text" id="p-title" dir="auto" placeholder="${t("Title")}" style="flex:2"><input type="text" id="p-author" dir="auto" placeholder="${t("Author (optional)")}" style="flex:1"></div>
      <p><textarea id="p-text" dir="auto" placeholder="${t("Paste chapter or book text here…")}"></textarea></p>
      <div class="row"><span class="small" id="p-msg" style="color:var(--danger)"></span><span class="spacer"></span><button class="btn primary" id="p-save">${t("Add to library")}</button></div>`);
    $("#p-save").onclick = async () => {
      const text = $("#p-text").value;
      if (S.wordCount(text) < 30) { $("#p-msg").textContent = t("Please paste at least a paragraph of text."); return; }
      closeModal();
      await addBook({ title: $("#p-title").value.trim() || t("Pasted notes"), author: $("#p-author").value.trim(), text });
    };
  }

  async function addBook(data) {
    const book = PT.Importer.makeBook(data);
    try { await PT.Store.saveBook(book); } catch (e) { toast(t("Could not save the book permanently in this browser; it is available for this session only.")); }
    state.books.splice(PT.STARTER_BOOKS.length, 0, book);
    location.hash = "#/book/" + encodeURIComponent(book.id) + "/0";
  }

  /* ---------------- Reader ---------------- */
  function getAnalysis(book, idx) {
    const key = book.id + ":" + idx;
    if (!state.analysis.has(key)) {
      const corpus = book.chapters.filter((_, i) => i !== idx).map((c) => c.text);
      state.analysis.set(key, S.analyse(book.chapters[idx].text, corpus));
    }
    return state.analysis.get(key);
  }

  /* ---------------- Arabic translation of English chapters ---------------- */
  const trKey = (book, idx) => "pt.tr:" + book.id + ":" + idx;
  function trOf(book, idx) {
    const k = trKey(book, idx);
    if (!state.tr.has(k)) { try { state.tr.set(k, JSON.parse(localStorage.getItem(k) || "null")); } catch (_) { state.tr.set(k, null); } }
    return state.tr.get(k);
  }
  function trSave(book, idx, tr) {
    state.tr.set(trKey(book, idx), tr);
    try { localStorage.setItem(trKey(book, idx), JSON.stringify(tr)); } catch (_) { /* storage full: keep for this session */ }
  }
  const needsTr = (ch) => PT.I18n.isAr() && !S.isArabic(ch.text);
  // The translation currently shown, or null when showing the original.
  const trShown = (book, idx) => (needsTr(book.chapters[idx]) && state.trShow ? trOf(book, idx) : null);
  // Analysis with the translated parts swapped in.
  function shownAnalysis(book, idx, a) {
    const tr = trShown(book, idx);
    if (!tr) return a;
    return { ...a, summary: tr.summary, keyPoints: tr.points, keywords: tr.keywords,
      glossary: a.glossary.map((g, i) => ({ ...g, term: `${tr.glossTerm[i] || g.term} (${g.term})`, def: tr.glossDef[i] || g.def, aliases: [] })) };
  }
  const TR_NOTE = { claude: "Translated with Claude.", device: "Translated on this device.", online: "Translated with a free online service; medical terms may be imprecise. For better translations add a Claude API key in Settings." };

  async function translateChapter(book, idx, a, full) {
    const ch = book.chapters[idx];
    const status = $(full ? "#tr-status-full" : "#tr-status");
    const setStatus = (m) => { if (status) status.textContent = m; };
    $$("#tr-go, #tr-full").forEach((b) => (b.disabled = true));
    try {
      let tr = trOf(book, idx);
      if (!full) {
        const parts = [a.summary, a.keyPoints, a.glossary.map((g) => g.term), a.glossary.map((g) => g.def), a.keywords];
        const flat = parts.flat();
        const { out, method } = await PT.Translate.toArabic(flat, (p) => setStatus(t("Translating… {p}%", { p: Math.round(p * 100) })), setStatus);
        let k = 0;
        const take = (n) => out.slice(k, (k += n));
        tr = { summary: take(a.summary.length), points: take(a.keyPoints.length), glossTerm: take(a.glossary.length), glossDef: take(a.glossary.length), keywords: take(a.keywords.length), method, full: tr && tr.full };
      } else {
        const paras = S.paragraphs(ch.text);
        const { out, method } = await PT.Translate.toArabic(paras, (p) => setStatus(t("Translating… {p}%", { p: Math.round(p * 100) })), setStatus);
        tr = { ...(tr || {}), full: out, fullMethod: method };
      }
      trSave(book, idx, tr);
      state.trShow = true;
      if (location.hash.startsWith("#/book/" + encodeURIComponent(book.id) + "/")) renderReader(book.id, String(idx));
    } catch (err) {
      setStatus(err.message || String(err));
      $$("#tr-go, #tr-full").forEach((b) => (b.disabled = false));
    }
  }

  function trBar(book, idx) {
    const ch = book.chapters[idx];
    if (!needsTr(ch)) return "";
    const tr = trOf(book, idx);
    if (!tr || !tr.summary) {
      return `<div class="alert info tr-bar" dir="rtl" lang="ar"><div>${t("This chapter is in English. Translate the summary, key points and explanation into Arabic; the audio will then be read in Arabic too.")}</div>
        <div class="row" style="margin-top:8px"><button class="btn primary" id="tr-go">${t("🌐 Translate to Arabic")}</button><span class="small" id="tr-status"></span></div></div>`;
    }
    return `<div class="tr-bar row" dir="rtl" lang="ar" style="margin-top:12px"><button class="btn small" id="tr-toggle">${t(state.trShow ? "Show original (English)" : "Show Arabic translation")}</button>
      <span class="small muted">${t(TR_NOTE[tr.method] || TR_NOTE.online)}</span></div>`;
  }

  function highlightTerms(sentence, glossary) {
    let html = esc(sentence);
    const done = new Set();
    for (const g of glossary) {
      for (const a of g.aliases) {
        if (a.length < 3 || done.has(g.term)) continue;
        const re = new RegExp("\\b(" + a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")\\b", "i");
        if (re.test(html)) {
          html = html.replace(re, `<span class="term" title="${esc(g.def)}">$1</span>`);
          done.add(g.term);
        }
      }
    }
    return html;
  }

  function renderReader(bookId, chStr) {
    const book = state.books.find((b) => b.id === bookId);
    if (!book) { view.innerHTML = `<div class="alert warn">${t("Book not found.")} <a href="#/library">${t("Back to library")}</a></div>`; return; }
    const idx = Math.max(0, Math.min(book.chapters.length - 1, parseInt(chStr, 10) || 0));
    const ch = book.chapters[idx];
    const a = getAnalysis(book, idx);
    const read = PT.Store.getProgress()[book.id] || [];
    PT.Speech.stop();

    view.innerHTML = `
      <div class="row" style="margin-bottom:12px"><a href="#/library" class="btn small">${t("← Library")}</a><span class="muted small" dir="auto">${esc(book.title)}</span></div>
      <div class="reader">
        <details class="card toc" id="toc" ${isWide() ? "open" : ""}>
          <summary><span class="toc-label">${t("Chapter {i} of {n} · tap to change", { i: idx + 1, n: book.chapters.length })}</span><span class="toc-current" dir="auto">${esc(ch.title)}</span></summary>
          <nav class="toc-list">
          ${book.chapters.map((c, i) => `<a href="#/book/${encodeURIComponent(book.id)}/${i}" class="${i === idx ? "active" : ""} ${read.includes(i) ? "read" : ""}">${esc(c.title)}</a>`).join("")}
          </nav>
        </details>
        <article class="card" ${S.isArabic(ch.text) ? 'dir="rtl" lang="ar"' : PT.I18n.isAr() ? 'dir="ltr" lang="en"' : ""}>
          <h1>${esc(ch.title)}</h1>
          <div class="row small muted">${t("{w} words · ~{m} min read · summary ~{s} min listen", { w: a.words.toLocaleString(), m: a.minutes, s: Math.max(1, Math.round(S.wordCount(a.summary.join(" ")) / 150)) })}</div>
          <div class="listen-bar" style="margin-top:12px">
            <button class="btn primary" id="l-sum">${t("🔊 Audio summary")}</button>
            <button class="btn" id="l-kp">${t("🔊 Key points")}</button>
            <button class="btn" id="l-terms">${t("🔊 Explain terms")}</button>
            <button class="btn" id="l-all">${t("🔊 Whole chapter")}</button>
          </div>
          ${trBar(book, idx)}
          <div class="subtabs" role="tablist">
            ${[["summary", "Summary"], ["points", "Key points"], ["explain", "Explanation"], ["ai", "AI Tutor ✨"], ["quiz", "Quiz"], ["links", "Exercises & Dx"], ["text", "Full text"]]
              .map(([k, l]) => `<button data-sub="${k}" class="${state.readerTab === k ? "active" : ""}">${t(l)}</button>`).join("")}
          </div>
          <div id="sub"></div>
          <div class="row no-print" style="margin-top:24px;border-top:1px solid var(--line);padding-top:16px">
            ${idx > 0 ? `<a class="btn" href="#/book/${encodeURIComponent(book.id)}/${idx - 1}">${t("← Previous")}</a>` : ""}
            <span class="spacer"></span>
            <button class="btn" id="mark-read">${t(read.includes(idx) ? "✓ Studied" : "Mark as studied")}</button>
            ${idx < book.chapters.length - 1 ? `<a class="btn primary" href="#/book/${encodeURIComponent(book.id)}/${idx + 1}">${t("Next →")}</a>` : ""}
          </div>
        </article>
      </div>`;

    // Audio follows what is on screen: the Arabic translation when it is shown.
    const spoken = () => {
      const tr = trShown(book, idx);
      if (!tr) return { v: a, tx: ch.text, gl: a.glossary.map((g) => `${g.term}. ${g.def}`), full: ch.text };
      return { v: shownAnalysis(book, idx, a), tx: tr.summary.join(" ") || "ع", gl: a.glossary.map((g, i) => `${tr.glossTerm[i] || g.term}. ${tr.glossDef[i] || g.def}`), full: tr.full ? tr.full.join("\n\n") : ch.text };
    };
    $("#l-sum").onclick = () => { const { v, tx } = spoken(); listen([{ label: ch.title + say(tx, " — summary"), text: v.summary.join(" ") }]); };
    $("#l-kp").onclick = () => { const { v, tx } = spoken(); listen([{ label: say(tx, "Key points"), text: v.keyPoints.map((p, i) => `${say(tx, "Point {i}.", { i: i + 1 })} ${p}`).join(" ") || v.summary.join(" ") }]); };
    $("#l-terms").onclick = () => { const { gl, tx } = spoken(); listen([{ label: say(tx, "Key terms explained"), text: gl.length ? gl.join(" ") : say(tx, "No technical glossary terms were found in this chapter.") }]); };
    $("#l-all").onclick = () => { const { full } = spoken(); listen([{ label: ch.title, text: full }]); };
    if ($("#tr-go")) $("#tr-go").onclick = () => translateChapter(book, idx, a, false);
    if ($("#tr-toggle")) $("#tr-toggle").onclick = () => { state.trShow = !state.trShow; renderReader(book.id, String(idx)); };
    $("#mark-read").onclick = () => { PT.Store.markRead(book.id, idx); $("#mark-read").textContent = t("✓ Studied"); $$(".toc-list a")[idx].classList.add("read"); };
    $$(".toc-list a").forEach((a) => a.addEventListener("click", () => { if (!isWide()) $("#toc").open = false; }));
    $$("[data-sub]").forEach((b) => b.onclick = () => {
      state.readerTab = b.dataset.sub;
      $$("[data-sub]").forEach((x) => x.classList.toggle("active", x === b));
      renderSub(book, idx, a);
    });
    renderSub(book, idx, a);
  }

  function renderSub(book, idx, orig) {
    const ch = book.chapters[idx];
    const el = $("#sub");
    const tab = state.readerTab;
    const tr = trShown(book, idx);
    const a = ["summary", "points", "explain"].includes(tab) ? shownAnalysis(book, idx, orig) : orig;
    const arabicView = !!tr && (["summary", "points", "explain"].includes(tab) || (tab === "text" && !!tr.full));
    if (arabicView) { el.dir = "rtl"; el.lang = "ar"; } else { el.removeAttribute("dir"); el.removeAttribute("lang"); }
    if (tab === "summary") {
      el.innerHTML = `<div class="summary-text">${a.summary.map((s) => `<p>${highlightTerms(s, a.glossary)}</p>`).join("") || `<p class='muted'>${t("Not enough text to summarise.")}</p>`}</div>
        ${a.keywords.length ? `<h3>${t("Main topics")}</h3><div>${a.keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join("")}</div>` : ""}
        ${a.glossary.length ? `<p class="small muted">${t("Dotted words are technical terms — hover or tap for a plain-language meaning.")}</p>` : ""}`;
    } else if (tab === "points") {
      el.innerHTML = a.keyPoints.length
        ? `<ol class="points">${a.keyPoints.map((p) => `<li>${highlightTerms(p, a.glossary)}</li>`).join("")}</ol>`
        : `<p class="muted">${t("No clear recommendation sentences detected — see the Summary tab.")}</p>`;
    } else if (tab === "explain") {
      el.innerHTML = `
        <div class="alert info"><strong>${t("In plain words:")}</strong> ${t("this chapter is mainly about {k}.", { k: list(a.keywords.slice(0, 4).map((k) => `<strong>${esc(k)}</strong>`)) || t("the topic above") })}
        ${a.links.conditions.length ? t(" It relates to conditions such as {c}.", { c: list(a.links.conditions.slice(0, 3).map((c) => esc(c.name.replace(/\s*\(.*\)/, "")))) }) : ""}
        ${a.links.exercises.length ? t(" Exercises mentioned include {e}.", { e: list(a.links.exercises.slice(0, 4).map((e) => esc(e.name.replace(/\s*\(.*\)/, "")))) }) : ""}</div>
        <h3>${t("Technical terms explained")}</h3>
        ${a.glossary.length ? `<dl class="gloss">${a.glossary.map((g) => `<dt>${esc(g.term)}</dt><dd>${esc(g.def)}</dd>`).join("")}</dl>` : `<p class="muted">${t("No glossary terms found in this chapter.")}</p>`}
        <p class="small muted">${t("Want a deeper, rewritten explanation? Use the <strong>AI Tutor</strong> tab.")}</p>`;
    } else if (tab === "ai") {
      renderAI(book, idx, el);
    } else if (tab === "quiz") {
      el.innerHTML = a.quiz.length ? `<p class="muted small">${t("Fill in the missing word(s), then check your answers.")}</p>
        ${a.quiz.map((q, i) => `<div class="quiz-q"><div>${i + 1}. ${esc(q.question)}</div>
          <div class="row" style="margin-top:6px"><input type="text" dir="auto" data-q="${i}" aria-label="${t("Answer {i}", { i: i + 1 })}"><span class="res" id="res-${i}"></span></div></div>`).join("")}
        <div class="row" style="margin-top:12px"><button class="btn primary" id="check">${t("Check answers")}</button><button class="btn" id="reveal">${t("Show answers")}</button></div>`
        : `<p class="muted">${t("Not enough content to build a quiz for this chapter.")}</p>`;
      const norm = (s) => s.toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/[^\p{L}\p{N} ]/gu, "").replace(/s\b/g, "").replace(/\s+/g, " ").trim();
      if ($("#check")) {
        $("#check").onclick = () => {
          let score = 0;
          a.quiz.forEach((q, i) => {
            const ok = norm($(`[data-q="${i}"]`).value) === norm(q.answer);
            score += ok;
            $("#res-" + i).innerHTML = ok ? `<span class="ok">${t("✓ Correct")}</span>` : `<span class="no">✗</span>`;
          });
          $("#check").textContent = t("Score: {s}/{n} — check again", { s: score, n: a.quiz.length });
        };
        $("#reveal").onclick = () => a.quiz.forEach((q, i) => ($("#res-" + i).innerHTML = `<span class="muted">${t("Answer:")} <strong>${esc(q.answer)}</strong></span>`));
      }
    } else if (tab === "links") {
      const ex = a.links.exercises, co = a.links.conditions;
      el.innerHTML = `<h3>${t("Exercises from the library mentioned here")}</h3>
        ${ex.length ? `<div class="grid">${ex.map(exerciseCard).join("")}</div>` : `<p class="muted">${t("No exercises from the library are named in this chapter.")} <a href="#/exercises">${t("Browse all exercises →")}</a></p>`}
        <h3 style="margin-top:20px">${t("Conditions discussed")}</h3>
        ${co.length ? co.map((c) => `<div class="card" style="margin-bottom:10px"><strong>${esc(c.name)}</strong> ${c.refer ? `<span class="chip danger">${t("Refer")}</span>` : ""}<div class="small muted">${esc(c.summary)}</div>
          <div class="small" style="margin-top:6px"><strong>${t("Key tests:")}</strong> ${bi(c.tests.map(esc).join(" · "))}</div></div>`).join("")
          : `<p class="muted">${t("No conditions from the differential diagnosis database detected.")}</p>`}
        <p><a class="btn" href="#/diagnosis">${t("🩺 Open differential diagnosis tool")}</a></p>`;
      bindExerciseCards(el);
    } else if (tab === "text") {
      const offer = needsTr(ch) && !(trOf(book, idx) || {}).full && state.trShow
        ? `<div class="alert info" dir="rtl" lang="ar"><div class="row"><button class="btn" id="tr-full">${t("🌐 Translate the full text")}</button><span class="small" id="tr-status-full"></span></div>
            <div class="small muted">${t("The full text is long: with the free online service this may use up the daily limit.")}</div></div>` : "";
      el.innerHTML = offer + (arabicView
        ? `<div class="fulltext">${tr.full.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`
        : `<div class="fulltext">${S.paragraphs(ch.text).map((p) => `<p>${highlightTerms(p, a.glossary)}</p>`).join("")}</div>`);
      if ($("#tr-full")) $("#tr-full").onclick = () => translateChapter(book, idx, orig, true);
    }
  }

  function renderAI(book, idx, el) {
    const ch = book.chapters[idx];
    const has = PT.AI.hasKey();
    const MODE_LABELS = { explain: t("📖 Explain simply"), clinical: t("🩺 Clinical application"), patient: t("🙂 Patient-friendly"), exam: t("📝 Exam revision"), audio: t("🎧 Audio lesson") };
    el.innerHTML = `
      ${has ? "" : `<div class="alert warn">${t('The AI tutor rewrites and teaches any chapter in depth. Add your Claude API key in <a href="#/settings">Settings</a> to enable it. Everything else in the app works offline without a key.')}</div>`}
      <div class="row">${Object.entries(MODE_LABELS).map(([k, l]) => `<button class="btn ${has ? "" : ""}" data-mode="${k}" ${has ? "" : "disabled"}>${l}</button>`).join("")}</div>
      <div class="row" style="margin-top:10px"><input type="text" id="ai-q" dir="auto" placeholder="${t("Ask anything about this chapter…")}" style="flex:1" ${has ? "" : "disabled"}><button class="btn primary" id="ai-ask" ${has ? "" : "disabled"}>${t("Ask")}</button></div>
      <div class="row" style="margin-top:14px"><span id="ai-status" class="small muted"></span><span class="spacer"></span><button class="btn small hidden" id="ai-listen">${t("🔊 Listen")}</button></div>
      <div class="ai-out" id="ai-out" dir="auto"></div>`;

    const out = $("#ai-out"), status = $("#ai-status"), listenBtn = $("#ai-listen");
    let lastText = "";
    const show = (txt) => { lastText = txt; out.innerHTML = PT.AI.md(txt); listenBtn.classList.toggle("hidden", !txt); };
    const cached = state.ai.get(book.id + ":" + idx + ":last");
    if (cached) show(cached);
    listenBtn.onclick = () => listen([{ label: say(lastText, "AI explanation"), text: lastText.replace(/[#*_>`]/g, "") }]);

    async function run(mode, question) {
      $$("[data-mode], #ai-ask", el).forEach((b) => (b.disabled = true));
      status.innerHTML = `<span class="spinner"></span> ${t("Thinking…")}`;
      out.innerHTML = "";
      try {
        const txt = await PT.AI.stream({ bookTitle: book.title, chapterTitle: ch.title, text: ch.text, mode, question, lang: PT.I18n.lang, onText: (x) => { status.textContent = t("Writing…"); show(x); } });
        show(txt);
        state.ai.set(book.id + ":" + idx + ":last", txt);
        status.textContent = t("Done.");
        if (mode === "audio") listen([{ label: say(txt, "Audio lesson: ") + ch.title, text: txt }]);
      } catch (err) {
        status.innerHTML = `<span style="color:var(--danger)">${esc(err.message)}</span>`;
      } finally {
        $$("[data-mode], #ai-ask", el).forEach((b) => (b.disabled = false));
      }
    }
    $$("[data-mode]", el).forEach((b) => (b.onclick = () => run(b.dataset.mode)));
    $("#ai-ask").onclick = () => { const q = $("#ai-q").value.trim(); if (q) run(null, q); };
    $("#ai-q").onkeydown = (e) => { if (e.key === "Enter") $("#ai-ask").click(); };
  }

  /* ---------------- Exercises ---------------- */
  function exerciseCard(e) {
    return `<div class="card ex-card" data-ex="${esc(e.id)}" tabindex="0">
      <div class="row"><span class="ex-icon">${REGION_ICON[e.region] || "🏋️"}</span><span class="spacer"></span><span class="chip grey">${esc(t(e.level))}</span></div>
      <h3>${esc(e.name)}</h3>
      <div class="small"><strong>${t("Purpose:")}</strong> ${bi(esc(evOf(e.id).purpose))}</div>
      <div><span class="chip">${esc(t(e.category))}</span>${levelChip(evOf(e.id).level)}</div>
      <div class="small muted">${esc(e.dosage)}</div>
    </div>`;
  }
  function bindExerciseCards(root) {
    $$("[data-ex]", root).forEach((c) => {
      c.onclick = () => showExercise(c.dataset.ex);
      c.onkeydown = (e) => { if (e.key === "Enter") showExercise(c.dataset.ex); };
    });
  }

  function renderExercises() {
    const f = state.exFilter;
    const cats = [...new Set(PT.EXERCISES.map((e) => e.category))].sort();
    view.innerHTML = `
      <div class="hero"><div><h1>${t("Exercise Library")}</h1><p>${t("{n} exercises, each with its purpose, why it works, its evidence level and references, plus step-by-step instructions, cues, dosage and precautions. Tap one to see details, listen to the instructions, or add it to your home programme.", { n: PT.EXERCISES.length })}</p></div></div>
      <div class="filters">
        <input type="search" id="ex-q" dir="auto" placeholder="${t("Search exercises, muscles, equipment…")}" value="${esc(f.q)}">
        <select id="ex-region"><option value="">${t("All body regions")}</option>${PT.REGIONS.map((r) => `<option value="${r.id}" ${f.region === r.id ? "selected" : ""}>${esc(t(r.name))}</option>`).join("")}</select>
        <select id="ex-cat"><option value="">${t("All types")}</option>${cats.map((c) => `<option value="${esc(c)}" ${f.category === c ? "selected" : ""}>${esc(t(c))}</option>`).join("")}</select>
        <select id="ex-level"><option value="">${t("Any evidence level")}</option>${["Strong", "Moderate", "Limited"].map((l) => `<option value="${l}" ${f.level === l ? "selected" : ""}>${t(l)}</option>`).join("")}</select>
      </div>
      <details class="card small" style="margin-bottom:12px"><summary><strong>${t("How evidence levels are graded")}</strong></summary>
        <p><span class="chip">${t("Strong")}</span> ${t("Supported by systematic reviews, clinical practice guidelines or several randomised trials.")}<br>
        <span class="chip warn">${t("Moderate")}</span> ${t("Supported by trials or guidelines as part of a programme, or by consistent muscle-activation (EMG) research.")}<br>
        <span class="chip grey">${t("Limited")}</span> ${t("Low-quality evidence or expert consensus: reasonable to use, but not proven on its own.")}</p>
        <p class="muted">${t("Each exercise lists its key references. Evidence changes over time, so check current guidelines and tailor exercises to the individual.")}</p></details>
      <div class="small muted" id="ex-count"></div>
      <div class="grid" id="ex-grid" style="margin-top:10px"></div>`;
    const draw = () => {
      const q = f.q.toLowerCase();
      const shown = PT.EXERCISES.filter((e) =>
        (!f.region || e.region === f.region) && (!f.category || e.category === f.category) && (!f.level || evOf(e.id).level === f.level) &&
        (!q || [e.name, e.category, t(e.category), e.equipment, e.targets.join(" "), regionName(e.region), evOf(e.id).purpose].join(" ").toLowerCase().includes(q)));
      $("#ex-grid").innerHTML = shown.map(exerciseCard).join("") || `<p class="muted">${t("No exercises match.")}</p>`;
      $("#ex-count").textContent = shown.length === 1 ? t("1 exercise") : t("{n} exercises", { n: shown.length });
      bindExerciseCards($("#ex-grid"));
    };
    $("#ex-q").oninput = (e) => { f.q = e.target.value; draw(); };
    $("#ex-region").onchange = (e) => { f.region = e.target.value; draw(); };
    $("#ex-cat").onchange = (e) => { f.category = e.target.value; draw(); };
    $("#ex-level").onchange = (e) => { f.level = e.target.value; draw(); };
    draw();
  }

  function exerciseSpeech(e) {
    const ev = evOf(e.id);
    return `${e.name}. Purpose: ${ev.purpose} Why it works: ${ev.why} How to do it. ${e.steps.map((s, i) => `Step ${i + 1}. ${s}`).join(" ")} Coaching cues. ${e.cues.join(" ")} Dosage: ${e.dosage.replace(/×/g, " by ")}. ${e.precautions ? "Precautions. " + e.precautions : ""}`;
  }

  function showExercise(id) {
    const e = exById(id);
    if (!e) return;
    const inProg = PT.Store.getProgramme().some((p) => p.id === id);
    const conds = PT.CONDITIONS.filter((c) => c.exercises.includes(id));
    openModal(`<div class="ex-detail">
      <div class="row"><span class="ex-icon">${REGION_ICON[e.region] || "🏋️"}</span><span class="chip">${esc(t(e.category))}</span><span class="chip grey">${esc(regionName(e.region))}</span><span class="chip grey">${esc(t(e.level))}</span></div>
      <h2 style="margin-top:10px">${esc(e.name)}</h2>
      <div class="alert info"><strong>${t("🎯 Purpose:")}</strong> ${bi(esc(evOf(id).purpose))}<br><strong>${t("💡 Why it works:")}</strong> ${bi(esc(evOf(id).why))}</div>
      <p><strong>${t("Dosage:")}</strong> ${bi(esc(e.dosage))}<br><strong>${t("Equipment:")}</strong> ${bi(esc(e.equipment))}<br><strong>${t("Targets:")}</strong> ${bi(e.targets.map(esc).join(", "))}</p>
      <h3>${t("How to do it")}</h3><ol>${e.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
      <h3>${t("Coaching cues")}</h3><ul>${e.cues.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
      ${e.precautions ? `<div class="alert warn"><strong>${t("Precautions:")}</strong> ${bi(esc(e.precautions))}</div>` : ""}
      ${conds.length ? `<p class="small"><strong>${t("Commonly used for:")}</strong> ${bi(conds.map((c) => esc(c.name)).join(" · "))}</p>` : ""}
      <h3>${t("📚 Evidence")} ${levelChip(evOf(id).level)}</h3>
      <ul class="small refs">${evOf(id).refs.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <div class="row" style="margin-top:14px">
        <button class="btn" id="ex-listen">${t("🔊 Listen to instructions")}</button>
        <span class="spacer"></span>
        <button class="btn primary" id="ex-add">${t(inProg ? "✓ In my programme" : "+ Add to my programme")}</button>
      </div></div>`);
    $("#ex-listen").onclick = () => listen([{ label: e.name, text: exerciseSpeech(e) }]);
    $("#ex-add").onclick = () => {
      const list = PT.Store.getProgramme();
      if (!list.some((p) => p.id === id)) { list.push({ id, dosage: e.dosage, note: "" }); PT.Store.setProgramme(list); }
      $("#ex-add").textContent = t("✓ In my programme");
      updateProgCount();
    };
  }

  /* ---------------- Differential diagnosis ---------------- */
  function rankConditions(region, selected) {
    return PT.CONDITIONS.filter((c) => c.region === region).map((c) => {
      const total = Object.values(c.features).reduce((x, y) => x + y, 0);
      const matched = Object.entries(c.features).filter(([k]) => selected.has(k));
      const got = matched.reduce((x, [, w]) => x + w, 0);
      const hallmark = matched.some(([, w]) => w === 3);
      const score = (got / total) * (hallmark ? 1 : 0.6);
      return { c, score, matched: matched.map(([k]) => k), missing: Object.keys(c.features).filter((k) => !selected.has(k)) };
    }).filter((r) => r.matched.length).sort((a, b) => b.score - a.score);
  }

  function renderDiagnosis() {
    const dx = state.dx;
    view.innerHTML = `
      <div class="hero"><div><h1>${t("Differential Diagnosis")}</h1><p>${t("Select the body region and the patient's symptoms and findings. The tool ranks likely conditions, flags red flags, suggests special tests to confirm or rule out, and links to treatment exercises.")}</p></div></div>
      <div class="alert warn small">${t("For learning and clinical reasoning practice only. It does not replace a full subjective and objective examination or medical diagnosis.")}</div>
      <div class="dx">
        <div class="card">
          <label class="small muted">${t("Body region")}</label>
          <select id="dx-region" style="width:100%;margin:4px 0 12px">${PT.REGIONS.map((r) => `<option value="${r.id}" ${dx.region === r.id ? "selected" : ""}>${REGION_ICON[r.id]} ${esc(t(r.name))}</option>`).join("")}</select>
          <div class="row"><strong>${t("Symptoms & findings")}</strong><span class="spacer"></span><button class="btn small" id="dx-clear">${t("Clear")}</button></div>
          <div class="sym-list" id="sym-list"></div>
        </div>
        <div id="dx-results"></div>
      </div>`;
    const drawSyms = () => {
      const regional = PT.SYMPTOMS.filter((s) => s.region === dx.region || (s.also || []).includes(dx.region));
      const general = PT.SYMPTOMS.filter((s) => s.region === "any");
      const item = (s) => `<label class="${s.redFlag ? "rf" : ""}"><input type="checkbox" value="${s.id}" ${dx.selected.has(s.id) ? "checked" : ""}><span>${esc(s.label)}${s.redFlag ? " 🚩" : ""}</span></label>`;
      $("#sym-list").innerHTML = `<div class="group-title">${esc(regionName(dx.region))}</div>${regional.map(item).join("")}<div class="group-title">${t("General & red flags")}</div>${general.map(item).join("")}`;
      $$("#sym-list input").forEach((i) => (i.onchange = () => { i.checked ? dx.selected.add(i.value) : dx.selected.delete(i.value); drawResults(); }));
    };
    const drawResults = () => {
      const symById = Object.fromEntries(PT.SYMPTOMS.map((s) => [s.id, s]));
      const flags = [...dx.selected].map((id) => symById[id]).filter((s) => s && s.redFlag);
      const ranked = rankConditions(dx.region, dx.selected);
      const top = ranked[0] ? ranked[0].score : 1;
      $("#dx-results").innerHTML = `
        ${flags.length ? `<div class="alert danger"><strong>${t(flags.length > 1 ? "🚩 Red flags present:" : "🚩 Red flag present:")}</strong> ${bi(flags.map((f) => esc(f.label)).join("; ") + ".")}<br>${t("Consider urgent medical referral before starting treatment.")}</div>` : ""}
        ${!dx.selected.size ? `<div class="card muted">${t("Tick symptoms on the left to see ranked possibilities.")}</div>` : ""}
        ${dx.selected.size && !ranked.length ? `<div class="card muted">${t("No matching conditions in this region yet — add more region-specific findings.")}</div>` : ""}
        ${ranked.slice(0, 6).map((r, i) => {
          const pct = Math.round((r.score / Math.max(top, 0.0001)) * 100);
          const label = t(r.score > 0.6 ? "Strong match" : r.score > 0.35 ? "Possible" : "Less likely");
          return `<div class="card dx-result ${r.c.refer ? "refer" : ""}">
            <div class="row"><strong>${i + 1}. ${esc(r.c.name)}</strong><span class="spacer"></span>${r.c.refer ? `<span class="chip danger">${t("Refer")}</span>` : ""}<span class="chip ${r.score > 0.6 ? "" : "grey"}">${label}</span></div>
            <div class="meter" title="${t("Relative match")}"><div style="width:${pct}%"></div></div>
            <div class="small muted">${esc(r.c.summary)}</div>
            <div class="small" style="margin-top:6px"><strong>${t("Supporting:")}</strong> ${bi(r.matched.map((k) => esc(symById[k].label)).join("; "))}</div>
            ${r.missing.length ? `<div class="small muted"><strong>${t("Ask / check for:")}</strong> ${bi(r.missing.map((k) => esc(symById[k].label)).join("; "))}</div>` : ""}
            <details><summary>${t("Tests, management & exercises")}</summary>
              <p class="small"><strong>${t("Special tests:")}</strong> ${bi(r.c.tests.map(esc).join(" · "))}</p>
              <p class="small"><strong>${t("Management:")}</strong> ${bi(esc(r.c.management))}</p>
              ${(PT.CONDITION_EVIDENCE[r.c.id] || []).length ? `<div class="small"><strong>${t("Evidence & guidelines:")}</strong><ul class="refs">${PT.CONDITION_EVIDENCE[r.c.id].map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
              ${r.c.exercises.length ? `<div class="row">${r.c.exercises.map((id) => `<button class="btn small" data-exlink="${id}">${esc(exById(id).name)}</button>`).join("")}</div>` : ""}
              <div class="row" style="margin-top:8px"><button class="btn small" data-dxlisten="${r.c.id}">${t("🔊 Listen")}</button></div>
            </details>
          </div>`;
        }).join("")}`;
      $$("[data-exlink]").forEach((b) => (b.onclick = () => showExercise(b.dataset.exlink)));
      $$("[data-dxlisten]").forEach((b) => (b.onclick = () => {
        const c = condById(b.dataset.dxlisten);
        listen([{ label: c.name, text: `${c.summary} Special tests: ${c.tests.join(", ")}. Management: ${c.management}` }]);
      }));
    };
    $("#dx-region").onchange = (e) => { dx.region = e.target.value; drawSyms(); drawResults(); };
    $("#dx-clear").onclick = () => { dx.selected.clear(); drawSyms(); drawResults(); };
    drawSyms(); drawResults();
  }

  /* ---------------- Programme ---------------- */
  function updateProgCount() { const n = PT.Store.getProgramme().length; $("#prog-count").textContent = n || ""; }

  function renderProgramme() {
    const list = PT.Store.getProgramme().filter((p) => exById(p.id));
    view.innerHTML = `
      <div class="hero"><div><h1>${t("My Home Exercise Programme")}</h1><p>${t("Exercises you've added from the library. Adjust the dosage, add notes, listen to the whole session, or print it.")}</p></div>
        <div class="row no-print">${list.length ? `<button class="btn" id="pg-listen">${t("🔊 Guide me through it")}</button><button class="btn primary" onclick="window.print()">${t("🖨 Print")}</button>` : ""}</div></div>
      <div class="card">
        ${list.length ? list.map((p, i) => {
          const e = exById(p.id);
          return `<div class="prog-item"><span class="ex-icon">${REGION_ICON[e.region] || "🏋️"}</span>
            <div style="flex:1"><strong>${i + 1}. ${esc(e.name)}</strong> ${levelChip(evOf(e.id).level)}
              <div class="small"><strong>${t("Purpose:")}</strong> ${bi(esc(evOf(e.id).purpose))} <span class="muted">${bi(esc(evOf(e.id).why))}</span></div>
              <ol class="small" style="margin:6px 0">${e.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
              <div class="row small"><label>${t("Dosage")} <input type="text" dir="auto" data-dose="${i}" value="${esc(p.dosage)}" style="width:240px"></label>
              <input type="text" dir="auto" data-note="${i}" value="${esc(p.note)}" placeholder="${t("Notes (e.g. pain ≤ 3/10)")}" style="flex:1"></div>
            </div>
            <div class="no-print"><button class="btn small" data-up="${i}" ${i === 0 ? "disabled" : ""}>↑</button> <button class="btn small danger" data-rm="${i}">✕</button></div></div>`;
        }).join("") : `<p class="muted">${t("No exercises yet.")} <a href="#/exercises">${t("Browse the exercise library →")}</a></p>`}
      </div>`;
    const save = (fn) => { const l = PT.Store.getProgramme(); fn(l); PT.Store.setProgramme(l); updateProgCount(); };
    $$("[data-dose]").forEach((i) => (i.onchange = () => save((l) => (l[i.dataset.dose].dosage = i.value))));
    $$("[data-note]").forEach((i) => (i.onchange = () => save((l) => (l[i.dataset.note].note = i.value))));
    $$("[data-rm]").forEach((b) => (b.onclick = () => { save((l) => l.splice(+b.dataset.rm, 1)); renderProgramme(); }));
    $$("[data-up]").forEach((b) => (b.onclick = () => { save((l) => { const k = +b.dataset.up; [l[k - 1], l[k]] = [l[k], l[k - 1]]; }); renderProgramme(); }));
    if ($("#pg-listen")) $("#pg-listen").onclick = () => listen(PT.Store.getProgramme().map((p, i) => {
      const e = exById(p.id);
      return { label: `Exercise ${i + 1}: ${e.name}`, text: exerciseSpeech({ ...e, dosage: p.dosage }) + (p.note ? " Note: " + p.note : "") };
    }));
  }

  /* ---------------- Settings ---------------- */
  function renderSettings() {
    const voices = PT.Speech.voices();
    const arVoices = voices.filter((v) => /^ar\b/i.test(v.lang));
    const enVoices = voices.filter((v) => !/^ar\b/i.test(v.lang));
    const st = PT.Speech.settings;
    const opt = (v, cur) => `<option value="${esc(v.voiceURI)}" ${cur === v.voiceURI ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`;
    view.innerHTML = `
      <h1>${t("Settings")}</h1>
      <div class="card" style="margin-bottom:16px">
        <h3>${t("🌐 Language")}</h3>
        <p class="small muted">${t("Choose the app's language. Arabic books are summarised and read aloud in Arabic, and the AI tutor answers in Arabic. The built-in exercises and conditions are in English for now.")}</p>
        <div class="row"><label><input type="radio" name="st-lang" value="en" ${PT.I18n.isAr() ? "" : "checked"}> English</label>
          <label lang="ar"><input type="radio" name="st-lang" value="ar" ${PT.I18n.isAr() ? "checked" : ""}> العربية</label></div>
      </div>
      <div class="card" style="margin-bottom:16px">
        <h3>${t("🔊 Audio narration")}</h3>
        <div class="row"><label><input type="radio" name="st-engine" value="device" ${st.engine !== "eleven" ? "checked" : ""}> ${t("Device voice (free, works offline)")}</label>
          <label><input type="radio" name="st-engine" value="eleven" ${st.engine === "eleven" ? "checked" : ""}> ${t("ElevenLabs (natural voices)")}</label></div>
        <div id="st-device" class="${st.engine === "eleven" ? "hidden" : ""}">
          ${PT.Speech.deviceSupported ? `<div class="row"><label>${t("English voice")} <select id="st-voice"><option value="">${t("Default")}</option>${enVoices.map((v) => opt(v, st.voice)).join("")}</select></label>
            <label>${t("Arabic voice")} <select id="st-ar-voice"><option value="">${t("Automatic")}</option>${arVoices.map((v) => opt(v, st.arVoice)).join("")}</select></label></div>
            <p class="small muted">${voices.length && !arVoices.length ? t("No Arabic voice found on this device. On iPhone add one in Settings → Accessibility → Spoken Content → Voices → Arabic.") : t("Arabic text is read with the Arabic voice and English text with the English voice.")}</p>`
            : `<p class="alert warn">${t("This browser has no built-in voices.")}</p>`}
        </div>
        <div id="st-eleven" class="${st.engine === "eleven" ? "" : "hidden"}">
          <p class="small muted">${t('Paste an API key from <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noopener">ElevenLabs → Developers → API keys</a>. The free plan includes 10,000 credits a month, roughly 10–20 minutes of audio. The key is stored only in this browser and sent only to ElevenLabs. Audio you\'ve already heard is saved on this device, so replaying it is free. ElevenLabs voices speak Arabic and English.')}</p>
          <div class="row"><input type="password" id="st-el-key" placeholder="${t("ElevenLabs API key")}" value="${esc(PT.Speech.elevenKey())}" style="flex:1" autocomplete="off">
            <button class="btn primary" id="st-el-save">${t("Save")}</button><button class="btn danger" id="st-el-clear">${t("Remove")}</button></div>
          <div class="row"><label>${t("Voice")} <select id="st-el-voice"><option>${t("Loading…")}</option></select></label>
            <label>${t("Quality")} <select id="st-el-model">${PT.Speech.elevenModels.map((m) => `<option value="${m.id}" ${st.elModel === m.id ? "selected" : ""}>${esc(t(m.name))}</option>`).join("")}</select></label></div>
          <p class="small" id="st-el-msg"></p>
          <button class="btn" id="st-el-clearcache">${t("Delete saved audio")}</button>
        </div>
        <div class="row"><label>${t("Speed")} <select id="st-rate">${[0.8, 1, 1.2, 1.5, 1.8].map((r) => `<option ${st.rate == r ? "selected" : ""}>${r}</option>`).join("")}</select></label>
          <button class="btn" id="st-test">${t("Test voice")}</button></div>
      </div>
      <div class="card">
        <h3>${t("✨ AI Tutor (optional)")}</h3>
        <p class="small muted">${t('The AI tutor uses Claude to explain chapters in depth, produce clinical applications, patient-friendly versions, exam questions and spoken audio lessons, and to answer your questions. Paste a Claude API key from the <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">Claude Console</a>. It is stored only in this browser and sent only to the Claude API. Usage is billed to your API account.')}</p>
        <div class="row"><input type="password" id="st-key" placeholder="sk-ant-…" value="${esc(PT.Store.getApiKey())}" style="flex:1" autocomplete="off">
          <button class="btn primary" id="st-save">${t("Save")}</button><button class="btn danger" id="st-clear">${t("Remove")}</button></div>
        <p class="small" id="st-msg"></p>
      </div>
      <div class="card" style="margin-top:16px">
        <h3>${t("🗂 Data")}</h3>
        <p class="small muted">${t("Your books, progress and programme are stored locally in this browser.")}</p>
        <button class="btn danger" id="st-reset">${t("Reset progress & programme")}</button>
      </div>`;
    const elMsg = (m) => { $("#st-el-msg").textContent = m; };
    async function loadElevenVoices() {
      const sel = $("#st-el-voice");
      const { voices: list, error } = await PT.Speech.elevenVoices();
      if (!document.body.contains(sel)) return;
      if (list.length && !list.some((v) => v.voice_id === st.elVoice)) PT.Speech.setElevenVoice(list[0].voice_id);
      sel.innerHTML = list.map((v) => {
        const extra = [v.labels.accent, v.labels.gender].filter(Boolean).join(", ");
        return `<option value="${esc(v.voice_id)}" ${st.elVoice === v.voice_id ? "selected" : ""}>${esc(v.name)}${extra ? " (" + esc(extra) + ")" : ""}</option>`;
      }).join("");
      if (error) elMsg(error);
    }
    $$('input[name="st-lang"]').forEach((r) => (r.onchange = (e) => PT.I18n.setLang(e.target.value)));
    $$('input[name="st-engine"]').forEach((r) => (r.onchange = (e) => {
      PT.Speech.stop();
      PT.Speech.setEngine(e.target.value);
      $("#st-device").classList.toggle("hidden", e.target.value === "eleven");
      $("#st-eleven").classList.toggle("hidden", e.target.value !== "eleven");
      if (e.target.value === "eleven" && !PT.Speech.elevenKey()) elMsg(t("Add your ElevenLabs API key to use these voices. Until then the device voice is used."));
    }));
    if (PT.Speech.deviceSupported) {
      $("#st-voice").onchange = (e) => PT.Speech.setVoice(e.target.value);
      $("#st-ar-voice").onchange = (e) => PT.Speech.setArabicVoice(e.target.value);
      if (!voices.length) speechSynthesis.onvoiceschanged = () => { speechSynthesis.onvoiceschanged = null; if (location.hash === "#/settings") renderSettings(); };
    }
    $("#st-rate").onchange = (e) => { PT.Speech.setRate(parseFloat(e.target.value)); $("#pl-rate").value = e.target.value; };
    $("#st-test").onclick = () => listen([{ label: "", text: t("Welcome to your physical therapy library. Let's learn together.") }]);
    $("#st-el-save").onclick = async () => {
      const k = $("#st-el-key").value.trim();
      PT.Speech.setElevenKey(k);
      if (k) { PT.Speech.setEngine("eleven"); $('input[name="st-engine"][value="eleven"]').checked = true; }
      elMsg(t(k ? "Saved. Checking the key…" : "Key removed."));
      await loadElevenVoices();
      if (k && $("#st-el-msg").textContent === t("Saved. Checking the key…")) elMsg(t("Saved. Tap Test voice to hear it."));
    };
    $("#st-el-clear").onclick = () => { PT.Speech.setElevenKey(""); $("#st-el-key").value = ""; elMsg(t("Key removed. The device voice will be used.")); loadElevenVoices(); };
    $("#st-el-voice").onchange = (e) => PT.Speech.setElevenVoice(e.target.value);
    $("#st-el-model").onchange = (e) => PT.Speech.setElevenModel(e.target.value);
    $("#st-el-clearcache").onclick = async () => { await PT.Speech.clearSavedAudio(); elMsg(t("Saved audio deleted.")); };
    loadElevenVoices();
    $("#st-save").onclick = () => { PT.Store.setApiKey($("#st-key").value.trim()); $("#st-msg").textContent = t("Saved. Open any chapter → AI Tutor tab."); };
    $("#st-clear").onclick = () => { PT.Store.setApiKey(""); $("#st-key").value = ""; $("#st-msg").textContent = t("Key removed."); };
    $("#st-reset").onclick = async () => {
      if (!(await ask(t("Reset reading progress and your exercise programme?"), "Reset"))) return;
      localStorage.removeItem("pt.progress"); localStorage.removeItem("pt.programme"); updateProgCount();
      $("#st-reset").textContent = t("Done");
    };
  }

  boot();
})();
