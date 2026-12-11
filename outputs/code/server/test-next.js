// 다음 판 설정 · 내 문제 목록(판마다 다른 문제) · 딴짓 표시 자동 시험 (10 명세 D). 실행: npm test
import { makeChecker, startServer, setup, startGame, endGame, sleep, runAll, QSET } from './testkit.js';

const T = makeChecker('다음 판 설정·문제 목록·딴짓 표시');
const { check } = T;
const NAMES = ['가람', '나래', '다온', '라온'];
const closeAll = (list) => list.forEach((c) => c.ws.close());
const roomOf = (c, test, ms = 3000) => c.next((m) => m.t === 'room' && test(m), ms);
// 제목·문제 글이 서로 다른 세트 (정답은 모두 '2')
const makeSet = (title) => ({ title, questions: QSET.questions.map((q) => ({ ...q, q: `${title}: ${q.q}` })) });

// ───────────── A. 다음 판 설정 ─────────────
async function nextSettings(port) {
  const { teacher, P } = await setup(port, NAMES, { mode: 'sleep-tag', map: 'monster-gym', minutes: 5 });
  await startGame(teacher, P);
  teacher.send({ t: 'settings', mode: 'mafia', map: 'moon-library' });
  let v = await roomOf(teacher, (m) => !!m.next);
  check('게임 중 바꾼 모드·맵은 지금 판에 바로 적용되지 않는다', v.settings.mode === 'sleep-tag' && v.settings.map === 'monster-gym');
  check('게임 중 바꾼 모드·맵은 다음 판 설정(next)에 담긴다', v.next.mode === 'mafia' && v.next.map === 'moon-library');
  teacher.send({ t: 'settings', autoNext: 15, noRepeat: true, minutes: 5 });
  v = await roomOf(teacher, (m) => m.settings.autoNext === 15);
  check('autoNext·noRepeat 는 게임 중에도 바로 적용된다', v.settings.autoNext === 15 && v.settings.noRepeat === true && !('autoNext' in v.next) && !('noRepeat' in v.next));
  check('지금 판과 같은 값(제한 시간 5분)은 다음 판 설정에 넣지 않는다', !('minutes' in v.next));
  P[0].send({ t: 'settings', mode: 'sleep-tag' });
  P[0].send({ t: 'clearNext' });
  await sleep(300);
  check('학생이 보낸 설정·되돌리기는 무시한다', teacher.room.next && teacher.room.next.mode === 'mafia');
  teacher.send({ t: 'clearNext' });
  v = await roomOf(teacher, (m) => m.next === null);
  check('clearNext 로 다음 판 설정을 비운다', v.next === null && v.settings.mode === 'sleep-tag');
  teacher.send({ t: 'settings', autoNext: 0 }); // 이 판은 손으로 끝낸다
  teacher.send({ t: 'settings', mode: 'mafia', map: 'moon-library' });
  await roomOf(teacher, (m) => m.next && m.next.map === 'moon-library');
  await endGame(teacher, P);
  v = teacher.room;
  check('대기방으로 돌아가면 다음 판 설정이 적용되고 비워진다', v.settings.mode === 'mafia' && v.settings.map === 'moon-library' && v.next === null);
  // 대기 중에는 지금처럼 바로 적용 (next 없음)
  teacher.send({ t: 'settings', mode: 'sleep-tag', autoNext: 15, autoMap: true });
  v = await roomOf(teacher, (m) => m.settings.mode === 'sleep-tag' && m.settings.autoMap === true);
  check('대기 중 설정은 바로 적용된다 (다음 판 설정 없음)', v.next === null);

  // 직접 정한 맵은 맵 무작위보다 우선
  await startGame(teacher, P);
  teacher.send({ t: 'settings', map: 'night-park' });
  await roomOf(teacher, (m) => m.next && m.next.map === 'night-park');
  let lobby = await roomOf(teacher, (m) => m.phase === 'lobby', 6000);
  check('자동 시작: 선생님이 정한 다음 판 맵이 무작위보다 우선', lobby.settings.map === 'night-park');
  await roomOf(teacher, (m) => m.phase === 'game' && !m.over, 4000);
  for (const c of [teacher, ...P]) c.clear();
  lobby = await roomOf(teacher, (m) => m.phase === 'lobby', 6000);
  check('정한 맵이 없으면 다시 무작위로 바뀐다', lobby.settings.map !== 'night-park');
  await roomOf(teacher, (m) => m.phase === 'game' && !m.over, 4000);
  teacher.clear(); // 지난 판의 '판 끝' 메시지는 버린다

  // 판이 끝난 뒤 autoNext 를 바꾸면 자동 시작 시각을 다시 잡는다
  await roomOf(teacher, (m) => m.phase === 'game' && m.over, 6000);
  teacher.send({ t: 'settings', autoNext: 0 });
  v = await roomOf(teacher, (m) => m.settings.autoNext === 0);
  await sleep(2500);
  check('판이 끝난 뒤 자동 시작을 끄면 취소된다', v.autoLeft === 0 && teacher.room.phase === 'game' && !!teacher.room.over);
  teacher.send({ t: 'settings', autoNext: 20 });
  v = await roomOf(teacher, (m) => m.settings.autoNext === 20);
  check('판이 끝난 뒤 다시 켜면 새 값으로 다시 잡는다', v.autoLeft > 1500 && v.autoLeft <= 2000, `autoLeft=${v.autoLeft}`);
  lobby = await roomOf(teacher, (m) => m.phase === 'lobby', 4000).catch(() => null);
  check('다시 잡은 시각에 대기방으로 돌아간다', !!lobby);
  closeAll([teacher, ...P]);
}

