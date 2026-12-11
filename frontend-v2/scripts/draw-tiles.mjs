import { readFile, writeFile } from 'node:fs/promises';

// Eight fixed contours from LXGW WenKai TC Bold. See LXGW-WenKai-TC-OFL.txt.
const verifiedGlyphs = JSON.parse(await readFile(new URL('./stage-ten-glyphs.json',import.meta.url),'utf8'));

// Closed brush silhouettes drawn for these tiles. The contours, including
// counters and tapered terminals, are artwork rather than font glyphs.
const brush = {
  一: 'M8 30C13 33 22 32 32 29C49 24 61 20 72 23C82 25 90 32 91 42C79 40 75 35 64 35C49 35 41 39 25 40C17 40 10 37 8 30Z',
  二: 'M35 26C39 20 49 17 56 16C62 15 66 20 64 24C59 27 53 22 47 25C42 27 38 30 34 28ZM13 45C27 49 39 42 51 37C66 31 77 33 88 46C91 49 92 53 89 55C78 49 71 46 61 46C47 46 34 54 23 52C18 51 14 49 13 45Z',
  三: 'M32 19C38 21 47 15 54 14C62 13 68 17 67 21C63 24 57 20 52 22C44 26 36 27 32 19ZM27 35C37 38 46 31 58 30C64 29 71 32 72 37C65 39 58 36 53 38C45 42 33 45 27 35ZM15 50C31 55 41 47 56 46C72 43 84 51 88 58C78 58 68 55 56 55C39 56 24 63 15 50Z',
  四: 'M16 32C22 25 39 20 53 18C65 16 78 20 87 29C88 33 86 34 81 35C78 42 69 51 61 51C62 47 67 42 68 36C66 30 64 28 60 28C59 38 55 44 49 45C44 44 44 39 47 36C48 32 47 28 45 28C41 29 39 36 37 42C33 47 27 51 23 47C19 45 16 38 16 32ZM24 33C23 36 25 40 28 40C33 38 33 32 35 30C30 29 26 31 24 33ZM69 27C73 30 75 36 75 38L79 32C76 29 73 28 69 27Z',
  伍: 'M28 17C33 17 38 22 37 26C31 30 26 35 25 38C27 43 26 49 24 57C21 62 17 62 17 56L19 43C15 47 11 51 6 50C13 42 19 36 24 28C28 23 28 20 28 17ZM43 22C51 22 55 17 66 17C74 16 80 20 77 24C73 28 65 24 59 27L56 32C66 30 72 30 76 34C81 38 74 42 69 46C74 46 83 45 87 49C93 53 90 57 84 57C80 56 77 54 73 55L42 58C35 59 31 58 29 53C39 54 43 51 47 50L49 42C44 43 38 46 36 40C40 37 47 35 51 34L53 28C48 29 42 31 40 26ZM55 41L53 49L62 47L65 39C63 38 59 40 55 41Z',
  六: 'M46 10C51 10 61 13 61 18C60 23 55 22 52 20C49 18 44 15 46 10ZM17 28C30 30 44 24 55 25C70 23 81 29 85 38C74 39 67 34 56 34C42 32 26 42 17 28ZM38 36C43 37 47 41 45 44C38 54 25 60 13 59C21 55 30 47 38 36ZM57 36C64 38 77 46 80 53C83 59 76 62 72 58C67 54 63 44 57 36Z',
  七: 'M42 12C45 17 54 21 54 24C53 27 49 26 47 29L45 38C55 36 59 26 67 26C74 25 79 30 82 36C85 39 81 43 77 40C70 34 65 33 61 36C55 39 50 44 44 46L43 52C54 52 58 46 68 47C76 47 80 54 76 58C68 61 57 56 49 57C40 56 27 62 20 59C15 57 15 53 20 52C29 51 33 49 35 45C36 39 35 33 35 29C35 26 38 23 39 20Z',
  八: 'M26 29C30 27 37 31 37 35C31 44 20 50 9 50C17 43 22 36 26 29ZM37 24C41 19 50 19 54 24C65 36 72 42 83 45C88 47 93 46 94 48C86 54 75 55 66 50C53 43 49 34 37 24Z',
  九: 'M40 14C46 15 52 20 51 24L49 27C60 24 64 25 67 30C64 36 62 41 62 49C61 54 66 55 73 53C80 51 83 43 84 40C86 42 86 46 86 48C92 55 86 61 72 61C57 64 49 60 51 52L55 34L46 37C39 52 27 61 11 62C24 53 30 45 34 40C29 42 23 42 21 36C27 36 33 33 38 32L40 25C42 18 37 17 40 14Z',
  萬: 'M40 66C44 66 47 69 46 73L45 75L52 74C54 70 52 68 54 65C59 66 63 69 61 74L60 77C66 76 70 78 70 80C68 83 63 82 57 83C54 85 52 86 51 84L50 82L44 83C40 84 37 84 34 82C30 81 31 78 34 78L38 77C38 74 36 69 40 66ZM27 90C37 91 45 85 54 86C63 84 70 86 74 90C71 94 66 98 64 102L54 104L53 107C65 105 72 107 79 112C84 116 86 120 93 122C95 126 86 126 81 125C76 132 70 137 64 137C66 132 70 126 71 122C72 117 70 115 65 114L52 115L51 120L57 118C55 117 54 115 58 115C64 116 68 120 67 124C66 127 63 126 61 123C55 125 51 129 43 128C38 127 34 125 36 123C39 122 43 121 45 121L44 116L31 117C29 120 38 126 32 132C28 132 24 127 24 123C19 124 13 123 8 119C7 117 9 116 12 116C20 118 27 110 40 109L44 108L44 105L34 106C31 105 28 100 27 96ZM35 94L36 96L44 94L44 92ZM37 99L38 102L45 101L45 98ZM53 91L53 94L62 92L63 90ZM53 97L53 100L60 99L61 96Z',
  東: 'M43 22C46 26 55 28 56 32C55 36 52 37 53 41C64 38 70 39 75 43C70 47 63 46 53 48L53 53C61 51 68 50 77 55C81 58 77 60 75 62L71 79C67 84 60 82 55 84C63 93 79 103 90 103C93 106 87 108 80 108C69 107 60 99 54 94C54 105 56 116 51 125C48 128 44 118 45 114L45 93C36 103 22 111 10 108C22 102 30 93 38 85C33 87 30 86 28 82C26 72 24 66 23 61C28 57 37 57 44 54L44 50C34 53 28 52 25 47C32 48 39 44 44 43C44 38 41 33 39 31C41 29 43 26 43 22ZM33 63L34 69L45 67L45 60ZM35 75L36 80L45 78L45 73ZM53 58L53 65L66 62L67 57ZM54 71L54 77L64 75L66 69Z',
  南: 'M44 24C48 27 57 30 58 34C56 38 53 38 53 43C61 41 68 40 71 43C72 48 61 47 52 50L51 57C61 54 69 53 75 56C81 60 84 63 86 66C84 70 80 68 79 72C79 90 74 106 65 111C61 111 56 104 54 101C59 102 64 103 66 99C72 88 70 75 72 65C66 61 60 63 54 65C56 69 49 74 48 76C55 74 61 74 61 78C60 82 52 80 47 83L47 87C52 86 57 86 59 89C57 94 50 91 46 95C45 101 47 108 42 108C39 105 38 101 39 96C34 97 29 98 26 93C29 91 34 92 40 89L40 84C35 85 30 85 28 81C31 79 34 79 38 78C32 76 31 72 33 70C38 69 43 73 42 77L47 75L49 67L26 72C24 78 26 91 24 101C22 108 17 105 16 100C17 88 15 78 12 74C10 71 13 67 17 68C23 66 32 62 42 61L42 53C33 57 27 56 26 52C31 52 37 47 43 46C43 39 41 35 39 32Z',
  西: 'M30 26C40 27 48 20 61 23C66 24 71 26 69 30C67 34 58 31 53 32C43 35 35 35 30 26ZM13 48C24 50 35 44 51 43C68 39 77 42 85 50C80 53 72 48 66 49L64 57C74 56 82 61 86 67C83 72 81 70 78 74C78 90 70 106 62 109C60 111 55 107 54 104C47 105 39 108 34 106C26 108 21 103 20 95C18 89 17 80 13 75C8 70 10 66 15 65L36 60L38 52C27 53 19 60 13 48ZM44 51L42 59L55 57L57 49ZM22 73C24 81 26 94 31 98L59 97C66 92 68 79 68 68L58 67C55 73 58 76 64 75C66 81 61 84 56 82C49 81 49 75 51 68L40 70C36 80 32 85 26 84C30 80 32 76 32 72Z',
  北: 'M27 30C31 31 43 36 44 41C42 45 37 43 36 48L36 59C40 58 44 60 42 64C39 68 37 67 36 72C36 91 38 101 32 106C27 105 26 98 27 94L27 86C24 88 21 94 16 95C10 93 8 86 11 84C16 84 20 82 27 76L27 69C22 71 15 68 14 64C18 62 22 64 27 62L27 46C26 41 23 38 21 37ZM57 24C62 25 72 32 72 37C69 41 65 39 64 44L62 62C65 59 70 55 71 49C77 48 83 53 82 57C76 62 68 64 62 70L63 89C63 97 71 100 77 96C80 93 80 85 81 82C84 84 83 90 87 92C93 96 88 105 79 106C65 109 55 103 54 95C52 82 53 68 54 53C54 44 54 38 49 34Z',
  中: 'M48 17C52 24 59 28 60 32C58 35 54 36 54 41L54 51C64 49 71 49 80 54C84 57 85 60 82 63C77 66 74 62 71 67L68 78C64 82 58 78 54 81C53 96 55 113 51 124C47 131 42 120 43 116L43 83C38 83 34 86 29 86C24 87 22 82 21 78C20 70 17 65 14 61C21 56 31 57 44 54L44 43C44 37 42 34 39 32C44 29 46 23 48 17ZM26 65L29 77C33 77 38 74 43 74L44 61ZM54 59L54 73L63 72L65 58Z',
  發: 'M19 31C26 32 33 26 40 26C45 25 48 29 46 33C42 41 39 50 31 58C22 67 13 74 8 70C16 62 23 55 28 47C22 47 18 44 18 40C23 39 28 43 32 42L35 34C28 37 22 37 19 31ZM47 24C53 23 58 28 61 34C64 33 69 29 70 26C76 26 80 30 77 34C74 37 67 38 64 39L68 44C72 43 79 39 78 37C84 36 89 41 86 45C82 48 76 48 73 49C80 56 89 62 94 63C98 67 88 69 82 67C70 64 62 53 56 46C52 40 51 32 47 24ZM30 64C38 67 45 57 52 60C58 63 53 71 51 76C53 78 55 79 53 81C50 84 42 80 37 85L36 91C38 91 48 85 53 89C56 93 48 103 44 109C40 114 33 118 31 114C34 108 43 101 43 95C39 95 33 100 30 97C27 93 29 84 34 81L45 76L46 69C40 72 33 73 30 64ZM59 65C64 65 70 61 75 65C79 69 75 73 74 77C76 80 82 78 86 80C89 83 83 86 78 85C68 84 64 82 66 76L67 71C63 72 60 79 56 80C55 75 59 70 59 65ZM55 94C64 93 68 87 76 87C82 87 86 91 83 95L73 104C80 107 86 112 86 117C82 121 74 114 66 110C57 116 46 119 40 118C45 114 55 109 61 105C58 102 54 99 55 94ZM62 96L67 101L72 94Z',
};

