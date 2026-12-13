export const tileVoice = Object.freeze(Object.fromEntries([
  ...[['Sou', 'tiao'], ['Man', 'wan'], ['Pin', 'tong']].flatMap(([face, file]) =>
    Array.from({ length: 9 }, (_, index) => [face + (index + 1), file + '_' + (index + 1)])),
  ['Ton', 'east'], ['Nan', 'south'], ['Shaa', 'west'], ['Pei', 'north'],
  ['Chun', 'red'], ['Hatsu', 'green'], ['Haku', 'white'],
].map(([face, file]) => [face, 'tiles/' + file])));

export const actionVoice = Object.freeze({
  CHOW: 'actions/chi', PONG: 'actions/peng', EXPOSED_KONG: 'system/minggang',
  CONCEALED_KONG: 'system/angang', ADDED_KONG: 'system/bugang', HU: 'actions/hu',
  SELF_DRAW: 'actions/zimo', FLY_BAO: 'actions/feibao', FOUR_BAO: 'actions/sibao',
  DRAWN: 'actions/liuju',
});
