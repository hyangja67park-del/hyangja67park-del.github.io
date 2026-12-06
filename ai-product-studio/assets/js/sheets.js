/* Google Apps Script Web App client (read rows / upsert approved products) */

const HEADERS = {
  no: '상품번호',
  name: '상품명',
  category: '카테고리',
  brand: '제조사·공급처',
  model: '확정 모델명',
  spec: '제품 규격',
  power: '소비전력',
  colorTemp: '색온도',
  price: '판매가격',
  status: '모델 확인 상태',
  memo: '확인 메모',
  features: '제품 특징',
  updated: '수정일'
};

export class SheetError extends Error {
  constructor(message, { code = '' } = {}) {
    super(message);
    this.name = 'SheetError';
    this.code = code;
  }
}

export function normalizeScriptUrl(input) {
  const text = String(input || '').trim();
  if (!text) return '';
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new SheetError('Apps Script 웹 앱 URL 형식이 아닙니다. https://script.google.com/macros/s/…/exec 주소를 넣어 주세요.');
  }
  if (!/^https:$/.test(url.protocol) || !/script\.google\.com$/.test(url.hostname)) {
    throw new SheetError('Apps Script 웹 앱 주소가 아닙니다. script.google.com 의 …/exec 주소를 넣어 주세요.');
  }
  if (!/\/(exec|dev)$/.test(url.pathname)) {
    throw new SheetError('주소가 /exec 로 끝나야 합니다. 배포 후 나온 웹 앱 URL을 그대로 붙여넣어 주세요.');
  }
  return url.href;
}

function asRows(payload) {
  if (!payload || !Array.isArray(payload.rows)) return [];
  return payload.rows.map((row) => {
    if (Array.isArray(row)) {
      const headers = Array.isArray(payload.headers) ? payload.headers : [];
      const obj = {};
      headers.forEach((key, i) => { obj[key] = row[i]; });
      row = obj;
    }
    return {
      no: String(row[HEADERS.no] || '').trim(),
      name: String(row[HEADERS.name] || '').trim(),
      category: String(row[HEADERS.category] || '').trim(),
      brand: String(row[HEADERS.brand] || '').trim(),
      model: String(row[HEADERS.model] || '').trim(),
      spec: String(row[HEADERS.spec] || '').trim(),
      power: String(row[HEADERS.power] || '').trim(),
      colorTemp: String(row[HEADERS.colorTemp] || '').trim(),
      price: String(row[HEADERS.price] || '').trim(),
      status: String(row[HEADERS.status] || '').trim(),
      raw: row
    };
  }).filter((r) => r.no || r.name);
}

async function parseResponse(res) {
  const text = await res.text();
  const trimmed = text.trim();
  if (/^<!doctype html|^<html/i.test(trimmed)) {
    throw new SheetError(
      '웹 앱이 JSON 대신 로그인/오류 페이지를 돌려줬습니다. 배포할 때 액세스 권한을 ‘모든 사용자’로 지정했는지 확인해 주세요.',
      { code: 'html' }
    );
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new SheetError('웹 앱 응답을 읽지 못했습니다. 배포 주소가 …/exec 인지 확인해 주세요.', { code: 'parse' });
  }
}

function networkMessage(err) {
  const msg = String((err && err.message) || err || '');
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
    return new SheetError(
      'Apps Script 웹 앱에 연결하지 못했습니다. (Failed to fetch)\n① 주소가 …/exec 인지 ② 배포 액세스 권한이 ‘모든 사용자’인지 확인해 주세요.',
      { code: 'network' }
    );
  }
  return new SheetError('웹 앱과 통신 중 문제가 생겼습니다: ' + msg, { code: 'unknown' });
}

function withTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

export async function fetchSheetRows({ scriptUrl, code = '', timeout = 45000 } = {}) {
  const url = new URL(normalizeScriptUrl(scriptUrl));
  url.searchParams.set('action', 'rows');
  if (code) url.searchParams.set('code', code);
  const { signal, clear } = withTimeout(timeout);
  let res;
  try {
    res = await fetch(url.href, { method: 'GET', redirect: 'follow', signal, credentials: 'omit' });
  } catch (err) {
    clear();
    if (err && err.name === 'TimeoutError') throw new SheetError('웹 앱 응답이 너무 오래 걸립니다. 잠시 뒤 다시 시도해 주세요.', { code: 'timeout' });
    throw networkMessage(err);
  }
  clear();
  const payload = await parseResponse(res);
  if (payload && payload.ok === false) throw new SheetError(payload.error || '시트에서 값을 가져오지 못했습니다.', { code: 'remote' });
  const rows = asRows(payload);
  return {
    rows,
    count: rows.length,
    headers: payload && payload.headers ? payload.headers : [],
    spreadsheet: payload && payload.spreadsheet ? payload.spreadsheet : '',
    tab: payload && payload.tab ? payload.tab : ''
  };
}

const FIELD_MAP = {
  name: HEADERS.name,
  category: HEADERS.category,
  brand: HEADERS.brand,
  model: HEADERS.model,
  spec: HEADERS.spec,
  power: HEADERS.power,
  colorTemp: HEADERS.colorTemp,
  features: HEADERS.features,
  memo: HEADERS.memo
};

export function cardToSheetFields(card) {
  const fields = {};
  for (const [key, header] of Object.entries(FIELD_MAP)) {
    const value = String(card[key] || '').trim();
    if (value) fields[header] = value;
  }
  if (!fields[HEADERS.memo] && card.match && card.match.best && card.match.kind === 'existing') {
    fields[HEADERS.memo] = 'AI Product Studio에서 기존 상품 정보 확인';
  }
  return fields;
}

export async function pushApprovedRows({ scriptUrl, code = '', items, timeout = 90000 } = {}) {
  const url = normalizeScriptUrl(scriptUrl);
  if (!items || !items.length) throw new SheetError('반영할 상품이 없습니다.');
  const { signal, clear } = withTimeout(timeout);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      credentials: 'omit',
      signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'upsert', code, rows: items })
    });
  } catch (err) {
    clear();
    if (err && err.name === 'TimeoutError') {
      throw new SheetError('시트 반영 응답이 늦어지고 있습니다. 시트를 열어 실제 반영 여부를 먼저 확인해 주세요.', { code: 'timeout' });
    }
    throw networkMessage(err);
  }
  clear();
  const payload = await parseResponse(res);
  if (payload && payload.ok === false) throw new SheetError(payload.error || '시트에 반영하지 못했습니다.', { code: 'remote' });
  return payload || {};
}
