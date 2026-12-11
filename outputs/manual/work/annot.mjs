// 캡처 위에 빨간 박스·번호 원을 겹쳐 그리는 SVG (설명서 HTML 과 미리보기가 같이 쓴다)
export const RED = '#e3262e';

export function overlaySvg(info) {
  const { w, h, boxes } = info;
  const R = 26; // 번호 원 반지름 (1600 너비 기준)
  const parts = [];
  for (const b of boxes) {
    parts.push(
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8" fill="none" stroke="#fff" stroke-width="10" opacity=".85"/>` +
        `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8" fill="none" stroke="${RED}" stroke-width="6"/>`,
    );
  }
  for (const b of boxes) {
    if (!b.n) continue;
    // 번호 원: 박스 왼쪽 위 모서리 바깥. 화면 밖으로 나가면 안쪽으로 당긴다
    let cx = b.x - 4;
    let cy = b.y - 4;
    if (b.at === 'right') cx = b.x + b.w + 4;
    if (b.at === 'below') cy = b.y + b.h + 4;
    if (b.at === 'left') (cx = b.x - R - 10), (cy = b.y + b.h / 2);
    if (b.at === 'in') (cx = b.x + R + 8), (cy = b.y + R + 8);
    cx = Math.min(Math.max(cx, R + 3), w - R - 3);
    cy = Math.min(Math.max(cy, R + 3), h - R - 3);
    parts.push(
      `<circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="#fff"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${RED}"/>` +
        `<text x="${cx}" y="${cy + 1}" text-anchor="middle" dominant-baseline="central" font-size="31" font-weight="800" fill="#fff" font-family="'Malgun Gothic', sans-serif">${b.n}</text>`,
    );
  }
  return `<svg class="ov" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
}

// 번호 → 동그라미 숫자 글자
export const circ = (n) => '①②③④⑤⑥⑦⑧⑨⑩'[n - 1] || String(n);
