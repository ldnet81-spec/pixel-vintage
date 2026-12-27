// Memoria, avvisi, orologio da scrivania e ritmo del giorno. Tutto resta nel telefono.
const Life = (() => {
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('Salvataggio', String(e)); } };
  const two = n => String(n).padStart(2, '0');
  const day = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const newId = list => list.reduce((m, x) => Math.max(m, x.id), 0) + 1;

  // ---- Memoria ----
  let facts = load('facts', []);
  const saveFacts = () => { store('facts', facts); drawFacts(); };
  function drawFacts() {
    $('facts').replaceChildren(...facts.map(f => {
      const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button');
      s.textContent = f.t; b.type = 'button'; b.className = 'second'; b.textContent = 'Elimina';
      b.setAttribute('aria-label', `Elimina: ${f.t}`);
      b.onclick = () => { facts = facts.filter(x => x !== f); saveFacts(); };
      li.append(s, b); return li;
    }));
    $('noFacts').hidden = facts.length > 0; $('forget').hidden = !facts.length && !load('chat', []).length;
  }
  let sure = 0;
  $('forget').onclick = () => {
    if (Date.now() - sure > 4000) { sure = Date.now(); $('forget').textContent = 'Tocca ancora per confermare'; setTimeout(() => { $('forget').textContent = 'Cancella tutta la memoria'; }, 4000); return; }
    sure = 0; facts = []; history = []; localStorage.removeItem('chat'); saveFacts();
  };
  function saveChat(h) {
    if (cfg.mem) store('chat', h.map(t => ({ role: t.role, parts: t.parts.filter(p => p.text) })));
  }

  // ---- Timer e promemoria ----
  let alarms = load('alarms', []), audio = null, ringing = false;
  const saveAlarms = () => { alarms.sort((a, b) => a.at - b.at); store('alarms', alarms); };
  function unlock() { try { audio ||= new AudioContext(); audio.resume(); } catch {} }
  function beep() {
    if (!audio) return;
    [0, .18, .36].forEach((s, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + s;
      o.type = 'square'; o.frequency.value = [660, 880, 1175][i]; g.gain.value = .12;
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .13);
    });
  }
  async function ring(a) {
    ringing = true; stopAll(); Face.react(null); navigator.vibrate?.([200, 100, 200]);
    const late = Date.now() - a.at > 60000;
    const text = late ? `Mentre non c'ero è scaduto un avviso: ${a.text}.` : a.timer ? `Tempo scaduto! ${a.text}.` : `Promemoria: ${a.text}.`;
    for (let i = 0; i < (late ? 1 : 3); i++) {
      beep(); await new Promise(r => setTimeout(r, 700));
      if (state !== 'idle' && state !== 'sleep') break; // qualcuno lo sta gia' usando
      if (!await say(text, 'sorpreso')) break;
      setState('idle', 'sorpreso');
      const mine = talk; await new Promise(r => setTimeout(r, 5000));
      if (talk !== mine || state !== 'idle') break;
    }
    ringing = false;
  }
  const left = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600); return (h ? h + ':' + two(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + two(s % 60); };

  const S = (name, description, properties, required) => ({ name, description, parameters: { type: 'object', properties, required } });
  const str = description => ({ type: 'string', description }), num = description => ({ type: 'number', description });
  const memTools = [
    S('ricorda', 'Salva nella memoria permanente un fatto utile sulla persona o qualcosa di importante che ha raccontato: nome, gusti, famiglia, progetti, eventi.', { fatto: str('Frase breve in terza persona, con la data se conta') }, ['fatto']),
    S('dimentica', 'Cancella un ricordo quando la persona lo chiede o quando è superato.', { id: num('Numero del ricordo') }, ['id']),
  ];
  const otherTools = [
    S('avviso', 'Imposta un timer oppure un promemoria.', { testo: str('Che cosa ricordare, breve'), tra_secondi: num('Per i timer: secondi da adesso'), quando: str('Per i promemoria a un orario: AAAA-MM-GGTHH:MM, ora locale') }, ['testo']),
    S('annulla_avviso', 'Annulla un timer o un promemoria.', { id: num('Numero dell\'avviso') }, ['id']),
    S('traduttore', 'Avvia o chiude la modalità traduttore continuo. Per una sola parola o frase non serve.', { lingua: str('Codice come en-US, fr-FR, es-ES, de-DE. Vuoto per chiudere') }, ['lingua']),
  ];
  const names = [...memTools, ...otherTools].map(t => t.name);
  function run({ name, args = {} }) {
    const id = Number(args.id);
    if (name === 'ricorda') {
      const t = String(args.fatto || '').trim().slice(0, 240);
      if (!cfg.mem || !t) return { errore: 'Memoria spenta o fatto vuoto' };
      if (!facts.some(f => plain(f.t) === plain(t))) { facts.push({ id: newId(facts), d: day(new Date()), t }); facts = facts.slice(-60); saveFacts(); }
      return { ok: true };
    }
    if (name === 'dimentica') {
      const n = facts.length; facts = facts.filter(f => f.id !== id); saveFacts();
      return n > facts.length ? { ok: true } : { errore: 'Ricordo non trovato' };
    }
    if (name === 'avviso') {
      const sec = Number(args.tra_secondi), at = sec > 0 ? Date.now() + sec * 1000 : new Date(args.quando).getTime();
      if (!(at > Date.now())) return { errore: 'Orario mancante o già passato' };
      alarms.push({ id: newId(alarms), at, timer: sec > 0, text: String(args.testo || 'avviso').replace(/[.\s]+$/, '').slice(0, 120) }); saveAlarms(); info();
      return { ok: true, suona_alle: new Date(at).toLocaleString('it-IT') };
    }
    if (name === 'annulla_avviso') {
      const n = alarms.length; alarms = alarms.filter(a => a.id !== id); saveAlarms(); info();
      return n > alarms.length ? { ok: true } : { errore: 'Avviso non trovato' };
    }
    if (name === 'traduttore') { translate(args.lingua); return { ok: true }; }
    return { errore: 'Strumento sconosciuto' };
  }
  function context() {
    const f = cfg.mem ? facts.map(x => `#${x.id} (${x.d}) ${x.t}`).join('\n') : '';
    const a = alarms.map(x => `#${x.id} ${x.text}, ${new Date(x.at).toLocaleString('it-IT')}`).join('\n');
    return (f ? `Ricordi sulla persona:\n${f}\n` : '') + (a ? `Avvisi attivi:\n${a}\n` : '');
  }

  // ---- Traduttore e punteggio ----
  let lang = '', score = '';
  const langName = c => { try { return new Intl.DisplayNames('it', { type: 'language' }).of(c.split('-')[0]); } catch { return c; } };
  function translate(code) { lang = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(code || '') && !/^it/.test(code) ? code : ''; info(); }
  function info() {
    const a = alarms[0];
    $('info').textContent = [lang && `Traduttore: ${langName(lang)}`, score && `Punti ${score}`,
      a && (a.at - Date.now() < 864e5 ? `${a.text} ${left(a.at - Date.now())}` : '')].filter(Boolean).join('\n');
  }

  // ---- Orologio, meteo e ritmo del giorno ----
  let since = Date.now(), wx = '', wxAt = 0, wxCity = '';
  function night(d = new Date()) {
    const now = two(d.getHours()) + ':' + two(d.getMinutes()), { from, to } = cfg;
    return from <= to ? now >= from && now < to : now >= from || now < to;
  }
  async function weather() {
    if (!cfg.city) { wx = ''; return; }
    if (wxCity === cfg.city && Date.now() - wxAt < 18e5) return;
    wxAt = Date.now(); wxCity = cfg.city;
    const w = await Tools.run({ name: 'meteo', args: { luogo: cfg.city } }, new AbortController().signal);
    if (w.adesso) wx = `${Math.round(w.adesso.gradi)}°, ${w.adesso.cielo}`; else { wx = ''; wxAt = Date.now() - 15e5; }
  }
  function tick() {
    const now = Date.now(), rest = state === 'idle' || state === 'sleep', el = (now - since) / 1000;
    if (alarms[0]) { info(); if (alarms[0].at <= now && !ringing && !document.hidden) { const a = alarms.shift(); saveAlarms(); info(); ring(a); return; } }
    const desk = cfg.desk && rest && !ringing && !$('caption').textContent && $('textForm').hidden && (state === 'sleep' || el > 14);
    $('desk').hidden = !desk;
    if (desk) {
      weather(); const d = new Date();
      $('clock').textContent = d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      $('date').textContent = [d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }), wx].filter(Boolean).join(' · ');
    }
    const stay = cfg.desk && !night();
    document.body.classList.toggle('calm', state === 'idle' && el > 600);
    if (state === 'sleep' && stay) return setState('idle', 'neutro');
    if (state !== 'idle' || ringing) return;
    if (stay) { if (el > 120) Face.set('idle', Math.floor(el / 60) % 5 === 2 ? 'annoiato' : 'neutro'); }
    else if (el > 180) setState('sleep', 'neutro');
    else if (el > 100) Face.set('idle', 'assonnato');
    else if (el > 50) Face.set('idle', 'annoiato');
  }
  setInterval(tick, 1000);

  return {
    names, run, context, unlock, saveChat, translate, drawFacts, tick,
    tools: () => cfg.mem ? [...memTools, ...otherTools] : otherTools,
    chat: () => cfg.mem ? load('chat', []) : [],
    touch() { since = Date.now(); $('desk').hidden = true; document.body.classList.remove('calm'); },
    score(s) { score = s; info(); },
    get lang() { return lang; }, langName,
    end() { lang = ''; score = ''; info(); },
    refresh() { wxAt = 0; info(); drawFacts(); },
  };
})();
