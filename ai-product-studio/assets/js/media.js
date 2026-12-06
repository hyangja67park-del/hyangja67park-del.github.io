/* Image intake, PDF rendering, rotation and cropping — all in the browser */

import { uid, clamp } from './util.js';

const MAX_EDGE = 1800;
const PDF_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
const MAX_PAGES = 24;

const canvasCache = new Map();

function cacheCanvas(key, canvas) {
  canvasCache.set(key, canvas);
  while (canvasCache.size > 3) {
    const first = canvasCache.keys().next().value;
    canvasCache.delete(first);
  }
}

async function decode(source) {
  if (source instanceof ImageBitmap || (source && source.tagName === 'IMG')) return source;
  if (source instanceof Blob) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(source, { imageOrientation: 'from-image' });
      } catch {
        /* fall through to <img> */
      }
    }
    const url = URL.createObjectURL(source);
    try {
      const img = new Image();
      img.decoding = 'async';
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
        img.src = url;
      });
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  }
  if (typeof source === 'string') {
    const img = new Image();
    img.decoding = 'async';
    img.src = source;
    await img.decode().catch(() => new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
    }));
    return img;
  }
  throw new Error('지원하지 않는 이미지입니다.');
}

function sizeOf(source) {
  const w = source.width || source.naturalWidth || 0;
  const h = source.height || source.naturalHeight || 0;
  return { w, h };
}

export async function sourceToDataURL(source, { maxEdge = MAX_EDGE, quality = 0.9, background = '#ffffff' } = {}) {
  const img = await decode(source);
  const { w, h } = sizeOf(img);
  if (!w || !h) throw new Error('사진 크기를 읽지 못했습니다.');
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cw, ch);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), width: cw, height: ch };
}

export async function imageFileToItem(file, extra = {}) {
  if (!file.type.startsWith('image/')) throw new Error(file.name + ' 은(는) 사진 파일이 아닙니다.');
  if (file.size > 40 * 1024 * 1024) throw new Error(file.name + ' 은(는) 40MB를 넘습니다. 사진을 줄여 주세요.');
  const { dataUrl, width, height } = await sourceToDataURL(file);
  return {
    id: uid('img'),
    kind: 'image',
    name: file.name,
    label: '',
    dataUrl,
    width,
    height,
    addedAt: Date.now(),
    ...extra
  };
}

export async function remoteImageToItem(url, extra = {}) {
  const clean = String(url || '').trim();
  if (!/^https?:\/\//i.test(clean)) throw new Error('이미지 주소는 https:// 로 시작해야 합니다.');
  let blob;
  try {
    const res = await fetch(clean, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    blob = await res.blob();
  } catch {
    throw new Error('이미지 서버가 다른 사이트에서의 사용을 막고 있습니다(CORS). 사진을 저장한 뒤 위의 업로드로 올려 주세요.');
  }
  if (!blob.type.startsWith('image/')) throw new Error('주소의 내용이 이미지가 아닙니다.');
  const { dataUrl, width, height } = await sourceToDataURL(blob);
  return {
    id: uid('img'),
    kind: 'url',
    name: clean.split('/').pop().split('?')[0] || 'remote-image',
    label: '',
    dataUrl,
    width,
    height,
    addedAt: Date.now(),
    ...extra
  };
}

export async function rotateItem(item, deg = 90) {
  const img = await decode(item.dataUrl);
  const { w, h } = sizeOf(img);
  const swap = Math.abs(deg) % 180 === 90;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? h : w;
  canvas.height = swap ? w : h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  item.dataUrl = canvas.toDataURL('image/jpeg', 0.9);
  item.width = canvas.width;
  item.height = canvas.height;
  canvasCache.clear();
  return item;
}

export async function canvasFor(dataUrl) {
  if (canvasCache.has(dataUrl)) return canvasCache.get(dataUrl);
  const img = await decode(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width || img.naturalWidth;
  canvas.height = img.height || img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  cacheCanvas(dataUrl, canvas);
  return canvas;
}

/**
 * box is normalized 0–1000 (y1,x1,y2,x2). Returns a data URL of the crop.
 */
export async function cropToDataURL(dataUrl, box, { outWidth = 1000, pad = 0.02 } = {}) {
  const canvas = await canvasFor(dataUrl);
  const W = canvas.width;
  const H = canvas.height;
  let x1 = 0;
  let y1 = 0;
  let x2 = W;
  let y2 = H;
  if (box && [box.x1, box.y1, box.x2, box.y2].every((v) => Number.isFinite(v))) {
    const nx1 = clamp(Math.min(box.x1, box.x2), 0, 1000);
    const nx2 = clamp(Math.max(box.x1, box.x2), 0, 1000);
    const ny1 = clamp(Math.min(box.y1, box.y2), 0, 1000);
    const ny2 = clamp(Math.max(box.y1, box.y2), 0, 1000);
    if (nx2 - nx1 > 20 && ny2 - ny1 > 20) {
      x1 = (nx1 / 1000) * W;
      x2 = (nx2 / 1000) * W;
      y1 = (ny1 / 1000) * H;
      y2 = (ny2 / 1000) * H;
    }
  }
  const w = x2 - x1;
  const h = y2 - y1;
  const padX = w * pad;
  const padY = h * pad;
  const sx = clamp(x1 - padX, 0, W);
  const sy = clamp(y1 - padY, 0, H);
  const sw = clamp(w + padX * 2, 1, W - sx);
  const sh = clamp(h + padY * 2, 1, H - sy);
  const scale = Math.min(1, outWidth / sw);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(sw * scale));
  out.height = Math.max(1, Math.round(sh * scale));
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.9);
}

function waitFor(check, timeout = 12000, label = '기능') {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (check()) {
        clearInterval(timer);
        resolve(true);
      } else if (Date.now() - started > timeout) {
        clearInterval(timer);
        reject(new Error(label + '을(를) 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.'));
      }
    }, 120);
  });
}

