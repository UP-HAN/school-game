// 잠귀신 몰래 정하기 · 지난 판 잠귀신 빼기 · 끝나면 자동 시작 자동 시험. 실행: npm test
import { AUTO_NEXT } from '../shared/config.js';
import { makeChecker, startServer, setup, startGame, endGame, split, sleep, runAll } from './testkit.js';

const T = makeChecker('몰래 정하기·연속 금지·자동 시작');
const { check } = T;
const NAMES = ['가람', '나래', '다온', '라온', '마루'];
const closeAll = (list) => list.forEach((c) => c.ws.close());
const chaserIds = (v, P) => split(v, P).C.map((c) => c.id);

async function pickAndRepeat(port) {
  check('자동 시작으로 고를 수 있는 값은 0(끄기)·15·20·30·60초', JSON.stringify(AUTO_NEXT) === '[0,15,20,30,60]');
  const { teacher, P } = await setup(port, NAMES, { mode: 'sleep-tag', chasers: 1 });
  // 잠귀신 술래잡기에서도 몰래 정한 학생이 잠귀신이 된다
  teacher.send({ t: 'pickChasers', ids: [P[2].id] });
  await teacher.next((m) => m.t === 'picked' && m.ids.length === 1);
  let v = await startGame(teacher, P);
  check('잠귀신 술래잡기: 몰래 정한 학생이 잠귀신', JSON.stringify(chaserIds(v, P)) === JSON.stringify([P[2].id]));
  check('몰래 정한 목록은 학생에게 가지 않는다', !P.some((c) => c.raw.some((t) => t.includes('"picked"'))));
  await endGame(teacher, P);
  // 끄지 않으면 정한 것이 다음 판에도 남는다 (원래 동작)
  v = await startGame(teacher, P);
  check('연속 금지를 끄면 정한 학생이 다음 판에도 잠귀신', chaserIds(v, P)[0] === P[2].id);
  await endGame(teacher, P);

  // 지난 판 잠귀신 빼기: 정한 것은 한 판만 쓰고, 그다음부터는 지난 판 잠귀신이 뽑히지 않는다
  teacher.send({ t: 'settings', noRepeat: true });
  await teacher.next((m) => m.t === 'room' && m.settings.noRepeat === true);
  v = await startGame(teacher, P);
  check('연속 금지를 켜도 선생님이 정한 학생은 그대로 잠귀신', chaserIds(v, P)[0] === P[2].id);
  const cleared = teacher.raw.some((t) => t === JSON.stringify({ t: 'picked', ids: [] }));
  check('연속 금지를 켜면 정한 것은 한 판만 쓰고 지워진다', cleared);
  let last = P[2].id;
  let repeats = 0;
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    await endGame(teacher, P);
    v = await startGame(teacher, P);
    const now = chaserIds(v, P)[0];
    if (now === last) repeats++;
    seen.add(now);
    last = now;
  }
  check('12판 동안 같은 학생이 두 판 연속 잠귀신이 되지 않는다', repeats === 0);
  check('여러 학생이 돌아가며 잠귀신이 된다', seen.size >= 3);
  // 잠귀신 수가 남은 학생보다 많으면 지난 판 학생도 다시 뽑힌다 (5명 중 4명)
  await endGame(teacher, P);
  teacher.send({ t: 'settings', chasers: 3 });
  await teacher.next((m) => m.t === 'room' && m.settings.chasers === 3);
  v = await startGame(teacher, P);
  await endGame(teacher, P);
  v = await startGame(teacher, P);
  check('남은 학생이 모자라면 지난 판 학생으로 채운다 (잠귀신 3명)', chaserIds(v, P).length === 3);
  closeAll([teacher, ...P]);
}

async function autoNext(port) {
  // 시험용: 게임 5분 = 1.5초, 자동 시작 15초 = 1.5초
  const { teacher, P } = await setup(port, NAMES, { mode: 'sleep-tag', minutes: 5, autoNext: 15, autoMap: true });
  teacher.send({ t: 'settings', autoNext: 10 });
  await sleep(200);
  check('목록에 없는 값(10초)은 서버가 받지 않는다', teacher.room.settings.autoNext === 15);
  const map0 = teacher.room.settings.map;
  let v = await startGame(teacher, P);
  const first = chaserIds(v, P);
  const over = await teacher.next((m) => m.t === 'room' && m.phase === 'game' && m.over, 5000);
  check('판이 끝나면 자동 시작까지 남은 시간을 알려 준다', over.autoLeft > 0 && over.autoLeft <= 1500);
  const pOver = await P[0].next((m) => m.t === 'room' && m.over, 3000);
  check('학생에게도 남은 시간이 간다', pOver.autoLeft > 0);
  const lobby = await teacher.next((m) => m.t === 'room' && m.phase === 'lobby', 3000);
  check('맵 무작위: 대기방으로 돌아오며 다른 맵으로 바뀐다', lobby.settings.map !== map0);
  check('대기방에서도 자동 시작까지 남은 시간을 알려 준다', lobby.autoLeft > 0);
  for (const c of [teacher, ...P]) c.clear(); // 지난 판에 받은 메시지는 버린다
  v = await teacher.next((m) => m.t === 'room' && m.phase === 'game' && !m.over, 4000);
  check('선생님이 누르지 않아도 다음 판이 시작된다', v.phase === 'game' && v.settings.map === lobby.settings.map);
  check('자동으로 시작한 판에도 잠귀신이 있다', v.players.filter((p) => p.role === 'chaser').length === first.length);
  const me = await P[0].next((m) => m.t === 'me', 3000).catch(() => null);
  check('자동으로 시작한 판에서 학생이 내 정보를 받는다', !!me);

  // 결과 화면에서 선생님이 [대기방으로] 를 누르면 자동 시작은 하지 않는다
  await teacher.next((m) => m.t === 'room' && m.phase === 'game' && m.over, 5000);
  await endGame(teacher, P);
  await sleep(2500);
  check('선생님이 대기방으로 가면 자동 시작을 하지 않는다', teacher.room.phase === 'lobby' && !teacher.room.autoLeft);

  // 자동 시작을 끄면 판이 끝나도 그대로 있는다
  teacher.send({ t: 'settings', autoNext: 0 });
  await teacher.next((m) => m.t === 'room' && m.settings.autoNext === 0);
  await startGame(teacher, P);
  const over2 = await teacher.next((m) => m.t === 'room' && m.phase === 'game' && m.over, 5000);
  await sleep(2500);
  check('자동 시작을 끄면 결과 화면에 그대로 있는다', over2.autoLeft === 0 && teacher.room.phase === 'game' && !!teacher.room.over);
  await endGame(teacher, P);

  // 학생이 모자라면 자동 시작을 못 하고 선생님에게 알린다
  teacher.send({ t: 'settings', autoNext: 15 });
  await teacher.next((m) => m.t === 'room' && m.settings.autoNext === 15);
  await startGame(teacher, P);
  await teacher.next((m) => m.t === 'room' && m.phase === 'game' && m.over, 5000);
  P[3].send({ t: 'leave' });
  P[4].send({ t: 'leave' });
  await teacher.next((m) => m.t === 'room' && m.phase === 'lobby', 4000);
  const code = await teacher.error(4000);
  await sleep(300);
  check('학생이 4명보다 적으면 자동 시작을 못 하고 알린다', code === 'need_players' && teacher.room.phase === 'lobby' && !teacher.room.autoLeft);
  closeAll([teacher, ...P]);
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
runAll(T, [withServer(3994, {}, pickAndRepeat), withServer(3995, { minuteMs: 300, autoSecMs: 100 }, autoNext)], 120_000);
