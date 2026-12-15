// 대기방 미니 게임 자동 시험 (14 명세): 연습 모드 · 랜턴 대전(2~3인). 실행: npm test
import { makeChecker, startServer, setup, teacherOf, joinAs, client, startGame, endGame, sleep, runAll, rightAnswer, wrongAnswer } from './testkit.js';

const T = makeChecker('대기방 미니 게임');
const { check } = T;
const NAMES = ['가람', '나래', '다온', '라온'];
const closeAll = (list) => list.forEach((c) => c.ws.readyState === 1 && c.ws.close());
const roomOf = (c, test, ms = 3000) => c.next((m) => m.t === 'room' && test(m), ms);
const tagOf = (room, c) => (room.players.find((p) => p.id === c.id) || {}).mini;
// 시험용 짧은 시간 (실제: 라운드 20초 · 카운트다운 3초 · 라운드 결과 2초 · 결과 5초)
const MINI_OVR = { roundMs: 700, countdownMs: 100, revealMs: 120, resultMs: 250 };
const duelOf = (c, test, ms = 3000) => c.next((m) => m.t === 'duel' && test(m), ms);
const endOf = (c, ms = 3000) => c.next((m) => m.t === 'duelEnd', ms);
const listOf = (c, test, ms = 3000) => c.next((m) => m.t === 'duels' && test(m), ms);
const answerOf = (q, right) => (right ? rightAnswer(q) : wrongAnswer(q));
const nothing = async (c, test, ms = 300) => {
  try {
    await c.next(test, ms);
    return false;
  } catch {
    return true;
  }
};
// 2인 대전 하나를 만들고 첫 라운드까지
async function makeDuel(host, others, size) {
  for (const c of [host, ...others]) c.clear(); // 지난 대전 메시지는 버린다
  host.send({ t: 'duelCreate', size });
  const w = await duelOf(host, (m) => m.state === 'wait');
  for (const c of others) c.send({ t: 'duelJoin', id: w.id });
  const all = [host, ...others];
  const rounds = await Promise.all(all.map((c) => duelOf(c, (m) => m.state === 'round')));
  return { id: w.id, rounds };
}

