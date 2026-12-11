// 관제탑 (tower.html): 선생님이 탭 하나에서 방을 최대 5개 만들고, 모든 방을 바둑판으로 한꺼번에 본다.
// 기준: outputs/08-spec-control-tower.md. 서버는 고치지 않고, 지금 선생님 페이지와 같은 메시지만 쓴다.
//  - 방마다 웹소켓 하나: create → created(code·token 기억) → questions → settings
//  - 크게 보기: sessionStorage['sg-session-teacher'] 에 {code, token, role} 를 쓰고 iframe 으로 teacher/ 를 연다.
//    선생님 페이지가 resume 하면 서버가 관제탑 연결을 4000 'replaced' 로 닫는다 → 다시 연결하지 않는다.
//    [관제탑으로 돌아가기] → iframe 을 없애고 같은 code·token 으로 다시 resume, 그 뒤 sessionStorage 키를 지운다.
//  - 비밀번호는 bad_password 가 오면 칸을 보여 주고, 이 페이지 메모리에만 둔다 (저장하지 않음).
import { COLORS, MODES, MAPS, LIMITS, MINUTES, AUTO_NEXT } from './shared/config.js';
import { buildGrid, floorPanels } from './shared/mapgrid.js';
import { renderMap, renderOverview } from './maprender.js';
import { drawQr } from './qr.js';
import { loadDraft, checkRows, toRow } from './qset.js';
import { EXAMPLES, EXAMPLE_TITLE } from './examples.js';
import { loadLib, checkedSets } from './qlib.js';
import { buildNextPanel, nextLine, sendQlist, firstFirst, ROTATE_NAMES } from './nextset.js';

const $ = (id) => document.getElementById(id);
const MAX_ROOMS = 5;
const CREATE_GAP_MS = 1200; // 서버는 같은 주소에서 1초에 1번만 방을 만든다
const SESSION_KEY = 'sg-session-teacher'; // client/app.js 의 선생님 페이지 재접속 키
const SETUP_KEY = 'sg-tsetup';
const LIST_KEY = 'sg-tower-rooms'; // 이 탭에서 만든 방 목록 {n, code, token} — 새로 고쳐도 다시 불러온다 (탭을 닫으면 사라짐) // client/teacher-setup.js 의 설정 저장 키
// 방 만든 뒤 보내는 설정 칸 (teacher-setup.js 의 pending.settings 와 같은 이름들)
const SETTING_KEYS = ['mode', 'map', 'chasers', 'missions', 'minutes', 'meetings', 'reveal', 'fogLoot', 'notebook', 'chaserSpeed', 'tagCooldown', 'noRepeat', 'autoNext', 'autoMap'];
const CREATE_ERRORS = new Set(['server_full', 'too_many_rooms', 'too_many_creates', 'too_fast', 'bad_password', 'locked']);
const APP_ROOT = new URL('./', import.meta.url);
const pageUrl = (rel) => new URL(rel, APP_ROOT);
const inviteUrl = (code) => pageUrl(`./?room=${encodeURIComponent(code)}`); // app.js 의 inviteUrl 과 같은 규칙

