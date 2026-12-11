// 다음 판 설정 · 판마다 문제 바꾸기 (10 명세 A·B). 선생님 페이지(app.js)와 관제탑(tower.js)이 함께 쓴다.
//  - 게임 중 바꾼 모드·맵 등은 서버가 room.next 에 두었다가 대기방으로 돌아갈 때 적용한다.
//  - 끝나면 자동 시작·맵 무작위·지난 판 술래 빼기는 서버가 바로 적용한다.
//  - 판마다 문제 바꾸기: 끄기 = qlistOff, 켜기 = (방에 목록이 있으면) qlistReset keep:true, (없으면) 내 문제 목록의 체크한 세트를 보낸다.
import { MODES, MAPS, AUTO_NEXT, Q_ROTATE } from './shared/config.js';
import { checkedSets } from './qlib.js';

const modeName = (id) => (MODES.find((m) => m.id === id) || MODES[0]).name;
const chaserName = (id) => (MODES.find((m) => m.id === id) || MODES[0]).chaser;
const mapName = (id) => (MAPS.find((m) => m.id === id) || { name: id }).name;
export const ROTATE_NAMES = { off: '끄기', seq: '순서대로', random: '무작위' };

// "다음 판부터: 꿈도둑을 찾아라 · 달빛 대도서관" (다음 판 설정이 없으면 '')
export function nextLine(room) {
  const n = room && room.next;
  if (!n) return '';
  const mode = n.mode || room.settings.mode;
  const parts = [];
  if (n.mode) parts.push(modeName(n.mode));
  if (n.map) parts.push(n.map === room.settings.map ? `${mapName(n.map)} 그대로` : mapName(n.map));
  if (n.chasers !== undefined) parts.push(`${chaserName(mode)} ${n.chasers === 'auto' ? '자동' : n.chasers + '명'}`);
  if (n.missions !== undefined) parts.push(`랜턴 ${n.missions}개`);
  if (n.minutes !== undefined) parts.push(`${n.minutes}분`);
  if (n.meetings !== undefined) parts.push(`회의 종 ${n.meetings ? n.meetings + '번' : '없음'}`);
  if (n.reveal !== undefined) parts.push(`정체 공개 ${n.reveal ? '켜기' : '끄기'}`);
  if (n.fogLoot !== undefined) parts.push(`잠 안개 ${n.fogLoot ? '켜기' : '끄기'}`);
  if (n.notebook !== undefined) parts.push(`퀴즈 수첩 ${n.notebook ? '켜기' : '끄기'}`);
  if (n.chaserSpeed !== undefined) parts.push('잠귀신 속도 바꿈');
  if (n.tagCooldown !== undefined) parts.push(n.tagCooldown ? `다시 재우기 ${n.tagCooldown}초` : '다시 재우기 기본');
  return parts.length ? `다음 판부터: ${parts.join(' · ')}` : '';
}

// "문제: 3/4 세트 · 세계의 인구 분포 (판마다 순서대로 바뀜)" (목록이 없으면 '')
export function qlistLine(room) {
  const ql = room && room.qlist;
  if (!ql) return '';
  const how = ql.order === 'random' ? '무작위로' : '순서대로';
  if (ql.index < 0) return `문제: 목록 ${ql.count}세트 · 다음 판부터 판마다 ${how} 바뀜`;
  const title = room.qset ? room.qset.title : ql.titles[ql.index] || '';
  return `문제: ${ql.index + 1}/${ql.count} 세트 · ${title} (판마다 ${how} 바뀜)`;
}

