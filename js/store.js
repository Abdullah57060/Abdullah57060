/* Local persistence: books in IndexedDB (they can be large), small prefs in localStorage. */
(function () {
  const PT = (window.PT = window.PT || {});
  const DB = "pt-library", STORE = "books";
  let dbp;

  function db() {
    if (!dbp) {
      dbp = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbp;
  }

  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(r && r.result);
      t.onerror = () => reject(t.error);
    });
  }

  const json = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

  PT.Store = {
    allBooks: () => tx("readonly", (s) => s.getAll()),
    saveBook: (b) => tx("readwrite", (s) => s.put(b)),
    deleteBook: (id) => tx("readwrite", (s) => s.delete(id)),
    getProgramme: () => json("pt.programme", []),
    setProgramme: (list) => localStorage.setItem("pt.programme", JSON.stringify(list)),
    getProgress: () => json("pt.progress", {}),
    markRead: (bookId, chIdx) => {
      const p = json("pt.progress", {});
      p[bookId] = p[bookId] || [];
      if (!p[bookId].includes(chIdx)) p[bookId].push(chIdx);
      localStorage.setItem("pt.progress", JSON.stringify(p));
    },
    getApiKey: () => localStorage.getItem("pt.apiKey") || "",
    setApiKey: (k) => (k ? localStorage.setItem("pt.apiKey", k) : localStorage.removeItem("pt.apiKey"))
  };
})();