// ───────────── 알림 ─────────────
let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function topMsg(msg) {
  $('tw-msg').textContent = msg || '';
  $('tw-msg').hidden = !msg;
}
const mmss = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const btn = (cls, text, onClick) => {
  const b = el('button', 'btn small ' + cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};
const modeInfo = (id) => MODES.find((m) => m.id === id) || MODES[0];
const mapName = (id) => (MAPS.find((m) => m.id === id) || { name: id }).name;

// ───────────── 문제·설정 (선생님 첫 화면에서 고른 것) ─────────────
function loadSetup() {
  try {
    const v = JSON.parse(localStorage.getItem(SETUP_KEY));
    if (v && typeof v === 'object') return v;
  } catch {
    /* 없으면 서버 기본값 */
  }
  return {};
}
const setup = loadSetup();
const settingsMsg = { t: 'settings' };
for (const k of SETTING_KEYS) if (setup[k] !== undefined) settingsMsg[k] = setup[k];

// 문제 초안(sg-qdraft)에서 고칠 줄은 빼고 쓸 수 있는 문제만. 하나도 없으면 예시 문제
const draft = loadDraft();
let qset = checkRows(draft.rows, draft.title).set;
const usingExample = !qset.questions.length;
if (usingExample) qset = checkRows(EXAMPLES.map(toRow), EXAMPLE_TITLE).set;
// 판마다 문제 바꾸기 (10 명세 B): 선생님 첫 화면에서 켜고 내 문제 목록에서 2세트 이상 체크했으면, 방을 만들 때 그 목록을 보낸다
const rotateOrder = () => (['seq', 'random'].includes(setup.qRotate) && checkedSets().length >= 2 ? setup.qRotate : '');
// 방 하나에 문제 보내기: 목록(판마다 바꾸기) 또는 세트 하나
function sendQuestions(r, choice) {
  const send = (msg) => sendTo(r, msg);
  if (choice.rotate) {
    sendQlist(send, choice.rotate, firstFirst(choice.rotate, checkedSets()));
    return true;
  }
  if (r.room && r.room.qlist) send({ t: 'qlistOff' });
  return send({ t: 'questions', set: choice.set });
}

function summary() {
  const mode = modeInfo(setup.mode);
  const chaser = mode.chaser;
  const ch = setup.chasers && setup.chasers !== 'auto' ? `${setup.chasers}명` : '자동';
  const parts = [
    mode.name,
    `처음 맵 ${mapName(setup.map || MAPS[0].id)}`,
    `${chaser} ${ch}`,
    `랜턴 ${setup.missions || 5}개`,
    `${MINUTES.includes(setup.minutes) ? setup.minutes : 10}분`,
  ];
  if (setup.autoNext) parts.push(`끝나면 ${setup.autoNext}초 뒤 자동 시작`);
  const order = rotateOrder();
  const q = order
    ? `문제: 내 문제 목록 체크한 ${checkedSets().length}세트 · 판마다 ${ROTATE_NAMES[order]} 바꾸기`
    : `문제: ${qset.title} · ${qset.questions.length}문제`;
  return `${q} / ${parts.join(' · ')}`;
}
$('tw-summary').textContent = summary();
$('tw-example').hidden = !usingExample || !!rotateOrder();

// ───────────── 방 목록 ─────────────
// 방 하나: { n(화면 번호), code, token, ws, status, room, roomAt, pos(Map id→[x,y]), msg, cell(칸 DOM), ui(칸 안 요소들) }
// status: 'creating' 만드는 중 · 'live' 연결됨 · 'retry' 다시 연결 중 · 'big' 크게 보는 중 · 'gone' 방이 닫힘
const rooms = [];
let showDots = false;
let password = ''; // 메모리에만 (저장하지 않음)
let bigRoom = null;

function wsUrl() {
  const u = pageUrl('./ws');
  u.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return u;
}
function sendTo(r, msg) {
  if (r.ws && r.ws.readyState === WebSocket.OPEN) {
    r.ws.send(JSON.stringify(msg));
    return true;
  }
  return false;
}
function freeNumber() {
  for (let n = 1; ; n++) if (!rooms.some((r) => r.n === n)) return n;
}

// [방 추가]: 새 연결 하나로 방 하나
function addRoom() {
  if (rooms.length >= MAX_ROOMS) return;
  topMsg('');
  const pwBox = $('tw-pw-wrap');
  if (!pwBox.hidden) {
    password = $('tw-pw').value;
    if (!password) {
      topMsg('선생님 비밀번호를 적어 주세요.');
      $('tw-pw').focus();
      return;
    }
  }
  const r = { n: freeNumber(), code: '', token: '', ws: null, status: 'creating', room: null, roomAt: 0, pos: new Map(), msg: '', cell: null, ui: null, retry: 0, retryTimer: 0, closing: false };
  rooms.push(r);
  lockAdd();
  buildCell(r);
  layout();
  const ws = new WebSocket(wsUrl());
  r.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify(password ? { t: 'create', password } : { t: 'create' }));
  ws.onmessage = (ev) => onMessage(r, ws, ev);
  ws.onclose = (ev) => onClose(r, ws, ev);
}
let addLockedUntil = 0;
function lockAdd() {
  addLockedUntil = Date.now() + CREATE_GAP_MS;
  refreshTop();
  setTimeout(refreshTop, CREATE_GAP_MS + 30);
}

function dropRoom(r) {
  clearTimeout(r.retryTimer);
  const i = rooms.indexOf(r);
  if (i >= 0) rooms.splice(i, 1);
  if (r.ws) {
    r.closing = true;
    try {
      r.ws.close();
    } catch {
      /* 이미 닫힘 */
    }
  }
  r.cell?.remove();
  layout();
  saveList();
}

// 다시 연결 (끊김 뒤 · 크게 보기에서 돌아올 때): 새 연결로 같은 code·token 을 resume
function reconnect(r) {
  clearTimeout(r.retryTimer);
  const ws = new WebSocket(wsUrl());
  r.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ t: 'resume', code: r.code, token: r.token }));
  ws.onmessage = (ev) => onMessage(r, ws, ev);
  ws.onclose = (ev) => onClose(r, ws, ev);
}

