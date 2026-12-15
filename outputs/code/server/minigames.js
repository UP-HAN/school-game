// 대기방 미니 게임 (14 명세): 연습 모드 · 랜턴 대전(2~3인).
// 대기방(phase = lobby)에서만 열린다. 결과는 본 게임 점수·학습 기록(room.records)·본 게임 문제 기록(p.seen·p.missed·p.streak)에 넣지 않는다.
// 정답 판정은 본 게임과 같은 isCorrect 를 쓰고, 정답 글자는 결과를 알릴 때만 보낸다.
//
// 학생 → 서버
//   { t:'pracNext' }              연습 문제 받기 (열려 있으면 같은 문제를 다시 보낸다)
//   { t:'pracAnswer', value }     연습 답 (4지선다: 보기 번호 / 주관식: 글자)
//   { t:'pracClose' }             연습 그만하기 (기록은 대기방에 있는 동안 남는다)
//   { t:'duelCreate', size:2|3 }  대전 만들기
//   { t:'duelJoin', id }          대전 참가
//   { t:'duelAnswer', value }     대전 답
//   { t:'duelAgain' }             결과 화면에서 [다시 하기]
//   { t:'duelLeave' }             기다리는 중 취소 · 대전 중 나가기 · 결과 화면 나가기
// 서버 → 학생
//   { t:'pracQ', kind, text, choices?, stats }
//   { t:'pracResult', ok, answer, stats }        stats = { n, ok, streak, best }
//   { t:'duels', list:[{ id, size, n, host, color, character }] }   참가할 수 있는(기다리는) 대전 목록
//   { t:'duel', ... }   내가 들어간 대전의 지금 모습 (duelView)
//   { t:'duelEnd', reason }  'cancelled' 만든 친구가 취소 · 'opponent_left' 상대가 나감 · 'game' 본 게임 시작 · 'left' 내가 나감
//                            · 'expired' 결과 화면이 오래(MINI.overKeepMs) 지나 정리됨
import crypto from 'node:crypto';
import { MINI } from '../shared/config.js';
import { isCorrect } from '../shared/questions.js';