// ───────────── B. 문제 목록 · 판마다 바꾸기 ─────────────
async function questionList(port) {
  const { teacher, P } = await setup(port, NAMES, { mode: 'sleep-tag' });
  const sets = ['세트A', '세트B', '세트C'].map(makeSet);
  teacher.send({ t: 'qlistReset', order: 'seq' });
  for (const s of sets) teacher.send({ t: 'qlistAdd', set: s });
  let v = await roomOf(teacher, (m) => m.qlist && m.qlist.count === 3);
  check('qlistReset + qlistAdd 3번 → 목록 3세트, 첫 세트가 지금 문제', v.qset.title === '세트A' && v.qlist.index === 0 && v.qlist.order === 'seq');
  check('방 정보에는 세트 제목만 있고 문제 글은 없다', JSON.stringify(v.qlist.titles) === '["세트A","세트B","세트C"]' && !teacher.raw.some((t) => t.includes('세트B: ') || t.includes('세트A: ')));
  const order = [];
  for (let i = 0; i < 4; i++) {
    await startGame(teacher, P);
    await endGame(teacher, P);
    order.push(teacher.room.qset.title.slice(-1));
  }
  check('순서대로: 판이 끝날 때마다 B → C → A → B', order.join('') === 'BCAB', order.join(''));

  // 무작위: 바로 전 세트는 피한다
  teacher.send({ t: 'qlistReset', order: 'random', keep: true });
  v = await roomOf(teacher, (m) => m.qlist && m.qlist.order === 'random');
  check('keep:true 면 담긴 세트는 그대로 두고 방식만 바꾼다', v.qlist.count === 3);
  let last = teacher.room.qset.title;
  let repeats = 0;
  const seen = new Set();
  for (let i = 0; i < 9; i++) {
    await startGame(teacher, P);
    await endGame(teacher, P);
    const now = teacher.room.qset.title;
    if (now === last) repeats++;
    seen.add(now);
    last = now;
  }
  check('무작위: 같은 세트가 두 판 연속 나오지 않는다', repeats === 0);
  check('무작위: 여러 세트가 돌아가며 나온다', seen.size >= 2);

  // 학생이 보내면 무시
  P[0].send({ t: 'qlistOff' });
  P[0].send({ t: 'qlistReset', order: 'seq' });
  P[0].send({ t: 'qlistAdd', set: makeSet('학생세트') });
  await sleep(300);
  check('학생이 보낸 qlist 메시지는 무시한다', teacher.room.qlist && teacher.room.qlist.count === 3 && teacher.room.qlist.order === 'random');

  // 20개 제한
  teacher.send({ t: 'qlistReset', order: 'seq' });
  for (let i = 1; i <= 21; i++) teacher.send({ t: 'qlistAdd', set: makeSet('세트' + i) });
  const err = await teacher.error(3000);
  v = await roomOf(teacher, (m) => m.qlist && m.qlist.count === 20).catch(() => teacher.room);
  check('세트는 20개까지만 담는다 (21번째는 알림)', err === 'qlist_full' && v.qlist.count === 20 && v.qset.title === '세트1');
  teacher.send({ t: 'qlistAdd', set: { title: '빈 세트', questions: [{ q: '', a: '' }] } });
  check('꽉 찬 목록에는 더 담지 않는다', (await teacher.error(2000)) === 'qlist_full');

  // 끄기: 목록만 없애고 지금 문제는 그대로
  teacher.send({ t: 'qlistOff' });
  v = await roomOf(teacher, (m) => m.qlist === null);
  check('qlistOff → 목록 없음, 지금 문제는 그대로', v.qset && v.qset.title === '세트1');
  await startGame(teacher, P);
  await endGame(teacher, P);
  check('끄면 판이 끝나도 문제가 바뀌지 않는다', teacher.room.qset.title === '세트1');

  // 게임 중에 새 목록을 받으면 지금 판은 그대로, 다음 판부터 첫 세트
  await startGame(teacher, P);
  teacher.send({ t: 'qlistReset', order: 'seq' });
  teacher.send({ t: 'qlistAdd', set: makeSet('세트X') });
  teacher.send({ t: 'qlistAdd', set: makeSet('세트Y') });
  v = await roomOf(teacher, (m) => m.qlist && m.qlist.count === 2);
  check('게임 중 받은 목록은 지금 판 문제를 바꾸지 않는다', v.qset.title === '세트1' && v.qlist.index === -1);
  teacher.send({ t: 'qlistAdd', set: { title: '빈 세트', questions: [{ q: '', a: '' }] } });
  check('쓸 수 없는 세트는 받지 않는다', (await teacher.error(2000)) === 'bad_questions');
  await endGame(teacher, P);
  check('다음 판에 새 목록의 첫 세트로 바뀐다', teacher.room.qset.title === '세트X');
  closeAll([teacher, ...P]);
}

