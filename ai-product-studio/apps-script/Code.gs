/**
 * AI Product Studio — 상품 DB 연동용 Google Apps Script
 * ------------------------------------------------------------
 * 이 파일은 AI Product Studio의 [⚙️ 설정 → 상품 DB 연결]에서 복사해
 * 구글 스프레드시트의 [확장 프로그램 → Apps Script]에 붙여 넣고 배포합니다.
 *
 * 준비: 스프레드시트 1개, 시트 이름 '상품 DB'(아래 TAB_NAME), 헤더 3행 고정 구조
 * 배포: 배포 → 새 배포 → 유형 '웹 앱'
 *       · 다음 사용자로 실행: 나
 *       · 액세스 권한: 모든 사용자
 *       → 배포 후 나오는 '웹 앱 URL'(…/exec)을 앱 설정에 붙여 넣습니다.
 *
 * 하는 일
 *  · doGet  : '상품 DB' 시트의 기존 행을 JSON으로 돌려줍니다. (중복 확인용)
 *  · doPost : 쓰기 전에 '백업' 시트를 먼저 만들고, 승인된 상품을
 *             기존 상품번호에 업데이트하거나 새 상품번호로 추가합니다.
 *
 * 참고: 이 URL을 아는 사람은 시트에 쓸 수 있습니다. 필요하면 아래 SECRET에
 *      아무 문자열이나 넣고, 앱 설정의 '접근 코드'에 같은 값을 적어 두세요.
 */

var TAB_NAME = '상품 DB';
var HEADER_ROW = 3;          // 헤더가 있는 행 (1~2행은 제목/안내)
var SECRET = '';             // 선택: 앱 설정의 '접근 코드'와 같게
var BACKUP_PREFIX = '백업 ';

