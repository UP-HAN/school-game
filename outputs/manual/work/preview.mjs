// 박스를 겹친 캡처를 그림 파일로 저장 (확인용 + 보관용): outputs/manual/annotated/<이름>.jpg
// 실행: node preview.mjs [이름 앞부분...]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { L, SHOTS, MANUAL } from './mlib.mjs';
import { overlaySvg } from './annot.mjs';

const OUT = MANUAL + 'annotated/';
fs.mkdirSync(OUT, { recursive: true });
const db = JSON.parse(fs.readFileSync(SHOTS + 'shots.json', 'utf8'));
const want = process.argv.slice(2);
const names = Object.keys(db).filter((n) => !want.length || want.some((w) => n.startsWith(w)));
await L.launch();
const page = await L.newPage({ w: 1600, h: 900 });
for (const n of names) {
  const info = db[n];
  const img = 'data:image/jpeg;base64,' + fs.readFileSync(SHOTS + n + '.jpg').toString('base64');
  await page.setContent(
    `<style>html,body{margin:0}.f{position:relative;width:${info.w}px;height:${info.h}px}.f img,.f svg{position:absolute;inset:0;width:100%;height:100%}</style><div class="f"><img src="${img}">${overlaySvg(info)}</div>`,
  );
  await page.waitForFunction(() => document.querySelector('img').complete);
  await page.locator('.f').screenshot({ path: OUT + n + '.jpg', type: 'jpeg', quality: 80 });
}
console.log('annotated', names.length);
await L.closeBrowser();
process.exit(0);
