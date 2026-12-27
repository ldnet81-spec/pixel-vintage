// Volto su griglia 32x20. Ogni cella e' un quadrato acceso, come un display a LED.
const Face = (() => {
  const GW = 32, GH = 20;
  const cv = document.getElementById('face'), cx = cv.getContext('2d');
  // Bocche: # accesa, o = interno scuro della bocca, r = lingua
  const M = {
    smile: ['#..........#', '##........##', '.##########.', '..########..'],
    flat:  ['.##########.', '.##########.'],
    sad:   ['..########..', '.##########.', '##........##', '#..........#'],
    small: ['....####....', '....####....'],
    m:     ['..########..', '..########..'],
    e:     ['.##########.', '##oooooooo##', '.##########.'],
    a:     ['.##########.', '##oooooooo##', '##oooooooo##', '##oorrrroo##', '.##########.'],
    o:     ['...######...', '..##oooo##..', '..##oooo##..', '..##oooo##..', '...######...'],
    u:     ['....####....', '...##oo##...', '...##oo##...', '....####....'],
    grin:  ['############', '#oooooooooo#', '##oorrrroo##', '.##########.', '..########..'],
  };
  let gaze = null, react = null, reactEnd = 0;
  let mode = 'idle', mood = 'neutro', color = '#ffd23f', mouthKey = null;
  let t = 0, nextBlink = 30, blink = 0, look = [0, 0], nextLook = 50, drift = [0, 0];
  let dpr = 1, grid = [];

  function resize() {
    dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    draw();
  }
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < GW && y < GH) grid[y * GW + x] = c; };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c); };

  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  const heart = x => HEART.forEach((r, j) => [...r].forEach((c, i) => c === '#' && put(x + i, 3 + j, '#ff5a5f')));
  function eye(cxEye, left) {
    const x = cxEye - 3; // occhio largo 7
    if (react) {
      const s = { love: HEART, dizzy: ['##...##', '.##.##.', '..###..', '..###..', '.##.##.', '##...##'] }[react];
      s.forEach((r, j) => [...r].forEach((c, i) => c === '#' && put(x + i, 3 + j, react === 'love' ? '#ff5a5f' : 'ink'))); return;
    }
    if (mood === 'innamorato' && (mode === 'speak' || mode === 'idle')) { heart(x); return; }
    if (mode === 'sleep') { rect(x, 8, 7, 1, 'ink'); put(x, 7, 'ink'); put(x + 6, 7, 'ink'); return; }
    if (mood === 'felice' && mode !== 'listen' && mode !== 'think' && mode !== 'search' && mode !== 'look' && !gaze) {
      rect(x + 2, 4, 3, 2, 'ink'); rect(x + 1, 5, 2, 2, 'ink'); rect(x + 4, 5, 2, 2, 'ink');
      rect(x, 6, 2, 3, 'ink'); rect(x + 5, 6, 2, 3, 'ink'); return;
    }
    const big = mode === 'listen' || mode === 'look' || mood === 'sorpreso';
    let top = big ? 1 : 2, h = big ? 9 : 8;
    if (blink > 0) { rect(x, 6, 7, blink === 2 ? 1 : 3, 'ink'); return; }
    rect(x, top, 7, h, 'ink');
    for (const [a, b] of [[0, 0], [6, 0], [0, h - 1], [6, h - 1]]) put(x + a, top + b, null);
    let [lx, ly] = mode === 'think' ? [Math.floor(t / 12) % 2 ? 1 : -1, -1] : mode === 'look' ? [0, 1] : mode === 'search' ? [[-1, 0, 1, 0][Math.floor(t / 5) % 4], 1] : gaze ? gaze : mode === 'listen' ? [0, 0] : mood === 'triste' || mood === 'arrabbiato' ? [0, 1] : look;
    const px = x + 2 + lx, py = top + (big ? 3 : 2) + ly;
    rect(px, py, 3, 4, null); put(px, py, 'ink');
    if (mode === 'speak' || mode === 'idle') {
      if (mood === 'annoiato' || mood === 'assonnato') { // palpebre pesanti
        const cut = mood === 'annoiato' ? 3 : 5; rect(x, top, 7, cut, null); rect(x, top + cut, 7, 1, 'ink');
      }
      if (mood === 'arrabbiato') // sopracciglia verso il centro
        for (let i = 0; i < 7; i++) rect(x + i, top, 1, Math.floor((left ? i : 6 - i) / 2) + 1, null);
    }
    if (mood === 'triste' && mode !== 'listen') // palpebra che scende verso l'esterno
      for (let i = 0; i < 7; i++) { const d = left ? 6 - i : i; rect(x + i, top, 1, Math.floor(d / 2), null); }
  }

  function mouth() {
    if (mode === 'search') { // lente che scorre
      const p = [0, 1, 2, 3, 4, 3, 2, 1][Math.floor(t / 3) % 8] * 2;
      ['.##..', '#..#.', '#..#.', '.###.', '....#'].forEach((r, j) => [...r].forEach((c, i) => c === '#' && put(9 + p + i, 12 + j, 'ink'))); return;
    }
    if (mode === 'think') { for (let i = 0; i < 3; i++) if (Math.floor(t / 5) % 4 > i) rect(11 + i * 4, 14, 2, 2, 'ink'); return; }
    let k = react && mode !== 'speak' ? (react === 'love' ? 'grin' : 'o') : mode === 'sleep' ? 'small' : mode === 'speak' ? (mouthKey || 'm') : mode === 'listen' || mode === 'look' ? 'u'
      : { felice: 'grin', triste: 'sad', sorpreso: 'o', pensieroso: 'flat', annoiato: 'flat', assonnato: 'small', arrabbiato: 'sad', innamorato: 'grin' }[mood] || 'smile';
    const s = M[k], y0 = 15 - Math.floor(s.length / 2);
    s.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '#') put(10 + i, y0 + j, 'ink'); else if (c === 'r') put(10 + i, y0 + j, '#ff5a5f');
    }));
  }

  function draw() {
    grid = new Array(GW * GH).fill(null);
    eye(8, true); eye(23, false); mouth();
    if (mood === 'felice' && mode !== 'sleep') { rect(4, 11, 3, 1, '#ff7a7a'); rect(25, 11, 3, 1, '#ff7a7a'); }
    if (mode === 'sleep') { // una Z che sale
      const p = Math.floor(t / 10) % 4, zx = 27 + p % 2, zy = 3 - p;
      if (p < 3) ['####', '..#.', '.#..', '####'].forEach((r, j) => [...r].forEach((c, i) => c === '#' && put(zx + i, zy + j, 'ink')));
    }
    if (mode === 'listen') { // barre laterali: sta ascoltando
      const n = 1 + Math.floor(t / 4) % 3;
      for (const x of [0, 31]) rect(x, 6 - n, 1, n * 2, 'ink');
    }
    const W = cv.width, H = cv.height, wide = W > H;
    const availH = H * (wide ? .74 : .62), cell = Math.max(2, Math.floor(Math.min(W * .94 / GW, availH / GH)));
    const gap = Math.max(1, Math.round(cell * .12));
    const ox = Math.round((W - cell * GW) / 2) + drift[0] * dpr;
    const oy = Math.round((H * (wide ? .8 : .84) - cell * GH) / 2) + drift[1] * dpr;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
    cx.globalAlpha = mode === 'sleep' ? .3 : 1;
    for (let i = 0; i < grid.length; i++) if (grid[i]) {
      cx.fillStyle = grid[i] === 'ink' ? color : grid[i];
      cx.fillRect(ox + (i % GW) * cell, oy + Math.floor(i / GW) * cell, cell - gap, cell - gap);
    }
    cx.globalAlpha = 1;
  }

  function tick() {
    t++; if (react && t > reactEnd) react = null;
    if (blink > 0) { blink = blink === 1 ? 2 : blink === 2 ? 3 : 0; }
    else if (--nextBlink <= 0) { blink = 1; nextBlink = 40 + Math.random() * 70; }
    if (--nextLook <= 0) {
      look = Math.random() < .5 ? [0, 0] : [Math.round(Math.random() * 2 - 1), Math.round(Math.random() * 2 - 1)];
      nextLook = 25 + Math.random() * 60;
    }
    if (t % 900 === 0) drift = [Math.random() * 12 - 6, Math.random() * 12 - 6].map(Math.round); // protegge l'OLED
    draw();
  }
  addEventListener('resize', resize); resize(); setInterval(() => { if (!document.hidden) tick(); }, 66);

  return {
    set(m, md) { mode = m; if (md) mood = md; if (m !== 'speak') mouthKey = null; draw(); },
    react(k, ticks = 35) { react = k; reactEnd = t + ticks; },
    // il volto segue il dito: x e y da 0 a 1, null per smettere
    gaze(x, y) { gaze = x == null ? null : [x < .38 ? -1 : x > .62 ? 1 : 0, y < .3 ? -1 : y > .55 ? 1 : 0]; },
    mouth(k) { mouthKey = k; },
    color(c) { color = c; draw(); },
    get state() { return { mode, mood, mouthKey }; },
  };
})();
