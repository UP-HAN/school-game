// 관제탑(tower.html) 시험. 실행: node server/test-tower.js  (기준: outputs/08-spec-control-tower.md 12절)
//  ① /tower.html (+ tower.js · tower.css) 이 200 으로 내려오고, 주소 앞부분(BASE_PATH)이 있어도 된다. 선생님 첫 화면에 관제탑 버튼이 있다.
//  ② 한 클라이언트(같은 주소)가 연결 5개로 방 5개를 만들 수 있다 (1초 간격, 실제 운영과 같은 방 만들기 제한).
//     비밀번호가 있는 서버에서는 비밀번호 없이 보내면 bad_password, 1초 안에 또 만들면 too_fast.
//  ③ 선생님 token 으로 다른 연결이 이어받으면 앞 연결이 4000 으로 닫히고, 같은 token 으로 다시 이어받을 수 있다 (크게 보기 왕복).
//     다시 이어받은 연결이 게임 중 모든 학생 위치(state)를 받는다 (관제탑 칸의 점).
import { makeChecker, startServer, client, joinAs, sleep, runAll, PASSWORD, QSET } from './testkit.js';

const T = makeChecker('관제탑');
const { check } = T;

// ① 정적 페이지
async function pages(port, base) {
  const srv = await startServer(port, {}, base ? { BASE_PATH: base } : {});
  const url = (p) => `http://127.0.0.1:${port}${base}${p}`;
  const tag = base ? `[${base}] ` : '';
  try {
    const page = await fetch(url('/tower.html'));
    const html = await page.text();
    check(`${tag}tower.html 이 200 으로 열린다`, page.status === 200 && (page.headers.get('content-type') || '').startsWith('text/html'), String(page.status));
    check(`${tag}tower.html 은 상대 주소만 쓴다 (./tower.js · ./tower.css · ./teacher/)`, html.includes('src="./tower.js"') && html.includes('href="./tower.css"') && html.includes('href="./teacher/"') && !/(src|href)="\/(?!\/)/.test(html));
    check(`${tag}제목이 "관제탑 · 한밤의 랜턴 대작전"`, html.includes('<title>관제탑 · 한밤의 랜턴 대작전</title>'));
    for (const f of ['/tower.js', '/tower.css']) {
      const r = await fetch(url(f));
      check(`${tag}${f} 이 200`, r.status === 200, String(r.status));
    }
    const teacher = await (await fetch(url('/teacher/'))).text();
    check(`${tag}선생님 첫 화면에 [방 여러 개 한 화면에서 (관제탑)] 버튼 (tower.html 로 감)`, teacher.includes('href="tower.html"') && teacher.includes('방 여러 개 한 화면에서 (관제탑)'));
  } finally {
    await srv.stop();
  }
}

// ② 방 5개 + ③ 크게 보기 왕복 (비밀번호가 있는 서버, 방 만들기 제한은 운영 기본값)
async function rooms(port) {
  const srv = await startServer(port, { createGapMs: 1000 }, { MAX_ROOMS_PER_IP: '8', ROOM_CREATE_PER_HOUR: '20' });
  const opened = [];
  try {
    // 비밀번호 없이 → bad_password (관제탑은 이 오류를 받고 비밀번호 칸을 보여 준다)
    const first = client(port);
    opened.push(first);
    await first.open();
    first.send({ t: 'create' });
    check('② 비밀번호 없이 만들면 bad_password', (await first.error()) === 'bad_password');

    const towers = [];
    for (let i = 0; i < 5; i++) {
      if (i) await sleep(1200); // 관제탑은 누른 뒤 1.2초 동안 [방 추가]를 끈다
      const c = client(port);
      opened.push(c);
      await c.open();
      c.send({ t: 'create', password: PASSWORD });
      const m = await c.next((x) => x.t === 'created' || x.t === 'error');
      if (m.t !== 'created') {
        check(`② ${i + 1}번째 방 만들기`, false, m.code);
        continue;
      }
      c.code = m.code;
      c.token = m.token;
      // 관제탑과 같은 순서: 문제 세트 → 설정
      c.send({ t: 'questions', set: QSET });
      c.send({ t: 'settings', mode: 'sleep-tag', map: 'monster-gym', minutes: 5, autoNext: 15 });
      const room = await c.next((x) => x.t === 'room' && x.qset && x.settings.autoNext === 15).catch(() => null);
      check(`② ${i + 1}번째 방: 문제 ${QSET.questions.length}개와 설정이 들어갔다`, !!room && room.qset.count === QSET.questions.length && room.settings.minutes === 5);
      towers.push(c);
    }
    check('② 연결 5개로 방 5개, 방 번호가 모두 다르다', towers.length === 5 && new Set(towers.map((c) => c.code)).size === 5, towers.map((c) => c.code).join(','));
    const fast = client(port);
    opened.push(fast);
    await fast.open();
    fast.send({ t: 'create', password: PASSWORD });
    check('② 1초 안에 또 만들면 too_fast (1.2초 버튼 잠금의 근거)', (await fast.error()) === 'too_fast');
    const stats = await (await fetch(`http://127.0.0.1:${port}/stats`)).json();
    check('② 서버에 방 5개가 열려 있다', stats.rooms === 5, JSON.stringify(stats));

    // ③ 크게 보기 왕복: 관제탑 연결(A) → 선생님 페이지(B)가 이어받음 → 돌아가기(C)가 같은 token 으로 이어받음
    const A = towers[0];
    const closedA = new Promise((res) => A.ws.once('close', (code, reason) => res({ code, reason: String(reason) })));
    const B = client(port);
    opened.push(B);
    await B.open();
    B.send({ t: 'resume', code: A.code, token: A.token });
    const rb = await B.next((x) => x.t === 'resumed' || x.t === 'error');
    const ca = await Promise.race([closedA, sleep(3000).then(() => null)]);
    check('③ 선생님 페이지가 이어받는다 (resumed teacher)', rb.t === 'resumed' && rb.role === 'teacher' && rb.code === A.code, JSON.stringify(rb));
    check('③ 관제탑 쪽 연결은 4000 replaced 로 닫힌다', !!ca && ca.code === 4000 && ca.reason === 'replaced', JSON.stringify(ca));
    const roomB = await B.next((x) => x.t === 'room').catch(() => null);
    check('③ 이어받은 화면이 방 정보를 받는다', !!roomB && roomB.code === A.code && roomB.teacherConnected === true);

    // 학생 4명이 들어와 게임 중일 때 돌아가기
    const kids = [];
    for (const n of ['하나', '두리', '세찌', '네찌']) kids.push(await joinAs(port, A.code, n));
    opened.push(...kids);
    B.send({ t: 'start' });
    const g = await B.next((x) => (x.t === 'room' && x.phase === 'game') || x.t === 'error');
    check('③ 크게 보기 화면에서 게임 시작', g.t === 'room' && g.phase === 'game', g.code || '');

    const closedB = new Promise((res) => B.ws.once('close', (code) => res(code)));
    B.ws.close(); // 관제탑이 iframe 을 없앤다
    await closedB;
    const C = client(port);
    opened.push(C);
    await C.open();
    C.send({ t: 'resume', code: A.code, token: A.token });
    const rc = await C.next((x) => x.t === 'resumed' || x.t === 'error');
    check('③ 돌아가기: 같은 code·token 으로 다시 이어받는다 (token 이 바뀌지 않음)', rc.t === 'resumed' && rc.role === 'teacher', JSON.stringify(rc));
    const roomC = await C.next((x) => x.t === 'room').catch(() => null);
    check('③ 돌아온 관제탑이 게임 중 방 정보(새벽빛·남은 시간·역할)를 받는다', !!roomC && roomC.phase === 'game' && !!roomC.progress && roomC.timeLeft > 0 && roomC.players.every((p) => p.role && typeof p.x === 'number'));
    await sleep(400);
    check('③ 돌아온 관제탑이 모든 학생 위치(state)를 받는다', !!C.state && C.state.p.length === 4, C.state ? String(C.state.p.length) : 'none');

    // 한 번 더 왕복 (같은 token 이 계속 쓰인다)
    const closedC = new Promise((res) => C.ws.once('close', (code) => res(code)));
    const D = client(port);
    opened.push(D);
    await D.open();
    D.send({ t: 'resume', code: A.code, token: A.token });
    const rd = await D.next((x) => x.t === 'resumed' || x.t === 'error');
    check('③ 두 번째 크게 보기도 이어받고, 앞 연결은 4000 으로 닫힌다', rd.t === 'resumed' && (await closedC) === 4000);

    // 다른 방의 관제탑 연결은 그대로 (방마다 연결 하나)
    const other = towers[1];
    check('③ 다른 방의 관제탑 연결은 영향이 없다', other.ws.readyState === 1);
    // 방 닫기 → 그 방 연결에 closed, 이어받기는 resume_failed (칸에 "방이 닫혔어요")
    other.send({ t: 'close' });
    const cl = await other.next((x) => x.t === 'closed').catch(() => null);
    check('방 닫기: closed(teacher_closed) 를 받는다', !!cl && cl.reason === 'teacher_closed');
    const E = client(port);
    opened.push(E);
    await E.open();
    E.send({ t: 'resume', code: other.code, token: other.token });
    check('닫힌 방을 이어받으면 resume_failed', (await E.error()) === 'resume_failed');
  } finally {
    for (const c of opened) {
      try {
        c.ws.terminate();
      } catch {
        /* 이미 닫힘 */
      }
    }
    await srv.stop();
  }
}

runAll(T, [() => pages(3996, ''), () => pages(3997, '/lantern'), () => rooms(3998)], 90_000);
