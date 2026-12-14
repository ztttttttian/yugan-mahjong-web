'use strict';
const {RULES}=require('./config');

const SUITS = ['条', '万', '筒'];
const HONORS = ['东', '南', '西', '北', '中', '发', '白'];
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const TILES = [];
const BY_ID = Object.create(null);
for (let type = 0; type < 34; type++) {
  for (let copy = 0; copy < 4; copy++) {
    const tile = Object.freeze({ id: 't' + String(type).padStart(2, '0') + '-' + copy, type });
    TILES.push(tile);
    BY_ID[tile.id] = tile;
  }
}
Object.freeze(TILES);

function tile(id) {
  if (!BY_ID[id]) throw new Error('无效实体牌 ID：' + id);
  return BY_ID[id];
}
function name(type) { return type < 27 ? NUMERALS[type % 9] + SUITS[Math.floor(type / 9)] : HONORS[type - 27]; }
function face(id) {
  const t = tile(id);
  return { id, type: t.type, label: name(t.type), rank: t.type < 27 ? NUMERALS[t.type % 9] : HONORS[t.type - 27], suit: t.type < 27 ? SUITS[Math.floor(t.type / 9)] : '', color: t.type < 9 ? 'bamboo' : t.type < 18 ? 'character' : t.type < 27 ? 'dot' : t.type === 31 ? 'red' : t.type === 32 ? 'bamboo' : 'honor' };
}
function nextBao(type) {
  if (!Number.isInteger(type) || type < 0 || type > 33) throw new Error('无效牌种');
  if (type < 27) return Math.floor(type / 9) * 9 + (type + 1) % 9;
  if (type < 31) return 27 + (type - 26) % 4;
  return 31 + (type - 30) % 3;
}
function countsOf(ids) {
  const counts = Array(34).fill(0);
  ids.forEach(id => counts[tile(id).type]++);
  return counts;
}
function sortIds(ids) { return ids.slice().sort((a, b) => tile(a).type - tile(b).type || a.localeCompare(b)); }
const WIND_SEQUENCES=Object.freeze([[27,28,29],[27,28,30],[27,29,30],[28,29,30]].map(Object.freeze));
function isSequence(types,rules=RULES) {
  const a = types.slice().sort((x, y) => x - y);
  if(a.length===3&&rules.windChow===true&&WIND_SEQUENCES.some(group=>group.every((type,index)=>type===a[index])))return true;
  if(a.length===3&&rules.dragonChow===true&&a.join(',')==='31,32,33')return true;
  return a.length === 3 && a[0] < 27 && Math.floor(a[0] / 9) === Math.floor(a[2] / 9) && a[1] === a[0] + 1 && a[2] === a[1] + 1;
}

module.exports = { TILES, tile, name, face, nextBao, countsOf, sortIds, isSequence, WIND_SEQUENCES };
