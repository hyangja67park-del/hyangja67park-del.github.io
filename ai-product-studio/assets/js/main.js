/* AI Product Studio — main application */

import { $, $$, esc, uid, toast, copyText } from './util.js';
import {
  app, initStore, loadSnapshot, currentStore, setCurrentStore, addStore,
  updateCurrentStore, setRows, saveSettings, resetToSnapshot, clearAllLocal, parseSheetInput
} from './store.js';
import * as media from './media.js';
import { analyzePage, testKey, hasKey, ApiError } from './vision.js';
import { findMatches, kindLabel, nextProductNumber } from './match.js';
import { fetchSheetRows, pushApprovedRows, cardToSheetFields, normalizeScriptUrl, SheetError } from './sheets.js';
import { exportCSV, exportXLSX, exportJSON, exportZip } from './exporters.js';

const CATEGORIES = ['펜던트', '천장등', '샹들리에', '라인 조명', '실링팬', '벽등', '매입등', '기타'];

const state = {
  items: [],
  cards: [],
  running: false,
  cancel: null,
  activeItemId: '',
  crop: null,
  review: [],
  gsText: '',
  urlFound: []
};

const ui = {};

document.addEventListener('DOMContentLoaded', boot);

async function boot() {
  Object.assign(ui, {
    storeSelect: $('#storeSelect'),
    dbChip: $('#dbChip'),
    dbChipText: $('#dbChipText'),
    btnSettings: $('#btnSettings'),
    tabs: $$('.tab'),
    panels: $$('.tab-panel'),
    dropImages: $('#dropImages'),
    fileImages: $('#fileImages'),
    dropPdf: $('#dropPdf'),
    filePdf: $('#filePdf'),
    urlInput: $('#urlInput'),
    btnUrlFetch: $('#btnUrlFetch'),
    urlNote: $('#urlNote'),
    urlHtml: $('#urlHtml'),
    btnHtmlUse: $('#btnHtmlUse'),
    imageUrlInput: $('#imageUrlInput'),
    btnImageUrlAdd: $('#btnImageUrlAdd'),
    urlResults: $('#urlResults'),
    uploadStatus: $('#uploadStatus'),
    queuePanel: $('#queuePanel'),
    queue: $('#queue'),
    queueCount: $('#queueCount'),
    btnClearQueue: $('#btnClearQueue'),
    btnAnalyze: $('#btnAnalyze'),
    btnCancelRun: $('#btnCancelRun'),
    progress: $('#progress'),
    progressBar: $('#progressBar'),
    runStatus: $('#runStatus'),
    resultPanel: $('#resultPanel'),
    resultCount: $('#resultCount'),
    resultSub: $('#resultSub'),
    viewerTabs: $('#viewerTabs'),
    viewerImg: $('#viewerImg'),
    viewerNote: $('#viewerNote'),
    cards: $('#cards'),
    cardsEmpty: $('#cardsEmpty'),
    btnRegister: $('#btnRegister'),
    btnRegister2: $('#btnRegister2'),
    resultFoot: $('#resultFoot'),
    selectedSummary: $('#selectedSummary'),
    viewerList: $('#viewerList'),
    settingsModal: $('#settingsModal'),
    reviewModal: $('#reviewModal'),
    cropModal: $('#cropModal'),
    keyInput: $('#keyInput'),
    modelSelect: $('#modelSelect'),
    keyStatus: $('#keyStatus'),
    dbStatus: $('#dbStatus'),
    scriptUrlInput: $('#scriptUrlInput'),
    scriptCodeInput: $('#scriptCodeInput'),
    storeNameInput: $('#storeNameInput'),
    storeTabInput: $('#storeTabInput'),
    sheetIdInput: $('#sheetIdInput'),
    gsPreview: $('#gsPreview'),
    reviewBody: $('#reviewBody'),
    reviewLead: $('#reviewLead'),
    reviewStatus: $('#reviewStatus'),
    btnReviewConfirm: $('#btnReviewConfirm'),
    cropStage: $('#cropStage'),
    cropImg: $('#cropImg'),
    cropRect: $('#cropRect'),
    cropSource: $('#cropSource')
  });

  await loadSnapshot();
  initStore();
  if (!currentStore().rows.length) {
    toast('상품 DB를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.', 'error', 7000);
  }

  bindChrome();
  bindUpload();
  bindQueue();
  bindCards();
  bindSettings();
  bindReview();
  bindCrop();

  renderStoreSelect();
  renderDbChip();
  fillSettingsForm();
  renderAll();
}

/* ------------------------------------------------------------------ chrome */

function bindChrome() {
  ui.btnSettings.addEventListener('click', openSettings);
  $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => btn.closest('dialog')?.close()));
  $$('dialog.modal').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  ui.storeSelect.addEventListener('change', () => {
    const value = ui.storeSelect.value;
    if (value === '__new') {
      addStore('새 매장');
      renderStoreSelect();
      rematchAll();
      renderAll();
      openSettings();
      setTimeout(() => { ui.storeNameInput?.focus(); ui.storeNameInput?.select(); }, 120);
      return;
    }
    setCurrentStore(value);
    rematchAll();
    renderDbChip();
    renderAll();
    fillSettingsForm();
  });
}

function renderStoreSelect() {
  ui.storeSelect.innerHTML = app.stores
    .map((s) => `<option value="${esc(s.id)}"${s.id === app.currentId ? ' selected' : ''}>${esc(s.name)}</option>`)
    .join('') + '<option value="__new">＋ 매장 추가</option>';
}

function renderDbChip() {
  const store = currentStore();
  const count = store.rows ? store.rows.length : 0;
  ui.dbChipText.textContent = `상품 DB ${count}개`;
  const snapshot = store.source === 'snapshot';
  ui.dbChip.classList.toggle('is-snapshot', snapshot);
  ui.dbChip.title = snapshot
    ? '읽기 전용 스냅샷으로 중복을 확인합니다. 설정에서 Apps Script를 연결하면 시트와 동기화됩니다.'
    : `Google Sheets에서 불러온 DB · ${store.savedAt || ''}`;
}

/* ------------------------------------------------------------------ upload */

function bindUpload() {
  ui.tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      ui.tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      ui.panels.forEach((panel) => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
    });
  });

  wireDrop(ui.dropImages, ui.fileImages, (files) => addImageFiles(files));
  wireDrop(ui.dropPdf, ui.filePdf, (files) => addPdfFiles(files));

  ui.btnUrlFetch.addEventListener('click', () => fetchSiteImages(ui.urlInput.value.trim(), true));
  ui.btnHtmlUse.addEventListener('click', () => {
    const html = ui.urlHtml.value.trim();
    if (!html) {
      setUploadStatus('붙여넣은 HTML이 없습니다.', true);
      return;
    }
    showUrlImages(media.extractImagesFromHtml(html, ui.urlInput.value.trim() || location.href).images);
  });
  ui.btnImageUrlAdd.addEventListener('click', () => addImageUrls(ui.imageUrlInput.value));

  // click anywhere in the drop zone (except the input itself)
  [ui.dropImages, ui.dropPdf].forEach((zone) => {
    zone.addEventListener('click', (event) => {
      if (event.target.closest('input')) return;
      zone.querySelector('input[type=file]')?.click();
    });
    zone.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        zone.querySelector('input[type=file]')?.click();
      }
    });
  });
}

