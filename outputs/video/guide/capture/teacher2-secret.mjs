// 선생님 영상 v2: 대기방 「설정 바꾸기」 → 잠귀신 몰래 정하기 화면 한 장 (teacher2.mjs 에서 실패한 부분만 다시)
// 사용: node teacher2-secret.mjs  (PORT=3372)
import fs from 'node:fs';
import * as L from './lib.mjs';
const { sleep, log, shot } = L;
const PORT = Number(process.env.PORT || 3372);
const MAP = 'night-park';
const srv = await L.server(PORT, {});
await L.launch();
const page = await L.newPage();
page.on('dialog', (d) => d.accept());
const out = {};
const rectOf = (s) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }, s);
let bots = [];
try {
  await page.goto(`http://127.0.0.1:${PORT}/teacher/`);
  await sleep(1000);
  await page.evaluate((qs) => {
    const rows = qs.questions.map((q) => ({ q: q.q, a: q.a, wrong: [0, 1, 2].map((k) => (q.wrong || [])[k] || ''), alts: '' }));
    localStorage.setItem('sg-qdraft', JSON.stringify({ title: qs.title, rows }));
  }, L.QSET);
  await page.reload();
  await sleep(1200);
  await page.click(`#ts-maps [data-id="${MAP}"], #ts-maps [data-map="${MAP}"]`).catch(() => {});
  await page.click('#ts-create');
  await page.waitForSelector('#view-teacher:not([hidden])', { timeout: 8000 });
  const code = await page.evaluate(() => document.getElementById('t-code').textContent.trim());
  bots = await L.addBots(PORT, code, L.NAMES.slice(0, 8), MAP, ['cat', ...L.CHARS.slice(1, 8)]);
  await sleep(1500);
  await page.evaluate(() => (document.querySelector('#view-teacher details.t-more').open = true));
  await page.check('#t-norepeat');
  await sleep(400);
  await page.click('#t-pick-toggle');
  await sleep(500);
  // 세 번째 학생(구름)을 몰래 잠귀신으로 (줄이 다시 그려지므로 매번 새로 찾는다)
  await page.locator('#t-pick-rows label.pick-row', { hasText: '구름' }).locator('input').check();
  await page.waitForFunction(() => [...document.querySelectorAll('#t-pick-rows input')].some((i) => i.checked), null, { timeout: 5000 });
  await sleep(800);
  await page.evaluate(() => document.getElementById('t-pick').scrollIntoView({ block: 'center' }));
  await sleep(500);
  await shot(page, 'v2_secret');
  for (const s of ['#t-pick', '#t-pick-toggle', '#t-pick-rows', '#t-pick-hint', '#t-norepeat', '#t-auto', '#t-automap', '#t-hint']) out[s] = await rectOf(s);
  out.picked = await page.evaluate(() => { const i = [...document.querySelectorAll('#t-pick-rows input')].find((i) => i.checked); const r = i.closest('label').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; });
} catch (e) {
  log('FATAL', e.stack || e.message);
}
const f = L.SHOTS + 'v2_rects.json';
const all = JSON.parse(fs.readFileSync(f, 'utf8'));
all.secret = out;
fs.writeFileSync(f, JSON.stringify(all, null, 1));
for (const b of bots) b.dead = true;
await L.closeBrowser();
await srv.stop();
process.exit(0);
