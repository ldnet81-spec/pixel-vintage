// Le chiavi si salvano appena incollate, anche se poi si chiude senza premere Salva.
(() => {
  const FIELDS = ['key', 'tavily'], msg = $('savedMsg');
  function status(failed) {
    const names = [cfg.key && 'Gemini', cfg.tavily && 'Tavily'].filter(Boolean);
    msg.textContent = failed ? 'Il telefono non permette di salvare. Esci dalla navigazione in incognito.'
      : names.length ? `Memorizzate su questo telefono: ${names.join(' e ')}.` : 'Nessuna chiave memorizzata.';
  }
  // Chiede a Chrome di non cancellare i dati della pagina quando manca spazio.
  const protect = () => navigator.storage?.persist?.().catch(() => {});
  function keep() {
    let changed = false;
    for (const f of FIELDS) {
      const v = $(f).value.trim(); // un campo svuotato si cancella solo con Salva
      if (v.length >= 20 && v !== cfg[f]) { cfg[f] = v; changed = true; }
    }
    if (!changed) return;
    try { localStorage.setItem('cfg', JSON.stringify(cfg)); status(); } catch { status(true); }
    protect();
  }
  for (const f of FIELDS) $(f).addEventListener('input', keep);
  $('setForm').addEventListener('submit', () => { status(); protect(); });
  status(); if (cfg.key) protect();
})();
