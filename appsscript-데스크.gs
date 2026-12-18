/* ═══════════════════════════════════════════════════════════
   DNA Labs 업무 데스크 (dnalabs.kr/desk) — 구글 시트 연동 스크립트

   하는 일
   - 데스크 자료(업체·입금·도메인·할 일 등)를 이 구글 시트에 저장합니다.
   - 휴대폰·맥북 어디서 열어도 같은 자료가 보입니다.
   - 시트를 직접 고쳐도 데스크에 그대로 반영됩니다.

   설치 (한 번만)
   1. 이 시트에서 확장 프로그램 → Apps Script 를 열고, 이 파일 내용을 통째로 붙여넣고 저장
   2. 위쪽 함수 고르는 칸에서 「초기설정」 을 고르고 ▶ 실행 (권한 승인)
      → "정보" 탭 B1 칸에 연결 열쇠가 생깁니다
   3. 배포 → 새 배포 → 유형: 웹 앱
      - 다음 사용자로 실행: 나
      - 액세스 권한이 있는 사용자: 모든 사용자
   4. 나온 웹 앱 주소(…/exec)와 열쇠를 데스크 설정 → 구글 시트 연동에 넣기
   ═══════════════════════════════════════════════════════════ */

var CLIENT_COLS = [
  ['id','고유번호'],['name','업체명'],['stage','단계'],['pkg','상품'],['industry','업종'],['source','유입경로'],
  ['rep','대표'],['mgr','담당자'],['tel','전화'],['email','이메일'],['biz','사업자번호'],['addr','주소'],
  ['quote.no','견적번호'],['quote.date','견적일'],['quote.amount','견적금액'],['quote.sentAt','견적 발송일'],['quote.approvedAt','견적 승인일'],['quote.link','견적 링크'],
  ['contract.amount','계약금액'],['contract.sentAt','계약서 발송일'],['contract.signedAt','계약서 서명일'],['contract.link','계약서 링크'],['contract.pdf','계약서 PDF'],
  ['pay.depAmt','계약금'],['pay.depDate','계약금 입금일'],['pay.balAmt','잔금'],['pay.balDate','잔금 입금일'],['pay.taxDate','세금계산서 발행일'],['pay.etc','입금 메모'],
  ['domain.name','도메인'],['domain.registrar','도메인 등록업체'],['domain.owner','도메인 명의'],['domain.regDate','도메인 등록일'],['domain.expDate','도메인 만료일'],['domain.cost','도메인 비용'],
  ['site.url','사이트 주소'],['site.repo','저장소'],['site.host','호스팅'],['site.materials','자료'],['site.draft','시안'],['site.open','오픈일'],['site.warrantyEnd','하자보수 종료일'],['site.careEnd','관리 종료일'],
  ['memo','메모'],['createdAt','등록일'],
  ['pay.vat','부가세'],['cost.domain','도메인 원가'],['cost.other','기타 원가'],['cost.memo','원가 메모']
];
var TODO_COLS  = [['cid','업체 고유번호'],['cname','업체명(참고)'],['t','할 일'],['done','완료'],['due','마감일']];
var LEAD_COLS  = [['id','고유번호'],['date','날짜'],['name','이름'],['contact','연락처'],['source','유입경로'],['need','필요한 것'],['status','상태'],['memo','메모'],['clientId','연결 업체']];
var AD_COLS    = [['id','고유번호'],['date','날짜'],['channel','채널'],['amount','금액'],['memo','메모']];
var MT_COLS    = [['t','할 일'],['done','완료']];
var LINK_COLS  = [['name','이름'],['url','주소']];

var T = {clients:'업체', todos:'업체할일', leads:'상담', ads:'광고비', mtasks:'홍보할일', links:'바로가기', info:'정보'};

/* ───── 처음 한 번 실행 ───── */
function 초기설정() {
  ensureAll_();
  var info = sheet_(T.info);
  if (!String(info.getRange('B1').getValue())) {
    info.getRange('A1:B1').setValues([['연결 열쇠', Utilities.getUuid().replace(/-/g, '')]]);
  }
  info.getRange('A2').setValue('마지막 저장');
  Logger.log('연결 열쇠: ' + info.getRange('B1').getValue());
}

/* ───── 웹 앱 입구 ───── */
function doGet() { return out_({ok: true, app: 'dnadesk'}); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({ok: false, err: 'bad_json'}); }
  if (!checkKey_(req.key)) return out_({ok: false, err: 'bad_key'});
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (req.fn === 'get') {
      var d = readAll_();
      return out_({ok: true, data: d, ver: ver_(d)});
    }
    if (req.fn === 'put') {
      var cur = readAll_(), cv = ver_(cur);
      if (req.base != null && req.base !== cv) return out_({ok: false, err: 'conflict', data: cur, ver: cv});
      writeAll_(req.data || {});
      var nd = readAll_();
      return out_({ok: true, ver: ver_(nd)});
    }
    return out_({ok: false, err: 'bad_fn'});
  } finally { lock.releaseLock(); }
}