// ───────────── A. 연습 모드 ─────────────
async function practice(port) {
  // 문제가 없으면 못 한다
  const t0 = await teacherOf(port);
  const lone = await joinAs(port, t0.code, '혼자');
  lone.send({ t: 'pracNext' });
  check('문제가 없으면 연습을 못 한다 (no_questions)', (await lone.error()) === 'no_questions');
  lone.send({ t: 'duelCreate', size: 2 });
  check('문제가 없으면 대전도 못 만든다', (await lone.error()) === 'no_questions');
  closeAll([t0, lone]);

  const { teacher, P } = await setup(port, NAMES);
  const [a, b] = P;
  a.send({ t: 'pracNext' });
  const q1 = await a.type('pracQ');
  check('연습 문제를 받는다 (문제·종류·기록)', !!q1.text && ['choice', 'short'].includes(q1.kind) && q1.stats.n === 0);
  check('문제 메시지에 정답은 없다', !('answer' in q1) && !('a' in q1) && !a.raw.some((r) => r.includes('"pracQ"') && r.includes('"answer"')));
  const v = await roomOf(teacher, (m) => tagOf(m, a) === 'practice');
  check('선생님 방 정보: 연습 중인 학생에게 practice 꼬리표', tagOf(v, a) === 'practice' && !tagOf(v, b));
  a.send({ t: 'pracAnswer', value: answerOf(q1, true) });
  let r = await a.type('pracResult');
  check('정답 → ok:true, 정답 공개, 기록 1/1 연속 1', r.ok === true && r.answer === '2' && r.stats.n === 1 && r.stats.ok === 1 && r.stats.streak === 1);
  a.send({ t: 'pracAnswer', value: answerOf(q1, true) });
  check('이미 답한 문제에 또 답하면 무시', await nothing(a, (m) => m.t === 'pracResult'));
  // 다음 문제들: 3문제는 서로 다르다
  const texts = [q1.text];
  a.send({ t: 'pracNext' });
  const q2 = await a.type('pracQ');
  texts.push(q2.text);
  a.send({ t: 'pracAnswer', value: answerOf(q2, false) });
  r = await a.type('pracResult');
  check('오답 → ok:false, 정답을 보여 주고 연속은 0, 최고 연속은 남는다', r.ok === false && r.answer === '2' && r.stats.streak === 0 && r.stats.best === 1 && r.stats.n === 2 && r.stats.ok === 1);
  await sleep(1100); // 1초에 받는 메시지 수 제한에 걸리지 않게
  a.send({ t: 'pracNext' });
  const q3 = await a.type('pracQ');
  texts.push(q3.text);
  check('안 본 문제부터 나온다 (3문제 모두 다름)', new Set(texts).size === 3, texts.join(' / '));
  a.send({ t: 'pracNext' });
  const q3b = await a.type('pracQ');
  check('답하기 전에 다시 받으면 같은 문제', q3b.text === q3.text);
  a.send({ t: 'pracAnswer', value: answerOf(q3, true) });
  await a.type('pracResult');
  a.send({ t: 'pracNext' });
  const q4 = await a.type('pracQ');
  check('다 보면 처음부터 다시 나온다', texts.includes(q4.text) && q4.stats.n === 3);
  // 연습 중에는 대전 불가
  await sleep(1100);
  a.send({ t: 'duelCreate', size: 2 });
  check('연습 중에는 대전을 만들 수 없다 (in_practice)', (await a.error()) === 'in_practice');
  a.send({ t: 'pracClose' });
  const v2 = await roomOf(teacher, (m) => !tagOf(m, a));
  check('그만하기 → 꼬리표가 사라진다', !tagOf(v2, a));
  a.send({ t: 'pracNext' });
  const q5 = await a.type('pracQ');
  check('다시 열면 이번 대기방 기록이 이어진다', q5.stats.n === 3 && q5.stats.ok === 2 && q5.stats.best === 1);
  check('연습은 퀴즈 기록(room.records)에 남지 않는다', teacher.room.recordCount === 0);
  teacher.send({ t: 'report' });
  const rep = await teacher.type('report').catch(() => null);
  check('선생님 리포트에도 연습 기록이 없다', !!rep && rep.records.length === 0);
  // 1초에 너무 많은 메시지는 무시
  await sleep(1100);
  a.clear();
  for (let i = 0; i < 20; i++) a.send({ t: 'pracNext' });
  await sleep(500);
  const got = a.inbox.filter((m) => m.t === 'pracQ').length;
  check('미니 게임 메시지를 1초에 8번 넘게 보내면 나머지는 무시', got === 8, `받은 문제 ${got}번`);
  // 본 게임 중에는 안 된다
  await sleep(1000);
  await startGame(teacher, P);
  a.send({ t: 'pracNext' });
  check('본 게임 중에는 연습 메시지를 무시한다', await nothing(a, (m) => m.t === 'pracQ' || m.t === 'error'));
  await endGame(teacher, P);
  a.send({ t: 'pracNext' });
  const q6 = await a.type('pracQ');
  check('본 게임을 한 판 하고 오면 연습 기록은 새로 시작', q6.stats.n === 0 && q6.stats.ok === 0);
  check('본 게임 뒤에도 연습 기록이 room.records 에 없다', teacher.room.recordCount === 0);
  closeAll([teacher, ...P]);
}

