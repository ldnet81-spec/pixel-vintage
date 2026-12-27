// Scatta una foto dopo un breve conto alla rovescia, con anteprima. La foto resta in memoria e va solo a Gemini.
const Camera = (() => {
  const box = document.getElementById('cam'), video = box.querySelector('video'), count = box.querySelector('span');
  const wait = (ms, signal) => new Promise((ok, no) => {
    const stop = () => { clearTimeout(id); no(new DOMException('Annullato', 'AbortError')); };
    const id = setTimeout(() => { signal.removeEventListener('abort', stop); ok(); }, ms);
    if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true });
  });
  async function take(facing, signal) {
    let stream;
    try {
      if (!navigator.mediaDevices) return { errore: 'Fotocamera non disponibile in questo browser' };
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } } });
      video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
      count.textContent = '3'; box.hidden = false;
      await video.play();
      for (const n of ['3', '2', '1']) { count.textContent = n; await wait(900, signal); }
      const k = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight)), c = document.createElement('canvas');
      c.width = Math.round(video.videoWidth * k); c.height = Math.round(video.videoHeight * k);
      if (!c.width) return { errore: 'La fotocamera non manda immagini' };
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      return { foto: c.toDataURL('image/jpeg', .82).split(',')[1] };
    } catch (e) {
      if (signal.aborted) throw e;
      console.warn('Fotocamera', String(e));
      return { errore: e.name === 'NotAllowedError' ? 'Permesso fotocamera negato: va consentito dal lucchetto accanto all\'indirizzo' : 'Non riesco ad aprire la fotocamera' };
    } finally {
      stream?.getTracks().forEach(t => t.stop()); video.srcObject = null; box.hidden = true;
    }
  }
  return { take };
})();