function doGet(e) {
  try {
    var code = e && e.parameter ? (e.parameter.code || '') : '';
    if (!checkSecret(code)) return reply({ ok: false, error: '접근 코드가 맞지 않습니다.' });
    var data = readRows();
    return reply({
      ok: true,
      spreadsheet: SpreadsheetApp.getActive().getName(),
      tab: TAB_NAME,
      headers: data.headers,
      rows: data.rows,
      count: data.rows.length
    });
  } catch (err) {
    return reply({ ok: false, error: describe(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var body = {};
    try {
      body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (parseErr) {
      return reply({ ok: false, error: '요청 내용을 읽지 못했습니다. 앱을 새로고침한 뒤 다시 시도해 주세요.' });
    }
    if (!checkSecret(body.code || '')) return reply({ ok: false, error: '접근 코드가 맞지 않습니다.' });
    if (body.action !== 'upsert') return reply({ ok: false, error: '알 수 없는 요청입니다: ' + body.action });
    if (!body.rows || !body.rows.length) return reply({ ok: false, error: '등록할 상품이 없습니다.' });

    lock.waitLock(30000);

    var ss = SpreadsheetApp.getActive();
    var sheet = ss.getSheetByName(TAB_NAME);
    if (!sheet) throw new Error("'" + TAB_NAME + "' 시트를 찾지 못했습니다.");

    var headerInfo = readHeader(sheet);
    var headers = headerInfo.headers;
    var index = headerInfo.index;
    var lastRow = sheet.getLastRow();
    var lastCol = headers.length;
    var existing = readRows().rows;

    // 1) 쓰기 전 백업 시트 만들기
    var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss');
    var backupName = BACKUP_PREFIX + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm');
    var backup = sheet.copyTo(ss).setName(uniqueSheetName(ss, backupName));

    // 2) 상품번호 색인과 다음 번호
    var byNo = {};
    for (var i = 0; i < existing.length; i++) byNo[String(existing[i]['상품번호'] || '').trim()] = existing[i].__row;
    var nextNumber = nextProductNumber(existing);

    var updated = 0;
    var appended = 0;
    var results = [];

    for (var r = 0; r < body.rows.length; r++) {
      var item = body.rows[r] || {};
      var fields = item.fields || {};
      var mode = item.mode === 'update' ? 'update' : 'new';
      var no = String(item.no || '').trim();
      var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');

      if (mode === 'update') {
        if (!no || !byNo[no]) {
          results.push({ no: no, ok: false, reason: '시트에서 상품번호 ' + no + ' 를 찾지 못했습니다.' });
          continue;
        }
        var row = byNo[no];
        for (var key in fields) {
          if (!Object.prototype.hasOwnProperty.call(fields, key)) continue;
          if (!Object.prototype.hasOwnProperty.call(index, key)) continue;
          var value = fields[key];
          if (value === null || value === undefined || value === '') continue; // 빈 값으로 덮어쓰지 않음
          sheet.getRange(row, index[key] + 1).setValue(value);
        }
        setIfColumn(sheet, index, row, '수정일', today);
        updated++;
        results.push({ no: no, ok: true, mode: 'update' });
        continue;
      }

      // 신규
      if (!no) no = nextNumber++;
      var values = new Array(lastCol).fill('');
      for (var field in fields) {
        if (!Object.prototype.hasOwnProperty.call(fields, field)) continue;
        if (!Object.prototype.hasOwnProperty.call(index, field)) continue;
        var v = fields[field];
        if (v === null || v === undefined) v = '';
        values[index[field]] = v;
      }
      setValue(values, index, '상품번호', no);
      if (hasColumn(index, '모델 확인 상태') && !values[index['모델 확인 상태']]) {
        values[index['모델 확인 상태']] = '확인 필요';
      }
      if (hasColumn(index, '확인 메모') && !values[index['확인 메모']]) {
        values[index['확인 메모']] = 'AI Product Studio에서 등록';
      }
      setValue(values, index, '수정일', today);
      sheet.getRange(lastRow + 1, 1, 1, lastCol).setValues([values]);
      lastRow++;
      byNo[no] = lastRow;
      appended++;
      results.push({ no: no, ok: true, mode: 'new' });
    }

    SpreadsheetApp.flush();
    return reply({
      ok: true,
      appended: appended,
      updated: updated,
      backupSheet: backup.getName(),
      nextNumber: 'SB-' + pad(nextNumber, 3),
      results: results
    });
  } catch (err) {
    return reply({ ok: false, error: describe(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

/* ---------------------------------------------------------------- helpers */

function checkSecret(code) {
  if (!SECRET) return true;
  return String(code || '') === SECRET;
}

function reply(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function describe(err) {
  return String((err && err.message) || err || '알 수 없는 오류');
}

function readHeader(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var raw = sheet.getRange(HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var headers = [];
  var index = {};
  for (var c = 0; c < raw.length; c++) {
    var name = String(raw[c] || '').trim();
    if (!name) name = '열' + (c + 1);
    headers.push(name);
    if (!Object.prototype.hasOwnProperty.call(index, name)) index[name] = c;
  }
  return { headers: headers, index: index };
}

function readRows() {
  var sheet = SpreadsheetApp.getActive().getSheetByName(TAB_NAME);
  if (!sheet) throw new Error("'" + TAB_NAME + "' 시트를 찾지 못했습니다.");
  var headerInfo = readHeader(sheet);
  var lastRow = sheet.getLastRow();
  var lastCol = headerInfo.headers.length;
  var rows = [];
  if (lastRow <= HEADER_ROW) return { headers: headerInfo.headers, rows: rows };
  var values = sheet.getRange(HEADER_ROW + 1, 1, lastRow - HEADER_ROW, lastCol).getValues();
  for (var r = 0; r < values.length; r++) {
    var obj = { __row: HEADER_ROW + 1 + r };
    var empty = true;
    for (var c = 0; c < headerInfo.headers.length; c++) {
      var value = values[r][c];
      if (value instanceof Date) value = Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      obj[headerInfo.headers[c]] = value === null || value === undefined ? '' : value;
      if (String(obj[headerInfo.headers[c]]).trim() !== '') empty = false;
    }
    if (!empty) rows.push(obj);
  }
  return { headers: headerInfo.headers, rows: rows };
}

function hasColumn(index, name) {
  return Object.prototype.hasOwnProperty.call(index, name);
}

function setValue(values, index, name, value) {
  if (hasColumn(index, name)) values[index[name]] = value;
}

function setIfColumn(sheet, index, row, name, value) {
  if (Object.prototype.hasOwnProperty.call(index, name)) {
    sheet.getRange(row, index[name] + 1).setValue(value);
  }
}

function nextProductNumber(rows) {
  var max = 0;
  for (var i = 0; i < rows.length; i++) {
    var m = String(rows[i]['상품번호'] || '').match(/SB-(\d+)/i);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

function pad(n, width) {
  var s = String(n);
  while (s.length < width) s = '0' + s;
  return s;
}

function uniqueSheetName(ss, base) {
  var name = base;
  var n = 2;
  while (ss.getSheetByName(name)) {
    name = base + ' (' + n + ')';
    n++;
  }
  return name;
}