function onClose(r, ws, ev) {
  if (r.ws !== ws) return; // 예전 연결
  r.ws = null;
  if (r.closing || !rooms.includes(r)) return;
  if (r.status === 'creating') {
    // 방을 만들기 전에 끊겼다 (만들기 실패 오류를 받았으면 이미 지웠다)
    dropRoom(r);
    if (!$('tw-msg').textContent) topMsg('방을 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    return;
  }
  if (ev.code === 4000) {
    // 다른 화면(크게 보기의 선생님 페이지)이 이 방을 이어받았다. 다시 연결하지 않는다.
    if (r.status !== 'big') r.status = 'big';
    render(r);
    return;
  }
  if (r.status === 'gone' || r.status === 'big') return render(r);
  // 끊김: 1·2·4·8…초(최대 15초) 간격으로 다시 이어받기
  r.status = 'retry';
  const wait = Math.min(15000, 1000 * 2 ** r.retry);
  r.retry++;
  r.retryTimer = setTimeout(() => {
    if (rooms.includes(r) && r.status === 'retry') reconnect(r);
  }, wait);
  render(r);
}

function onMessage(r, ws, ev) {
  if (r.ws !== ws) return;
  let m;
  try {
    m = JSON.parse(ev.data);
  } catch {
    return;
  }
  switch (m.t) {
    case 'created':
      r.code = m.code;
      r.token = m.token;
      r.status = 'live';
      // 지금 선생님 페이지와 같은 순서의 메시지: 문제 세트(또는 판마다 바꿀 목록) → 설정
      sendQuestions(r, rotateOrder() ? { rotate: rotateOrder() } : { set: qset });
      sendTo(r, settingsMsg);
      render(r);
      break;
    case 'resumed':
      r.status = 'live';
      r.retry = 0;
      r.msg = '';
      render(r);
      break;
    case 'room': {
      const prevPhase = r.room && r.room.phase;
      r.room = m;
      r.roomAt = Date.now();
      if (m.phase !== 'game') r.pos.clear();
      if (prevPhase !== m.phase) r.msg = '';
      for (const p of m.players || []) if (typeof p.x === 'number') r.pos.set(p.id, [p.x, p.y]);
      render(r);
      break;
    }
    case 'state':
      for (const row of m.p || []) r.pos.set(row[0], [row[1], row[2]]);
      break;
    case 'away': {
      // 딴짓 표시 (선생님 연결에만 온다)
      const at = Date.now();
      r.away = new Map((m.list || []).map((a) => [a.id, { away: !!a.away, ms: Number(a.ms) || 0, at }]));
      render(r);
      break;
    }
    case 'closed':
      if (r.closing) return dropRoom(r);
      r.status = 'gone';
      r.closing = true;
      try {
        ws.close();
      } catch {
        /* 이미 닫힘 */
      }
      render(r);
      break;
    case 'error':
      if (r.status === 'creating' && CREATE_ERRORS.has(m.code)) {
        dropRoom(r);
        if (m.code === 'bad_password') {
          password = '';
          $('tw-pw-wrap').hidden = false;
          $('tw-pw').focus();
        }
        topMsg(m.msg || '방을 만들지 못했어요.');
        return;
      }
      if (m.code === 'resume_failed') {
        r.status = 'gone';
        r.closing = true;
        try {
          ws.close();
        } catch {
          /* 이미 닫힘 */
        }
        render(r);
        return;
      }
      r.msg = m.msg || '문제가 생겼어요.';
      render(r);
      break;
    default:
      break;
  }
}

// ───────────── 바둑판 ─────────────
function layout() {
  const grid = $('tw-grid');
  grid.dataset.n = String(rooms.length);
  $('tw-empty').hidden = rooms.length > 0;
  // 화면 번호 순서대로 칸을 놓는다
  for (const r of [...rooms].sort((a, b) => a.n - b.n)) grid.append(r.cell);
  refreshTop();
}
function refreshTop() {
  const full = rooms.length >= MAX_ROOMS;
  const add = $('tw-add');
  add.disabled = full || Date.now() < addLockedUntil;
  add.textContent = full ? '최대 5개예요' : '+ 방 추가';
  $('tw-count').textContent = `방 ${rooms.length}/${MAX_ROOMS}`;
  $('tw-startall').disabled = !rooms.some((r) => r.room && r.room.phase === 'lobby');
}

function buildCell(r) {
  const cell = el('section', 'tw-cell card');
  const head = el('div', 'tw-head');
  const label = el('span', 'tw-label', `방 ${r.n}`);
  const code = el('b', 'tw-code', '····');
  const state = el('span', 'tw-state', '만드는 중…');
  const sp = el('span', 'grow');
  const tools = el('span', 'tw-tools');
  head.append(label, code, state, sp, tools);
  const body = el('div', 'tw-body');
  const note = el('p', 'tw-note');
  note.hidden = true;
  const cover = el('div', 'tw-cover');
  cover.hidden = true;
  cell.append(head, body, note, cover);
  r.cell = cell;
  r.ui = { head, label, code, state, tools, body, note, cover, phase: null };
}

// 대기 칸: QR · 학생 수와 이름 · 맵 고르기 · [시작] [크게 보기] [방 닫기]
function buildLobby(r) {
  const { body, tools } = r.ui;
  body.replaceChildren();
  tools.replaceChildren();
  body.className = 'tw-body tw-lobby';
  const qrBox = el('div', 'tw-qr');
  const qr = el('canvas');
  qrBox.append(qr);
  const side = el('div', 'tw-side');
  const count = el('p', 'tw-pcount');
  const names = el('p', 'tw-names');
  const mapSel = el('select', 'tw-map');
  mapSel.setAttribute('aria-label', '맵 고르기');
  for (const m of MAPS) mapSel.add(new Option(m.name, m.id));
  mapSel.addEventListener('change', () => {
    if (!sendTo(r, { t: 'settings', map: mapSel.value })) toast('이 방은 지금 연결이 없어요.');
  });
  const mapLabel = el('label', 'tw-maplabel', '맵 ');
  mapLabel.append(mapSel);
  // 모드 · 끝나면 자동 시작 · 맵 무작위 · 지난 판 술래 빼기 (이 방에만 보낸다)
  const set = (msg) => {
    if (!sendTo(r, { t: 'settings', ...msg })) toast('이 방은 지금 연결이 없어요.');
  };
  const modeSel = el('select', 'tw-map');
  modeSel.setAttribute('aria-label', '모드 고르기');
  for (const m of MODES) modeSel.add(new Option(m.name, m.id));
  modeSel.addEventListener('change', () => set({ mode: modeSel.value }));
  const modeLabel = el('label', 'tw-maplabel', '모드 ');
  modeLabel.append(modeSel);
  const autoSel = el('select', 'tw-map');
  autoSel.setAttribute('aria-label', '끝나면 자동 시작');
  for (const n of AUTO_NEXT) autoSel.add(new Option(n ? `${n}초 뒤` : '끄기', String(n)));
  autoSel.addEventListener('change', () => set({ autoNext: Number(autoSel.value) }));
  const autoLabel = el('label', 'tw-maplabel', '끝나면 자동 시작 ');
  autoLabel.append(autoSel);
  const check = (text, key) => {
    const box = el('input');
    box.type = 'checkbox';
    box.addEventListener('change', () => set({ [key]: box.checked }));
    const label = el('label', 'tw-check');
    const span = el('span', '', text);
    label.append(box, span);
    return { box, label, span };
  };
  // 문제 고르기: 체크한 세트 돌려쓰기 또는 내 문제 목록의 세트 하나 (이 방에만)
  const qSel = el('select', 'tw-map');
  qSel.setAttribute('aria-label', '이 방 문제 고르기');
  qSel.addEventListener('focus', () => fillQSel(qSel, r));
  qSel.addEventListener('change', () => {
    const v = qSel.value;
    qSel.value = '';
    if (!v) return;
    let ok;
    if (v === 'rot-seq' || v === 'rot-random') ok = sendQuestions(r, { rotate: v.slice(4) });
    else {
      const it = loadLib().items.find((x) => x.id === v);
      if (it) ok = sendQuestions(r, { set: { title: it.title, questions: it.questions } });
      else if (v === 'draft') ok = sendQuestions(r, { set: qset });
    }
    toast(ok ? `방 ${r.n}의 문제를 바꿨어요.` : '이 방은 지금 연결이 없어요.');
  });
  const qLabel = el('label', 'tw-maplabel', '문제 ');
  qLabel.append(qSel);
  const qNow = el('p', 'tw-qnow');
  const autoMap = check('자동 시작할 때 맵 무작위', 'autoMap');
  const noRepeat = check('지난 판 잠귀신은 빼고 뽑기', 'noRepeat');
  const start = btn('primary', '시작', () => {
    r.msg = '';
    sendTo(r, { t: 'start' });
  });
  const why = el('p', 'tw-why');
  const auto = el('p', 'tw-auto');
  const row = el('div', 'tw-btns');
  row.append(start, btn('', '크게 보기', () => openBig(r)), btn('danger', '방 닫기', () => closeRoom(r)));
  side.append(count, names, row, why, auto, qNow, qLabel, modeLabel, mapLabel, autoLabel, autoMap.label, noRepeat.label);
  body.append(qrBox, side);
  fillQSel(qSel, r);
  Object.assign(r.ui, { qr, qrBox, count, names, mapSel, modeSel, autoSel, autoMap, noRepeat, start, why, auto, qSel, qNow, qrCode: '' });
}
// 문제 고르기 목록 (누를 때마다 내 문제 목록을 다시 읽는다)
function fillQSel(sel, r) {
  const items = loadLib().items;
  const n = checkedSets().length;
  sel.replaceChildren(new Option('바꾸기…', ''));
  if (n >= 2) {
    sel.add(new Option(`체크한 ${n}세트 돌려쓰기 (순서대로)`, 'rot-seq'));
    sel.add(new Option(`체크한 ${n}세트 돌려쓰기 (무작위)`, 'rot-random'));
  }
  for (const it of items) sel.add(new Option(`${it.title} (${it.questions.length}문제)`, it.id));
  sel.add(new Option(`처음 문제: ${qset.title}`, 'draft'));
  sel.value = '';
  sel.disabled = r.status !== 'live';
}
// 이름 앞 작은 점 (초록 = 게임 화면 보는 중, 빨강 = 다른 화면). 끊긴 학생은 '(끊김)'
function namesWithDots(box, r, players) {
  box.replaceChildren();
  players.forEach((p, i) => {
    if (i) box.append(' · ');
    if (p.connected) {
      const a = r.away && r.away.get(p.id);
      const dot = el('span', 'away-dot' + (a && a.away ? ' is-away' : ''));
      dot.title = a && a.away ? '다른 화면' : '게임 화면 보는 중';
      box.append(dot, p.name);
    } else box.append(`${p.name}(끊김)`);
  });
}
// 이 방에 지금 들어 있는 문제 세트 제목과 N/M
function qNowText(room) {
  const ql = room.qlist;
  const title = room.qset ? room.qset.title : '아직 없음';
  if (!ql) return `문제: ${title}`;
  const how = ql.order === 'random' ? '무작위' : '순서대로';
  return ql.index < 0 ? `문제: ${title} · 다음 판부터 목록 ${ql.count}세트 (${how})` : `문제: ${title} · ${ql.index + 1}/${ql.count} (${how})`;
}

// 게임 중 칸: 작은 지도(캐시한 그림 + 점) · 숫자 줄 · 판 끝 결과 줄
function buildGame(r) {
  const { body, tools } = r.ui;
  body.replaceChildren();
  // 다음 판 설정: 칸 위에 겹치는 작은 판 (nextset.js)
  const panel = buildNextPanel({ send: (msg) => sendTo(r, msg) || toast('이 방은 지금 연결이 없어요.'), toast, getRoom: () => r.room });
  const nextBox = el('div', 'tw-nextbox');
  nextBox.hidden = true;
  const nextHead = el('div', 'tw-nexthead');
  nextHead.append(el('b', '', `방 ${r.n} 다음 판 설정`), el('span', 'grow'), btn('primary', '닫기', () => (nextBox.hidden = true)));
  nextBox.append(nextHead, panel.el);
  const nextBtn = btn('', '다음 판 설정', () => {
    nextBox.hidden = !nextBox.hidden;
    panel.update();
  });
  tools.replaceChildren(nextBtn, btn('', '크게 보기', () => openBig(r)));
  body.className = 'tw-body tw-game';
  const mapBox = el('div', 'tw-mapbox');
  const cv = el('canvas', 'tw-mapcv');
  cv.title = '누르면 이 방을 크게 봐요';
  cv.addEventListener('click', () => openBig(r));
  const hid = el('span', 'tw-hidden', '위치 숨김');
  const over = el('div', 'tw-over');
  over.hidden = true;
  const overText = el('b', 'tw-over-text');
  const overAuto = el('span', 'tw-over-auto');
  over.append(overText, overAuto);
  mapBox.append(cv, hid, over);
  const nums = el('p', 'tw-nums');
  const dawn = el('span', 'tw-dawn');
  const time = el('span', 'tw-time');
  const who = el('span', 'tw-who');
  nums.append(dawn, time, who);
  const awayLine = el('p', 'tw-awayline');
  const nextSum = el('p', 'tw-nextsum');
  body.append(mapBox, nums, awayLine, nextSum, nextBox);
  Object.assign(r.ui, { cv, hid, over, overText, overAuto, dawn, time, who, awayLine, nextSum, nextBox, panel });
}

const STATUS_TEXT = { creating: '만드는 중…', retry: '다시 연결 중…', big: '크게 보는 중', gone: '방이 닫혔어요' };
// 방 목록을 이 탭에 적어 둔다 (새로 고친 뒤 되살리기용). 방이 닫힌 칸은 빼고 적는다.
let savedList = '';
function saveList() {
  const list = rooms.filter((x) => x.code && x.token && x.status !== 'gone').map(({ n, code, token }) => ({ n, code, token }));
  const text = JSON.stringify(list);
  if (text === savedList) return;
  savedList = text;
  try {
    if (list.length) sessionStorage.setItem(LIST_KEY, text);
    else sessionStorage.removeItem(LIST_KEY);
  } catch {
    /* 저장이 막힌 브라우저에서는 되살리기만 안 된다 */
  }
}
function restoreRooms() {
  let list = [];
  try {
    list = JSON.parse(sessionStorage.getItem(LIST_KEY)) || [];
  } catch {
    list = [];
  }
  if (!Array.isArray(list)) return;
  for (const it of list.slice(0, MAX_ROOMS)) {
    if (!it || typeof it.code !== 'string' || typeof it.token !== 'string' || rooms.some((x) => x.code === it.code)) continue;
    const n = Number.isInteger(it.n) && !rooms.some((x) => x.n === it.n) ? it.n : freeNumber();
    const r = { n, code: it.code, token: it.token, ws: null, status: 'retry', room: null, roomAt: 0, pos: new Map(), msg: '', cell: null, ui: null, retry: 0, retryTimer: 0, closing: false };
    rooms.push(r);
    buildCell(r);
    render(r);
    reconnect(r);
  }
  rooms.sort((a, b) => a.n - b.n);
  layout();
}

function render(r) {
  saveList();
  if (!r.ui) return;
  const ui = r.ui;
  const room = r.room;
  ui.code.textContent = r.code || '····';
  // 덮개: 다시 연결 중 · 크게 보는 중 · 방이 닫힘
  const cover = r.status === 'retry' || r.status === 'big' || r.status === 'gone';
  ui.cover.hidden = !cover;
  r.cell.classList.toggle('is-off', cover);
  if (cover) {
    ui.cover.replaceChildren(el('b', '', r.status === 'big' ? '크게 보는 중이에요' : STATUS_TEXT[r.status]));
    if (r.status === 'gone') {
      ui.cover.append(el('span', 'hint', '방 번호가 서버에서 사라졌어요.'), btn('', '칸 지우기', () => dropRoom(r)));
    }
    if (r.status === 'big') ui.cover.append(el('span', 'hint', '[관제탑으로 돌아가기]를 누르면 여기로 돌아와요.'));
  }
  if (!room) {
    ui.state.textContent = STATUS_TEXT[r.status] || '';
    refreshTop();
    return;
  }
  const phase = room.phase === 'game' ? 'game' : 'lobby';
  if (ui.phase !== phase) {
    ui.phase = phase;
    r.cell.dataset.phase = phase;
    if (phase === 'game') buildGame(r);
    else buildLobby(r);
  }
  ui.state.textContent = cover ? STATUS_TEXT[r.status] : phase === 'game' ? (room.over ? '판 끝' : '게임 중') : '대기 중';
  ui.note.textContent = r.msg;
  ui.note.hidden = !r.msg;
  if (phase === 'lobby') renderLobby(r);
  else renderGame(r);
  refreshTop();
}

// 시작할 수 없는 이유 (없으면 '')
function startBlock(r) {
  const room = r.room;
  if (r.status !== 'live') return r.status === 'big' ? '크게 보는 중이에요.' : '연결이 없어요.';
  if (!room || room.phase !== 'lobby') return '대기 중인 방이 아니에요.';
  if (!room.qset) return '문제가 아직 올라가지 않았어요.';
  if (room.players.length < LIMITS.minPlayers) return `학생이 ${LIMITS.minPlayers}명 이상 있어야 시작할 수 있어요. (지금 ${room.players.length}명)`;
  return '';
}

function renderLobby(r) {
  const ui = r.ui;
  const room = r.room;
  if (ui.qrCode !== room.code) {
    ui.qrCode = room.code;
    ui.qrBox.hidden = !drawQr(ui.qr, inviteUrl(room.code).href, { scale: 6 });
  }
  ui.count.textContent = `학생 ${room.players.length}/${LIMITS.maxPlayers}명`;
  if (room.players.length) namesWithDots(ui.names, r, room.players);
  else ui.names.textContent = 'QR코드를 찍거나 방 번호를 넣으면 들어와요';
  ui.qNow.textContent = qNowText(room);
  if (document.activeElement !== ui.qSel) ui.qSel.disabled = r.status !== 'live';
  const st = room.settings;
  const off = r.status !== 'live';
  if (document.activeElement !== ui.mapSel) ui.mapSel.value = st.map;
  if (document.activeElement !== ui.modeSel) ui.modeSel.value = st.mode;
  if (document.activeElement !== ui.autoSel) ui.autoSel.value = String(st.autoNext || 0);
  ui.autoMap.box.checked = !!st.autoMap && !!st.autoNext;
  ui.noRepeat.box.checked = !!st.noRepeat;
  ui.noRepeat.span.textContent = `지난 판 ${modeInfo(st.mode).chaser}은 빼고 뽑기`;
  ui.autoMap.label.title = st.autoNext ? '' : '끝나면 자동 시작을 켜야 쓸 수 있어요';
  for (const c of [ui.mapSel, ui.modeSel, ui.autoSel, ui.noRepeat.box]) c.disabled = off;
  ui.autoMap.box.disabled = off || !st.autoNext;
  const why = startBlock(r);
  ui.start.disabled = !!why;
  ui.why.textContent = why;
  ui.why.hidden = !why;
  refreshClock(r);
}

// 숫자 줄과 남은 시간 (1초에 10번 다시 쓴다)
function refreshClock(r) {
  const ui = r.ui;
  const room = r.room;
  if (!room || !ui) return;
  const gone = Date.now() - r.roomAt;
  const autoMs = room.autoLeft ? Math.max(0, room.autoLeft - gone) : 0;
  if (ui.phase === 'lobby') {
    const t = autoMs > 0 && r.status === 'live' ? `${Math.ceil(autoMs / 1000)}초 뒤 시작` : '';
    if (ui.auto.textContent !== t) ui.auto.textContent = t;
    ui.auto.hidden = !t;
    return;
  }
  const t = room.over ? '시간 끝' : `남은 시간 ${mmss((room.timeLeft || 0) - (r.status === 'live' ? gone : 0))}`;
  if (ui.time.textContent !== t) ui.time.textContent = t;
  if (room.over) {
    const a = autoMs > 0 ? `${Math.ceil(autoMs / 1000)}초 뒤 다음 판 자동 시작` : '다음 판은 [크게 보기]에서 시작해요';
    if (ui.overAuto.textContent !== a) ui.overAuto.textContent = a;
  }
}

const OVER_TEXT = {
  'sleep-tag': {
    students: '학생 팀 승리! (아침이 밝았어요)',
    chasers: { time_up: '잠귀신 승리 (시간이 끝났어요)', all_asleep: '잠귀신 승리 (모두 꿈에 빠졌어요)', '': '잠귀신 승리' },
  },
  mafia: {
    students: { all_found: '학생 팀 승리! (꿈도둑을 모두 찾았어요)', restored: '학생 팀 승리! (아침이 밝았어요)', '': '학생 팀 승리' },
    chasers: { outnumbered: '꿈도둑 승리 (학생이 너무 적어요)', time_up: '꿈도둑 승리 (시간이 끝났어요)', '': '꿈도둑 승리' },
  },
};
function overText(room) {
  const t = OVER_TEXT[room.settings.mode === 'mafia' ? 'mafia' : 'sleep-tag'][room.over.winner === 'students' ? 'students' : 'chasers'];
  return typeof t === 'string' ? t : t[room.over.reason] || t[''];
}

function renderGame(r) {
  const ui = r.ui;
  const room = r.room;
  const mafia = room.settings.mode === 'mafia';
  const goal = room.progress ? room.progress.goal : 1;
  const pct = room.progress ? Math.min(100, Math.round((room.progress.solved / Math.max(1, goal)) * 100)) : 0;
  ui.dawn.textContent = `새벽빛 ${pct}%`;
  let students = 0;
  let chasers = 0;
  let asleep = 0;
  for (const p of room.players) {
    if (p.role === 'chaser') chasers++;
    else students++;
    if (p.frozen || p.ghost) asleep++;
  }
  ui.who.textContent = `학생 ${students} · ${mafia ? '꿈도둑' : '잠귀신'} ${chasers} · 꿈에 빠짐 ${asleep}`;
  ui.over.hidden = !room.over;
  if (room.over) ui.overText.textContent = overText(room);
  // 딴짓 표시: 다른 화면을 보는 학생 수와 이름 (최대 5명)
  const away = room.players.filter((p) => p.connected && r.away && r.away.get(p.id) && r.away.get(p.id).away);
  ui.awayLine.replaceChildren();
  if (away.length) {
    const names = away.slice(0, 5).map((p) => p.name).join(' · ') + (away.length > 5 ? ` 외 ${away.length - 5}명` : '');
    ui.awayLine.append(el('span', 'away-dot is-away'), `다른 화면 ${away.length}명: ${names}`);
  }
  ui.awayLine.hidden = !away.length;
  const nl = [nextLine(room), room.qlist ? qNowText(room) : ''].filter(Boolean).join(' / ');
  ui.nextSum.textContent = nl;
  ui.nextSum.hidden = !nl;
  if (!ui.nextBox.hidden) ui.panel.update();
  ui.hid.hidden = showDots;
  refreshClock(r);
  ensureMap(room.settings.map);
}

// ───────────── 작은 지도 (맵마다 한 번만 그리고, 같은 맵·같은 크기는 그림을 함께 쓴다) ─────────────
const mapData = new Map(); // 맵 id → { data } 또는 Promise
const bigImage = new Map(); // 'map|mode' → renderMap 결과 (원래 크기)
const overviews = new Map(); // 'map|mode|w×h' → 칸 크기에 맞춘 그림
function ensureMap(id) {
  if (mapData.has(id)) return;
  mapData.set(id, null);
  fetch(pageUrl(`./maps/${id}.json`))
    .then((res) => res.json())
    .then((data) => mapData.set(id, { data, grid: buildGrid(data) }))
    .catch((err) => {
      console.warn('맵을 읽지 못했어요', id, err);
      mapData.delete(id);
    });
}
function overviewOf(id, mode, w, h) {
  const md = mapData.get(id);
  if (!md) return null;
  const key = `${id}|${mode}`;
  if (!bigImage.has(key)) bigImage.set(key, renderMap(md.data, md.grid, { mode }));
  const okey = `${key}|${w}x${h}`;
  if (!overviews.has(okey)) {
    if (overviews.size > 40) overviews.clear(); // 창 크기를 여러 번 바꾸면 쌓이지 않게
    overviews.set(okey, renderOverview(md.data, bigImage.get(key), w, h));
  }
  return { img: overviews.get(okey), data: md.data };
}
// renderOverview 와 같은 칸 나누기 (점 위치를 맞추려고 같은 값으로 계산한다)
function panelsOf(data, w, h) {
  const top = data.floors && data.floors.length ? Math.max(14, Math.round(h * 0.07)) : 0;
  return floorPanels(data, w, h, { gap: Math.round(w * 0.025), pad: Math.round(w * 0.02), top });
}
const panelCache = new Map();

function drawGame(r) {
  const ui = r.ui;
  const room = r.room;
  const cv = ui.cv;
  const w = Math.max(1, Math.round(cv.clientWidth));
  const h = Math.max(1, Math.round(cv.clientHeight));
  if (cv.width !== w || cv.height !== h) {
    cv.width = w;
    cv.height = h;
  }
  const c = cv.getContext('2d');
  const id = room.settings.map;
  const mode = room.settings.mode;
  const ov = overviewOf(id, mode, w, h);
  if (!ov) {
    c.fillStyle = '#1b1638';
    c.fillRect(0, 0, w, h);
    return;
  }
  c.drawImage(ov.img, 0, 0);
  if (!showDots || r.status !== 'live') return;
  const pkey = `${id}|${w}x${h}`;
  if (!panelCache.has(pkey)) {
    if (panelCache.size > 40) panelCache.clear();
    panelCache.set(pkey, panelsOf(ov.data, w, h));
  }
  const panels = panelCache.get(pkey);
  const rad = Math.max(4, Math.min(9, Math.min(w, h) * 0.018));
  // 학생 먼저, 잠귀신·꿈도둑은 위에
  const list = [...room.players].sort((a, b) => (a.role === 'chaser') - (b.role === 'chaser'));
  for (const p of list) {
    const pos = r.pos.get(p.id);
    if (!pos) continue;
    const [x, y] = pos;
    const pn = panels.find((q) => x >= q.src[0] && x < q.src[0] + q.src[2] && y >= q.src[1] && y < q.src[1] + q.src[3]);
    if (!pn) continue;
    const sx = pn.x + (x - pn.src[0]) * pn.k;
    const sy = pn.y + (y - pn.src[1]) * pn.k;
    const asleep = p.frozen || p.ghost;
    c.globalAlpha = asleep ? 0.4 : 1;
    c.beginPath();
    c.arc(sx, sy, rad, 0, Math.PI * 2);
    c.fillStyle = (COLORS[p.color] || COLORS[0]).hex;
    c.fill();
    if (p.role === 'chaser') {
      c.lineWidth = Math.max(3, rad * 0.55);
      c.strokeStyle = mode === 'mafia' ? '#9b6bf2' : '#ff3b5c';
      c.stroke();
      c.lineWidth = 1.5;
      c.strokeStyle = '#fff';
      c.beginPath();
      c.arc(sx, sy, rad + c.lineWidth + 2, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.lineWidth = 2;
      c.strokeStyle = '#2a2140';
      c.stroke();
    }
    c.globalAlpha = 1;
  }
}

// 1초에 10번: 게임 칸 그리기 + 남은 시간 줄이기
setInterval(() => {
  for (const r of rooms) {
    if (!r.room || !r.ui || !r.ui.phase) continue;
    refreshClock(r);
    if (r.ui.phase === 'game') drawGame(r);
  }
}, 100);

// ───────────── 위쪽 막대 ─────────────
$('tw-add').addEventListener('click', addRoom);
$('tw-pw').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addRoom();
});
$('tw-dots').addEventListener('click', () => {
  showDots = !showDots;
  $('tw-dots').setAttribute('aria-pressed', String(showDots));
  $('tw-dots').textContent = showDots ? '모든 방 위치 표시 중 (끄기)' : '모든 방 위치 표시';
  for (const r of rooms) if (r.ui && r.ui.phase === 'game') r.ui.hid.hidden = showDots;
});
$('tw-startall').addEventListener('click', () => {
  let started = 0;
  for (const r of rooms) {
    if (!r.room || r.room.phase !== 'lobby') continue;
    const why = startBlock(r);
    if (why) r.msg = '못 시작했어요: ' + why;
    else {
      r.msg = '';
      sendTo(r, { t: 'start' });
      started++;
    }
    render(r);
  }
  toast(started ? `방 ${started}개를 시작했어요.` : '시작할 수 있는 방이 없어요. 칸의 이유를 확인해 주세요.');
});