/* ───── 읽기·쓰기 ───── */
function readAll_() {
  ensureAll_();
  var clients = rows_(T.clients, CLIENT_COLS).map(function (r) {
    var c = {};
    CLIENT_COLS.forEach(function (col) { setPath_(c, col[0], r[col[0]]); });
    c.todos = [];
    return c;
  }).filter(function (c) { return c.id || c.name; });
  var byId = {};
  clients.forEach(function (c) { if (!c.id) c.id = 'x' + Utilities.getUuid().slice(0, 10); byId[c.id] = c; });
  rows_(T.todos, TODO_COLS).forEach(function (r) {
    var c = byId[r.cid]; if (!c || !r.t) return;
    c.todos.push({t: r.t, done: yes_(r.done), due: r.due || ''});
  });
  var plain = function (name, cols) { return rows_(name, cols).filter(function (r) { return cols.some(function (c) { return r[c[0]]; }); }); };
  var info = sheet_(T.info);
  return {
    v: 1,
    updatedAt: String(info.getRange('B2').getDisplayValue() || ''),
    clients: clients,
    leads: plain(T.leads, LEAD_COLS),
    ads: plain(T.ads, AD_COLS),
    mtasks: plain(T.mtasks, MT_COLS).map(function (r) { return {t: r.t, done: yes_(r.done)}; }),
    links: plain(T.links, LINK_COLS)
  };
}

function writeAll_(d) {
  ensureAll_();
  var clients = d.clients || [];
  put_(T.clients, CLIENT_COLS, clients.map(function (c) {
    var r = {}; CLIENT_COLS.forEach(function (col) { r[col[0]] = getPath_(c, col[0]); }); return r;
  }));
  var todos = [];
  clients.forEach(function (c) { (c.todos || []).forEach(function (t) { todos.push({cid: c.id, cname: c.name, t: t.t, done: t.done ? 'O' : '', due: t.due || ''}); }); });
  put_(T.todos, TODO_COLS, todos);
  put_(T.leads, LEAD_COLS, d.leads || []);
  put_(T.ads, AD_COLS, d.ads || []);
  put_(T.mtasks, MT_COLS, (d.mtasks || []).map(function (m) { return {t: m.t, done: m.done ? 'O' : ''}; }));
  put_(T.links, LINK_COLS, d.links || []);
  sheet_(T.info).getRange('B2').setValue(d.updatedAt || new Date().toISOString());
}

/* ───── 도우미 ───── */
function ensureAll_() {
  [[T.clients, CLIENT_COLS], [T.todos, TODO_COLS], [T.leads, LEAD_COLS], [T.ads, AD_COLS], [T.mtasks, MT_COLS], [T.links, LINK_COLS]].forEach(function (p) {
    var sh = sheet_(p[0]);
    if (!String(sh.getRange(1, 1).getValue())) {
      sh.getRange(1, 1, 1, p[1].length).setValues([p[1].map(function (c) { return c[1]; })]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  sheet_(T.info);
}
function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
function rows_(name, cols) {
  var sh = sheet_(name), lr = sh.getLastRow(), lc = sh.getLastColumn();
  if (lr < 2 || lc < 1) return [];
  var head = sh.getRange(1, 1, 1, lc).getDisplayValues()[0];
  var idx = {};
  cols.forEach(function (c) { var i = head.indexOf(c[1]); if (i < 0) i = head.indexOf(c[0]); idx[c[0]] = i; });
  return sh.getRange(2, 1, lr - 1, lc).getDisplayValues().map(function (row) {
    var o = {}; cols.forEach(function (c) { o[c[0]] = idx[c[0]] >= 0 ? String(row[idx[c[0]]]).trim() : ''; }); return o;
  });
}
function put_(name, cols, list) {
  var sh = sheet_(name);
  sh.getRange(1, 1, 1, cols.length).setValues([cols.map(function (c) { return c[1]; })]).setFontWeight('bold');
  var lr = sh.getLastRow();
  if (lr > 1) sh.getRange(2, 1, lr - 1, Math.max(sh.getLastColumn(), cols.length)).clearContent();
  if (!list.length) return;
  var vals = list.map(function (o) { return cols.map(function (c) { var v = o[c[0]]; return v == null ? '' : String(v); }); });
  sh.getRange(2, 1, vals.length, cols.length).setNumberFormat('@').setValues(vals);
}
function getPath_(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? '' : a[k]; }, o); }
function setPath_(o, p, v) { var ks = p.split('.'), a = o; for (var i = 0; i < ks.length - 1; i++) { a[ks[i]] = a[ks[i]] || {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v == null ? '' : v; }
function yes_(v) { v = String(v || '').trim().toLowerCase(); return v === 'o' || v === 'true' || v === 'y' || v === '1' || v === '완료' || v === '✓'; }
function ver_(d) {
  var copy = JSON.parse(JSON.stringify(d)); delete copy.updatedAt;
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(copy), Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function checkKey_(k) {
  var real = String(sheet_(T.info).getRange('B1').getValue() || '');
  return real.length >= 16 && String(k || '') === real;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
