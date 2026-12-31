// Text aus einem Bild oder einer PDF lesen. Alles läuft auf dem Gerät, die Datei wird weder gesendet noch gespeichert.
const part = name => new URL('assets/lesen/' + name, document.baseURI).href;
const MAX_PAGES = 6;
const problem = code => Object.assign(new Error(code), { code });

/** Bild in gut lesbarer Größe auf eine Fläche zeichnen, dunkle Bildschirmfotos umkehren. */
function toCanvas(source, w, h) {
  const scale = Math.min(3, Math.max(w, h) > 3200 ? 3200 / Math.max(w, h) : w < 1000 ? 1000 / w : 1), canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height); let light = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 97) { if (data[i] + data[i + 1] + data[i + 2] > 382) light++; n++; }
  if (light / n < .3) { c.globalCompositeOperation = 'difference'; c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); }
  return canvas;
}
async function recognize(canvases, onStep) {
  let lib;
  try { lib = await import(part('tesseract.js')); } catch { throw problem('parts'); }
  let worker;
  try {
    worker = await (lib.createWorker ?? lib.default.createWorker)('deu', 1, { workerPath: part('tesseract-worker.js'), corePath: part('tesseract-core.js'), langPath: part('').replace(/\/$/, ''), gzip: false, workerBlobURL: false, cacheMethod: 'none' });
  } catch { throw problem('parts'); }
  try {
    const out = []; let sure = 100;
    for (const [n, c] of canvases.entries()) { onStep(canvases.length > 1 ? `Seite ${n + 1} von ${canvases.length} wird gelesen …` : 'Text wird gelesen …'); const { data } = await worker.recognize(c); out.push(data.text); if (data.text.trim()) sure = Math.min(sure, data.confidence); }
    return { text: out.join('\n'), sure };
  } finally { await worker.terminate(); }
}
/** Textstücke einer PDF-Seite wieder zu Zeilen zusammensetzen. */
function pageLines(items) {
  const rows = [];
  for (const i of items) {
    if (!i.str?.trim()) continue;
    const x = i.transform[4], y = i.transform[5], h = Math.abs(i.transform[3]) || 10, row = rows.find(r => Math.abs(r.y - y) < h * .5) ?? rows[rows.push({ y, parts: [] }) - 1];
    row.parts.push({ x, end: x + i.width, h, str: i.str });
  }
  return rows.sort((a, b) => b.y - a.y).map(r => r.parts.sort((a, b) => a.x - b.x).reduce((s, p, n, l) => s + (n && p.x - l[n - 1].end > p.h * .15 ? ' ' : '') + p.str, '')).join('\n');
}
async function readPdf(file, onStep) {
  let pdf;
  try { pdf = await import(part('pdf.js')); } catch { throw problem('parts'); }
  pdf.GlobalWorkerOptions.workerSrc = part('pdf-worker.js');
  let doc;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  try { doc = await task.promise; } catch (e) { throw problem(e?.name === 'PasswordException' ? 'locked' : 'file'); }
  try {
    const pages = [], count = Math.min(doc.numPages, MAX_PAGES);
    for (let n = 1; n <= count; n++) pages.push(await doc.getPage(n));
    const text = (await Promise.all(pages.map(async p => pageLines((await p.getTextContent()).items)))).join('\n');
    if (text.replace(/\s/g, '').length > 20) return { text, sure: 100 };
    const canvases = []; // eingescannte PDF: Seiten zeichnen und wie ein Bild lesen
    for (const p of pages) {
      const base = p.getViewport({ scale: 1 }), viewport = p.getViewport({ scale: Math.min(4, 2000 / base.width) }), canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
      await p.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise; canvases.push(toCanvas(canvas, canvas.width, canvas.height));
    }
    return await recognize(canvases, onStep);
  } finally { task.destroy(); }
}
export async function readDocument(file, onStep = () => {}) {
  if (file.size > 40e6) throw problem('size');
  onStep('Datei wird geöffnet …');
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return readPdf(file, onStep);
  let image;
  try { image = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw problem('file'); }
  const canvas = toCanvas(image, image.width, image.height); image.close();
  return recognize([canvas], onStep);
}
export const readErrorText = e => ({
  parts: 'Die Texterkennung konnte nicht geladen werden. Beim ersten Mal brauchst du dafür kurz Internet.',
  locked: 'Diese PDF ist mit einem Passwort geschützt. Mach einen Screenshot davon und lies den ein.',
  file: 'Diese Datei lässt sich nicht öffnen. Es gehen Bilder (JPG, PNG) und PDF.', size: 'Die Datei ist zu groß. Es gehen bis zu 40 MB.'
})[e.code] ?? 'Das Einlesen hat nicht geklappt. Versuch es noch einmal oder füg den Text ein.';