function closeRoom(r) {
  if (!confirm(`방 ${r.n} (${r.code})을 닫을까요?\n들어와 있는 학생들도 모두 나가게 돼요.`)) return;
  if (!sendTo(r, { t: 'close' })) return dropRoom(r);
  r.closing = true; // 서버가 'closed' 를 보내면 칸을 지운다
  setTimeout(() => rooms.includes(r) && dropRoom(r), 3000);
}

// ───────────── 크게 보기 ─────────────
function openBig(r) {
  if (bigRoom) return;
  if (r.status !== 'live' || !r.code || !r.token) return toast('이 방은 지금 크게 볼 수 없어요.');
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code: r.code, token: r.token, role: 'teacher' }));
  } catch {
    return toast('이 브라우저에서는 크게 보기를 쓸 수 없어요.');
  }
  bigRoom = r;
  r.status = 'big'; // 선생님 페이지가 이어받으면 이 연결은 4000 으로 닫힌다 (다시 연결하지 않음)
  render(r);
  $('tw-big-title').textContent = `방 ${r.n} · ${r.code} 크게 보는 중`;
  const frame = el('iframe');
  frame.title = `방 ${r.n} 선생님 화면`;
  frame.src = pageUrl('./teacher/').href;
  // 선생님 페이지가 방을 이어받기 전에는 첫 화면이 잠깐 보이므로, 대기방·게임 화면이 뜰 때까지 가려 둔다
  const wait = el('div', 'tw-big-wait', '방을 여는 중…');
  frame.style.visibility = 'hidden';
  $('tw-big-frame').replaceChildren(frame, wait);
  const opened = Date.now();
  const reveal = () => {
    if (bigRoom !== r || !frame.isConnected) return;
    let ready = false;
    try {
      const d = frame.contentDocument;
      ready = !!d && ['view-teacher', 'view-game'].some((id) => d.getElementById(id) && !d.getElementById(id).hidden);
    } catch {
      ready = true; // 읽을 수 없으면 그냥 보여 준다
    }
    if (ready || Date.now() - opened > 8000) {
      frame.style.visibility = '';
      wait.remove();
    } else setTimeout(reveal, 60);
  };
  setTimeout(reveal, 60);
  $('tw-big').hidden = false;
  document.body.classList.add('big-open');
}
function closeBig() {
  const r = bigRoom;
  if (!r) return;
  const frame = $('tw-big-frame').querySelector('iframe');
  if (frame) {
    try {
      frame.src = 'about:blank'; // 선생님 페이지의 연결·다시 연결 타이머를 멈춘다
    } catch {
      /* 무시 */
    }
    frame.remove();
  }
  $('tw-big').hidden = true;
  document.body.classList.remove('big-open');
  bigRoom = null;
  try {
    sessionStorage.removeItem(SESSION_KEY); // 이 탭에서 선생님 페이지를 새로 열 때 엉뚱한 방을 이어받지 않게
  } catch {
    /* 무시 */
  }
  if (!rooms.includes(r)) return;
  if (r.ws && r.ws.readyState <= WebSocket.OPEN) {
    // 선생님 페이지가 이어받지 않았다 (관제탑 연결이 아직 살아 있음)
    r.status = 'live';
    return render(r);
  }
  r.status = 'retry';
  r.retry = 0;
  render(r);
  reconnect(r);
}
$('tw-big-back').addEventListener('click', closeBig);

// 방이 하나라도 있으면 탭을 닫거나 새로 고칠 때 확인 창
window.addEventListener('beforeunload', (e) => {
  if (!rooms.length) return;
  e.preventDefault();
  e.returnValue = '';
});

restoreRooms();
refreshTop();
