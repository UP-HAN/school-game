// 3장 캡처: 관제탑 (방 여러 개를 한 화면에서). 실행: node outputs/manual/work/cap-c.mjs  (포트 3361)
import { L, step, sleep, log, watch } from './mlib.mjs';

const PORT = 3361;
const U = `http://localhost:${PORT}`;
const srv = await L.server(PORT);
await L.launch();
const errors = [];
const hideTab = (p, v) =>
  p.evaluate((v) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, v);
const cell = (n) => `.tw-cell:has(.tw-label:text-is("방 ${n}"))`;
try {
  const T = await L.newPage({ w: 1600, h: 900 });
  watch(T, 'teacher', errors);
  await T.goto(U + '/teacher/');
  await T.waitForSelector('#ts-modes .ts-card');
  await T.click('#ts-example');
  await sleep(600);
  await L.waitNoToast(T, 5000);
  await step(T, 'c01-tower-btn', [{ sel: '#ts-tower', n: 1 }]);
  await T.click('#ts-tower');
  await T.waitForSelector('#tw-add');
  await sleep(800);
  await step(T, 'c02-tower-empty', [
    { sel: '#tw-add', n: 1 },
    { sel: '.tw-sum', n: 2 },
    { sel: '.tw-back', n: 3, at: 'left' },
  ]);
  for (let i = 0; i < 3; i++) {
    await T.click('#tw-add');
    await T.waitForFunction((n) => [...document.querySelectorAll('.tw-code')].filter((e) => /\d{4}/.test(e.textContent)).length >= n, i + 1);
    await sleep(1300);
  }
  const codes = await T.$$eval('.tw-code', (es) => es.map((e) => e.textContent.trim()));
  log('codes', codes);
  await sleep(800);
  await step(T, 'c03-tower-lobby', [
    { sel: '#tw-add', n: 1, at: 'below' },
    { union: [cell(1) + ' .tw-code', cell(1) + ' .tw-qr'], n: 2 },
    { sel: cell(1) + ' .tw-btns', n: 3 },
    { sel: '#tw-startall', n: 4, at: 'below' },
  ]);
  // 학생 들어오기: 방 1·2 에 봇 4~5명씩, 방 2 에는 브라우저 학생 1명
  const bots1 = await L.addBots(PORT, codes[0], L.NAMES.slice(0, 5), 'monster-gym', L.CHARS.slice(0, 5));
  const bots2 = await L.addBots(PORT, codes[1], L.NAMES.slice(5, 9), 'monster-gym', L.CHARS.slice(4, 8));
  const S = await L.newPage({ w: 1280, h: 800 });
  watch(S, 'student', errors);
  await S.goto(`${U}/?room=${codes[1]}`);
  await S.fill('#join-name', '새봄');
  await S.press('#join-name', 'Enter');
  await S.waitForSelector('#view-student:not([hidden])');
  await sleep(1500);
  await step(T, 'c04-tower-settings', [
    { sel: cell(1) + ' .tw-names', n: 1, at: 'left' },
    { union: [cell(1) + ' .tw-qnow', cell(1) + ' label.tw-maplabel >> nth=3'], n: 2, at: 'left' },
  ]);
  // 칸 안 설정을 아래로 내려 체크 칸까지 보이게
  await T.$eval(cell(1) + ' .tw-side', (e) => {
    let x = e;
    while (x && x.scrollHeight <= x.clientHeight + 2) x = x.parentElement;
    if (x) x.scrollTop = x.scrollHeight;
  });
  await sleep(400);
  await step(T, 'c04b-tower-settings2', [
    { sel: cell(1) + ' label.tw-maplabel >> nth=3', n: 1, at: 'left' },
    { union: [cell(1) + ' .tw-check >> nth=0', cell(1) + ' .tw-check >> nth=1'], n: 2, at: 'left' },
  ]);
  // 방 1 시작
  await T.click(cell(1) + ' .tw-btns .btn.primary');
  await T.waitForFunction(() => document.querySelector('.tw-cell')?.dataset.phase === 'game', null, { timeout: 15000 });
  await sleep(6000);
  for (const b of bots1) {
    b.syncPos();
    b.anchor = [b.x, b.y, 260];
  }
  // 방 2 시작 + 학생 하나가 다른 화면
  await T.click(cell(2) + ' .tw-btns .btn.primary');
  await sleep(5000);
  for (const b of bots2) {
    b.syncPos();
    b.anchor = [b.x, b.y, 260];
  }
  await hideTab(S, true);
  await T.waitForFunction(() => [...document.querySelectorAll('.tw-awayline')].some((e) => !e.hidden), null, { timeout: 8000 }).catch(() => log('WARN no awayline'));
  await sleep(2500);
  await step(T, 'c05-tower-game', [
    { sel: cell(1) + ' .tw-mapbox', n: 1 },
    { sel: cell(1) + ' .tw-nums', n: 2 },
    { sel: cell(1) + ' .tw-tools', n: 3 },
    { sel: '#tw-dots', n: 4 },
    { sel: cell(2) + ' .tw-awayline', n: 5 },
  ]);
  // 다음 판 설정 판
  await T.click(cell(1) + ' .tw-tools .btn:first-child');
  await sleep(500);
  const sels = await T.$$(cell(1) + ' .tw-nextbox select');
  if (sels[1]) await sels[1].selectOption('moon-library');
  await sleep(800);
  await step(T, 'c06-tower-next', [
    { sel: cell(1) + ' .tw-nextbox', n: 1, pad: 2 },
    { sel: cell(1) + ' .tw-nexthead .btn', n: 2, at: 'left' },
  ]);
  await T.click(cell(1) + ' .tw-nexthead .btn');
  await sleep(600);
  await step(T, 'c07-tower-nextsum', [{ sel: cell(1) + ' .tw-nextsum', n: 1 }]);
  // 크게 보기
  await T.click(cell(1) + ' .tw-tools .btn:nth-child(2)');
  await sleep(4500);
  await step(T, 'c08-tower-big', [
    { sel: '.tw-big-bar b', n: 1, at: 'below' },
    { sel: '#tw-big-back', n: 2, at: 'left' },
  ]);
  await T.click('#tw-big-back');
  await sleep(2500);
  // 새로 고침
  await T.reload();
  await sleep(4500);
  await step(T, 'c09-tower-reload', [
    { sel: cell(1), n: 1, pad: 2 },
    { sel: cell(2), n: 2, pad: 2 },
  ]);
  for (const b of [...bots1, ...bots2]) b.ws.close();
} catch (e) {
  log('ERR', e.stack || e);
}
log('ERRORS', JSON.stringify(errors));
await L.closeBrowser();
await srv.stop();
process.exit(0);
