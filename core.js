const $ = id => document.getElementById(id);
const COLORS = ['#ffd23f', '#6ee7a0', '#6cc6ff', '#ff8fb3', '#ff8a4c', '#f4efe2'];
const DEF = { key: '', name: 'Pixel', persona: 'Simpatico, curioso e gentile, con un pizzico di ironia.', color: COLORS[0], voice: '', rate: 1.05, loop: true, wake: false, city: '', tavily: '', lens: 'user', halt: true, mem: true, desk: true, from: '22:30', to: '07:00' };
let cfg = { ...DEF, ...JSON.parse(localStorage.getItem('cfg') || '{}') };
let state = 'sleep', history = [], rec = null, ctl = null, talk = 0, capT = 0;

const ERR = {
  key: 'La chiave Gemini non funziona. Controllala nelle impostazioni.',
  referrer: 'La chiave accetta richieste solo da altri siti. Togli la restrizione in AI Studio, oppure creane una nuova.',
  disabled: 'La chiave non è abilitata per Gemini. Creane una nuova in Google AI Studio.',
  region: 'Google non offre il piano gratuito dalla tua posizione. Se usi una VPN, spegnila.',
  quota: 'Ho finito le richieste gratuite per ora. Riprova tra un minuto, oppure domani.',
  model: 'Il servizio di Google non risponde. Riprova tra poco.',
  net: 'Non riesco a collegarmi a internet.',
  empty: 'A questa domanda non riesco a rispondere. Prova a chiederlo in un altro modo.',
  other: 'Qualcosa non ha funzionato. Riprova.',
};

function caption(text, who) { clearTimeout(capT); $('caption').textContent = text; $('caption').className = who || ''; }
function setState(s, mood) {
  const rest = state === 'idle' || state === 'sleep';
  state = s; Face.set(s, mood);
  if (!rest || (s !== 'idle' && s !== 'sleep')) Life.touch();
  document.body.classList.toggle('sleep', s === 'sleep');
  if (s === 'idle' || s === 'sleep') setTimeout(armWake, 600); else dropWake();
  if (['speak', 'think', 'search', 'look'].includes(s)) armGuard(); else dropGuard();
  if (s === 'idle') capT = setTimeout(() => caption(''), 12000);
}
function applyCfg() {
  Face.color(cfg.color); document.documentElement.style.setProperty('--ink', cfg.color);
}

// ---- Schermo sempre acceso e a tutto schermo ----
let lock = null;
async function keepAwake() {
  if (lock || document.hidden || !navigator.wakeLock) return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopAll(); dropWake(); } else { keepAwake(); armWake(); } });
function goFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); }

