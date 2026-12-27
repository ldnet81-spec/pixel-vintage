// Chiamate dirette a Gemini. La chiave viaggia solo verso Google, in un header.
const Gemini = (() => {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/';
  const resting = new Map(); // modello -> ora fino a cui evitarlo
  class ApiError extends Error { constructor(kind, msg, detail) { super(msg); this.kind = kind; this.detail = detail || ''; } }

  async function call(path, key, body, signal) {
    let r;
    const timeout = AbortSignal.timeout(30000);
    try {
      r = await fetch(BASE + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'x-goog-api-key': key, ...(body && { 'content-type': 'application/json' }) },
        body: body && JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) return j;
      const txt = JSON.stringify(j.error || '');
      const why = j.error?.message;
      if (/REFERRER_BLOCKED|referer/i.test(txt)) throw new ApiError('referrer', txt, why);
      if (/SERVICE_DISABLED|SERVICE_BLOCKED/.test(txt)) throw new ApiError('disabled', txt, why);
      if (/location is not supported/i.test(txt)) throw new ApiError('region', txt, why);
      if (r.status === 401 || r.status === 403 || /API_KEY_INVALID|API key not valid/i.test(txt)) throw new ApiError('key', txt, why);
      if (r.status === 429) throw new ApiError('quota', txt);
      if (r.status === 404 || r.status >= 500) throw new ApiError('model', txt);
      throw new ApiError('other', txt, why);
    } catch (e) {
      if (e instanceof ApiError || signal?.aborted) throw e;
      throw new ApiError(e.name === 'TimeoutError' ? 'model' : 'net', String(e));
    }
  }

  // I nomi dei modelli cambiano spesso: chiede a Google quali ci sono e
  // mette prima i Flash-Lite, poi i Flash, dal piu' recente.
  async function models(key, signal) {
    const c = JSON.parse(localStorage.getItem('models') || 'null');
    if (c && c.key === key.slice(-6) && Date.now() - c.at < 864e5) return c.list;
    const j = await call('models?pageSize=1000', key, null, signal);
    const list = (j.models || [])
      .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
      .map(m => ({ id: m.name, m: /^models\/gemini-(\d+(?:\.\d+)?)-flash(-lite)?$/.exec(m.name) }))
      .filter(x => x.m)
      .sort((a, b) => (!!b.m[2] - !!a.m[2]) || (b.m[1] - a.m[1])).map(x => x.id);
    if (!list.length) throw new ApiError('model', 'nessun modello Flash');
    localStorage.setItem('models', JSON.stringify({ key: key.slice(-6), at: Date.now(), list }));
    return list;
  }

  // Una domanda completa con un solo modello: risponde ai suoi strumenti finche' non arriva il testo.
  async function talk(m, q) {
    const { key, system, signal, runTool } = q;
    let contents = [...q.history];
    for (let round = 0; ; round++) {
      const tools = q.tools?.filter(t => !(q.looked && t.name === 'guarda'));
      const j = await call(m + ':generateContent', key, {
        systemInstruction: { parts: [{ text: system }] }, contents,
        generationConfig: { maxOutputTokens: 2048 },
        ...(tools && { tools: [{ functionDeclarations: tools }], toolConfig: { functionCallingConfig: { mode: round < 3 ? 'AUTO' : 'NONE' } } }),
      }, signal);
      const msg = j.candidates?.[0]?.content, parts = msg?.parts || [];
      const calls = round < 3 && runTool ? parts.filter(p => p.functionCall).map(p => p.functionCall) : [];
      if (!calls.length) {
        const text = parts.filter(p => !p.thought).map(p => p.text || '').join('').trim();
        if (!text) throw new ApiError('empty', JSON.stringify(j.promptFeedback || j.candidates?.[0]?.finishReason || ''));
        return text;
      }
      const look = calls.find(c => c.name === 'guarda');
      if (look && !q.looked) {
        // La foto si unisce alla domanda e si riparte: cosi' vale anche se poi cambia modello.
        const shot = await runTool(look); q.looked = true;
        const turn = q.history.at(-1), extra = shot.foto ? { inlineData: { mimeType: 'image/jpeg', data: shot.foto } } : { text: `(Foto non riuscita: ${shot.errore})` };
        q.history = [...q.history.slice(0, -1), { role: 'user', parts: [...turn.parts, extra] }];
        contents = [...q.history]; continue;
      }
      contents.push(msg); // va rimandato identico: contiene le firme richieste da Gemini 3
      const done = await Promise.all(calls.map(async c => ({ functionResponse: { ...(c.id && { id: c.id }), name: c.name, response: await runTool(c) } })));
      contents.push({ role: 'user', parts: done });
    }
  }

  async function ask(q) {
    const { key, signal } = q;
    const all = await models(key, signal);
    const awake = all.filter(m => !(resting.get(m) > Date.now()));
    let last;
    for (const m of (awake.length ? awake : all).slice(0, 4)) {
      try {
        return await talk(m, q);
      } catch (e) {
        last = e;
        if (e.kind !== 'quota' && e.kind !== 'model') throw e;
        resting.set(m, Date.now() + 60000);
      }
    }
    throw last;
  }
  return { ask, models };
})();
