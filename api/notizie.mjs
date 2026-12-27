// Titoli recenti da Google News: il feed non si puo' leggere direttamente dal browser.
const clean = s => (s || '').replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (x, t) => clean((new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(x) || [])[1]);
export default async function handler(req, res) {
  const q = String(req.query.q || '').slice(0, 200);
  if (!q || !['same-origin', undefined].includes(req.headers['sec-fetch-site'])) return res.status(400).json({ errore: 'Richiesta non valida' });
  try {
    const r = await fetch('https://news.google.com/rss/search?hl=it&gl=IT&ceid=IT:it&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return res.status(502).json({ errore: 'HTTP ' + r.status });
    const items = (await r.text()).split('<item>').slice(1, 9).map(x => ({ titolo: tag(x, 'title'), data: tag(x, 'pubDate'), sito: tag(x, 'source') }));
    res.setHeader('Cache-Control', 's-maxage=300');
    res.status(200).json({ risultati: items });
  } catch (e) { res.status(502).json({ errore: String(e) }); }
}