// ---- Voce ----
const synth = window.speechSynthesis;
const itVoices = () => (synth?.getVoices() || []).filter(v => /^it([-_]|$)/i.test(v.lang));
function visemes(text) {
  const out = [];
  for (const c of text.toLowerCase().normalize('NFD')) {
    if (c === 'a') out.push('a'); else if (c === 'e' || c === 'i') out.push('e');
    else if (c === 'o') out.push('o'); else if (c === 'u') out.push('u');
    else if (/[\s.,;:!?mbp]/.test(c)) out.push('m'); else if (/\p{M}/u.test(c)) continue;
    else out.push(null); // le altre consonanti tengono la forma precedente
  }
  return out;
}
function sentences(text) {
  // Chrome interrompe le letture lunghe: si legge a pezzi.
  const out = [];
  for (const s of text.match(/[^.!?\n]+[.!?]*\s*/g) || [text]) {
    if (out.length && (out[out.length - 1] + s).length < 160) out[out.length - 1] += s; else out.push(s);
  }
  return out.map(s => s.trim()).filter(Boolean);
}
function sayOne(text, id, lang) {
  return new Promise(done => {
    const vis = visemes(text), t0 = performance.now(), cps = 14 * cfg.rate;
    let base = 0, baseT = t0, started = false, end = false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang || 'it-IT'; u.rate = cfg.rate; u.pitch = 1.15;
    const v = lang ? synth.getVoices().find(v => v.lang.replace('_', '-') === lang) || synth.getVoices().find(v => v.lang.slice(0, 2) === lang.slice(0, 2))
      : itVoices().find(v => v.voiceURI === cfg.voice) || itVoices()[0];
    if (v) u.voice = v;
    const finish = ok => { if (end) return; end = true; clearInterval(anim); clearTimeout(guard); Face.mouth('m'); done(ok); };
    u.onstart = () => { started = true; baseT = performance.now(); };
    u.onboundary = e => { base = e.charIndex; baseT = performance.now(); };
    u.onend = () => finish(true);
    u.onerror = () => finish(false);
    const anim = setInterval(() => {
      if (id !== talk) return finish(false);
      if (!started) return;
      const i = Math.floor(base + (performance.now() - baseT) / 1000 * cps);
      let j = Math.min(i, vis.length - 1); while (j > 0 && !vis[j]) j--;
      Face.mouth(vis[j] || 'm');
    }, 66);
    const guard = setTimeout(() => { synth.cancel(); finish(false); }, 5000 + text.length / cps * 2500);
    window._utt = u; // evita che Chrome elimini l'oggetto prima di onend
    synth.speak(u);
  });
}
// Accetta un testo semplice o una lista di pezzi { text, mood, lang }.
async function say(what, mood) {
  const parts = Array.isArray(what) ? what : [{ text: what, mood }], text = parts.map(p => p.text).join(' ');
  const id = ++talk;
  setState('speak', parts[0]?.mood || 'neutro');
  if (!synth) { caption(text); await new Promise(r => setTimeout(r, 2500)); return id === talk; }
  synth.cancel();
  spoken = plain(text);
  for (const { s, p } of parts.flatMap(p => sentences(p.text).map(s => ({ s, p })))) {
    if (id !== talk) return false;
    caption(s); Face.set('speak', p.mood);
    let ok = await sayOne(s, id, p.lang);
    if (!ok && id === talk && guard) { // su questo telefono microfono e voce non convivono: vince la voce
      guardOff = true; dropGuard(); ok = await sayOne(s, id, p.lang);
    }
    if (id !== talk) return false;
    if (!ok) { caption(text); break; } // voce assente: resta il testo
  }
  return true;
}

// ---- Ascolto ----
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let quiet = 0, micOk = false;
function listen() {
  const busy = guard || wakeRec; dropWake(); dropGuard();
  if (!cfg.key) return needKey();
  if (!SR) { caption('Qui l\'ascolto non è disponibile. Apri la pagina in Chrome, oppure scrivi.'); openText(); return; }
  caption('Ti ascolto'); setState('listen', 'neutro');
  const r = rec = new SR(); let text = '', err = '';
  r.lang = 'it-IT'; r.interimResults = true; r.continuous = false;
  r.onstart = () => { micOk = true; };
  r.onresult = e => {
    if (rec !== r) return;
    micOk = true;
    text = [...e.results].map(x => x[0].transcript).join(' ').trim(); if (text) caption(text, 'user');
  };
  r.onerror = e => { err = e.error; };
  r.onend = () => {
    if (rec !== r) return; rec = null;
    if (text) { quiet = 0; return think(text); }
    if (cfg.loop && !document.hidden && (!err || err === 'no-speech') && quiet < 2 && inChat) { quiet++; return listen(); }
    inChat = false; quiet = 0;
    caption(err === 'not-allowed' || err === 'service-not-allowed' ? 'Il microfono è bloccato. Consentilo dal lucchetto accanto all\'indirizzo.'
      : err === 'network' ? ERR.net : err === 'audio-capture' ? 'Non trovo il microfono.' : 'Tocca il volto quando vuoi parlare');
    setState('idle', 'neutro');
  };
  // Se il microfono era gia' in uso serve un attimo perche' si liberi.
  const go = () => { if (rec !== r) return; try { r.start(); } catch { rec = null; caption(ERR.other); setState('idle', 'triste'); } };
  if (busy) setTimeout(go, 250); else go();
}