function wireDrop(zone, input, handler) {
  input.addEventListener('change', () => {
    if (input.files && input.files.length) handler(Array.from(input.files));
    input.value = '';
  });
  ['dragenter', 'dragover'].forEach((type) => zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.add('is-over');
  }));
  ['dragleave', 'drop'].forEach((type) => zone.addEventListener(type, (event) => {
    event.preventDefault();
    zone.classList.remove('is-over');
  }));
  zone.addEventListener('drop', (event) => {
    const files = Array.from(event.dataTransfer?.files || []);
    if (files.length) handler(files);
  });
}

function setUploadStatus(message, isError = false) {
  ui.uploadStatus.hidden = !message;
  ui.uploadStatus.textContent = message || '';
  ui.uploadStatus.classList.toggle('error', Boolean(isError));
}

async function addImageFiles(files) {
  const list = files.filter((f) => f.type.startsWith('image/'));
  if (!list.length) {
    setUploadStatus('사진 파일(JPG·PNG·WEBP)이 없습니다.', true);
    return;
  }
  let added = 0;
  const errors = [];
  for (const file of list) {
    setUploadStatus(`사진을 준비하는 중… ${file.name}`);
    try {
      const item = await media.imageFileToItem(file);
      state.items.push(item);
      added++;
    } catch (err) {
      errors.push(file.name + ': ' + err.message);
    }
  }
  renderQueue();
  setUploadStatus(
    errors.length
      ? `${added}장을 올렸습니다. ${errors.length}장은 실패했습니다. ${errors[0]}`
      : `${added}장을 올렸습니다. 아래에서 ‘AI로 상품 추출’을 눌러 주세요.`,
    errors.length > 0
  );
  if (added) {
    ui.queuePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

async function addPdfFiles(files) {
  const list = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!list.length) {
    setUploadStatus('PDF 파일이 없습니다.', true);
    return;
  }
  for (const file of list) {
    try {
      setUploadStatus(`${file.name} 페이지를 이미지로 바꾸는 중…`);
      const items = await media.pdfToItems(file, {
        onProgress: (page, total) => setUploadStatus(`${file.name} · ${page}/${total}쪽 변환 중…`)
      });
      state.items.push(...items);
      renderQueue();
      const truncated = items.truncated ? ` (앞 ${items.truncated.shown}쪽만 불러왔습니다. 전체 ${items.truncated.total}쪽)` : '';
      setUploadStatus(`${file.name}: ${items.length}쪽을 불러왔습니다.${truncated}`);
    } catch (err) {
      setUploadStatus(err.message, true);
    }
  }
  if (state.items.length) ui.queuePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function fetchSiteImages(url, scroll) {
  if (!url) {
    setUploadStatus('사이트 주소를 넣어 주세요.', true);
    return;
  }
  setUploadStatus('사이트를 여는 중…');
  try {
    const html = await media.fetchPageHtml(url);
    const found = media.extractImagesFromHtml(html, url);
    showUrlImages(found.images);
    setUploadStatus(
      found.images.length
        ? `사진 후보 ${found.images.length}개를 찾았습니다. 담을 사진을 골라 주세요.`
        : '페이지에서 상품 사진을 찾지 못했습니다. HTML을 붙여넣거나 사진을 직접 올려 주세요.'
    );
  } catch (err) {
    setUploadStatus(
      '이 사이트는 브라우저 보안(CORS) 때문에 직접 열 수 없습니다. 아래 ‘페이지 HTML 붙여넣기’나 ‘이미지 주소’로 담아 주세요. (사진을 저장해 업로드하는 방법이 가장 확실합니다.)',
      true
    );
    $('#urlPasteBox')?.setAttribute('open', 'open');
  }
  if (scroll) ui.urlResults.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showUrlImages(images) {
  state.urlFound = images || [];
  if (!images || !images.length) {
    ui.urlResults.innerHTML = '';
    return;
  }
  ui.urlResults.innerHTML = images.map((img, i) => `
    <figure>
      <img src="${esc(img.url)}" alt="${esc(img.alt || '')}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.opacity=.15">
      <figcaption>
        <span>사진 ${i + 1}</span>
        <button type="button" data-url-add="${esc(img.url)}">담기</button>
      </figcaption>
    </figure>`).join('');
  $$('[data-url-add]', ui.urlResults).forEach((btn) => {
    btn.addEventListener('click', () => addImageUrls(btn.dataset.urlAdd, btn));
  });
}

async function addImageUrls(text, btn) {
  const urls = String(text || '').split(/[\s,]+/).map((u) => u.trim()).filter(Boolean);
  if (!urls.length) {
    setUploadStatus('이미지 주소를 넣어 주세요.', true);
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = '담는 중'; }
  let added = 0;
  const errors = [];
  for (const url of urls) {
    try {
      const item = await media.remoteImageToItem(url);
      state.items.push(item);
      added++;
    } catch (err) {
      errors.push(err.message);
    }
  }
  renderQueue();
  setUploadStatus(
    errors.length ? `${added}장을 담았습니다. ${errors[0]}` : `${added}장을 담았습니다.`,
    errors.length > 0
  );
  if (btn) { btn.disabled = false; btn.textContent = '담기'; }
  if (added) ui.queuePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function itemLabel(item) {
  const parts = [item.name];
  if (item.label) parts.push(item.label);
  if (item.kind === 'pdf') return `${item.name} ${item.label}`;
  return parts.filter(Boolean).join(' · ');
}

/* ------------------------------------------------------------------- queue */

function bindQueue() {
  ui.btnClearQueue.addEventListener('click', () => {
    if (!state.items.length) return;
    if (!window.confirm('올린 카탈로그를 모두 지울까요? 추출한 카드도 함께 사라집니다.')) return;
    state.items = [];
    state.cards = [];
    state.activeItemId = '';
    renderAll();
  });
  ui.btnAnalyze.addEventListener('click', runAnalysis);
  ui.btnCancelRun.addEventListener('click', () => {
    if (state.cancel) state.cancel.abort();
    setRunStatus('분석을 멈추는 중입니다…');
  });
  ui.runStatus.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-settings]')) openSettings();
  });
}

function renderQueue() {
  ui.queuePanel.hidden = state.items.length === 0;
  ui.queueCount.textContent = String(state.items.length);
  ui.queue.innerHTML = state.items.map((item, index) => `
    <div class="q-item" data-item="${esc(item.id)}">
      <div class="q-thumb"><img src="${esc(item.dataUrl)}" alt="${esc(item.name)}"></div>
      <span class="q-num">${index + 1}${item.label ? ' · ' + esc(item.label) : ''}</span>
      ${item.analyzed ? '<span class="q-num" style="left:auto;right:6px;top:auto;bottom:36px">분석됨</span>' : ''}
      <div class="q-tools">
        <button type="button" data-rotate-left="${esc(item.id)}" title="왼쪽으로 90도" aria-label="왼쪽으로 90도">⟲</button>
        <button type="button" data-rotate="${esc(item.id)}" title="오른쪽으로 90도" aria-label="오른쪽으로 90도">⟳</button>
        <button type="button" data-remove-item="${esc(item.id)}" title="빼기" aria-label="빼기">✕</button>
      </div>
      <div class="q-meta"><b>${esc(itemLabel(item))}</b>${item.kind === 'pdf' ? '<span>PDF</span>' : ''}</div>
    </div>`).join('');

  $$('[data-rotate]', ui.queue).forEach((btn) => btn.addEventListener('click', () => rotateQueueItem(btn.dataset.rotate, 90, btn)));
  $$('[data-rotate-left]', ui.queue).forEach((btn) => btn.addEventListener('click', () => rotateQueueItem(btn.dataset.rotateLeft, -90, btn)));
  $$('[data-remove-item]', ui.queue).forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.removeItem;
    state.items = state.items.filter((i) => i.id !== id);
    state.cards = state.cards.filter((c) => c.itemId !== id);
    renderAll();
  }));

  const pending = state.items.filter((i) => !i.analyzed).length;
  if (!state.running) {
    ui.btnAnalyze.disabled = pending === 0;
    ui.btnAnalyze.textContent = pending ? (pending === state.items.length ? 'AI로 상품 추출' : `남은 ${pending}장 추출`) : '모든 사진 분석 완료';
  }
}