export async function pdfToItems(file, { onProgress } = {}) {
  await waitFor(() => window.pdfjsLib, 12000, 'PDF 도구(pdf.js)');
  const lib = window.pdfjsLib;
  lib.GlobalWorkerOptions.workerSrc = PDF_CDN + '/pdf.worker.min.js';
  const buffer = await file.arrayBuffer();
  const pdf = await lib.getDocument({ data: buffer }).promise;
  const count = Math.min(pdf.numPages, MAX_PAGES);
  const items = [];
  for (let pageNo = 1; pageNo <= count; pageNo++) {
   if (onProgress) onProgress(pageNo, count);
    const page = await pdf.getPage(pageNo);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2.2, MAX_EDGE / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    items.push({
      id: uid('img'),
      kind: 'pdf',
      name: file.name,
      label: pageNo + '쪽',
      dataUrl: canvas.toDataURL('image/jpeg', 0.9),
      width: canvas.width,
      height: canvas.height,
      addedAt: Date.now(),
      page: pageNo
    });
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
  if (pdf.numPages > MAX_PAGES) {
    items.truncated = { total: pdf.numPages, shown: count };
  }
  return items;
}

/* -------- URL page inspection -------- */

export function extractImagesFromHtml(html, baseUrl) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const found = new Map();
  const add = (src) => {
    if (!src) return;
    const value = String(src).trim();
    if (!value || /^data:/i.test(value) || /^blob:/i.test(value)) return;
    let abs;
    try {
      abs = baseUrl ? new URL(value, baseUrl).href : new URL(value).href;
    } catch {
      return;
    }
    if (!/^https?:/i.test(abs)) return;
    if (!found.has(abs)) found.set(abs, { url: abs, alt: '' });
  };
  doc.querySelectorAll('img').forEach((img) => {
    const url = img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-original');
    add(url);
    if (url) {
      const abs = (() => { try { return new URL(url, baseUrl || location.href).href; } catch { return ''; } })();
      if (abs && found.has(abs)) found.get(abs).alt = (img.getAttribute('alt') || '').trim();
    }
  });
  doc.querySelectorAll('meta[property="og:image"], meta[name="og:image"]').forEach((m) => add(m.getAttribute('content')));
  doc.querySelectorAll('source[srcset]').forEach((s) => {
    const first = String(s.getAttribute('srcset') || '').split(',')[0].trim().split(' ')[0];
    add(first);
  });
  return {
    title: (doc.querySelector('title')?.textContent || '').trim(),
    images: Array.from(found.values()).slice(0, 30)
  };
}

export async function fetchPageHtml(url) {
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!res.ok) throw new Error('페이지를 열지 못했습니다 (HTTP ' + res.status + ').');
  return res.text();
}
