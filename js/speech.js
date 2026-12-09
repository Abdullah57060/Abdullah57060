/* Audio narration using the browser's built-in Web Speech API (works offline on most devices). */
(function () {
  const PT = (window.PT = window.PT || {});
  const synth = window.speechSynthesis;
  let queue = [], pos = 0, playing = false, paused = false, listeners = [];
  const settings = JSON.parse(localStorage.getItem("pt.voice") || "{}");
  settings.rate = settings.rate || 1;

  function emit() {
    const state = { playing, paused, pos, total: queue.length, current: queue[pos] && queue[pos].label };
    listeners.forEach((fn) => fn(state));
  }

  function voices() {
    return synth ? synth.getVoices() : [];
  }

  function chunk(text) {
    // Short chunks avoid Chrome cutting off long utterances.
    const parts = String(text).replace(/\s+/g, " ").match(/[^.!?]+[.!?]*\s*/g) || [text];
    const out = [];
    let cur = "";
    for (const p of parts) {
      if ((cur + p).length > 220 && cur) { out.push(cur.trim()); cur = ""; }
      cur += p;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function speakNext() {
    if (!playing) return;
    if (pos >= queue.length) { stop(); return; }
    const item = queue[pos];
    const u = new SpeechSynthesisUtterance(item.text);
    u.rate = settings.rate;
    const v = voices().find((x) => x.voiceURI === settings.voice);
    if (v) { u.voice = v; u.lang = v.lang; }
    u.onend = () => { if (!playing) return; pos++; emit(); speakNext(); };
    u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") { pos++; speakNext(); } };
    synth.speak(u);
    emit();
  }

  /* sections: [{label, text}] */
  function play(sections) {
    if (!synth) { alert("Audio narration is not supported in this browser."); return; }
    stop();
    queue = [];
    sections.forEach((s) => {
      if (s.label) queue.push({ label: s.label, text: s.label + "." });
      chunk(s.text).forEach((c) => queue.push({ label: s.label, text: c }));
    });
    pos = 0; playing = true; paused = false;
    speakNext();
  }

  function pause() {
    if (!playing) return;
    if (paused) { synth.resume(); paused = false; } else { synth.pause(); paused = true; }
    emit();
  }

  function stop() {
    playing = false; paused = false;
    if (synth) synth.cancel();
    emit();
  }

  function skip(delta) {
    if (!playing) return;
    pos = Math.max(0, Math.min(queue.length - 1, pos + delta));
    synth.cancel();
    paused = false;
    setTimeout(speakNext, 50);
  }

  function setRate(r) { settings.rate = r; save(); }
  function setVoice(uri) { settings.voice = uri; save(); }
  function save() { localStorage.setItem("pt.voice", JSON.stringify(settings)); }

  PT.Speech = { play, pause, stop, skip, setRate, setVoice, voices, settings, supported: !!synth,
    onChange: (fn) => listeners.push(fn) };
})();