// ───────────── B. 2인 대전 ─────────────
async function duel2(port) {
  const { teacher, P } = await setup(port, NAMES);
  const [a, b, c] = P;
  a.send({ t: 'duelCreate', size: 5 });
  check('인원이 2·3이 아니면 만들지 않는다', await nothing(a, (m) => m.t === 'duel'));
  a.send({ t: 'duelCreate', size: 2 });
  const w = await duelOf(a, (m) => m.state === 'wait');
  check('대전 만들기 → 기다리는 화면 (1/2명)', w.size === 2 && w.members.length === 1 && w.host === a.id);
  const list = await listOf(c, (m) => m.list.length === 1);
  check('다른 학생에게 참가할 수 있는 대전 목록이 간다 (만든 사람 이름 · 1/2명)', list.list[0].host === '가람' && list.list[0].n === 1 && list.list[0].size === 2);
  let v = await roomOf(teacher, (m) => tagOf(m, a) === 'duel');
  check('선생님 방 정보: 대전 중 꼬리표', tagOf(v, a) === 'duel');
  a.send({ t: 'pracNext' });
  check('대전 중에는 연습을 못 한다 (in_duel)', (await a.error()) === 'in_duel');
  a.send({ t: 'duelCreate', size: 2 });
  check('대전 중에는 또 만들 수 없다', (await a.error()) === 'in_duel');
  b.send({ t: 'duelJoin', id: 'nope' });
  check('없는 대전에는 참가 못 한다 (duel_gone)', (await b.error()) === 'duel_gone');
  b.send({ t: 'duelJoin', id: w.id });
  const cnt = await duelOf(b, (m) => m.state === 'count');
  check('정원이 차면 카운트다운', cnt.members.length === 2 && cnt.startMs > 0);
  await listOf(c, (m) => m.list.length === 0);
  check('시작한 대전은 목록에서 빠진다', true);
  c.send({ t: 'duelJoin', id: w.id });
  check('꽉 찬 대전에는 참가 못 한다', (await c.error()) === 'duel_gone');
  const [ra, rb] = await Promise.all([a, b].map((x) => duelOf(x, (m) => m.state === 'round' && m.round === 1)));
  check('라운드: 둘에게 같은 문제', ra.q.text === rb.q.text && ra.round === 1);
  check('4지선다면 보기 순서도 같다', ra.q.kind !== 'choice' || JSON.stringify(ra.q.choices) === JSON.stringify(rb.q.choices));
  check('라운드 메시지에 정답은 없다', !ra.reveal && !JSON.stringify(ra).includes('"answer"'));
  // 오답 잠금 → 상대가 맞힘
  b.send({ t: 'duelAnswer', value: answerOf(rb.q, false) });
  const lb = await duelOf(b, (m) => m.state === 'round' && m.locked);
  check('틀리면 그 라운드는 잠긴다', lb.locked === true);
  b.send({ t: 'duelAnswer', value: answerOf(rb.q, true) });
  a.send({ t: 'duelAnswer', value: answerOf(ra.q, true) });
  let rv = await duelOf(a, (m) => m.state === 'reveal');
  check('먼저 맞힌 사람이 랜턴 1개 (잠긴 사람의 정답은 무시)', rv.reveal.by === a.id && rv.reveal.answer === '2' && rv.members.find((m) => m.id === a.id).lit === 1 && rv.members.find((m) => m.id === b.id).lit === 0);
  // 시간 초과
  let r2 = await duelOf(a, (m) => m.state === 'round' && m.round === 2);
  check('라운드 결과 뒤 다음 문제 (같은 대전 안에서 겹치지 않게)', r2.q.text !== ra.q.text);
  rv = await duelOf(a, (m) => m.state === 'reveal' && m.round === 2, 3000);
  check('제한 시간이 지나면 아무도 못 켜고 라운드 끝', rv.reveal.by === null && rv.members.every((m) => m.id !== a.id || m.lit === 1));
  // 모두 틀림
  r2 = await duelOf(a, (m) => m.state === 'round' && m.round === 3);
  a.send({ t: 'duelAnswer', value: answerOf(r2.q, false) });
  b.send({ t: 'duelAnswer', value: answerOf(r2.q, false) });
  rv = await duelOf(b, (m) => m.state === 'reveal' && m.round === 3);
  check('모두 틀리면 바로 라운드 끝 (아무도 못 켬)', rv.reveal.by === null && rv.round === 3);
  // 5개 먼저 → 우승
  for (let i = 0; i < 4; i++) {
    const r = await duelOf(b, (m) => m.state === 'round' && m.round === 4 + i);
    b.send({ t: 'duelAnswer', value: answerOf(r.q, true) });
    await duelOf(b, (m) => m.state === 'reveal' && m.round === 4 + i);
  }
  let r = await duelOf(a, (m) => m.state === 'round' && m.round === 8);
  check('아직 우승자 없음 (가람 1 · 나래 4)', r.members.find((m) => m.id === b.id).lit === 4);
  b.send({ t: 'duelAnswer', value: answerOf(r.q, true) });
  const over = await duelOf(a, (m) => m.state === 'over');
  check('랜턴 5개를 먼저 켠 사람이 우승', over.winner === b.id && over.members.find((m) => m.id === b.id).lit === 5);
  check('결과 화면 동안은 [다시 하기]를 바로 못 누른다', over.againMs > 0 && over.canAgain === true);
  a.send({ t: 'duelAgain' });
  check('결과 시간 전에 누른 다시 하기는 무시', await nothing(a, (m) => m.t === 'duel' && m.members.some((x) => x.again), 150));
  await sleep(300);
  a.send({ t: 'duelAgain' });
  const ag = await duelOf(b, (m) => m.state === 'over' && m.members.find((x) => x.id === a.id).again);
  check('한 사람만 누르면 기다린다', ag.state === 'over');
  a.clear();
  b.clear();
  b.send({ t: 'duelAgain' });
  await duelOf(a, (m) => m.state === 'count');
  r = await duelOf(a, (m) => m.state === 'round');
  check('모두 다시 하기 → 같은 사람들로 새 대전 (랜턴 0부터)', r.round === 1 && r.members.every((m) => m.lit === 0) && r.members.length === 2);
  // 나가기
  b.send({ t: 'duelLeave' });
  const ea = await endOf(a);
  const eb = await endOf(b);
  check('2인 대전: 상대가 나가면 끝 ("상대가 나갔어요")', ea.reason === 'opponent_left' && eb.reason === 'left');
  v = await roomOf(teacher, (m) => !tagOf(m, a) && !tagOf(m, b));
  check('대전이 끝나면 꼬리표가 사라진다', !tagOf(v, a) && !tagOf(v, b));
  a.send({ t: 'pracNext' });
  check('대전이 끝나면 연습을 할 수 있다', (await a.type('pracQ')).t === 'pracQ');
  a.send({ t: 'pracClose' });

  // 만든 사람이 취소
  a.send({ t: 'duelCreate', size: 3 });
  const w3 = await duelOf(a, (m) => m.state === 'wait');
  c.send({ t: 'duelJoin', id: w3.id });
  await duelOf(c, (m) => m.state === 'wait' && m.members.length === 2);
  a.send({ t: 'duelLeave' });
  check('만든 사람이 취소하면 들어온 친구에게 알린다 (cancelled)', (await endOf(c)).reason === 'cancelled' && (await endOf(a)).reason === 'left');
  await listOf(b, (m) => m.list.length === 0);
  check('취소한 대전은 목록에서 빠진다', true);

  // 선생님이 내보내면 나감과 같다
  const { rounds } = await makeDuel(a, [b], 2);
  check('새 2인 대전 시작', rounds.length === 2);
  teacher.send({ t: 'kick', id: b.id });
  const ek = await endOf(a);
  check('대전 중 선생님이 내보내면 상대에게 "상대가 나갔어요"', ek.reason === 'opponent_left', JSON.stringify(ek));
  check('대전은 기록(room.records)에 남지 않는다', teacher.room.recordCount === 0);
  closeAll([teacher, ...P]);
}