const palette = {
  ink: ['#50504a','#1d1d19','#0e100f'],
  green: ['#34654a','#205233','#0d3521'],
  red: ['#c65452','#a53034','#761f26'],
};

const pin = [
  null,
  null,
  [[50,49,'green'],[50,100,'green']],
  [[31,46,'green'],[51,79,'red'],[72,112,'ink']],
  [[29,49,'green'],[73,49,'ink'],[29,110,'ink'],[73,110,'green']],
  [[30,51,'green'],[71,51,'ink'],[50,80,'red'],[30,109,'ink'],[71,109,'green']],
  [[32,43,'green'],[67,43,'green'],[32,86,'red'],[67,86,'red'],[32,115,'red'],[67,115,'red']],
  [[26,38,'green'],[49,51,'green'],[74,65,'green'],[35,91,'red'],[65,91,'red'],[35,117,'red'],[65,117,'red']],
  [39,64,89,114].flatMap(y => [36,64].map(x => [x,y,'ink'])),
  [[41,'ink'],[77,'red'],[113,'green']].flatMap(([y,color]) => [23,50,77].map(x => [x,y,color])),
];

const sou = [
  null,
  null,
  [[50,45],[50,101]],
  [[50,42,'red'],[22,101],[78,101]],
  [[31,44],[69,44],[31,101],[69,101]],
  [[25,44],[75,44],[50,72,'red'],[25,100],[75,100]],
  [[25,45],[50,45],[75,45],[25,100],[50,100],[75,100]],
  [[50,33,'red'],[24,71],[50,71],[76,71],[24,107],[50,107],[76,107]],
  null,
  [32,70,108].flatMap(y => [[24,y],[50,y,'red'],[76,y]]),
];

