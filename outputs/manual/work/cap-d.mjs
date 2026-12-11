// 4장 캡처: 새로 생긴 기능 (내 문제 목록·몰래 정하기·지난 판 빼기·자동 시작·다음 판 설정·딴짓 표시)
// 실행: node outputs/manual/work/cap-d.mjs  (포트 3362, 3363)
import { L, step, sleep, log, watch } from './mlib.mjs';

const BANK = 'C:/Users/HAN/Desktop/Workspace/school-game/outputs/code/client/bank/';
const F1 = BANK + '6학년_사회_2학기3단원_1_세계의_인구_분포.xlsx';
const errors = [];
const hideTab = (p, v) =>
  p.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, v);
const center = (p, sel) => p.$eval(sel, (e) => e.scrollIntoView({ block: 'center' }));
const realLink = (p) =>
  p.evaluate(() => {
    const c = document.getElementById('t-code').textContent.trim();
    document.getElementById('t-link').textContent = 'lab.ches.es.kr/lantern/?room=' + c;
  });

await L.launch();
// ───────── 3362: 내 문제 목록 → 대기방 → 게임 → 다음 판 ─────────
{
  const PORT = 3362;
  const U = `http://localhost:${PORT}`;
  const srv = await L.server(PORT);
  let bots = [];
  try {
    const T = await L.newPage({ w: 1600, h: 900 });
    watch(T, 'teacher', errors);
    await T.goto(U + '/teacher/');
    await T.waitForSelector('#ts-modes .ts-card');
    // 문제 은행에서 내 목록에 담기
    await T.click('#ql-bank');
    await T.waitForSelector('.bk-row');
    await sleep(400);
    const libBtns = await T.$$('.bk-row button:text-is("내 목록에 담기")');
    await libBtns[1].click();
    await T.waitForFunction(() => document.querySelectorAll('#ql-rows .ql-row').length === 1);
    await libBtns[2].click();
    await T.waitForFunction(() => document.querySelectorAll('#ql-rows .ql-row').length === 2);
    await sleep(300);
    await step(T, 'd01-bank-lib', [{ sel: '.bk-row button:text-is("내 목록에 담기") >> nth=1', n: 1, at: 'left' }]);
    await T.click('#bk-close');
    // 엑셀 올리기로 하나 더
    await T.setInputFiles('#ql-files', [F1]);
    await T.waitForFunction(() => document.querySelectorAll('#ql-rows .ql-row').length === 3);
    await T.selectOption('#ql-rotate', 'seq');
    await L.waitNoToast(T, 5000);
    await T.$eval('#ql-box', (e) => e.scrollIntoView({ block: 'start' }));
    await T.evaluate(() => window.scrollBy(0, -40));
    await step(T, 'd02-qlib', [
      { union: ['#ql-upload', '#ql-bank', '#ql-draft'], n: 1 },
      { sel: '#ql-rows', n: 2, at: 'left' },
      { sel: '.ql-rotate', n: 3 },
      { union: ['#ql-export', '#ql-import'], n: 4 },
    ]);
    // 방 만들기 (목록으로)
    await T.evaluate(() => window.scrollTo(0, 0));
    await T.click('#ts-create');
    await T.waitForFunction(() => !document.getElementById('view-teacher').hidden && /\d{4}/.test(document.getElementById('t-code').textContent));
    const code = (await T.textContent('#t-code')).trim();
    bots = await L.addBots(PORT, code, L.NAMES.slice(1, 8), 'monster-gym', L.CHARS.slice(1, 8));
    const S = await L.newPage({ w: 1280, h: 800 });
    watch(S, 'student', errors);
    await S.goto(`${U}/?room=${code}`);
    await S.fill('#join-name', '하늘');
    await S.press('#join-name', 'Enter');
    await S.waitForSelector('#view-student:not([hidden])');
    await sleep(1200);
    await realLink(T);
    await T.click('.t-more summary');
    await sleep(500);
    await center(T, '#q-status');
    await step(T, 'd03-lobby-qlist', [
      { sel: '#q-status', n: 1 },
    ]);
    await center(T, '#t-qrotate');
    await step(T, 'd03b-lobby-qrotate', [
      { sel: 'label:has(#t-qrotate)', n: 1, at: 'left' },
    ]);
    // 몰래 정하기 + 지난 판 빼기
    await T.click('#t-pick-toggle');
    await sleep(400);
    await T.locator('#t-pick-rows input[type=checkbox]').nth(2).check();
    await sleep(300);
    await T.locator('#t-pick-rows input[type=checkbox]').nth(5).check();
    await T.check('#t-norepeat');
    await sleep(600);
    await center(T, '#t-pick');
    await step(T, 'd04-pick', [
      { sel: '#t-pick-toggle', n: 1, at: 'left' },
      { sel: '#t-pick', n: 2, at: 'left' },
      { sel: 'label:has(#t-norepeat)', n: 3, at: 'left' },
    ]);
    // 꿈도둑을 찾아라에서도 같은 자리
    await T.selectOption('#t-mode', 'mafia');
    await sleep(800);
    await center(T, '#t-pick-toggle');
    await step(T, 'd05-pick-mafia', [
      { union: ['#t-pick-toggle', 'label:has(#t-norepeat)'], n: 1, at: 'left' },
    ]);
    await T.selectOption('#t-mode', 'sleep-tag');
    await sleep(600);
    // 자동 시작 + 맵 무작위
    await T.selectOption('#t-auto', '20');
    await sleep(400);
    await T.check('#t-automap');
    await sleep(600);
    await center(T, '#t-auto');
    await step(T, 'd06-auto', [
      { sel: 'label:has(#t-auto)', n: 1, at: 'left' },
      { sel: 'label:has(#t-automap)', n: 2, at: 'below' },
    ]);
    await T.selectOption('#t-auto', '0');
    await sleep(400);
    // 딴짓 표시 (대기방)
    await hideTab(S, true);
    await T.waitForFunction(() => document.querySelectorAll('#t-players .away-dot.is-away').length === 1, null, { timeout: 6000 }).catch(() => log('WARN no away lobby'));
    await sleep(800);
    await T.click('.t-more summary');
    await sleep(300);
    await center(T, '#t-players');
    await step(T, 'd07-away-lobby', [{ sel: '#t-players > *:has(.away-dot.is-away)', n: 1 }]);
    // 게임 시작
    await T.evaluate(() => window.scrollTo(0, 0));
    await T.click('#t-start');
    await T.waitForSelector('#view-game:not([hidden])');
    await L.waitIntroGone(T);
    for (const b of bots) {
      b.syncPos();
      b.anchor = [b.x, b.y, 260];
    }
    await sleep(4000);
    await L.waitClear(T, 6000);
    await step(T, 'd08-away-game', [
      { sel: '#g-side-body .away-legend', n: 1, at: 'right' },
      { sel: '#g-side-body .side-row:has(.away-dot.is-away)', n: 2, at: 'right' },
    ]);
    // 다음 판 설정
    await T.click('#g-tmenu-btn');
    await sleep(300);
    await T.click('#g-next-btn');
    await sleep(400);
    const sels = await T.$$('#nx-body select');
    await sels[0].selectOption('mafia');
    await T.waitForFunction(() => document.getElementById('g-nextline').textContent.includes('꿈도둑'));
    await sels[1].selectOption('night-park');
    await T.waitForFunction(() => document.getElementById('g-nextline').textContent.includes('놀이공원'));
    await sleep(500);
    await step(T, 'd09-next-dialog', [
      { union: ['#nx-body select >> nth=0', '#nx-body select >> nth=1'], n: 1, at: 'left' },
      { sel: '#nx-close', n: 2, at: 'left' },
    ]);
    await T.click('#nx-close');
    await sleep(400);
    if (!(await T.$eval('#g-tmenu', (e) => e.hidden))) await T.click('#g-tmenu-btn');
    await sleep(400);
    await step(T, 'd10-nextline', [{ sel: '#g-nextline', n: 1, at: 'left' }]);
    await T.click('#g-tmenu-btn');
    await T.click('#g-end');
    await T.waitForSelector('#view-teacher:not([hidden])');
    await T.waitForFunction(() => document.getElementById('q-status').textContent.includes('2/3'), null, { timeout: 6000 }).catch(() => log('WARN q 2/3'));
    await sleep(1000);
    await realLink(T);
    await step(T, 'd11-lobby-applied', [
      { sel: '.t-more summary', n: 1 },
    ]);
    await center(T, '#q-status');
    await step(T, 'd11b-lobby-qnext', [{ sel: '#q-status', n: 1 }]);
  } catch (e) {
    log('ERR', e.stack || e);
  }
  for (const b of bots) b.ws.close();
  await L.closeBrowser();
  await srv.stop();
  await L.launch();
}

