// 설명서 만들기: 캡처(shots/) + 박스 자리(shots.json) + 글(content.mjs) → manual.html → A4 PDF
// 실행: node outputs/manual/work/build.mjs
// 결과: outputs/manual/manual.html, outputs/manual/선생님_따라하기_설명서.pdf, outputs/code/client/guide/teacher-manual.pdf
import fs from 'node:fs';
import { L, SHOTS, MANUAL } from './mlib.mjs';
import { overlaySvg } from './annot.mjs';
import { CHAPTERS, FAQ, TITLE, GAME, DATE, ADDR } from './content.mjs';

const PRINT = MANUAL + 'print/';
const OUT_PDF = MANUAL + '선생님_따라하기_설명서.pdf';
const CLIENT_PDF = 'C:/Users/HAN/Desktop/Workspace/school-game/outputs/code/client/guide/teacher-manual.pdf';
const db = JSON.parse(fs.readFileSync(SHOTS + 'shots.json', 'utf8'));
fs.mkdirSync(PRINT, { recursive: true });

// ① 인쇄용 그림: 1600×900 → 1280×720 JPEG (파일 크기 줄이기). 박스는 SVG 라 원래 좌표 그대로.
const used = CHAPTERS.flatMap((c) => c.steps.map((s) => s.shot));
const missing = used.filter((n) => !db[n] || !fs.existsSync(SHOTS + n + '.jpg'));
if (missing.length) throw new Error('캡처가 없어요: ' + missing.join(', '));
await L.launch();
const conv = await L.newPage({ w: 400, h: 300 });
const Q = Number(process.env.JPEG_Q || 0.74);
for (const n of [...used, 'b01-game-teacher']) {
  const b64 = fs.readFileSync(SHOTS + n + '.jpg').toString('base64');
  const out = await conv.evaluate(
    async ([b64, q]) => {
      const img = new Image();
      img.src = 'data:image/jpeg;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, 0, 0, 1280, 720);
      return c.toDataURL('image/jpeg', q).split(',')[1];
    },
    [b64, Q],
  );
  fs.writeFileSync(PRINT + n + '.jpg', Buffer.from(out, 'base64'));
}

// ② HTML
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// 설명 글 속 "(4장)" 같은 것은 그대로 둔다. 글은 content.mjs 에서 직접 쓴 고정 글이라 HTML 을 허용한다.
// crop = [x, y, w] (1600×900 기준, 높이는 w×9/16): 작은 글씨가 있는 단계는 그 부분만 크게 보여 준다
function fig(n, crop) {
  const inner = `<img src="print/${n}.jpg" alt="">${overlaySvg(db[n])}`;
  if (!crop) return `<div class="fig">${inner}</div>`;
  const { w: W, h: H } = db[n];
  const [x, y, w] = crop;
  const h = (w * 9) / 16;
  const st = `width:${(W / w) * 100}%;height:${(H / h) * 100}%;left:${(-x / w) * 100}%;top:${(-y / h) * 100}%`;
  return `<div class="fig crop"><div class="zoom" style="${st}">${inner}</div></div>`;
}
function stepHtml(ch, i, s) {
  const id = `${ch}-${i + 1}`;
  const items = s.items
    .map((t, k) => `<li><span class="num">${k + 1}</span><span>${t}</span></li>`)
    .join('');
  return `<section class="blk step" data-toc="${esc(s.title)}" data-no="${id}">
    <h3><span class="no">${id}</span>${esc(s.title)}</h3>
    ${fig(s.shot, s.crop)}
    <ol class="items">${items}</ol>
    ${s.tip ? `<p class="tip"><b>알아 두기</b> ${s.tip}</p>` : ''}
  </section>`;
}
const chapterNo = ['1', '2', '3', '4', '5'];
let body = '';
CHAPTERS.forEach((c, ci) => {
  body += `<section class="blk chap" data-chap="${ci + 1}" data-title="${esc(c.title)}">
    <p class="chap-no">${chapterNo[ci]}장</p><h2>${esc(c.title)}</h2><p class="lead">${c.lead}</p></section>`;
  c.steps.forEach((s, i) => (body += stepHtml(ci + 1, i, s)));
});
body += `<section class="blk chap" data-chap="5" data-title="자주 묻는 것">
  <p class="chap-no">5장</p><h2>자주 묻는 것</h2><p class="lead">수업하다 자주 생기는 궁금증을 모았어요.</p></section>`;