// ───────────── C. 3인 대전 · 끊김 · 본 게임 시작 ─────────────
async function duel3(port) {
  const { teacher, P } = await setup(port, NAMES);
  const [a, b, c, d] = P;
  const { rounds } = await makeDuel(a, [b, c], 3);
  check('3인 대전: 셋 다 같은 문제', new Set(rounds.map((r) => r.q.text)).size === 1 && rounds[0].members.length === 3);
  // 둘이 틀리면 남은 한 사람이 낼 수 있다
  a.send({ t: 'duelAnswer', value: answerOf(rounds[0].q, false) });
  b.send({ t: 'duelAnswer', value: answerOf(rounds[1].q, false) });
  await duelOf(c, (m) => m.state === 'round' && m.members.length === 3);
  c.send({ t: 'duelAnswer', value: answerOf(rounds[2].q, true) });
  const rv = await duelOf(a, (m) => m.state === 'reveal');
  check('3인: 두 명이 틀려도 남은 사람이 맞히면 켠다', rv.reveal.by === c.id);
  // 연결이 끊기면 나감 → 남은 두 명으로 계속
  c.ws.close();
  const cont = await duelOf(a, (m) => m.members.some((x) => x.id === c.id && x.left));
  check('3인: 한 명이 끊기면 그 줄은 나감 표시, 대전은 계속', cont.state !== 'over' && cont.members.filter((x) => !x.left).length === 2);
  const r = await duelOf(b, (m) => m.state === 'round' && m.round === 2);
  b.send({ t: 'duelAnswer', value: answerOf(r.q, false) });
  const rv2 = await duelOf(a, (m) => m.state === 'round' && m.round === 2 && !m.locked);
  a.send({ t: 'duelAnswer', value: answerOf(rv2.q, true) });
  const rv3 = await duelOf(b, (m) => m.state === 'reveal' && m.round === 2);
  check('남은 두 명으로 라운드가 이어진다', rv3.reveal.by === a.id);
  // 본 게임 시작 → 대전·연습 즉시 끝
  const c2 = await joinAs(port, teacher.code, '가온'); // 끊긴 학생 대신 (시작 인원 4명)
  d.send({ t: 'pracNext' });
  await d.type('pracQ');
  for (const x of [a, b, d, c2]) x.clear();
  teacher.send({ t: 'start' });
  const [ea, eb] = await Promise.all([endOf(a), endOf(b)]);
  check('본 게임 시작 → 대전 참가자에게 duelEnd(game)', ea.reason === 'game' && eb.reason === 'game');
  const g = await roomOf(teacher, (m) => m.phase === 'game');
  check('본 게임 화면으로 (방 정보에 꼬리표 없음)', g.phase === 'game' && g.players.every((p) => !p.mini));
  a.send({ t: 'duelCreate', size: 2 });
  check('본 게임 중에는 대전 메시지를 무시한다', await nothing(a, (m) => m.t === 'duel' || m.t === 'error'));
  await endGame(teacher, [a, b, d, c2]);
  a.send({ t: 'duelCreate', size: 2 });
  const back = await duelOf(a, (m) => m.state === 'wait');
  check('대기방으로 돌아오면 다시 대전을 만들 수 있다', !!back);
  a.send({ t: 'duelLeave' });
  closeAll([teacher, a, b, d, c2]);
}