const pigment = color => 'url(#' + color + ')';
const fill = (d,color,extra = '') => `<path d="${d}" fill="${pigment(color)}" fill-rule="evenodd" ${extra}/>`;
const outline = 'M-7-20C-5-25 2-26 6-22C10-18 10-12 7-8C5-5 6-4 8-1C10 3 9 7 6 10C5 12 8 15 8 19C8 24 4 26-1 26C-6 25-10 22-10 18C-10 15-6 11-7 9C-11 4-10-1-7-5C-6-8-10-13-9-17Z';
function stem(x,y,color = 'green',scale = 1) {
  return `<g data-pip="" data-color="${color}" transform="translate(${x} ${y}) scale(${scale})">
    ${fill(outline,color)}
    <path d="M-3-20C-5-17-4-11-3-8S-4-3-4 0S-3 7-4 11S-5 19-3 21" fill="none" stroke="#fffef3" stroke-width="1.35" opacity=".65" stroke-linecap="round"/>
    <path d="M3-21Q7-19 7-15M3 22Q6 20 5 16" fill="none" stroke="#ffffff" stroke-width="1" opacity=".28" stroke-linecap="round"/>
  </g>`;
}
function ring(x,y,color,diameter) {
  // Three separately carved bands preserve the porcelain channels at game size.
  return `<g data-pip="" data-color="${color}" transform="translate(${x} ${y}) scale(${diameter / 40})">
    ${fill('M0-20C11-20 20-12 20-1C20 11 12 20 0 20C-12 20-20 11-20 0C-20-11-11-20 0-20ZM0-14.8A14.8 14.8 0 1 0 0 14.8A14.8 14.8 0 1 0 0-14.8Z',color)}
    ${fill('M0-11.7A11.7 11.7 0 1 1 0 11.7A11.7 11.7 0 1 1 0-11.7ZM0-7.9A7.9 7.9 0 1 0 0 7.9A7.9 7.9 0 1 0 0-7.9Z',color)}
    <circle r="4.7" fill="${pigment(color)}"/>
    <path d="M-17-1A17 17 0 0 1 0-17" fill="none" stroke="#fff" stroke-width="1" opacity=".23"/>
  </g>`;
}