// 방에 목록을 보낸다: 새로 시작 → 세트 하나씩 (256KB 한도를 넘지 않게)
export function sendQlist(send, order, sets) {
  send({ t: 'qlistReset', order: order === 'random' ? 'random' : 'seq' });
  for (const set of sets) send({ t: 'qlistAdd', set });
}
// 첫 판 세트: 순서대로면 목록 첫 세트, 무작위면 무작위 (무작위로 고른 세트를 맨 앞으로)
export function firstFirst(order, sets) {
  if (order !== 'random' || sets.length < 2) return sets;
  const i = Math.floor(Math.random() * sets.length);
  return [sets[i], ...sets.slice(0, i), ...sets.slice(i + 1)];
}
// 판마다 문제 바꾸기를 켤 수 있나: 방에 목록이 있거나, 내 문제 목록에 체크한 세트가 2개 이상
export const canRotate = (room) => !!(room && room.qlist) || checkedSets().length >= 2;
// 판마다 문제 바꾸기 고르기 → 서버로. 알림 글을 돌려준다.
export function applyRotate(room, send, order) {
  if (order === 'off') {
    if (room.qlist) send({ t: 'qlistOff' });
    return '판마다 문제 바꾸기를 껐어요. 지금 문제는 그대로예요.';
  }
  if (room.qlist) {
    send({ t: 'qlistReset', order, keep: true });
    return `판마다 문제를 ${ROTATE_NAMES[order]} 바꿔요.`;
  }
  const sets = checkedSets();
  if (sets.length < 2) return '내 문제 목록에서 세트를 2개 이상 체크해 주세요.';
  sendQlist(send, order, firstFirst(order, sets));
  return `체크한 ${sets.length}세트를 보냈어요. ${room.phase === 'lobby' ? '' : '다음 판부터 '}판마다 ${ROTATE_NAMES[order]} 바뀌어요.`;
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
function selectOf(label, items) {
  const wrap = el('label', 'nx-field', label + ' ');
  const sel = el('select');
  for (const [id, name] of items) sel.add(new Option(name, id));
  wrap.append(sel);
  return { wrap, sel };
}
function checkOf(text) {
  const label = el('label', 'check-row nx-check');
  const box = el('input');
  box.type = 'checkbox';
  const span = el('span', '', text);
  label.append(box, span);
  return { label, box, span };
}

/**
 * 다음 판 설정 판 (선생님 페이지 dialog · 관제탑 칸 위에 겹치는 판).
 * opts: { send(msg), getRoom(), toast(msg) }  → { el, update() }
 */
export function buildNextPanel(opts) {
  const root = el('div', 'nx-panel');
  const note = el('p', 'nx-note', '지금 판에는 영향이 없고, 다음 판부터 적용돼요.');
  const mode = selectOf('놀이 방법', MODES.map((m) => [m.id, m.name]));
  const map = selectOf('맵', MAPS.map((m) => [m.id, m.name]));
  const auto = selectOf('끝나면 자동 시작', AUTO_NEXT.map((n) => [String(n), n ? `${n}초 뒤` : '끄기']));
  const autoMap = checkOf('자동 시작할 때 맵 무작위로 바꾸기');
  const noRepeat = checkOf('지난 판 잠귀신은 이번 판에 뽑지 않기');
  const rotate = selectOf('판마다 문제 바꾸기', Q_ROTATE.map((id) => [id, ROTATE_NAMES[id]]));
  const rotateHint = el('p', 'hint nx-rhint');
  const sum = el('p', 'nx-sum');
  const qline = el('p', 'nx-sum nx-q');
  const clear = el('button', 'btn small', '되돌리기');
  clear.type = 'button';
  const foot = el('div', 'nx-foot');
  foot.append(sum, clear);
  root.append(note, mode.wrap, map.wrap, auto.wrap, autoMap.label, noRepeat.label, rotate.wrap, rotateHint, qline, foot);

  const set = (msg) => opts.send({ t: 'settings', ...msg });
  mode.sel.addEventListener('change', () => set({ mode: mode.sel.value }));
  map.sel.addEventListener('change', () => set({ map: map.sel.value }));
  auto.sel.addEventListener('change', () => set({ autoNext: Number(auto.sel.value) }));
  autoMap.box.addEventListener('change', () => set({ autoMap: autoMap.box.checked }));
  noRepeat.box.addEventListener('change', () => set({ noRepeat: noRepeat.box.checked }));
  rotate.sel.addEventListener('change', () => {
    const room = opts.getRoom();
    if (!room) return;
    const msg = applyRotate(room, opts.send, rotate.sel.value);
    if (opts.toast) opts.toast(msg);
  });
  clear.addEventListener('click', () => opts.send({ t: 'clearNext' }));

  function update() {
    const room = opts.getRoom();
    if (!room) return;
    const st = room.settings;
    const n = room.next || {};
    const keep = (sel, v) => {
      if (document.activeElement !== sel) sel.value = v;
    };
    keep(mode.sel, n.mode || st.mode);
    keep(map.sel, n.map || st.map);
    keep(auto.sel, String(st.autoNext || 0));
    autoMap.box.checked = !!st.autoMap && !!st.autoNext;
    autoMap.box.disabled = !st.autoNext;
    noRepeat.box.checked = !!st.noRepeat;
    noRepeat.span.textContent = `지난 판 ${chaserName(n.mode || st.mode)}은 이번 판에 뽑지 않기`;
    const can = canRotate(room);
    keep(rotate.sel, room.qlist ? room.qlist.order : 'off');
    rotate.sel.disabled = !can;
    rotateHint.textContent = can ? '' : '내 문제 목록(선생님 첫 화면)에서 세트를 2개 이상 체크하면 켤 수 있어요.';
    rotateHint.hidden = can;
    const line = nextLine(room);
    sum.textContent = line || '정해 둔 다음 판 설정이 없어요. (지금 판과 같게 시작해요)';
    clear.disabled = !room.next;
    qline.textContent = qlistLine(room);
    qline.hidden = !room.qlist;
  }
  return { el: root, update };
}