async function rotateQueueItem(id, deg, btn) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  if (btn) btn.disabled = true;
  try {
    await media.rotateItem(item, deg);
    renderQueue();
    if (state.activeItemId === item.id) renderViewer();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function setProgress(done, total) {
  ui.progress.hidden = false;
  ui.progressBar.style.width = Math.round((done / Math.max(1, total)) * 100) + '%';
}

function setRunStatus(message, kind = '') {
  ui.runStatus.hidden = !message;
  ui.runStatus.classList.toggle('error', kind === 'error');
  ui.runStatus.innerHTML = message || '';
}

/* ----------------------------------------------------------------- analysis */

function normalizeBox(box) {
  if (!box) return null;
  const nums = [box.y1, box.x1, box.y2, box.x2].map((v) => Number(v));
  if (!nums.every((n) => Number.isFinite(n))) return null;
  const y1 = Math.min(nums[0], nums[2]);
  const y2 = Math.max(nums[0], nums[2]);
  const x1 = Math.min(nums[1], nums[3]);
  const x2 = Math.max(nums[1], nums[3]);
  if (x2 - x1 < 30 || y2 - y1 < 30) return null;
  return { y1, x1, y2, x2 };
}

async function runAnalysis() {
  if (state.running) return;
  const store = currentStore();
  const pending = state.items.filter((i) => !i.analyzed);
  if (!state.items.length) {
    toast('먼저 카탈로그 사진을 올려 주세요.', 'error');
    return;
  }
  if (!pending.length) {
    toast('이미 모든 사진을 분석했습니다. 새 사진을 올리면 이어서 분석합니다.');
    return;
  }
  if (!hasKey(app.key)) {
    toast('OpenAI API 키가 없습니다. ⚙️ 설정에서 키를 먼저 넣어 주세요.', 'error');
    openSettings();
    return;
  }

  state.running = true;
  const controller = new AbortController();
  state.cancel = controller;
  ui.btnAnalyze.disabled = true;
  ui.btnAnalyze.textContent = '분석 중…';
  ui.btnAnalyze.classList.add('is-busy');
  ui.btnCancelRun.hidden = false;
  setProgress(0, pending.length);
  setRunStatus('AI가 사진을 읽는 중입니다…');

  const failures = [];
  const newCards = [];
  let done = 0;
  let fatal = null;

  for (const item of pending) {
    if (controller.signal.aborted) break;
    const label = itemLabel(item);
    setRunStatus(`AI가 <b>${esc(label)}</b> 을(를) 읽는 중입니다… (${done + 1}/${pending.length})`);
    try {
      const result = await analyzePage({
        dataUrl: item.dataUrl,
        key: app.key,
        model: app.model,
        signal: controller.signal,
        label,
        index: done,
        total: pending.length
      });
      const products = (result.products || []).filter((p) => p && (p.model || p.product_name || p.spec));
      if (!products.length) {
        failures.push({ label, message: '상품을 찾지 못했습니다. 사진이 흐리거나 카탈로그 페이지가 아닐 수 있습니다.' });
      }
      for (const product of products) {
        const card = await cardFromProduct(product, item);
        if (card) {
          state.cards.push(card);
          newCards.push(card);
        }
      }
      if (products.length) {
        item.analyzed = true;
        item.analyzedAt = Date.now();
      }
    } catch (err) {
      if (err && err.code === 'aborted') break;
      const message = err instanceof ApiError ? err.message : (err.message || '알 수 없는 오류');
      failures.push({ label, message });
      if (err && ['invalid_key', 'no_key', 'quota', 'forbidden', 'model_not_found', 'refused'].includes(err.code)) {
        fatal = err;
        break;
      }
    }
    done++;
    setProgress(done, pending.length);
  }

  state.running = false;
  state.cancel = null;
  ui.btnAnalyze.classList.remove('is-busy');
  ui.btnCancelRun.hidden = true;
  ui.progress.hidden = true;
  renderQueue();

  const created = newCards.length;
  if (created) {
    rematchAll();
    newCards.forEach((c) => { c.selected = c.match.kind === 'new'; });
    renderResults();
    ui.resultPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  const summary = [];
  if (created) summary.push(`${created}개 상품을 찾았습니다.`);
  if (failures.length) summary.push(`${failures.length}장은 읽지 못했습니다.`);
  if (controller.signal.aborted) {
    setRunStatus('분석을 멈췄습니다. 지금까지 찾은 상품은 아래에 남아 있습니다.');
  } else if (fatal) {
    setRunStatus(`${esc(fatal.message)}\n<button type="button" class="link" data-open-settings>⚙️ 설정 열기</button>`, 'error');
  } else if (failures.length) {
    setRunStatus(
      esc(summary.join(' ')) + '<br>' + failures.map((f) => `· ${esc(f.label)}: ${esc(f.message)}`).join('<br>'),
      created ? '' : 'error'
    );
  } else if (!created) {
    setRunStatus('상품을 찾지 못했습니다. 사진을 확인하고 다시 시도해 주세요.', 'error');
  } else {
    setRunStatus(esc(summary.join(' ')) + ' 값을 확인하고 등록할 상품을 골라 주세요.');
  }
}

async function cardFromProduct(product, item) {
  const box = normalizeBox(product.box);
  let image = '';
  let fallback = false;
  try {
    image = await media.cropToDataURL(item.dataUrl, box);
    fallback = !box;
  } catch {
    image = item.dataUrl;
    fallback = true;
  }
  const name = String(product.product_name || '').trim();
  const model = String(product.model || '').trim();
  return {
    id: uid('card'),
    itemId: item.id,
    itemName: item.name,
    sourceLabel: itemLabel(item),
    name,
    model,
    brand: String(product.brand || '').trim(),
    category: normalizeCategory(product.category),
    spec: String(product.spec || '').trim(),
    power: String(product.power || '').trim(),
    colorTemp: String(product.color_temp || '').trim(),
    features: String(product.features || '').trim(),
    note: String(product.note || '').trim(),
    confidence: product.confidence || 'low',
    box,
    image,
    imageFallback: fallback,
    match: { kind: 'new', matches: [] },
    targetNo: '',
    selected: true,
    registered: false
  };
}

function normalizeCategory(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  const hit = CATEGORIES.find((c) => c === text || c.replace(/\s/g, '') === text.replace(/\s/g, ''));
  return hit || '기타';
}

/* ------------------------------------------------------------------- match */

function rematchAll() {
  const rows = currentStore().rows || [];
  const seen = new Map();
  for (const card of state.cards) {
    card.match = findMatches(card, rows);
    const key = (card.model || '').toUpperCase().replace(/[\s-]/g, '');
    if (key && key.length >= 4) {
      if (seen.has(key)) {
        const other = seen.get(key);
        if (card.match.kind === 'new') {
          card.match = {
            kind: 'duplicate',
            matches: [],
            best: null,
            reason: `이 묶음의 다른 카드(${other.name || other.model})와 모델명이 같습니다.`
          };
        }
      } else {
        seen.set(key, card);
      }
    }
    if (card.match.kind === 'existing' && !card.targetNo && card.match.best) {
      card.targetNo = card.match.best.row.no;
    }
  }
}

/* ------------------------------------------------------------------ results */

function renderResults() {
  const has = state.cards.length > 0;
  ui.resultPanel.hidden = !has;
  ui.resultCount.textContent = String(state.cards.length);
  if (!has) return;
  const counts = countKinds();
  ui.resultSub.textContent = `기존 ${counts.existing} · 신규 ${counts.new} · 중복 후보 ${counts.duplicate} · 카드를 눌러 값을 고치면 바로 반영됩니다.`;
  renderViewer();
  renderCards();
  updateSelectionUI();
}

function countKinds() {
  const out = { existing: 0, new: 0, duplicate: 0, selected: 0 };
  for (const card of state.cards) {
    out[card.match.kind] = (out[card.match.kind] || 0) + 1;
    if (card.selected) out.selected++;
  }
  return out;
}

function renderViewer() {
  const cards = state.cards;
  if (!cards.length) {
    ui.viewerTabs.innerHTML = '';
    return;
  }
  const items = [];
  const seen = new Set();
  for (const card of cards) {
    if (!card.itemId || seen.has(card.itemId)) continue;
    seen.add(card.itemId);
    const item = state.items.find((i) => i.id === card.itemId);
    if (item) items.push(item);
  }
  if (!items.length) return;
  if (!state.activeItemId || !seen.has(state.activeItemId)) {
    state.activeItemId = (cards[0] && cards[0].itemId) || items[0].id;
  }
  ui.viewerTabs.innerHTML = items.map((item, i) => `
    <button type="button" data-view="${esc(item.id)}" class="${item.id === state.activeItemId ? 'is-active' : ''}">
      ${i + 1}${item.label ? ' · ' + esc(item.label) : ''}
    </button>`).join('');
  $$('[data-view]', ui.viewerTabs).forEach((btn) => btn.addEventListener('click', () => {
    state.activeItemId = btn.dataset.view;
    renderViewer();
  }));
  const current = state.items.find((i) => i.id === state.activeItemId);
  if (current) {
    ui.viewerImg.src = current.dataUrl;
    ui.viewerImg.alt = itemLabel(current);
  }
  const pageCards = cards.filter((c) => c.itemId === state.activeItemId);
  ui.viewerList.innerHTML = pageCards.map((c) => `
    <button type="button" class="viewer-item" data-goto="${esc(c.id)}">
      <img src="${esc(c.image)}" alt="">
      <span>
        <b>${esc(c.model || '모델 미확인')}</b>
        <small>${esc(c.name || '상품명 없음')}</small>
        <span class="vt-badge">${kindLabel(c.match.kind)}</span>
      </span>
    </button>`).join('');
  $$('[data-goto]', ui.viewerList).forEach((btn) => btn.addEventListener('click', () => {
    const el = ui.cards.querySelector(`.card[data-id="${btn.dataset.goto}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('is-flash');
    setTimeout(() => el.classList.remove('is-flash'), 1400);
  }));
}

function badgeHtml(card) {
  const parts = [`<span class="badge ${card.match.kind}">${kindLabel(card.match.kind)}</span>`];
  if (card.registered) parts.push('<span class="badge existing">등록됨</span>');
  else if (card.confidence === 'low' || (!card.model && !card.name)) parts.push('<span class="badge unsure">확인 필요</span>');
  return parts.join('');
}

function matchHtml(card) {
  const match = card.match;
  if (match.kind === 'existing' && match.best) {
    const row = match.best.row;
    const detail = [row.model ? '확정 모델명 ' + row.model : '', row.spec || ''].filter(Boolean).join(' · ');
    return `<div class="card-match">
      <span>기존 상품 <b>${esc(row.no)} ${esc(row.name)}</b></span>
      ${detail ? `<span>${esc(detail)}</span>` : ''}
      <span class="match-actions">
        <button type="button" data-act="use-target" data-id="${esc(card.id)}">${card.targetNo ? '이 상품으로 업데이트' : '이 상품 업데이트'}</button>
        ${card.targetNo ? `<button type="button" data-act="clear-target" data-id="${esc(card.id)}">신규로 추가</button>` : ''}
      </span>
    </div>`;
  }
  if (match.kind === 'duplicate') {
    if (!match.matches || !match.matches.length) {
      return `<div class="card-match"><span>${esc(match.reason || '같은 모델이 이미 있습니다.')}</span></div>`;
    }
    const rows = match.matches.map((m) => `
      <span>후보 <b>${esc(m.row.no)} ${esc(m.row.name)}</b>${m.row.model ? ' · ' + esc(m.row.model) : ''}</span>`).join('');
    const buttons = match.matches.map((m) => `<button type="button" data-act="use-target" data-id="${esc(card.id)}" data-no="${esc(m.row.no)}">${esc(m.row.no)}로 업데이트</button>`).join('');
    return `<div class="card-match"><span>중복 후보입니다. 기존 상품과 대조해 보세요.</span>${rows}<span class="match-actions">${buttons}</span></div>`;
  }
  if (!card.model && !card.name) {
    return '<div class="card-hint">모델명·상품명이 비어 있습니다. 카탈로그를 보고 직접 입력해 주세요.</div>';
  }
  if (card.imageFallback) {
    return '<div class="card-hint">AI가 상품 위치를 찾지 못해 페이지 전체를 넣었습니다. ‘다시 자르기’로 대표 사진을 골라 주세요.</div>';
  }
  return '';
}

function cardOptions(selected) {
  const list = CATEGORIES.includes(selected) || !selected ? CATEGORIES : [selected, ...CATEGORIES];
  return ['<option value="">선택</option>'].concat(
    list.map((c) => `<option value="${esc(c)}"${c === selected ? ' selected' : ''}>${esc(c)}</option>`)
  ).join('');
}

function cardHtml(card) {
  return `
  <article class="card${card.selected ? ' is-selected' : ''}" data-id="${esc(card.id)}">
    <div class="card-media">
      <img src="${esc(card.image)}" alt="${esc(card.model || card.name || '상품 사진')}">
      <div class="card-badges js-badge">${badgeHtml(card)}</div>
      <div class="media-tools">
        <button type="button" data-act="crop" data-id="${esc(card.id)}">다시 자르기</button>
        <button type="button" data-act="crop" data-id="${esc(card.id)}" data-replace="1">이미지 교체</button>
      </div>
    </div>
    <div class="card-body">
      <label class="field card-title">
        <input data-field="name" value="${esc(card.name)}" placeholder="상품명">
      </label>
      <div class="card-grid">
        <label class="field"><span class="label">모델명</span><input data-field="model" value="${esc(card.model)}" placeholder="TJ-111"></label>
        <label class="field"><span class="label">제조사·공급처</span><input data-field="brand" value="${esc(card.brand)}" placeholder="제조사"></label>
        <label class="field"><span class="label">카테고리</span><select data-field="category">${cardOptions(card.category)}</select></label>
        <label class="field span-2"><span class="label">규격</span><input data-field="spec" value="${esc(card.spec)}" placeholder="W600×D40×H60"></label>
        <label class="field"><span class="label">소비전력</span><input data-field="power" value="${esc(card.power)}" placeholder="LED 40W / E26×1"></label>
        <label class="field"><span class="label">색온도</span><input data-field="colorTemp" value="${esc(card.colorTemp)}" placeholder="4000K"></label>
        <label class="field span-2"><span class="label">제품 특징</span><input data-field="features" value="${esc(card.features)}" placeholder="카탈로그에 적힌 특징"></label>
        <label class="field span-2"><span class="label">확인 메모</span><input data-field="note" value="${esc(card.note)}" placeholder="손글씨 메모·확인 사항"></label>
      </div>
      <div class="js-match">${matchHtml(card)}</div>
      <p class="muted" style="font-size:11px" title="${esc(card.sourceLabel)}">원본: ${esc(card.sourceLabel)}</p>
    </div>
    <div class="card-foot">
      <label class="check"><input type="checkbox" data-act="select" ${card.selected ? 'checked' : ''}> 등록 대상${card.targetNo ? ' · ' + esc(card.targetNo) : ''}</label>
      <button class="card-remove" type="button" data-act="remove" data-id="${esc(card.id)}">빼기</button>
    </div>
  </article>`;
}

function renderCards() {
  ui.cards.innerHTML = state.cards.map(cardHtml).join('');
  ui.cardsEmpty.hidden = state.cards.length > 0;
  ui.resultPanel.hidden = state.cards.length === 0;
  ui.resultCount.textContent = String(state.cards.length);
  updateSelectionUI();
}

function updateSelectionUI() {
  const counts = countKinds();
  ui.btnRegister.disabled = counts.selected === 0;
  ui.btnRegister.textContent = counts.selected
    ? `선택한 ${counts.selected}개 상품 DB에 등록`
    : '등록할 상품을 골라 주세요';
  if (ui.resultFoot) ui.resultFoot.hidden = state.cards.length === 0;
  if (ui.selectedSummary) {
    ui.selectedSummary.innerHTML = `선택 <b>${counts.selected}</b>개 · 신규 ${counts.new} · 기존 ${counts.existing} · 중복 후보 ${counts.duplicate}`;
  }
  if (ui.btnRegister2) {
    ui.btnRegister2.disabled = counts.selected === 0;
    ui.btnRegister2.textContent = counts.selected ? `선택한 ${counts.selected}개 등록` : '등록할 상품 선택';
  }
}

function refreshCardMeta(card, element) {
  const root = element || ui.cards.querySelector(`.card[data-id="${card.id}"]`);
  if (!root) return;
  const badge = root.querySelector('.js-badge');
  const match = root.querySelector('.js-match');
  if (badge) badge.innerHTML = badgeHtml(card);
  if (match) match.innerHTML = matchHtml(card);
  const foot = root.querySelector('.card-foot .check');
  if (foot) {
    foot.innerHTML = `<input type="checkbox" data-act="select" ${card.selected ? 'checked' : ''}> 등록 대상${card.targetNo ? ' · ' + esc(card.targetNo) : ''}`;
  }
}

function bindCards() {
  ui.cards.addEventListener('input', (event) => {
    const input = event.target.closest('[data-field]');
    if (!input) return;
    const cardEl = input.closest('.card');
    const card = state.cards.find((c) => c.id === cardEl?.dataset.id);
    if (!card) return;
    card[input.dataset.field] = input.value;
    if (input.dataset.field === 'model' || input.dataset.field === 'name') {
      scheduleMatch(card, cardEl);
    }
  });
  ui.cards.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-field]');
    if (select) {
      const cardEl = select.closest('.card');
      const card = state.cards.find((c) => c.id === cardEl?.dataset.id);
      if (card) card[select.dataset.field] = select.value;
      return;
    }
    const check = event.target.closest('input[data-act="select"]');
    if (check) {
      const cardEl = check.closest('.card');
      const card = state.cards.find((c) => c.id === cardEl?.dataset.id);
      if (!card) return;
      card.selected = check.checked;
      cardEl.classList.toggle('is-selected', card.selected);
      updateSelectionUI();
    }
  });
  ui.cards.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-act]');
    if (!btn || btn.tagName === 'INPUT') return;
    const card = state.cards.find((c) => c.id === btn.dataset.id);
    if (!card) return;
    const act = btn.dataset.act;
    if (act === 'remove') {
      state.cards = state.cards.filter((c) => c.id !== card.id);
      renderResults();
      if (!state.cards.length) {
        ui.resultPanel.hidden = true;
      }
      return;
    }
    if (act === 'crop') {
      openCrop(card, Boolean(btn.dataset.replace));
      return;
    }
    if (act === 'use-target') {
      card.targetNo = btn.dataset.no || (card.match.best && card.match.best.row.no) || card.targetNo;
      card.selected = true;
      renderCards();
      toast(`${card.targetNo} 상품으로 업데이트 대상에 넣었습니다.`);
      return;
    }
    if (act === 'clear-target') {
      card.targetNo = '';
      renderCards();
    }
  });
}

const matchTimers = new Map();function scheduleMatch(card, element) {
  clearTimeout(matchTimers.get(card.id));
  matchTimers.set(card.id, setTimeout(() => {
    rematchAll();
    refreshCardMeta(card, element);
    updateSelectionUI();
    const counts = countKinds();
    if (state.cards.length) {
      ui.resultSub.textContent = `기존 ${counts.existing} · 신규 ${counts.new} · 중복 후보 ${counts.duplicate} · 카드를 눌러 값을 고치면 바로 반영됩니다.`;
    }
  }, 320));
}

/* ----------------------------------------------------------------- register */

function bindReview() {
  ui.btnRegister.addEventListener('click', openReview);
  ui.btnRegister2.addEventListener('click', openReview);
  ui.btnReviewConfirm.addEventListener('click', submitReview);
  ui.reviewBody.addEventListener('change', (event) => {
    const select = event.target.closest('select[data-review-mode]');
    if (!select) return;
    const item = state.review.find((r) => r.cardId === select.dataset.reviewMode);
    if (item) {
      item.mode = select.value;
      renderReview();
    }
  });
  ui.reviewLead.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-settings]')) {
      ui.reviewModal.close();
      openSettings();
    }
  });
}

function openReview() {
  const selected = state.cards.filter((c) => c.selected);
  if (!selected.length) {
    toast('등록할 상품을 먼저 골라 주세요.', 'error');
    return;
  }
  const store = currentStore();
  let counter = parseInt(nextProductNumber(store.rows).replace('SB-', ''), 10);
  state.review = selected.map((card) => {
    const mode = card.targetNo ? 'update' : 'new';
    let previewNo = '';
    if (mode === 'new') previewNo = 'SB-' + String(counter++).padStart(3, '0');
    return { cardId: card.id, mode, no: card.targetNo || '', previewNo };
  });
  renderReview();
  ui.reviewStatus.textContent = '';
  ui.reviewStatus.className = 'status-line';
  ui.reviewModal.showModal();
}

function renderReview() {
  const store = currentStore();
  const hasScript = Boolean(store.scriptUrl);
  const cards = state.review.map((r) => ({ r, card: state.cards.find((c) => c.id === r.cardId) })).filter((x) => x.card);
  const newCount = state.review.filter((r) => r.mode === 'new').length;
  const updateCount = state.review.length - newCount;
  ui.reviewLead.innerHTML = hasScript
    ? `신규 <b>${newCount}</b>개 · 업데이트 <b>${updateCount}</b>개를 <b>${esc(store.name)}</b> 시트에 반영합니다. 반영 전에 ‘백업’ 시트가 먼저 만들어집니다.`
    : `Apps Script가 아직 연결되지 않았습니다. 지금은 CSV로 내려받아 시트에 붙여넣거나, 설정에서 3단계 연결을 마치면 여기서 바로 반영할 수 있습니다. <button type="button" class="link" data-open-settings>⚙ 설정 열기</button>`;

  if (!cards.length) {
    ui.reviewBody.innerHTML = '<div class="review-empty">검토할 상품이 없습니다.</div>';
    ui.btnReviewConfirm.disabled = true;
    return;
  }

  ui.reviewBody.innerHTML = cards.map(({ r, card }) => `
    <div class="review-item">
      <div>
        <span class="no">${r.mode === 'update' ? esc(r.no) : (r.previewNo ? esc(r.previewNo) + ' 예정' : '새 번호 자동')}</span>
        <h5>${esc(card.name || card.model || '이름 없는 상품')}</h5>
        <p>${esc(card.model || '모델 미확인')}${card.brand ? ' · ' + esc(card.brand) : ''}${card.spec ? ' · ' + esc(card.spec) : ''}</p>
        <div class="review-fields">
          ${card.power ? `<span><b>소비전력</b>${esc(card.power)}</span>` : ''}
          ${card.colorTemp ? `<span><b>색온도</b>${esc(card.colorTemp)}</span>` : ''}
          ${card.category ? `<span><b>카테고리</b>${esc(card.category)}</span>` : ''}
        </div>
      </div>
      <select data-review-mode="${esc(card.id)}">
        <option value="new"${r.mode === 'new' ? ' selected' : ''}>신규 추가</option>
        <option value="update"${r.mode === 'update' ? ' selected' : ''}>기존 업데이트</option>
      </select>
    </div>`).join('');

  const missingTarget = state.review.some((r) => r.mode === 'update' && !r.no);
  ui.btnReviewConfirm.disabled = !hasScript || missingTarget;
  ui.btnReviewConfirm.textContent = hasScript ? '이대로 반영' : 'Apps Script 연결 필요';
}

async function submitReview() {
  const store = currentStore();
  if (!store.scriptUrl) {
    toast('설정에서 Apps Script를 먼저 연결해 주세요.', 'error');
    return;
  }
  const invalid = state.review.find((r) => r.mode === 'update' && !r.no);
  if (invalid) {
    ui.reviewStatus.textContent = '업데이트할 상품의 기존 상품번호가 없습니다.';
    ui.reviewStatus.className = 'status-line error';
    return;
  }
  const items = state.review.map((r) => {
    const card = state.cards.find((c) => c.id === r.cardId);
    return {
      mode: r.mode,
      no: r.mode === 'update' ? r.no : '',
      fields: cardToSheetFields(card)
    };
  }).filter((item) => Object.keys(item.fields).length > 0);

  if (!items.length) {
    ui.reviewStatus.textContent = '반영할 값이 없습니다. 상품명이나 모델명을 확인해 주세요.';
    ui.reviewStatus.className = 'status-line error';
    return;
  }

  ui.btnReviewConfirm.disabled = true;
  ui.btnReviewConfirm.textContent = '반영하는 중…';
  ui.reviewStatus.textContent = '시트에 반영하는 중입니다. 창을 닫지 마세요.';
  ui.reviewStatus.className = 'status-line';
  try {
    const result = await pushApprovedRows({
      scriptUrl: store.scriptUrl,
      code: store.code,
      items
    });
    const parts = [];
    if (result.appended) parts.push(`신규 ${result.appended}개`);
    if (result.updated) parts.push(`업데이트 ${result.updated}개`);
    const summary = parts.join(' · ') || '반영 완료';
    ui.reviewStatus.textContent = `${summary}를 시트에 반영했습니다.${result.backupSheet ? ' 백업: ' + result.backupSheet : ''}`;
    ui.reviewStatus.className = 'status-line ok';
    toast(summary + ' 시트에 반영했습니다.');

    // Mark cards and refresh local rows from the sheet.
    const results = Array.isArray(result.results) ? result.results : [];
    state.review.forEach((r, i) => {
      const card = state.cards.find((c) => c.id === r.cardId);
      const outcome = results[i];
      if (card) {
        card.registered = true;
        card.selected = false;
        if (outcome && outcome.no) card.targetNo = outcome.no;
      }
    });
    try {
      const fresh = await fetchSheetRows({ scriptUrl: store.scriptUrl, code: store.code });
      setRows(fresh.rows);
      renderDbChip();
      rematchAll();
    } catch {
      /* keep local rows */
    }
    renderCards();
    updateSelectionUI();
    setTimeout(() => ui.reviewModal.close(), 1200);
  } catch (err) {
    const message = err instanceof SheetError ? err.message : (err.message || '시트에 반영하지 못했습니다.');
    ui.reviewStatus.textContent = message;
    ui.reviewStatus.className = 'status-line error';
    ui.btnReviewConfirm.disabled = false;
    ui.btnReviewConfirm.textContent = '다시 시도';
  }
}

/* -------------------------------------------------------------------- crop */

function bindCrop() {
  const stage = ui.cropStage;
  let start = null;
  const rectFrom = (event) => {
    const img = ui.cropImg.getBoundingClientRect();
    const x = Math.min(Math.max(event.clientX, img.left), img.right);
    const y = Math.min(Math.max(event.clientY, img.top), img.bottom);
    return {
      x: (x - img.left) / Math.max(1, img.width),
      y: (y - img.top) / Math.max(1, img.height),
      left: img.left, top: img.top, width: img.width, height: img.height
    };
  };
  const draw = (rect) => {
    if (!rect) {
      ui.cropRect.hidden = true;
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const img = ui.cropImg.getBoundingClientRect();
    ui.cropRect.hidden = false;
    ui.cropRect.style.left = (img.left - stageRect.left + rect.x1 * img.width) + 'px';
    ui.cropRect.style.top = (img.top - stageRect.top + rect.y1 * img.height) + 'px';
    ui.cropRect.style.width = Math.max(2, (rect.x2 - rect.x1) * img.width) + 'px';
    ui.cropRect.style.height = Math.max(2, (rect.y2 - rect.y1) * img.height) + 'px';
  };
  stage.addEventListener('pointerdown', (event) => {
    if (!state.crop) return;
    const p = rectFrom(event);
    start = p;
    state.crop.rect = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    stage.setPointerCapture(event.pointerId);
    draw(state.crop.rect);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!start || !state.crop) return;
    const p = rectFrom(event);
    const rect = {
      x1: Math.min(start.x, p.x), y1: Math.min(start.y, p.y),
      x2: Math.max(start.x, p.x), y2: Math.max(start.y, p.y)
    };
    state.crop.rect = rect;
    draw(rect);
  });
  stage.addEventListener('pointerup', () => { start = null; });
  stage.addEventListener('pointercancel', () => { start = null; });

  $('#btnCropApply').addEventListener('click', applyCrop);
  $('#btnCropFull').addEventListener('click', async () => {
    if (!state.crop) return;
    const item = state.items.find((i) => i.id === state.crop.sourceItemId) || state.crop.item;
    await setCardImage(state.crop.card, item.dataUrl, false);
    ui.cropModal.close();
  });
  $('#btnCropReplace').addEventListener('click', () => $('#cropFile').click());
  $('#cropFile').addEventListener('change', async () => {
    const file = $('#cropFile').files && $('#cropFile').files[0];
    if (!file || !state.crop) return;
    try {
      const item = await media.imageFileToItem(file);
      state.crop.tempItem = item;
      state.crop.sourceItemId = '';
      ui.cropImg.src = item.dataUrl;
      state.crop.rect = null;
      draw(null);
      if (ui.cropSource) {
        ui.cropSource.value = '__temp';
      }
      toast('새 사진을 불러왔습니다. 영역을 골라 주세요.');
    } catch (err) {
      toast(err.message, 'error');
    }
    $('#cropFile').value = '';
  });
  if (ui.cropSource) {
    ui.cropSource.addEventListener('change', () => {
      if (!state.crop) return;
      const value = ui.cropSource.value;
      if (value === '__temp') return;
      const item = state.items.find((i) => i.id === value);
      if (!item) return;
      state.crop.tempItem = null;
      state.crop.sourceItemId = value;
      ui.cropImg.src = item.dataUrl;
      state.crop.rect = null;
      draw(null);
    });
  }

  ui.cropModal.addEventListener('close', () => {
    state.crop = null;
    draw(null);
  });
}

function openCrop(card, replace) {
  const item = state.items.find((i) => i.id === card.itemId);
  state.crop = {
    card,
    item,
    sourceItemId: item ? item.id : '',
    tempItem: null,
    rect: null
  };
  if (ui.cropSource) {
    ui.cropSource.innerHTML = state.items
      .map((i) => `<option value="${esc(i.id)}"${item && item.id === i.id ? ' selected' : ''}>${esc(itemLabel(i))}</option>`)
      .join('');
  }
  ui.cropImg.src = item ? item.dataUrl : card.image;
  ui.cropRect.hidden = true;
  ui.cropModal.showModal();
  if (replace) toast('원본 페이지에서 영역을 고르거나, 아래 ‘다른 사진으로 바꾸기’를 눌러 주세요.');
}

async function applyCrop() {
  if (!state.crop) return;
  const { card, tempItem, sourceItemId, rect } = state.crop;
  const item = tempItem || state.items.find((i) => i.id === sourceItemId);
  if (!item) {
    toast('자를 원본 사진을 찾지 못했습니다.', 'error');
    return;
  }
  if (!rect || rect.x2 - rect.x1 < 0.02 || rect.y2 - rect.y1 < 0.02) {
    toast('사진 위에서 상품 영역을 먼저 드래그해 주세요.', 'error');
    return;
  }
  const box = {
    x1: rect.x1 * 1000, y1: rect.y1 * 1000,
    x2: rect.x2 * 1000, y2: rect.y2 * 1000
  };
  try {
    const image = await media.cropToDataURL(item.dataUrl, box);
    card.image = image;
    card.box = box;
    card.imageFallback = false;
    ui.cropModal.close();
    renderCards();
    toast('대표 사진을 바꿨습니다.');
  } catch (err) {
    toast(err.message || '사진을 자르지 못했습니다.', 'error');
  }
}

async function setCardImage(card, dataUrl, crop) {
  if (crop) {
    card.image = await media.cropToDataURL(dataUrl, null);
  } else {
    card.image = dataUrl;
  }
  card.imageFallback = false;
  renderCards();
}

/* ------------------------------------------------------------------ settings */

function bindSettings() {
  $('#btnKeyPaste').addEventListener('click', async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setKeyStatus('클립보드에 내용이 없습니다. 키를 복사한 뒤 다시 눌러 주세요.', 'warn');
        return;
      }
      ui.keyInput.value = text;
      ui.keyInput.focus();
      setKeyStatus('붙여넣었습니다. ‘키 저장’을 눌러 주세요.', 'warn');
    } catch {
      ui.keyInput.focus();
      setKeyStatus('브라우저가 붙여넣기를 막았습니다. 키 칸을 길게 눌러 직접 붙여넣어 주세요.', 'warn');
    }
  });
  $('#btnKeyReveal').addEventListener('click', () => {
    const show = ui.keyInput.type === 'password';
    ui.keyInput.type = show ? 'text' : 'password';
    $('#btnKeyReveal').textContent = show ? '가리기' : '보기';
    $('#btnKeyReveal').setAttribute('aria-pressed', String(show));
  });
  $('#btnKeySave').addEventListener('click', () => {
    const value = ui.keyInput.value.trim();
    if (!value) {
      setKeyStatus('API 키를 넣어 주세요.', 'warn');
      return;
    }
    if (!/^sk-/.test(value) && ui.keyInput.dataset.warned !== '1') {
      ui.keyInput.dataset.warned = '1';
      setKeyStatus('OpenAI 키는 보통 sk-로 시작합니다. 이 값이 맞다면 ‘키 저장’을 한 번 더 눌러 주세요.', 'warn');
      return;
    }
    ui.keyInput.dataset.warned = '';
    app.key = value;
    saveSettings();
    setKeyStatus('키를 이 브라우저에 저장했습니다.', 'ok');
    toast('OpenAI API 키를 저장했습니다.');
  });
  $('#btnKeyClear').addEventListener('click', () => {
    app.key = '';
    saveSettings();
    ui.keyInput.value = '';
    setKeyStatus('저장된 키를 지웠습니다.', 'warn');
  });
  $('#btnKeyTest').addEventListener('click', async () => {
    const btn = $('#btnKeyTest');
    btn.disabled = true;
    btn.textContent = '확인 중…';
    setKeyStatus('OpenAI에 연결해 확인하는 중…');
    try {
      const result = await testKey(ui.keyInput.value.trim() || app.key);
      setKeyStatus(`연결 성공 · 사용 가능한 모델 ${result.count}개${result.hasVision ? ' · 이미지 분석 모델 확인됨' : ''}`, 'ok');
    } catch (err) {
      setKeyStatus(err.message || '연결하지 못했습니다.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '연결 테스트';
    }
  });
  ui.modelSelect.addEventListener('change', () => {
    app.model = ui.modelSelect.value;
    saveSettings();
  });

  $('#btnScriptTest').addEventListener('click', () => testSheetConnection(false));
  $('#btnSheetReload').addEventListener('click', () => testSheetConnection(true));
  $('#btnCopyGs').addEventListener('click', copyGs);
  $('#btnDownloadGs').addEventListener('click', downloadGs);
  $('#btnResetSnapshot').addEventListener('click', () => {
    resetToSnapshot();
    renderDbChip();
    rematchAll();
    renderCards();
    setDbStatus('스냅샷(58개)으로 되돌렸습니다. 중복 확인은 계속 됩니다.', 'ok');
  });
  $('#btnClearAll').addEventListener('click', () => {
    if (!window.confirm('이 브라우저에 저장된 API 키·매장 설정·불러온 DB를 모두 지울까요?\n(구글 시트의 실제 데이터는 그대로입니다.)')) return;
    clearAllLocal();
    ui.keyInput.value = '';
    fillSettingsForm();
    renderStoreSelect();
    renderDbChip();
    rematchAll();
    renderCards();
    setKeyStatus('이 브라우저의 설정을 모두 지웠습니다.');
    setDbStatus('');
    toast('이 브라우저의 설정을 모두 지웠습니다.');
  });
  $('#btnSettingsSave').addEventListener('click', saveStoreSettings);
  ui.settingsModal.addEventListener('close', () => {
    fillSettingsForm();
    renderDbChip();
  });
}

function openSettings() {
  fillSettingsForm();
  loadGsPreview();
  if (!ui.settingsModal.open) ui.settingsModal.showModal();
}

function fillSettingsForm() {
  const store = currentStore();
  ui.storeNameInput.value = store.name || '';
  ui.storeTabInput.value = store.tab || '상품 DB';
  ui.sheetIdInput.value = store.sheetId || '';
  ui.scriptUrlInput.value = store.scriptUrl || '';
  ui.scriptCodeInput.value = store.code || '';
  ui.keyInput.value = app.key || '';
  ui.modelSelect.value = app.model || 'gpt-4o-mini';
  const linkRow = $('#sheetLinkRow');
  const link = $('#sheetLink');
  if (store.sheetId) {
    link.href = 'https://docs.google.com/spreadsheets/d/' + store.sheetId + '/edit';
    linkRow.hidden = false;
  } else {
    linkRow.hidden = true;
  }
  setKeyStatus(app.key ? '키가 이 브라우저에 저장되어 있습니다.' : '아직 키가 없습니다. OpenAI에서 발급한 sk- 키를 넣어 주세요.');
  const snapshot = store.source === 'snapshot';
  setDbStatus(
    store.scriptUrl
      ? `Apps Script 연결됨 · DB ${store.rows.length}개${store.savedAt ? ' · ' + store.savedAt : ''}`
      : `읽기 전용 스냅샷 ${store.rows.length}개로 중복을 확인합니다. 시트에 반영하려면 Apps Script를 연결해 주세요.`,
    snapshot ? 'warn' : 'ok'
  );
}

function setKeyStatus(message, kind = '') {
  ui.keyStatus.textContent = message || '';
  ui.keyStatus.className = 'status-line' + (kind ? ' ' + kind : '');
}

function setDbStatus(message, kind = '') {
  ui.dbStatus.textContent = message || '';
  ui.dbStatus.className = 'status-line' + (kind ? ' ' + kind : '');
}

async function testSheetConnection(reload) {
  const btn = reload ? $('#btnSheetReload') : $('#btnScriptTest');
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = '확인 중…';
  try {
    const scriptUrl = normalizeScriptUrl(ui.scriptUrlInput.value);
    if (!scriptUrl) throw new SheetError('Apps Script 웹 앱 URL을 먼저 넣어 주세요.');
    const data = await fetchSheetRows({ scriptUrl, code: ui.scriptCodeInput.value.trim() });
    updateCurrentStore({ scriptUrl, code: ui.scriptCodeInput.value.trim() });
    setDbStatus(`연결 성공 · ‘${data.tab || '상품 DB'}’ ${data.count}개 상품을 읽었습니다.`, 'ok');
    if (reload) {
      setRows(data.rows);
      renderDbChip();
      rematchAll();
      renderCards();
      toast(`시트에서 상품 ${data.count}개를 불러왔습니다.`);
    }
  } catch (err) {
    setDbStatus(err.message || '연결하지 못했습니다.', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

async function loadGsPreview() {
  if (state.gsText) return;
  try {
    const res = await fetch('apps-script/Code.gs', { cache: 'no-cache' });
    state.gsText = await res.text();
    ui.gsPreview.textContent = state.gsText;
  } catch {
    ui.gsPreview.textContent = 'Code.gs를 불러오지 못했습니다. 새로고침해 주세요.';
  }
}

async function copyGs() {
  try {
    if (!state.gsText) await loadGsPreview();
    if (!state.gsText) throw new Error('코드를 불러오지 못했습니다.');
    const ok = await copyText(state.gsText);
    toast(ok ? 'Code.gs를 복사했습니다. Apps Script에 붙여넣으세요.' : '복사하지 못했습니다. 코드를 직접 선택해 복사해 주세요.', ok ? '' : 'error');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function downloadGs() {
  try {
    if (!state.gsText) throw new Error('코드를 아직 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
    const blob = new Blob([state.gsText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  } catch (err) {
    toast(err.message, 'error');
  }
}

function saveStoreSettings() {
  const name = ui.storeNameInput.value.trim() || '내 매장';
  const tab = ui.storeTabInput.value.trim() || '상품 DB';
  const sheetId = parseSheetInput(ui.sheetIdInput.value);
  let scriptUrl = '';
  try {
    scriptUrl = ui.scriptUrlInput.value.trim() ? normalizeScriptUrl(ui.scriptUrlInput.value) : '';
  } catch (err) {
    setDbStatus(err.message, 'error');
    return;
  }
  updateCurrentStore({
    name,
    tab,
    sheetId,
    scriptUrl,
    code: ui.scriptCodeInput.value.trim()
  });
  app.model = ui.modelSelect.value;
  saveSettings();
  renderStoreSelect();
  renderDbChip();
  setDbStatus('설정을 저장했습니다.', 'ok');
  toast('설정을 저장했습니다.');
}

/* -------------------------------------------------------------- exports */

$$('[data-export]').forEach((btn) => {
  btn.addEventListener('click', async () => {
    if (!state.cards.length) {
      toast('내보낼 상품이 없습니다.', 'error');
      return;
    }
    const store = currentStore();
    const type = btn.dataset.export;
    const original = btn.textContent;
    btn.disabled = true;
    btn.textContent = '…';
    try {
      let message = '';
      if (type === 'csv') message = exportCSV(state.cards, store.name);
      if (type === 'xlsx') message = exportXLSX(state.cards, store.name);
      if (type === 'json') message = exportJSON(state.cards, store.name, { storeId: store.id, rows: store.rows.length });
      if (type === 'zip') message = await exportZip(state.cards, store.name);
      if (message) toast(message);
    } catch (err) {
      toast(err.message || '내보내지 못했습니다.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = original;
    }
  });
});

/* ------------------------------------------------------------------- misc */

function renderAll() {
  renderQueue();
  if (state.cards.length) {
    renderResults();
  } else {
    ui.resultPanel.hidden = true;
  }
}