const flower = Array.from({length:24},(_,i) => {
  const a = i * Math.PI / 12 - Math.PI / 2;
  return [50 + Math.cos(a)*22.4,78 + Math.sin(a)*22.4];
});
const flowerEdge = flower.map(([x,y],i) => {
  const [nx,ny] = flower[(i+1)%flower.length];
  const a = (i + 0.5) * Math.PI / 12 - Math.PI / 2;
  return `Q${(50 + Math.cos(a)*30.4).toFixed(2)} ${(78 + Math.sin(a)*30.4).toFixed(2)} ${nx.toFixed(2)} ${ny.toFixed(2)}`;
}).join('');
const pinOne = `<g data-pip="" transform="translate(0 5)">
  ${fill('M50 42C70 42 86 58 86 78C86 98 70 114 50 114C30 114 14 98 14 78C14 58 30 42 50 42ZM50 46A32 32 0 1 0 50 110A32 32 0 1 0 50 46Z','green')}
  ${fill('M50 49A29 29 0 1 1 50 107A29 29 0 1 1 50 49ZM50 55A23 23 0 1 0 50 101A23 23 0 1 0 50 55Z','green')}
  <path d="M50 55.6${flowerEdge}Z" fill="none" stroke="${pigment('green')}" stroke-width="3.2"/>
  <circle cx="50" cy="78" r="15.7" fill="none" stroke="${pigment('red')}" stroke-width="3.6"/>
  <circle cx="50" cy="78" r="11" fill="${pigment('red')}"/>
  <path d="M43 76A8 8 0 0 1 53 70" fill="none" stroke="#fce9df" stroke-width="1" opacity=".45"/>
</g>`;