// ---- Stop a voce ----
const STOP = ['stop', 'stoppa', 'fermati', 'basta', 'zitto', 'silenzio', 'smettila', 'smetti', 'taci'];
const FILLER = ['ok', 'ehi', 'hey', 'dai', 'per', 'favore', 'ora', 'adesso', 'grazie', 'va', 'bene', 'cosi'];
const words = s => plain(s).split(/[^a-z0-9]+/).filter(Boolean);
// Vero solo se la frase e' un comando: "stop motion, cos'e'?" resta una domanda.
function isStop(text) {
  const skip = [...FILLER, ...words(cfg.name)], w = words(text).filter(x => !skip.includes(x));
  return w.length > 0 && w.every(x => STOP.includes(x));
}
function halt() { stopAll(); Life.end(); caption('Va bene, mi fermo'); }

// Mentre l'assistente e' occupato, un secondo ascolto cerca solo le parole di stop.
// Il microfono sente anche la sua voce: le parole presenti nella risposta non contano.
let guard = null, guardOff = false, spoken = '';
function dropGuard() { if (guard) { const r = guard; guard = null; r.abort(); } }
function armGuard(tries = 0) {
  if (!cfg.halt || !SR || !micOk || guard || guardOff || rec || document.hidden || tries > 12) return;
  if (!['speak', 'think', 'search', 'look'].includes(state)) return;
  const r = guard = new SR(); let err = '';
  r.lang = 'it-IT'; r.interimResults = true; r.continuous = true;
  r.onresult = e => {
    if (guard !== r) return;
    const own = state === 'speak' ? words(spoken) : [];
    if (words([...e.results].map(x => x[0].transcript).join(' ')).some(w => STOP.includes(w) && !own.includes(w))) halt();
  };
  r.onerror = e => { err = e.error; };
  r.onend = () => {
    if (guard !== r) return; guard = null;
    if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') { guardOff = true; return; }
    setTimeout(() => armGuard(tries + 1), 300);
  };
  try { r.start(); } catch { guard = null; }
}

// ---- Chiamata per nome: ascolta in sottofondo e reagisce solo al nome ----
let inChat = false, wakeRec = null, wakeOff = false, wakeFails = 0;
const plain = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function dropWake() { if (wakeRec) { const r = wakeRec; wakeRec = null; r.abort(); } }
function armWake() {
  if (!cfg.wake || !cfg.key || !SR || wakeOff || wakeRec || rec || document.hidden || $('settings').open || !$('textForm').hidden) return;
  if (state !== 'idle' && state !== 'sleep') return;
  const r = wakeRec = new SR(), name = plain(cfg.name); let text = '', err = '';
  r.lang = 'it-IT'; r.interimResults = true; r.continuous = false;
  r.onresult = e => {
    text = [...e.results].map(x => x[0].transcript).join(' ');
    if (wakeRec === r && plain(text).includes(name)) { if (state === 'sleep') setState('idle', 'sorpreso'); caption(text, 'user'); }
  };
  r.onerror = e => { err = e.error; };
  r.onend = () => {
    if (wakeRec !== r) return; wakeRec = null;
    if (err === 'not-allowed' || err === 'service-not-allowed') { wakeOff = true; return; }
    const at = plain(text).indexOf(name);
    if (at >= 0) {
      wakeFails = 0; inChat = true;
      const rest = plain(text).slice(at + name.length).replace(/^[\s,.!?]+/, '');
      return rest.length > 3 ? think(text) : listen();
    }
    wakeFails = err && err !== 'no-speech' ? wakeFails + 1 : 0;
    setTimeout(armWake, Math.min(60000, 400 * 2 ** wakeFails));
  };
  try { r.start(); } catch { wakeRec = null; }
}

