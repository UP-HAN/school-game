// 1장 캡처: 선생님 첫 화면 → 문제 넣기 → 놀이 방법·맵 → 자세히 설정 → 방 만들기 → QR → 학생 입장 → 대기방
// 실행: node outputs/manual/work/cap-a.mjs  (포트 3360)
import { L, step, sleep, log, watch, botQuiz } from './mlib.mjs';

const PORT = 3360;
const U = `http://localhost:${PORT}`;
const srv = await L.server(PORT);
await L.launch();
const errors = [];
try {
  const T = await L.newPage({ w: 1600, h: 900 });
  watch(T, 'teacher', errors);
  await T.goto(U + '/teacher/');
  await T.waitForSelector('#ts-modes .ts-card');
  await sleep(800);
  await step(T, 'a01-home', [
    { sel: '.teacher-badge', n: 1 },
    { sel: '#ts-h-q', n: 2 },
    { sel: '#ts-create', n: 3, at: 'left' },
  ]);
  // 문제 넣기 도구들
  await T.$eval('#ts-h-q', (e) => e.scrollIntoView({ block: 'start' }));
  await T.evaluate(() => window.scrollBy(0, -90));
  await step(T, 'a02-qtools', [
    { sel: '#ts-bank', n: 1 },
    { union: ['#ts-upload', '#ts-template', '#ts-prompt'], n: 2 },
    { sel: '#ts-example', n: 3 },
  ]);
  // 문제 은행
  await T.click('#ts-bank');
  await T.waitForSelector('.bk-row');
  await sleep(500);
  await step(T, 'a03-bank', [
    { union: ['#bk-grade', '#bk-subject'], n: 1 },
    { sel: '.bk-row button:text-is("담기")', n: 2 },
  ]);
  await T.click('.bk-row button:text-is("담기")');
  await sleep(600);
  if (await T.$eval('#dlg-bank', (d) => d.open)) await T.click('#bk-close');
  await L.waitNoToast(T, 5000);
  await T.$eval('#ts-h-q', (e) => e.scrollIntoView({ block: 'start' }));
  await T.evaluate(() => window.scrollBy(0, -90));
  await step(T, 'a04-qfilled', [
    { sel: '#ts-qcount', n: 1 },
    { sel: '.ts-grid', n: 2, pad: 4 },
    { sel: '#ts-create', n: 3 },
  ]);
  // AI 요청문
  await T.click('#ts-prompt');
  await sleep(500);
  await step(T, 'a05-prompt', [
    { union: ['#p-count', '#p-grade'], n: 1 },
    { sel: '#p-copy', n: 2 },
  ]);
  await T.click('#p-close');
  // 놀이 방법·맵
  await T.$eval('#ts-h-mode', (e) => e.scrollIntoView({ block: 'start' }));
  await T.evaluate(() => window.scrollBy(0, -80));
  await step(T, 'a06-mode-map', [
    { sel: '#ts-modes', n: 1 },
    { sel: '#ts-h-mode ~ .open-manual, .ts-head .open-manual', n: 2 },
    { sel: '#ts-maps', n: 3 },
  ]);
  // 놀이 방법 창
  await T.click('.ts-head .open-manual');
  await sleep(500);
  await step(T, 'a07-manual', [
    { sel: '#dlg-manual .manual-tabs', n: 1 },
    { sel: '#mn-pdf', n: 2, at: 'left' },
  ]);
  await T.click('#mn-close');
  // 자세히 설정
  await T.click('#ts-more summary');
  await sleep(400);
  await T.$eval('#ts-more', (e) => e.scrollIntoView({ block: 'start' }));
  await T.evaluate(() => window.scrollBy(0, -30));
  await step(T, 'a08-more', [
    { sel: '#ts-more summary', n: 1 },
    { union: ['label:has(#ts-chasers)', 'label:has(#ts-minutes)'], n: 2 },
    { sel: 'label:has(#ts-auto)', n: 3 },
    { union: ['label:has(#ts-automap)', 'label:has(#ts-norepeat)'], n: 4 },
  ]);
  await T.evaluate(() => window.scrollTo(0, 0));
  await sleep(300);
  await step(T, 'a09-create', [{ sel: '#ts-create', n: 1 }]);
  await T.click('#ts-create');
  await T.waitForFunction(() => !document.getElementById('view-teacher').hidden && /\d{4}/.test(document.getElementById('t-code').textContent));
  const code = (await T.textContent('#t-code')).trim();
  await sleep(1200);
  await T.evaluate((c) => (document.getElementById('t-link').textContent = 'lab.ches.es.kr/lantern/?room=' + c), code);
  await step(T, 'a10-lobby-empty', [
    { sel: '#t-code', n: 1 },
    { sel: '#t-qr-box', n: 2 },
    { sel: '#t-copy', n: 3 },
  ]);
  // 학생 입장
  const S = await L.newPage({ w: 1600, h: 900 });
  watch(S, 'student', errors);
  await S.goto(`${U}/?room=${code}`);
  await sleep(800);
  await step(S, 'a11-student-join', [
    { sel: '#join-code', n: 1, at: 'left' },
    { sel: '#join-name', n: 2, at: 'left' },
    { sel: '#join-form button[type=submit]', n: 3, at: 'left' },
  ]);
  await S.fill('#join-name', '하늘');
  await S.click('#join-form button[type=submit]');
  await S.waitForSelector('#view-student:not([hidden])');
  await sleep(800);
  await step(S, 'a12-student-lobby', [
    { sel: '#s-picker', n: 1 },
    { sel: '.waiting', n: 2 },
  ]);
  const bots = await L.addBots(PORT, code, L.NAMES.slice(1, 8), 'monster-gym', L.CHARS.slice(1, 8));
  await sleep(1500);
  await T.evaluate((c) => (document.getElementById('t-link').textContent = 'lab.ches.es.kr/lantern/?room=' + c), code);
  await step(T, 'a13-lobby-full', [
    { sel: '#t-players', n: 1 },
    { sel: '#t-start', n: 2 },
    { sel: '.t-more summary', n: 3 },
  ]);

  // ───── 2장: 게임 진행 ─────
  // 브라우저 학생(하늘)이 학생 역할을 맡도록 잠귀신을 봇 2명으로 정해 둔다 (캡처 준비용)
  await T.evaluate((ids) => window.__ws.send(JSON.stringify({ t: 'pickChasers', ids })), [bots[2].id, bots[5].id]);
  await sleep(500);
  await T.click('#t-start');
  await T.waitForSelector('#view-game:not([hidden])');
  await L.waitIntroGone(T);
  await sleep(1500);
  for (const b of bots) {
    b.syncPos();
    b.anchor = [b.x, b.y, 260];
  }
  // 봇들이 퀴즈 수첩으로 조금씩 푼다 (리포트·새벽빛이 채워지게)
  const quiz = Promise.all(bots.map((b, i) => sleep(i * 300).then(() => b.task(() => botQuiz(b, 6, 0.65)))));
  await sleep(3000);
  await L.waitClear(T, 6000);
  await step(T, 'b01-game-teacher', [
    { sel: '#g-gauge', n: 1 },
    { sel: '.hud-right .moon', n: 2 },
    { sel: '#g-side', n: 3 },
    { sel: '#g-tmenu-btn', n: 4, at: 'left' },
    { sel: '#g-hint', n: 5, at: 'left' },
  ]);
  await L.waitIntroGone(S);
  // 학생(하늘)을 무대의 랜턴 앞으로 걸어가게 한다 (화면 아래 안내 줄이 할 일을 알려 준다)
  await L.walkPage(S, 'monster-gym', 1400, 330, 40).catch((e) => log('walk', e.message));
  await L.waitClear(S, 6000);
  await step(S, 'b02-game-student', [
    { sel: '#g-gauge', n: 1 },
    { sel: '#g-hint', n: 2, at: 'left' },
    { sel: '#g-notebook', n: 3, at: 'left' },
  ]);
  await quiz;
  await T.click('#g-tmenu-btn');
  await sleep(400);
  await step(T, 'b03-tmenu', [
    { sel: '#g-reveal', n: 1, at: 'left' },
    { sel: '#g-report', n: 2, at: 'left' },
    { sel: '#g-next-btn', n: 3, at: 'left' },
    { sel: '#g-end', n: 4, at: 'left' },
  ]);
  await T.click('#g-report');
  await T.waitForFunction(() => document.getElementById('dlg-report').open);
  await sleep(1200);
  await step(T, 'b04-report', [
    { sel: '#r-body', n: 1, pad: 2 },
    { sel: '#r-csv', n: 2, at: 'left' },
  ]);
  await T.click('#r-close');
  await sleep(300);
  if (await T.$eval('#g-tmenu', (e) => e.hidden)) await T.click('#g-tmenu-btn');
  await T.click('#g-end');
  await T.waitForSelector('#view-teacher:not([hidden])');
  await sleep(1200);
  await T.evaluate((c) => (document.getElementById('t-link').textContent = 'lab.ches.es.kr/lantern/?room=' + c), code);
  await T.$eval('#t-report', (e) => e.scrollIntoView({ block: 'center' }));
  await step(T, 'b05-after', [
    { sel: '#q-status', n: 1 },
    { sel: '#t-report', n: 2 },
  ]);
  for (const b of bots) b.ws.close();
} catch (e) {
  log('ERR', e.stack || e);
}
log('ERRORS', JSON.stringify(errors));
await L.closeBrowser();
await srv.stop();
process.exit(0);