const bird = `<g data-pip="">
  ${fill('M39 43C32 41 30 35 35 31C40 28 43 35 50 35C60 35 70 31 77 29L79 30C76 34 64 38 57 40C75 45 76 63 67 71C71 72 75 73 76 78C77 72 83 69 88 72C94 75 92 81 86 82L69 83C67 96 62 113 69 132C67 132 65 129 63 126C58 115 54 103 53 89L49 90C49 101 51 115 61 133C58 134 54 127 52 125C44 115 42 101 41 92C38 96 37 104 38 114C34 111 31 100 33 94L27 96C22 102 18 105 12 105C12 103 17 102 23 97C20 96 16 95 16 94C10 96 7 93 7 88C7 83 13 81 16 84C18 86 18 88 18 90L25 92L32 84C29 81 28 78 28 75C25 78 21 79 18 77C28 74 26 66 24 61C24 57 29 56 33 56L26 53C24 53 23 51 24 50C27 48 30 49 34 49ZM37 35C36 38 39 39 41 37C42 35 39 33 37 35ZM49 40C38 40 33 46 34 55C34 65 42 69 51 68C63 68 69 61 68 53C67 45 59 40 49 40ZM32 61C29 61 29 67 31 71L37 66ZM40 70C35 73 35 78 37 82C43 83 48 82 55 79C58 78 61 77 63 79L63 72L55 73L52 78L49 74L46 78L43 73ZM39 87L35 93L42 91L42 86ZM58 86L57 93L59 99L62 86ZM83 78C85 80 88 78 88 76C88 73 83 75 83 78ZM10 88C10 91 13 91 14 89C14 86 11 85 10 88Z','green')}
  <path d="M43 55C43 47 57 46 59 53C62 61 48 65 44 59Z M47 54C46 58 52 60 55 56C57 52 49 51 47 54Z" fill="${pigment('green')}" fill-rule="evenodd"/>
  <path d="M35 58Q37 66 46 68M74 31Q66 35 62 35M54 93Q55 106 60 114" fill="none" stroke="#c9d5ba" stroke-width="1.1" stroke-linecap="round" opacity=".58"/>
</g>`;

