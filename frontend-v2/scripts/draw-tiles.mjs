import { writeFileSync } from 'node:fs';

const ink = '#26312a';
const jade = '#136347';
const vermilion = '#a82332';
const numbers = '一二三四五六七八九';
const faces = new Map();
const text = (char, y, size, fill) => `<text x="50" y="${y}" text-anchor="middle" font-family="KaiTi,STKaiti,Kaiti SC,Noto Serif CJK SC,SimSun,serif" font-size="${size}" font-weight="600" fill="${fill}">${char}</text>`;

function bamboo(x, y, height, color = jade, angle = 0) {
  return `<g data-pip="" transform="translate(${x} ${y}) rotate(${angle}) scale(1 ${height / 38})">
    <path fill="${color}" d="M-4.7-18 Q0-21 4.7-18 C7-15 4.2-11.5 4.4-5.2 Q4.5-3.4 6.1-2.1 Q7 0 6.1 2.1 Q4.5 3.4 4.4 5.2 C4.2 11.5 7 15 4.7 18 Q0 21-4.7 18 C-7 15-4.2 11.5-4.4 5.2 Q-4.5 3.4-6.1 2.1 Q-7 0-6.1-2.1 Q-4.5-3.4-4.4-5.2 C-4.2-11.5-7-15-4.7-18Z"/>
    <path d="M-2-15 Q-3-10-2-5 M-2 5 Q-3 10-2 15 M-4.3 0 Q0 1.2 4 0" fill="none" stroke="#edf2d1" stroke-opacity=".82" stroke-width="1.65" stroke-linecap="round"/>
  </g>`;
}

const bird = `<g data-pip="" stroke-linejoin="round">
  <path d="M46 94C32 98 22 115 18 121c15 0 35-7 48-16 14-11 21-28 21-44C77 68 66 78 56 86Z" fill="#164f3e"/>
  <path d="M49 85C58 88 75 80 84 64 90 51 86 35 75 29 77 41 65 52 57 59 48 65 44 73 49 85Z" fill="#2e7654"/>
  <path d="M52 86C61 75 78 66 80 48 M49 95C57 93 72 81 78 74 M37 108C47 105 55 99 62 95" fill="none" stroke="#b2c891" stroke-width="2.1" stroke-linecap="round"/>
  <path d="M31 58C24 52 22 46 25 39 30 30 40 32 45 38 49 44 43 50 46 55 49 59 57 61 64 60 68 75 59 86 46 88 32 91 26 79 29 69Z" fill="#176347"/>
  <path d="M38 43c-5 1-7 7-3 12 3 4 7 5 9 10 6 9 0 15-7 15 12 5 23-5 24-14-10-2-17-6-20-11-2-4 0-7-3-12Z" fill="#cedbab"/>
  <path d="M26 42 15 47l11 3Z" fill="#a82332"/>
  <circle cx="32.1" cy="42.4" r="2.1" fill="#edf2d5"/><circle cx="32.1" cy="42.4" r="1" fill="#26312a"/>
  <path d="M34 34q-2-9-7-12m12 11q1-7 7-11" fill="none" stroke="#176347" stroke-width="2.1" stroke-linecap="round"/>
  <path d="M37 86l-4 11-10 4m25-14-3 12-9 4" fill="none" stroke="#a82332" stroke-width="2.3" stroke-linecap="round"/>
  <path d="M17 115q15-3 24-1" fill="none" stroke="#a82332" stroke-width="2.1" stroke-linecap="round"/>
</g>`;

const bambooRows = {
  2: [[50,38],[50,102]], 3: [[50,33],[29,99],[71,99]],
  4: [[29,38],[71,38],[29,102],[71,102]], 5: [[25,33],[75,33],[50,70],[25,107],[75,107]],
  6: [[23,39],[50,39],[77,39],[23,101],[50,101],[77,101]],
  7: [[50,22],[23,66],[50,66],[77,66],[23,110],[50,110],[77,110]],
  9: [[23,27],[50,27],[77,27],[23,70],[50,70],[77,70],[23,113],[50,113],[77,113]],
};