/** deps: { send(ws,msg), fail(ws,code,msg), broadcast(room), shuffle(list) } */
export function createMini({ send, fail, broadcast, shuffle }) {
  const duelsOf = (room) => room.duels || (room.duels = new Map());
  const active = (d) => d.members.filter((id) => !d.left.has(id));
  const playerOf = (room, id) => room.players.get(id);

  // 대기방 학생 세션 + 1초에 너무 많은 메시지는 무시
  function session(ws) {
    const s = ws.session;
    if (!s || s.role !== 'player' || s.room.phase !== 'lobby') return null;
    const p = s.player;
    const now = Date.now();
    if (!p.miniWin || now - p.miniWin >= 1000) {
      p.miniWin = now;
      p.miniN = 0;
    }
    if (++p.miniN > MINI.perSec) return null;
    return s;
  }
  // 고른 답을 정답 비교용 글자로 (이상한 값이면 null). 본 게임 answer 처리와 같은 검사.
  function readAnswer(q, order, value) {
    if (q.kind === 'choice') {
      if (!Number.isInteger(value) || value < 0 || value >= order.length) return null;
      return order[value];
    }
    if (typeof value !== 'string' || !value.trim() || value.length > 100) return null;
    return value;
  }
  const qMessage = (q, order) => ({ kind: q.kind, text: q.q, ...(q.kind === 'choice' ? { choices: order } : null) });
  // 안 쓴 문제 번호 먼저, 다 쓰면 처음부터
  function pickFrom(set, used) {
    const all = set.questions.map((_, i) => i);
    let pool = all.filter((i) => !used.has(i));
    if (!pool.length) {
      used.clear();
      pool = all;
    }
    const qi = pool[crypto.randomInt(pool.length)];
    used.add(qi);
    return qi;
  }
  // 선생님 카드 꼬리표: 'practice' | 'duel' | null
  const status = (p) => (p.duelId ? 'duel' : p.prac && p.prac.open ? 'practice' : null);

  // ───────────── 연습 모드 ─────────────
  const pracStats = (pr) => ({ n: pr.n, ok: pr.ok, streak: pr.streak, best: pr.best });
  function pracNext(ws) {
    const s = session(ws);
    if (!s) return;
    const { room, player: p } = s;
    if (p.duelId) return fail(ws, 'in_duel', '대전 중에는 연습할 수 없어요.');
    if (!room.qset) return fail(ws, 'no_questions', '선생님이 문제를 올리면 할 수 있어요.');
    let pr = p.prac;
    if (!pr) pr = p.prac = { set: null, used: new Set(), cur: null, open: false, n: 0, ok: 0, streak: 0, best: 0 };
    if (pr.set !== room.qset) {
      // 선생님이 문제를 바꿨다: 안 본 문제 기록만 새로 (점수는 그대로)
      pr.set = room.qset;
      pr.used = new Set();
      pr.cur = null;
    }
    const wasOpen = pr.open;
    pr.open = true;
    if (!pr.cur || pr.cur.done) {
      const qi = pickFrom(pr.set, pr.used);
      const q = pr.set.questions[qi];
      pr.cur = { q, order: q.kind === 'choice' ? shuffle([q.a, ...q.wrong]) : null, done: false };
    }
    send(ws, { t: 'pracQ', ...qMessage(pr.cur.q, pr.cur.order), stats: pracStats(pr) });
    if (!wasOpen) broadcast(room);
  }
  function pracAnswer(ws, m) {
    const s = session(ws);
    if (!s) return;
    const pr = s.player.prac;
    if (!pr || !pr.open || !pr.cur || pr.cur.done) return;
    const value = readAnswer(pr.cur.q, pr.cur.order, m.value);
    if (value == null) return;
    const ok = isCorrect(pr.cur.q, value);
    pr.cur.done = true;
    pr.n += 1;
    if (ok) {
      pr.ok += 1;
      pr.streak += 1;
      pr.best = Math.max(pr.best, pr.streak);
    } else pr.streak = 0;
    send(ws, { t: 'pracResult', ok, answer: pr.cur.q.a, stats: pracStats(pr) });
  }
  function pracClose(ws) {
    const s = session(ws);
    if (!s || !s.player.prac || !s.player.prac.open) return;
    s.player.prac.open = false;
    broadcast(s.room);
  }

  // ───────────── 랜턴 대전 ─────────────
  function listMessage(room) {
    const list = [];
    for (const d of duelsOf(room).values()) {
      if (d.state !== 'wait') continue;
      const host = playerOf(room, d.host);
      if (!host) continue;
      list.push({ id: d.id, size: d.size, n: d.members.length, host: host.name, color: host.color, character: host.character });
    }
    return { t: 'duels', list };
  }
  // 대기방 학생 모두에게 대전 목록 (대전 안에 있는 학생에게도 보낸다: 화면이 쓰지 않으면 그만)
  function sendList(room, only = null) {
    if (room.phase !== 'lobby') return;
    const msg = listMessage(room);
    if (only) return send(only.ws, msg);
    for (const p of room.players.values()) send(p.ws, msg);
  }
  function duelView(room, d, viewerId) {
    const now = Date.now();
    const v = {
      t: 'duel',
      id: d.id,
      size: d.size,
      state: d.state, // 'wait' | 'count' | 'round' | 'reveal' | 'over'
      host: d.host,
      goal: MINI.lanterns,
      round: d.round,
      members: d.members.map((id) => {
        const p = playerOf(room, id);
        return {
          id,
          name: p ? p.name : '',
          color: p ? p.color : 0,
          character: p ? p.character : 'kid',
          lit: d.lit.get(id) || 0,
          left: d.left.has(id),
          again: d.again.has(id),
        };
      }),
    };
    if (d.state === 'count') v.startMs = Math.max(0, d.at - now);
    if (d.state === 'round') {
      v.q = qMessage(d.q, d.order);
      v.msLeft = Math.max(0, d.at - now);
      v.locked = d.locked.has(viewerId);
    }
    if (d.state === 'reveal') v.reveal = { answer: d.q.a, by: d.by };
    if (d.state === 'over') {
      v.winner = d.winner;
      v.againMs = Math.max(0, d.at - now);
      v.canAgain = active(d).length >= 2;
    }
    return v;
  }
  function sendDuel(room, d) {
    for (const id of active(d)) {
      const p = playerOf(room, id);
      if (p) send(p.ws, duelView(room, d, id));
    }
  }
  function setTimer(d, ms, fn) {
    clearTimeout(d.timer);
    d.timer = setTimeout(fn, ms);
    if (d.timer.unref) d.timer.unref();
  }
  // 대전을 없앤다. reason 이 있으면 남은 참가자에게 알린다.
  function dissolve(room, d, reason, skip = null) {
    clearTimeout(d.timer);
    duelsOf(room).delete(d.id);
    for (const id of d.members) {
      const p = playerOf(room, id);
      if (!p || p.duelId !== d.id) continue;
      p.duelId = null;
      if (reason && id !== skip && !d.left.has(id)) send(p.ws, { t: 'duelEnd', reason });
    }
  }
  function startCount(room, d) {
    d.state = 'count';
    d.at = Date.now() + MINI.countdownMs;
    setTimer(d, MINI.countdownMs, () => startRound(room, d));
  }
  function startRound(room, d) {
    if (!duelsOf(room).has(d.id)) return;
    const qi = pickFrom(d.set, d.used);
    d.q = d.set.questions[qi];
    d.order = d.q.kind === 'choice' ? shuffle([d.q.a, ...d.q.wrong]) : null; // 모두 같은 보기 순서
    d.locked = new Set();
    d.by = null;
    d.round += 1;
    d.state = 'round';
    d.at = Date.now() + MINI.roundMs;
    setTimer(d, MINI.roundMs, () => endRound(room, d, null));
    sendDuel(room, d);
  }
  function endRound(room, d, by) {
    if (!duelsOf(room).has(d.id) || d.state !== 'round') return;
    d.state = 'reveal';
    d.by = by;
    if (by) d.lit.set(by, (d.lit.get(by) || 0) + 1);
    setTimer(d, MINI.revealMs, () => afterReveal(room, d));
    sendDuel(room, d);
  }
  function afterReveal(room, d) {
    if (!duelsOf(room).has(d.id)) return;
    const winner = active(d).find((id) => (d.lit.get(id) || 0) >= MINI.lanterns);
    if (!winner) return startRound(room, d);
    d.state = 'over';
    d.winner = winner;
    d.again = new Set();
    d.at = Date.now() + MINI.resultMs;
    // 결과 화면에 오래 머물면 정리한다 (열린 대전 수 자리를 계속 차지하지 않게)
    setTimer(d, MINI.overKeepMs, () => duelsOf(room).has(d.id) && d.state === 'over' && (dissolve(room, d, 'expired'), sendList(room), broadcast(room)));
    sendDuel(room, d);
  }
  // 결과 화면에서 남은 사람이 모두 [다시 하기]를 눌렀으면 같은 사람들로 새 대전
  function tryAgain(room, d) {
    const left = active(d);
    if (d.state !== 'over' || left.length < 2 || !left.every((id) => d.again.has(id))) return false;
    d.members = left;
    d.size = left.length;
    if (!left.includes(d.host)) d.host = left[0]; // 만든 사람이 나갔으면 남은 첫 사람이 새 대전의 주인
    d.left = new Set();
    d.lit = new Map();
    d.again = new Set();
    d.used = new Set();
    d.set = room.qset || d.set;
    d.round = 0;
    d.winner = null;
    startCount(room, d);
    sendDuel(room, d);
    return true;
  }
  // 한 학생이 대전에서 빠진다 (스스로 나가기 · 연결 끊김 · 내보내기 · 방에서 나가기)
  function leaveDuel(room, p, why = 'left') {
    const d = p.duelId && duelsOf(room).get(p.duelId);
    p.duelId = null;
    if (!d) return;
    if (d.state === 'wait' || d.state === 'count') {
      if (p.id === d.host) {
        dissolve(room, d, 'cancelled', p.id);
      } else {
        d.members = d.members.filter((id) => id !== p.id);
        if (!d.members.length) {
          dissolve(room, d, null);
          if (why === 'left') send(p.ws, { t: 'duelEnd', reason: 'left' });
          sendList(room);
          return broadcast(room);
        }
        if (d.state === 'count') {
          clearTimeout(d.timer);
          d.state = 'wait';
        }
        sendDuel(room, d);
      }
    } else {
      d.left.add(p.id);
      d.again.delete(p.id);
      const left = active(d);
      if (d.state === 'over') {
        if (!left.length) dissolve(room, d, null);
        else if (!tryAgain(room, d)) sendDuel(room, d);
      } else if (left.length < 2) {
        dissolve(room, d, 'opponent_left', p.id);
      } else {
        // 3인 대전: 남은 두 사람으로 계속 (나간 사람 줄은 흐리게)
        if (d.state === 'round' && left.every((id) => d.locked.has(id))) endRound(room, d, null);
        else sendDuel(room, d);
      }
    }
    if (why === 'left') send(p.ws, { t: 'duelEnd', reason: 'left' });
    sendList(room);
    broadcast(room);
  }

  function duelCreate(ws, m) {
    const s = session(ws);
    if (!s) return;
    const { room, player: p } = s;
    if (!MINI.duelSizes.includes(m.size)) return;
    if (p.duelId) return fail(ws, 'in_duel', '이미 대전에 들어가 있어요.');
    if (p.prac && p.prac.open) return fail(ws, 'in_practice', '연습을 닫고 대전에 참가해 주세요.');
    if (!room.qset) return fail(ws, 'no_questions', '선생님이 문제를 올리면 할 수 있어요.');
    const duels = duelsOf(room);
    if (duels.size >= MINI.maxDuels) return fail(ws, 'too_many_duels', `대전은 한 방에 ${MINI.maxDuels}개까지 열 수 있어요. 열린 대전에 참가해 보세요.`);
    const d = {
      id: crypto.randomBytes(5).toString('base64url'),
      size: m.size,
      host: p.id,
      members: [p.id],
      left: new Set(),
      lit: new Map(),
      again: new Set(),
      state: 'wait',
      set: room.qset,
      used: new Set(),
      round: 0,
      q: null,
      order: null,
      locked: new Set(),
      by: null,
      winner: null,
      at: 0,
      timer: 0,
    };
    duels.set(d.id, d);
    p.duelId = d.id;
    sendDuel(room, d);
    sendList(room);
    broadcast(room);
  }
  function duelJoin(ws, m) {
    const s = session(ws);
    if (!s) return;
    const { room, player: p } = s;
    if (p.duelId) return fail(ws, 'in_duel', '이미 대전에 들어가 있어요.');
    if (p.prac && p.prac.open) return fail(ws, 'in_practice', '연습을 닫고 대전에 참가해 주세요.');
    const d = typeof m.id === 'string' ? duelsOf(room).get(m.id) : null;
    if (!d || d.state !== 'wait' || d.members.length >= d.size) return fail(ws, 'duel_gone', '그 대전은 이미 시작했거나 없어졌어요.');
    d.members.push(p.id);
    p.duelId = d.id;
    if (d.members.length >= d.size) {
      d.set = room.qset || d.set; // 시작할 때의 문제 세트로 한 판을 끝까지
      startCount(room, d);
    }
    sendDuel(room, d);
    sendList(room);
    broadcast(room);
  }
  function duelAnswer(ws, m) {
    const s = session(ws);
    if (!s) return;
    const { room, player: p } = s;
    const d = p.duelId && duelsOf(room).get(p.duelId);
    if (!d || d.state !== 'round' || d.left.has(p.id) || d.locked.has(p.id)) return;
    const value = readAnswer(d.q, d.order, m.value);
    if (value == null) return;
    if (isCorrect(d.q, value)) return endRound(room, d, p.id); // 서버에 먼저 도착한 정답이 랜턴을 켠다
    d.locked.add(p.id); // 틀리면 이 라운드는 더 못 낸다
    if (active(d).every((id) => d.locked.has(id))) return endRound(room, d, null);
    sendDuel(room, d);
  }
  function duelAgain(ws) {
    const s = session(ws);
    if (!s) return;
    const { room, player: p } = s;
    const d = p.duelId && duelsOf(room).get(p.duelId);
    if (!d || d.state !== 'over' || Date.now() < d.at || d.again.has(p.id)) return;
    d.again.add(p.id);
    if (!tryAgain(room, d)) sendDuel(room, d);
  }
  function duelLeave(ws) {
    const s = session(ws);
    if (!s || !s.player.duelId) return;
    leaveDuel(s.room, s.player, 'left');
  }

  return {
    handlers: { pracNext, pracAnswer, pracClose, duelCreate, duelJoin, duelAnswer, duelAgain, duelLeave },
    status,
    sendList,
    // 학생이 방을 떠남·내보내짐·연결 끊김 (대기방). 방 정보는 부르는 쪽이 다시 보낸다.
    onGone(room, p) {
      if (p.prac) p.prac.open = false;
      if (p.duelId) leaveDuel(room, p, 'gone');
    },
    // 본 게임 시작 · 방 닫기: 모든 대전을 끝내고 연습 기록을 지운다
    clearRoom(room, reason) {
      for (const d of [...duelsOf(room).values()]) dissolve(room, d, reason);
      for (const p of room.players.values()) {
        p.prac = null;
        p.duelId = null;
      }
    },
  };
}
