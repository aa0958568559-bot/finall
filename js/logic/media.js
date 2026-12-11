// 邏輯層：上傳檔案處理（PDF 逐頁轉圖片、圖片壓縮），全部在瀏覽器內完成
const MAX_BYTES = 680 * 1024;   // 單頁圖片約 680 KB，轉成文字（base64）後約 900 KB，放得進 Firestore 單筆文件 1 MB 上限
const MAX_SIDE = 1600;
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';

const dataUrlBytes = url => Math.ceil((url.length - url.indexOf(',') - 1) * 3 / 4);

function canvasToJpeg(canvas) {
  let q = 0.85;
  let url = canvas.toDataURL('image/jpeg', q);
  while (dataUrlBytes(url) > MAX_BYTES && q > 0.35) { q -= 0.1; url = canvas.toDataURL('image/jpeg', q); }
  let c = canvas;
  while (dataUrlBytes(url) > MAX_BYTES && c.width > 400) {
    const s = document.createElement('canvas');
    s.width = Math.round(c.width * 0.8); s.height = Math.round(c.height * 0.8);
    s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
    c = s; url = c.toDataURL('image/jpeg', q);
  }
  return url;
}

function drawScaled(source, w, h) {
  const k = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function imageToPages(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    return [canvasToJpeg(drawScaled(img, img.naturalWidth, img.naturalHeight))];
  } finally { URL.revokeObjectURL(url); }
}

async function pdfToPages(file) {
  const pdfjs = await import(PDFJS);
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    pages.push(canvasToJpeg(drawScaled(canvas, canvas.width, canvas.height)));
  }
  return pages;
}

// 回傳每頁壓縮後的 JPEG（data URL）
export async function fileToPages(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return pdfToPages(file);
  if (file.type.startsWith('image/')) return imageToPages(file);
  throw new Error('只接受照片或 PDF 檔');
}

export const pagesBytes = pages => pages.reduce((s, p) => s + dataUrlBytes(p), 0);