// ───────── 3363: 판이 끝나면 자동 시작 (1분을 3초로 줄인 시험 서버) ─────────
{
  const PORT = 3363;
  const U = `http://localhost:${PORT}`;
  const srv = await L.server(PORT, { minuteMs: 3000 });
  let bots = [];
  try {
    const T = await L.newPage({ w: 1600, h: 900 });
    watch(T, 'teacher2', errors);
    await T.goto(U + '/teacher/');
    await T.waitForSelector('#ts-modes .ts-card');
    await T.click('#ts-example');
    await T.click('#ts-more summary');
    await T.selectOption('#ts-minutes', { index: 0 });
    await T.selectOption('#ts-auto', '20');
    await sleep(300);
    await T.check('#ts-automap');
    await T.click('#ts-create');
    await T.waitForFunction(() => !document.getElementById('view-teacher').hidden && /\d{4}/.test(document.getElementById('t-code').textContent));
    const code = (await T.textContent('#t-code')).trim();
    bots = await L.addBots(PORT, code, L.NAMES.slice(0, 6), 'monster-gym', L.CHARS.slice(0, 6));
    await sleep(800);
    await T.click('#t-start');
    await T.waitForSelector('#view-game:not([hidden])');
    await T.waitForSelector('#g-over-auto:not([hidden])', { timeout: 60000 });
    await sleep(1500);
    await step(T, 'd12-over-auto', [{ sel: '#g-over-auto', n: 1, at: 'left' }]);
  } catch (e) {
    log('ERR', e.stack || e);
  }
  for (const b of bots) b.ws.close();
  await srv.stop();
}
log('ERRORS', JSON.stringify(errors));
await L.closeBrowser();
process.exit(0);
