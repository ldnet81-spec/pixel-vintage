// Strumenti che Gemini puo' chiamare. Le ricerche partono dal telefono, senza passare da un nostro server.
const Tools = (() => {
  const S = (description, props, required) => ({ description, parameters: { type: 'object', properties: props, required } });
  const str = description => ({ type: 'string', description });
  const declarations = [
    { name: 'cerca_online', ...S('Cerca sul web informazioni attuali: notizie, risultati sportivi, prezzi, orari, persone, eventi, fatti da verificare.',
      { domanda: str('Testo della ricerca, completo e specifico'), notizie: { type: 'boolean', description: 'true per notizie recenti' } }, ['domanda']) },
    { name: 'meteo', ...S('Meteo attuale e previsioni per i prossimi 7 giorni in una località.', { luogo: str('Solo il nome della città') }, ['luogo']) },
    { name: 'guarda', ...S('Scatta una foto con la fotocamera del telefono. Usalo quando la persona chiede cosa vedi, che oggetto è, di leggere, contare o descrivere qualcosa che ti mostra.',
      { camera: { type: 'string', enum: ['frontale', 'posteriore'], description: 'Solo se la persona ne chiede una precisa' } }, []) },
  ];
  const WMO = { 0: 'sereno', 1: 'quasi sereno', 2: 'parzialmente nuvoloso', 3: 'coperto', 45: 'nebbia', 48: 'nebbia gelata', 51: 'pioviggine', 53: 'pioviggine', 55: 'pioviggine fitta', 56: 'pioviggine gelata', 57: 'pioviggine gelata', 61: 'pioggia debole', 63: 'pioggia', 65: 'pioggia forte', 66: 'pioggia gelata', 67: 'pioggia gelata', 71: 'neve debole', 73: 'neve', 75: 'neve forte', 77: 'nevischio', 80: 'rovesci deboli', 81: 'rovesci', 82: 'rovesci violenti', 85: 'rovesci di neve', 86: 'rovesci di neve forti', 95: 'temporale', 96: 'temporale con grandine', 99: 'temporale con grandine' };

  async function json(url, opt, signal) {
    const r = await fetch(url, { ...opt, signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function tavily({ domanda, notizie }, signal, key) {
    const auth = key ? { Authorization: 'Bearer ' + key } : { 'X-Tavily-Access-Mode': 'keyless' };
    const j = await json('https://api.tavily.com/search', {
      method: 'POST', headers: { 'content-type': 'application/json', ...auth },
      body: JSON.stringify({ query: String(domanda), max_results: 5, topic: notizie ? 'news' : 'general' }),
    }, signal);
    return (j.results || []).map(r => ({ titolo: r.title, sito: r.url, data: r.published_date, testo: (r.content || '').slice(0, 900) }));
  }
  // Riserva senza chiavi: titoli di Google News e voci di Wikipedia.
  async function basic({ domanda }, signal) {
    const q = encodeURIComponent(domanda);
    const [news, wiki] = await Promise.allSettled([
      json('api/notizie?q=' + q, {}, signal),
      json('https://it.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exlimit=3&exchars=700&gsrsearch=' + q, {}, signal),
    ]);
    if (news.status === 'rejected' && wiki.status === 'rejected') throw news.reason;
    return [...(news.value?.risultati || []), ...Object.values(wiki.value?.query?.pages || {}).map(p => ({ titolo: p.title, sito: 'Wikipedia', testo: p.extract }))];
  }
  let restUntil = 0; // dopo un rifiuto Tavily riposa per dieci minuti
  async function search(args, signal, key) {
    let list = [];
    if (Date.now() > restUntil) {
      try { list = await tavily(args, signal, key); }
      catch (e) { if (signal.aborted) throw e; console.warn('Tavily', String(e)); restUntil = Date.now() + 600000; }
    }
    if (!list.length) list = await basic(args, signal);
    return list.length ? { risultati: list } : { errore: 'Nessun risultato' };
  }
  async function weather({ luogo }, signal) {
    const g = (await json('https://geocoding-api.open-meteo.com/v1/search?count=1&language=it&name=' + encodeURIComponent(luogo), {}, signal)).results?.[0];
    if (!g) return { errore: 'Località non trovata' };
    const w = await json(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&timezone=auto&forecast_days=7&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`, {}, signal);
    const d = w.daily;
    return { luogo: [g.name, g.admin1, g.country].filter(Boolean).join(', '),
      adesso: { gradi: w.current.temperature_2m, cielo: WMO[w.current.weather_code], vento_kmh: w.current.wind_speed_10m },
      giorni: d.time.map((t, i) => ({ data: t, cielo: WMO[d.weather_code[i]], min: d.temperature_2m_min[i], max: d.temperature_2m_max[i], probabilita_pioggia: d.precipitation_probability_max[i] })) };
  }
  async function run({ name, args = {} }, signal, key) {
    try {
      if (name === 'cerca_online') return await search(args, signal, key);
      if (name === 'meteo') return await weather(args, signal);
      return { errore: 'Strumento sconosciuto' };
    } catch (e) {
      if (signal.aborted) throw e;
      console.warn('Strumento', name, String(e));
      return { errore: /429|43\d/.test(e.message) ? 'Limite gratuito di ricerche raggiunto, riprovare più tardi' : 'Servizio non raggiungibile' };
    }
  }
  return { declarations, run };
})();
