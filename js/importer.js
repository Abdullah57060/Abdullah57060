/* Turn an uploaded file (PDF, TXT, MD, HTML) or pasted text into a book object. */
(function () {
  const PT = (window.PT = window.PT || {});
  const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
  const PDFJS_WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

  async function pdfText(file, onProgress) {
    const pdfjs = await import(PDFJS);
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      let lastY = null, line = "", lines = [];
      for (const it of content.items) {
        const y = it.transform ? Math.round(it.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ""; }
        line += it.str;
        if (it.hasEOL) { lines.push(line); line = ""; }
        lastY = y;
      }
      if (line) lines.push(line);
      // Blank line between likely paragraphs (short line followed by new sentence)
      const text = lines.map((l) => l.trim()).filter(Boolean)
        .reduce((acc, l, idx, arr) => acc + l + (/[.!?:]$/.test(l) && l.length < 0.7 * Math.max(...arr.map((x) => x.length)) ? "\n\n" : "\n"), "");
      pages.push(text);
      if (onProgress) onProgress(i / doc.numPages);
    }
    return pages.join("\n\n");
  }

  function htmlText(html) {
    const d = new DOMParser().parseFromString(html, "text/html");
    d.querySelectorAll("script,style,nav,header,footer").forEach((n) => n.remove());
    d.querySelectorAll("p,div,h1,h2,h3,h4,li,br,section").forEach((n) => n.append("\n\n"));
    return d.body.textContent.replace(/\n{3,}/g, "\n\n");
  }

  async function fileToText(file, onProgress) {
    const name = file.name.toLowerCase();
    if (name.endsWith(".pdf") || file.type === "application/pdf") return pdfText(file, onProgress);
    const raw = await file.text();
    if (/\.html?$/.test(name)) return htmlText(raw);
    return raw;
  }

  function makeBook({ title, author, text }) {
    const chapters = PT.Summarizer.splitChapters(text);
    return {
      id: "book-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: title || "Untitled book",
      author: author || "",
      added: new Date().toISOString(),
      chapters
    };
  }

  PT.Importer = { fileToText, makeBook };
})();