function bambooFace(rank) {
  if (rank === 1) return bird;
  if (rank === 8) {
    const upper = [[20,25,0],[39,44,53],[61,44,-53],[80,25,0]];
    const lower = upper.map(([x, y, angle]) => [x, 140 - y, -angle]);
    return [...upper, ...lower].map(([x, y, angle]) => bamboo(x, y, 30, jade, angle)).join('');
  }
  return bambooRows[rank].map(([x, y], i) => {
    const color = (rank === 5 && i === 2) || (rank === 7 && i === 0) || (rank === 9 && x === 50) ? vermilion : jade;
    return bamboo(x, y, rank < 7 ? 40 : 29, color);
  }).join('');
}

const ring = (x, y, r, tone) => `<g data-pip="" fill="none" stroke="${tone}" transform="translate(${x} ${y})">
  <circle r="${r}" stroke-width="${r * .16}"/><circle r="${r * .66}" stroke-width="${r * .105}"/>
  <circle r="${r * .37}" stroke-width="${r * .09}"/><circle r="${r * .13}" fill="${tone}" stroke="none"/>
</g>`;
const dotRows = {
  2: [[50,37],[50,103]], 3: [[26,31],[50,70],[74,109]], 4: [[27,38],[73,38],[27,102],[73,102]],
  5: [[25,31],[75,31],[50,70],[25,109],[75,109]],
  6: [[28,25],[72,25],[28,70],[72,70],[28,115],[72,115]],
  7: [[25,22],[50,39],[75,56],[28,85],[72,85],[28,117],[72,117]],
  8: [[27,23],[73,23],[27,54],[73,54],[27,86],[73,86],[27,117],[73,117]],
  9: [[22,27],[50,27],[78,27],[22,70],[50,70],[78,70],[22,113],[50,113],[78,113]],
};
const dotColors = {
  3: [jade, vermilion, ink], 5: [ink, ink, vermilion, ink, ink],
  6: [jade, jade, vermilion, vermilion, vermilion, vermilion],
  7: [jade, jade, jade, vermilion, vermilion, vermilion, vermilion],
  8: Array(8).fill(ink), 9: [jade, jade, jade, vermilion, vermilion, vermilion, ink, ink, ink],
};
function dotFace(rank) {
  if (rank === 1) return `<g data-pip="" transform="translate(50 70)" fill="none" stroke="#136347">
    <circle r="32" stroke-width="3.4"/><circle r="26" stroke-width="1.8"/><circle r="21" stroke-width="2.4"/>
    <circle r="15" stroke-width="1.5"/><circle r="9" fill="#a82332" stroke="none"/>
    <circle r="4" fill="none" stroke="#f3d7ba" stroke-width="1.1"/></g>`;
  const radii = [0, 0, 19, 15.5, 15.5, 13.5, 13, 11.8, 11.8, 10.5];
  return dotRows[rank].map(([x, y], i) => ring(x, y, radii[rank], dotColors[rank]?.[i] || jade)).join('');
}

for (let rank = 1; rank <= 9; rank++) {
  const number = numbers[rank - 1];
  faces.set('Man' + rank, [number + '万', text(number, 58, 54, ink) + text('萬', 121, 60, vermilion)]);
  faces.set('Sou' + rank, [number + '条', bambooFace(rank)]);
  faces.set('Pin' + rank, [number + '筒', dotFace(rank)]);
}
for (const [key, char, name, color] of [
  ['Ton','東','东',ink], ['Nan','南','南',ink], ['Shaa','西','西',ink], ['Pei','北','北',ink],
  ['Chun','中','中',vermilion], ['Hatsu','發','发',jade],
]) faces.set(key, [name, text(char, 101, 86, color)]);
faces.set('Haku', ['白', `<g fill="none">
  <rect x="20" y="23" width="60" height="94" rx="5" stroke="#27556e" stroke-width="3.6"/>
  <rect x="26" y="29" width="48" height="82" rx="2.5" stroke="#577c87" stroke-width="1.25"/></g>`]);

for (const [key, [name, art]] of faces) {
  writeFileSync(new URL('../public/tiles/' + key + '.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="320" height="448" shape-rendering="geometricPrecision">
<title>${name}</title>
${art}
</svg>
`);
}
