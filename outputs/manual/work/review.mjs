// 확인용: manual.html 의 쪽들을 그림으로 저장 (outputs/manual/review/p01.jpg …). 실행: node review.mjs [쪽 번호…]
import fs from 'node:fs';
import { L, MANUAL } from './mlib.mjs';

const OUT = process.env.REVIEW_DIR || 'C:/Users/HAN/AppData/Local/Temp/claude/s/888885758245/scratchpad/manual-review/';
fs.mkdirSync(OUT, { recursive: true });
const want = process.argv.slice(2).map(Number);
await L.launch();
const page = await L.newPage({ w: 794, h: 1123 });
await page.goto('file:///' + MANUAL + 'manual.html');
await page.waitForFunction(() => window.__done === true);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
const pages = await page.$$('.page');
for (let i = 0; i < pages.length; i++) {
  if (want.length && !want.includes(i + 1)) continue;
  await pages[i].screenshot({ path: OUT + 'p' + String(i + 1).padStart(2, '0') + '.jpg', type: 'jpeg', quality: 70 });
}
console.log('pages', pages.length);
await L.closeBrowser();
process.exit(0);