function foldedBamboo(y, flipped) {
  const diagonal = 'M22 0C29-5 35-12 43-14C47-16 52-12 54-8C47-10 42-5 37 0L23 13Z';
  // The two stems and the two carved diagonals make four pips per half.
  const pair = `<g transform="translate(50 ${y}) scale(1 ${flipped ? -1 : 1}) translate(-50 0)">
    <g data-pip="" data-color="green" transform="translate(18 0) scale(.85 .94)">${fill(outline,'green')}</g>
    <g data-pip="" data-color="green">${fill(diagonal,'green')}</g>
    <g data-pip="" data-color="green" transform="translate(100 0) scale(-1 1)">${fill(diagonal,'green')}</g>
    <g data-pip="" data-color="green" transform="translate(82 0) scale(.85 .94)">${fill(outline,'green')}</g>
    <path d="M16-18Q13-13 16-6L15 12Q15 18 18 20M25 5Q38-8 47-10Q54-11 62-2L74 8M80-18Q77-14 80-7L80 12Q78 16 82 18" fill="none" stroke="#fffdf1" stroke-width="1.05" opacity=".66" stroke-linecap="round"/>
  </g>`;
  return pair;
}

const frame = `${fill('M19 23H81Q88 23 88 30V121Q88 128 81 128H19Q12 128 12 121V30Q12 23 19 23ZM19 27Q16 27 16 30V121Q16 124 19 124H81Q84 124 84 121V30Q84 27 81 27Z','ink')}
${fill('M20 31H80V120H20ZM33 35L24 44V107L33 116H67L76 107V44L67 35Z','ink')}`;

const faces = new Map();
for (const [index,label] of Array.from('一二三四五六七八九').entries()) {
  const n = index + 1;
  const numeral = n === 5 ? '伍' : label;
  const top = verifiedGlyphs[numeral] ? ' transform="translate(0 1)"' : ' transform="translate(0 9) scale(1 .87)"';
  const weight = verifiedGlyphs[numeral] ? ' stroke="url(#ink)" stroke-width="1" stroke-linejoin="round"' : '';
  faces.set('Man'+n,[label+'万', fill(verifiedGlyphs[numeral] ?? brush[numeral],'ink','data-glyph="'+numeral+'"'+top+weight) + fill(brush.萬,'red','data-glyph="萬"')]);
  const diameters = [0,0,47,38,36,35,32,30,26,28];
  faces.set('Pin'+n,[label+'筒', n === 1 ? pinOne : pin[n].map(([x,y,color]) => ring(x,y,color,diameters[n])).join('')]);
  const scales = [0,0,1.03,1.01,1.02,1,1,.69,0,.69];
  faces.set('Sou'+n,[label+'条', n === 1 ? bird : n === 8 ? foldedBamboo(48,false) + foldedBamboo(107,true)
    : sou[n].map(([x,y,color]) => stem(x,y,color,scales[n])).join('')]);
}
for (const [key,char,color] of [['Ton','東','ink'],['Nan','南','ink'],['Shaa','西','ink'],['Pei','北','ink'],['Chun','中','red'],['Hatsu','發','green']]) {
  faces.set(key,[char,fill(verifiedGlyphs[char],color,`data-glyph="${char}" stroke="${pigment(color)}" stroke-width="1.2" stroke-linejoin="round"`)]);
}
faces.set('Haku',['白板',frame]);
const gradients = Object.entries(palette).map(([id,[light,middle,dark]]) =>
  `<linearGradient id="${id}" x1="0" x2=".56" y1="0" y2="1"><stop stop-color="${light}"/><stop offset=".33" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`).join('');

await Promise.all([...faces].map(([key,[label,art]]) => writeFile(new URL('../public/tiles/' + key + '.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140" width="320" height="448">
<title>${label}</title>
<defs>${gradients}</defs>
${art}
</svg>
`)));
