/* CSV · Excel · JSON · 이미지 ZIP 내보내기 */

import { downloadBlob, fileStamp, sanitizeFilename, esc } from './util.js';

const COLUMNS = [
  ['상품번호', (c) => c.targetNo || ''],
  ['상품명', (c) => c.name || ''],
  ['카테고리', (c) => c.category || ''],
  ['제조사·공급처', (c) => c.brand || ''],
  ['확정 모델명', (c) => c.model || ''],
  ['제품 규격', (c) => c.spec || ''],
  ['소비전력', (c) => c.power || ''],
  ['색온도', (c) => c.colorTemp || ''],
  ['제품 특징', (c) => c.features || ''],
  ['확인 메모', (c) => c.note || ''],
  ['분류', (c) => (c.match && c.match.kind === 'existing' ? '기존 상품' : c.match && c.match.kind === 'duplicate' ? '중복 후보' : '신규 상품')],
  ['원본 페이지', (c) => c.sourceLabel || '']
];

function rowsFor(cards) {
  return cards.map((card) => COLUMNS.map(([, get]) => String(get(card) ?? '')));
}

function csvCell(value) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
  return text;
}

function baseName(storeName) {
  return sanitizeFilename(storeName || '상품', '상품') + '_상품추출_' + fileStamp();
}

export function exportCSV(cards, storeName) {
  if (!cards.length) throw new Error('내보낼 상품이 없습니다.');
  const header = COLUMNS.map(([name]) => csvCell(name)).join(',');
  const body = rowsFor(cards).map((row) => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF' + header + '\r\n' + body], { type: 'text/csv;charset=utf-8' });
  downloadBlob(baseName(storeName) + '.csv', blob);
  return cards.length + '개 상품을 CSV로 내려받았습니다.';
}

export function exportXLSX(cards, storeName) {
  if (!cards.length) throw new Error('내보낼 상품이 없습니다.');
  if (!window.XLSX) throw new Error('Excel 도구를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.');
  const header = COLUMNS.map(([name]) => name);
  const data = [header, ...rowsFor(cards)];
  const sheet = window.XLSX.utils.aoa_to_sheet(data);
  sheet['!cols'] = [
    { wch: 10 }, { wch: 30 }, { wch: 12 }, { wch: 24 }, { wch: 22 }, { wch: 30 },
    { wch: 18 }, { wch: 14 }, { wch: 34 }, { wch: 28 }, { wch: 10 }, { wch: 16 }
  ];
  const book = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(book, sheet, '상품추출');
  const out = window.XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  downloadBlob(baseName(storeName) + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  return cards.length + '개 상품을 Excel로 내려받았습니다.';
}

export function exportJSON(cards, storeName, meta = {}) {
  if (!cards.length) throw new Error('내보낼 상품이 없습니다.');
  const payload = {
    app: 'AI Product Studio v1.1',
    exportedAt: new Date().toISOString(),
    store: storeName || '',
    ...meta,
    count: cards.length,
    items: cards.map((card) => ({
      targetNo: card.targetNo || '',
      name: card.name || '',
      category: card.category || '',
      brand: card.brand || '',
      model: card.model || '',
      spec: card.spec || '',
      power: card.power || '',
      colorTemp: card.colorTemp || '',
      features: card.features || '',
      note: card.note || '',
      match: card.match ? {
        kind: card.match.kind,
        candidates: (card.match.matches || []).map((m) => ({ no: m.row.no, name: m.row.name, model: m.row.model, level: m.level }))
      } : null,
      source: { item: card.itemName || '', label: card.sourceLabel || '' },
      image: card.imageName || ''
    }))
  };
  downloadBlob(baseName(storeName) + '.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }));
  return cards.length + '개 상품을 JSON으로 내려받았습니다.';
}

function dataUrlToParts(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
  if (!m) return null;
  return { mime: m[1], base64: m[2], ext: m[1].split('/')[1].replace('jpeg', 'jpg') };
}

export async function exportZip(cards, storeName) {
  if (!cards.length) throw new Error('내보낼 상품이 없습니다.');
  if (!window.JSZip) throw new Error('ZIP 도구를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.');
  const zip = new window.JSZip();
  const folder = zip.folder('상품');
  const manifest = [];
  cards.forEach((card, i) => {
    const parts = dataUrlToParts(card.image);
    const seq = String(i + 1).padStart(2, '0');
    const label = sanitizeFilename(card.model || card.name || '상품', '상품');
    if (parts) {
      const filename = `${seq}_${label}.${parts.ext}`;
      folder.file(filename, parts.base64, { base64: true });
      card.imageName = filename;
    }
    manifest.push({
      seq,
      image: card.imageName || '',
      targetNo: card.targetNo || '',
      name: card.name || '',
      model: card.model || '',
      spec: card.spec || '',
      power: card.power || '',
      colorTemp: card.colorTemp || ''
    });
  });
  folder.file('products.json', JSON.stringify(manifest, null, 2));
  const header = COLUMNS.map(([name]) => name).join(',');
  const body = rowsFor(cards).map((row) => row.map(csvCell).join(',')).join('\r\n');
  folder.file('products.csv', '\uFEFF' + header + '\r\n' + body);

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  downloadBlob(baseName(storeName) + '_이미지포함.zip', blob);
  return cards.length + '개 상품을 이미지 ZIP으로 내려받았습니다.';
}

export function htmlEscape(value) {
  return esc(value);
}