// ───────────── C. 딴짓 표시 ─────────────
async function awayMarks(port) {
  const { teacher, P } = await setup(port, NAMES, { mode: 'sleep-tag', minutes: 10 });
  const awayOf = (m, c) => m.list.find((x) => x.id === c.id);
  P[0].send({ t: 'focus', away: true });
  let a = await teacher.next((m) => m.t === 'away' && awayOf(m, P[0]).away);
  check('focus away → 선생님이 away 목록을 받는다', a.list.length === 4 && awayOf(a, P[1]).away === false);
  P[0].send({ t: 'focus', away: 'yes' });
  await sleep(200);
  // 게임 시작: 시간 합계 0 부터
  await startGame(teacher, P);
  a = await teacher.next((m) => m.t === 'away');
  check('판을 시작하면 시간 합계가 0부터', awayOf(a, P[0]).away && awayOf(a, P[0]).ms < 300, JSON.stringify(awayOf(a, P[0])));
  teacher.clear();
  a = await teacher.next((m) => m.t === 'away', 3500);
  check('게임 중 2초마다 다시 알리고 시간이 쌓인다', awayOf(a, P[0]).ms >= 1500, String(awayOf(a, P[0]).ms));
  await sleep(500);
  P[0].send({ t: 'focus', away: false });
  a = await teacher.next((m) => m.t === 'away' && !awayOf(m, P[0]).away);
  const frozen = awayOf(a, P[0]).ms;
  check('돌아오면 away:false, 합계는 남는다', frozen >= 2000, String(frozen));
  check('학생에게는 away 메시지·값이 가지 않는다', !P.some((c) => c.raw.some((t) => t.includes('"away"') || t.includes('awayMs'))));
  // 끊기면 away 는 false, 시간은 멈춘다
  P[1].send({ t: 'focus', away: true });
  await teacher.next((m) => m.t === 'away' && awayOf(m, P[1]).away);
  await sleep(300);
  P[1].ws.close();
  a = await teacher.next((m) => m.t === 'away' && !awayOf(m, P[1]).away);
  const ms1 = awayOf(a, P[1]).ms;
  await sleep(2300);
  check('끊기면 away 는 false, 시간 합계는 멈춘다', ms1 >= 200 && ms1 < 1500, String(ms1));
  await endGame(teacher, P);
  await startGame(teacher, P.filter((c) => c !== P[1]));
  a = await teacher.next((m) => m.t === 'away');
  check('새 판이면 합계가 다시 0', a.list.every((x) => x.ms === 0));
  await endGame(teacher, P);
  // 1초에 5번 넘게 오면 무시
  teacher.clear();
  for (let i = 0; i < 12; i++) P[2].send({ t: 'focus', away: i % 2 === 0 });
  await sleep(600);
  const got = teacher.inbox.filter((m) => m.t === 'away').length;
  check('focus 를 1초에 5번 넘게 보내면 나머지는 무시', got === 5, `받은 알림 ${got}번`);
  closeAll([teacher, P[0], P[2], P[3]]);
}

const withServer = (port, ovr, fn) => async () => {
  const srv = await startServer(port, ovr);
  try {
    try {
      await fn(srv.port);
    } catch (e) {
      T.failed++;
      console.log('실패  시험 도중 오류 →', e.stack || e.message);
    }
  } finally {
    await srv.stop();
  }
};
runAll(
  T,
  [
    withServer(3990, { minuteMs: 300, autoSecMs: 100 }, nextSettings),
    withServer(3991, {}, questionList),
    withServer(3992, {}, awayMarks),
  ],
  150_000,
);