// ───────────── D. 대전 수 제한 ─────────────
async function duelLimit(port) {
  const { teacher, P } = await setup(port, NAMES);
  P[0].send({ t: 'duelCreate', size: 2 });
  await duelOf(P[0], (m) => m.state === 'wait');
  P[1].send({ t: 'duelCreate', size: 3 });
  await duelOf(P[1], (m) => m.state === 'wait');
  P[2].send({ t: 'duelCreate', size: 2 });
  check('한 방에 열린 대전 수를 넘으면 만들 수 없다 (시험: 2개)', (await P[2].error()) === 'too_many_duels');
  P[1].ws.close(); // 끊기면 그 대전은 없어진다
  await listOf(P[2], (m) => m.list.length === 1);
  P[2].send({ t: 'duelCreate', size: 2 });
  check('끊긴 학생이 만든 대전이 없어지면 다시 만들 수 있다', !!(await duelOf(P[2], (m) => m.state === 'wait')));
  closeAll([teacher, ...P]);
}

// ───────────── E. 검수 뒤 고친 것 (재연결 대체 · 주인이 나간 뒤 다시 하기 · 결과 화면 자동 정리) ─────────────
// 토큰까지 받는 입장 (resume 시험용)
async function joinTok(port, code, name) {
  const c = client(port);
  await c.open();
  c.send({ t: 'join', code, name });
  const j = await c.type('joined');
  Object.assign(c, { id: j.id, token: j.token, name, code });
  return c;
}
// 같은 토큰으로 새 연결이 이어받는다 (옛 연결은 서버가 끊는다 = 새로 고침·와이파이 바뀜)
async function resumeAs(port, old) {
  const c = client(port);
  await c.open();
  c.send({ t: 'resume', code: old.code, token: old.token });
  const r = await c.type('resumed');
  Object.assign(c, { id: r.id, token: old.token, name: old.name, code: old.code });
  return c;
}
async function fixes(port) {
  const { teacher, P } = await setup(port, ['나래', '다온', '라온']);
  const [b, c, d] = P;
  const a = await joinTok(port, teacher.code, '가람');
  // 1-1. 연습 중에 옛 연결이 대체되면 연습 꼬리표가 남지 않는다
  a.send({ t: 'pracNext' });
  await a.type('pracQ');
  await roomOf(teacher, (m) => tagOf(m, a) === 'practice');
  const a2 = await resumeAs(port, a);
  const v1 = await roomOf(teacher, (m) => !tagOf(m, a2));
  check('재연결(연결 대체): 연습 중이던 학생의 꼬리표가 지워진다', !tagOf(v1, a2));
  a2.send({ t: 'duelCreate', size: 2 });
  const w = await duelOf(a2, (m) => m.state === 'wait');
  check('재연결 뒤 "연습을 닫고…" 로 막히지 않고 대전을 만들 수 있다', !!w);
  // 1-2. 대전 중에 옛 연결이 대체되면 서버도 '나감' 처리 (상대에게 알림, 다시 만들 수 있음)
  b.send({ t: 'duelJoin', id: w.id });
  await duelOf(b, (m) => m.state === 'round');
  const a3 = await resumeAs(port, a2);
  check('재연결(대전 중): 상대에게 "상대가 나갔어요"', (await endOf(b)).reason === 'opponent_left');
  check('재연결한 본인에게는 duelEnd 가 가지 않는다 (화면은 이미 대기 화면)', await nothing(a3, (m) => m.t === 'duelEnd', 300));
  const v2 = await roomOf(teacher, (m) => !tagOf(m, a3) && !tagOf(m, b));
  check('재연결 뒤 선생님 카드 대전 꼬리표가 지워진다', !tagOf(v2, a3));
  await sleep(1100);
  a3.send({ t: 'pracNext' });
  check('재연결 뒤 "이미 대전에…" 로 막히지 않고 연습할 수 있다', (await a3.next((m) => m.t === 'pracQ' || m.t === 'error')).t === 'pracQ');
  a3.send({ t: 'pracClose' });
  // 1-3. 이름으로 다시 들어오기 (끊겼다가 같은 이름)
  a3.send({ t: 'duelCreate', size: 2 });
  await duelOf(a3, (m) => m.state === 'wait');
  a3.ws.close();
  await roomOf(teacher, (m) => !tagOf(m, a3));
  const a4 = await joinAs(port, teacher.code, '가람');
  a4.send({ t: 'duelCreate', size: 2 });
  check('같은 이름으로 다시 들어와도 대전을 새로 만들 수 있다', !!(await duelOf(a4, (m) => m.state === 'wait')));
  a4.send({ t: 'duelLeave' });
  await endOf(a4);

  // 2. 만든 사람이 빠진 뒤 다시 하기 → 남은 사람이 새 주인 (시험: 랜턴 2개로 우승)
  await sleep(1100);
  const { rounds } = await makeDuel(a4, [b, c], 3);
  a4.send({ t: 'duelLeave' });
  const after = await duelOf(b, (m) => m.members.some((x) => x.id === a4.id && x.left));
  check('3인 대전: 만든 사람이 나가도 남은 두 명으로 계속', after.state === 'round');
  for (let i = 0; i < 2; i++) {
    const r = i === 0 ? after : await duelOf(b, (m) => m.state === 'round' && m.round === rounds[1].round + i);
    b.send({ t: 'duelAnswer', value: answerOf(r.q, true) });
    await duelOf(b, (m) => m.state === 'reveal' && m.round === r.round);
  }
  await duelOf(c, (m) => m.state === 'over');
  await sleep(300);
  b.clear();
  c.clear();
  b.send({ t: 'duelAgain' });
  c.send({ t: 'duelAgain' });
  const again = await duelOf(b, (m) => m.state === 'count');
  check('만든 사람이 나간 뒤 다시 하기: 주인이 남은 사람으로 바뀐다', again.members.length === 2 && again.members.some((x) => x.id === again.host) && again.host !== a4.id);
  // 새 주인이 기다리는 중으로 돌아간 상태에서 나가면 대전이 깨끗이 없어진다
  await duelOf(b, (m) => m.state === 'round');
  b.send({ t: 'duelLeave' });
  check('다시 하기 대전에서 한 명이 나가면 끝', (await endOf(c)).reason === 'opponent_left');

  // 4. 결과 화면에 오래 머물면 자동 정리 (시험: 1.5초)
  await sleep(1100);
  const first = await makeDuel(c, [d], 2);
  for (let i = 1; i <= 2; i++) {
    const r = i === 1 ? first.rounds[0] : await duelOf(c, (m) => m.state === 'round' && m.round === i);
    c.send({ t: 'duelAnswer', value: answerOf(r.q, true) });
    await duelOf(c, (m) => m.state === 'reveal' && m.round === i);
  }
  await duelOf(d, (m) => m.state === 'over');
  const [ec, ed] = await Promise.all([endOf(c, 5000), endOf(d, 5000)]);
  check('결과 화면이 오래 지나면 대전을 정리하고 둘 다 대기 화면으로 (expired)', ec.reason === 'expired' && ed.reason === 'expired');
  const v4 = await roomOf(teacher, (m) => !tagOf(m, c) && !tagOf(m, d));
  check('정리된 뒤 꼬리표가 없고 다시 만들 수 있다', !tagOf(v4, c));
  c.send({ t: 'duelCreate', size: 2 });
  check('정리된 뒤 대전 만들기 가능', !!(await duelOf(c, (m) => m.state === 'wait')));
  closeAll([teacher, ...P, a, a2, a3, a4]);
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
    withServer(3310, { minuteMs: 60000 }, practice),
    withServer(3311, { mini: MINI_OVR }, duel2),
    withServer(3312, { mini: MINI_OVR }, duel3),
    withServer(3313, { mini: { ...MINI_OVR, maxDuels: 2 } }, duelLimit),
    withServer(3314, { mini: { ...MINI_OVR, lanterns: 2, overKeepMs: 1500 } }, fixes),
  ],
  120_000,
);
