'use strict';
const { face, name } = require('./engine/tiles');
const FILES = Array.from({ length: 27 }, (_, type) => ['Sou', 'Man', 'Pin'][Math.floor(type / 9)] + (type % 9 + 1))
  .concat(['Ton', 'Nan', 'Shaa', 'Pei', 'Chun', 'Hatsu', 'Haku']);
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const faceOfType = type => face('t' + String(type).padStart(2, '0') + '-0');
function tileHTML(card, options = {}) {
  const label = name(card.type) + (options.bao ? '，宝牌' : '') + (options.winning ? '，胡入牌' : '')+(options.claimed?'，认领牌':'');
  const classes = ['tile', options.size || '', options.bao ? 'bao' : '', options.selected ? 'selected' : '', options.drawn ? 'drawn' : '', options.fresh ? 'fresh-bao' : '', options.match ? 'match' : '', options.winning ? 'winning-tile' : '', options.latest ? 'latest-discard' : '',options.claimed?'claimed-tile':''].filter(Boolean).join(' ');
  const image = '<img src="./assets/tiles/' + FILES[card.type] + '.svg?v=traditional-20261126" alt="" draggable="false" decoding="async">';
  const badge = options.bao ? '<i class="bao-seal" aria-hidden="true">宝</i>' : '';
  const pointer = options.latest ? '<i class="discard-pointer" aria-hidden="true"></i>' : '';
  const handAttribute = options.hand ? ' data-hand-id="' + escape(card.id) + '"' : '';
  const discardAttribute = options.discard ? ' data-discard-id="' + escape(card.id) + '"' : '';
  const meldAttribute = options.meld ? ' data-meld-card="' + escape(card.id) + '"' : '';
  if (options.button) return '<button type="button" class="' + classes + '" data-tile="' + escape(card.id) + '"' + handAttribute + ' title="' + escape(label) + '" aria-label="' + escape(label) + '" aria-pressed="' + !!options.selected + '">' + image + badge + '</button>';
  return '<span class="' + classes + '"' + handAttribute + discardAttribute + meldAttribute + ' role="img" title="' + escape(label) + '" aria-label="' + escape(label) + '">' + image + badge + pointer + '</span>';
}
module.exports = { FILES, escape, faceOfType, tileHTML };