FAQ.forEach(([q, a], i) => (body += `<section class="blk faq" data-toc-faq="${esc(q)}"><p class="q"><span>Q${i + 1}</span>${esc(q)}</p><p class="a">${a}</p></section>`));
body += `<section class="blk endnote"><p>주소 다시 보기 — 학생: <b>${ADDR.student}</b> · 선생님: <b>${ADDR.teacher}</b> · 사용법 영상: <b>${ADDR.guide}</b></p>
  <p class="small">이 설명서의 화면은 시험용 서버에서 찍었어요. 방 번호·학생 이름은 예시이고, 실제 화면과 글자가 조금 다를 수 있어요.</p></section>`;

const cover = `<div class="page cover">
  <div class="cv-top"><p class="cv-game">${GAME}</p><h1>${TITLE}</h1>
  <p class="cv-sub">화면을 보며 하나씩 따라 하는 교실 술래잡기 퀴즈 게임 안내</p></div>
  <div class="cv-fig">${`<div class="fig"><img src="print/b01-game-teacher.jpg" alt=""></div>`}</div>
  <div class="cv-how"><p><b>이 설명서 보는 법</b> 그림 속 <span class="cv-box">빨간 박스</span>의 번호 <span class="num">1</span> <span class="num">2</span> 와 아래 설명 번호가 짝이에요. 번호 순서대로 누르면 돼요.</p></div>
  <div class="cv-foot"><p>선생님 주소 <b>${ADDR.teacher}</b></p><p>학생 주소 <b>${ADDR.student}</b></p><p class="cv-date">${DATE}</p></div>
</div>`;
const toc = `<div class="page tocpage"><h2 class="toc-h">차례</h2><div id="toc"></div></div>`;

const css = fs.readFileSync(new URL('./manual.css', import.meta.url), 'utf8');
const script = `
(() => {
  const pool = [...document.querySelectorAll('#pool > .blk')];
  const book = document.getElementById('book');
  let page = null, inner = null, chapTitle = '', n = 2; // 1 = 표지, 2 = 차례
  const toc = [];
  function newPage() {
    n++;
    page = document.createElement('div');
    page.className = 'page content';
    page.innerHTML = '<header class="ph"><span>${esc(GAME)} · ${esc(TITLE)}</span><span class="ph-ch"></span></header><div class="inner"></div><footer class="pf">' + n + '</footer>';
    page.querySelector('.ph-ch').textContent = chapTitle;
    book.appendChild(page);
    inner = page.querySelector('.inner');
  }
  const fits = () => inner.scrollHeight <= inner.clientHeight + 1;
  for (const b of pool) {
    if (b.classList.contains('chap')) {
      chapTitle = b.dataset.chap + '장 ' + b.dataset.title;
      newPage();
      toc.push({ kind: 'chap', text: chapTitle, page: n });
    }
    if (!page) newPage();
    inner.appendChild(b);
    if (!fits() && inner.children.length > 1) {
      newPage();
      inner.appendChild(b);
    }
    if (b.dataset.toc) toc.push({ kind: 'step', text: b.dataset.no + ' ' + b.dataset.toc, page: n });
    if (!fits()) console.warn('OVERFLOW', b.dataset.no || b.className, n);
  }
  const t = document.getElementById('toc');
  t.innerHTML = toc.map((e) => '<p class="toc-' + e.kind + '"><span>' + e.text + '</span><i></i><b>' + e.page + '</b></p>').join('');
  window.__pages = n;
  window.__done = true;
})();`;

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${TITLE} · ${GAME}</title><style>${css}</style></head>
<body>${cover}${toc}<div id="book"></div><div id="pool">${body}</div><script>${script}</script></body></html>`;
const HTML = MANUAL + 'manual.html';
fs.writeFileSync(HTML, html);

// ③ PDF
const page = await L.newPage({ w: 794, h: 1123 });
const warns = [];
page.on('console', (m) => m.type() === 'warning' && warns.push(m.text()));
await page.goto('file:///' + HTML);
await page.waitForFunction(() => window.__done === true);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
const pages = await page.evaluate(() => window.__pages);
await page.pdf({ path: OUT_PDF, format: 'A4', printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
fs.mkdirSync(CLIENT_PDF.replace(/\/[^/]+$/, ''), { recursive: true });
fs.copyFileSync(OUT_PDF, CLIENT_PDF);
const size = fs.statSync(OUT_PDF).size;
const steps = CHAPTERS.reduce((a, c) => a + c.steps.length, 0);
console.log(JSON.stringify({ pages, steps, faq: FAQ.length, bytes: size, MB: (size / 1048576).toFixed(2), warns }));
await L.closeBrowser();
process.exit(0);
