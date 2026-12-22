import { publicCard, faceOfType } from './public-events.js';
import { roundReview } from './round-review.js';
import { names } from '../game3d/tiles.js';

const cards = types => types.map(type => ({ face: faceOfType(type) }));
const lesson = (title, note, example, practice) => ({ title, note, example: cards(example), practice });
const question = (prompt, options, correct, reason) => ({ prompt, options, correct, reason });
const ordinary = [0,1,2,3,4,5,9,10,11,18,19,20,27,27];
const scattered = [0,3,6,9,12,15,18,21,24,27,28,29,30,31];
const sevenStars = [0,3,6,9,12,15,18,27,28,29,30,31,32,33];
const triplets = [0,0,0,8,8,8,13,13,13,20,20,20,27,27];

function win(api, types, bao = 33) {
  const state = api.table([types, [], [], []], 0, bao);
  return api.evaluateHand({ hand: state.players[0].hand, melds: [], baoType: bao });
}
function ownWinQuiz(api, prompt, types, variant, reason) {
  const answer = win(api, types).some(proof => proof.type === variant);
  return question(prompt, ['可以', '不可以'], answer ? 0 : 1, reason);
}
function incoming(api, count, seat = 3) {
  const hands = [Array(count).fill(4), [], [], []];
  hands[seat] = [4];
  const state = api.table(hands, seat, 33);
  return api.send(state, 'DISCARD', seat, { tileId: state.players[seat].hand[0] });
}
function kongActions(api) {
  const state = incoming(api, 3);
  const response = api.game.legalActions(state, 0);
  let after = api.send(state, 'RESPOND', 0, response.find(action => action.choice === 'PONG'));
  for (const seat of [1, 2]) {
    const pass = api.game.legalActions(after, seat).find(action => action.choice === 'PASS');
    if (pass) after = api.send(after, 'RESPOND', seat, pass);
  }
  const dark = api.table([[4,4,4,4], [], [], []], 0, 33);
  return [response.some(action => action.choice === 'KONG'),
    api.game.legalActions(dark, 0).some(action => action.kind === 'CONCEALED_KONG'),
    api.game.legalActions(after, 0).some(action => action.kind === 'ADDED_KONG')];
}
function scoreExample(api) {
  const state = api.send(api.table([ordinary, [], [], []], 0, 33), 'HU', 0);
  return roundReview(state, api.buildView(state));
}

export const lessons = [
  lesson('认识麻将牌', '三门数字牌各九种，加四风和三元共 34 种。每种四张，全副牌共 136 张。', [], api => {
    const tile = api.TILES.find(tile => tile.type === 27);
    return question('哪张属于风牌？', cards([0,19,27]), [0,19,27].indexOf(tile.type), '东、南、西、北是风牌。一条和二筒都是数字牌。');
  }),
  lesson('认识牌桌', '三家立牌是自己的暗手，桌沿平放的双层牌供摸取。每家弃牌与副露分别摆放，桌心显示余牌与当前风位。', [], () =>
    question('暗手的牌面可以直接看到吗？', ['可以看到三家', '只能看见本人'], 1, '其他玩家的暗手只有张数公开，胡牌结算后才亮明。')),
  lesson('开局与揭宝', '首局掷骰定庄，庄家再掷骰开墙。庄家 14 张，闲家 13 张。翻出的指示牌退出摸牌，下一张牌种按同类循环确定为宝。', [32,33], api =>
    question('揭宝后还剩多少张可摸？', ['83 张', '82 张'], Number(api.RULES.remainingAfterDeal === 82), '发出 53 张手牌，另移出一张指示牌。')),
  lesson('摸牌与出牌', '正常摸牌从墙头取牌，杠后从墙尾补牌。自己的新摸牌独立留缝。先点选，再确认出牌。', [], () =>
    question('普通弃牌会再消耗一张牌墙吗？', ['会', '不会'], 1, '出牌把手牌移到弃牌区。下一次真实摸牌才消耗牌墙。')),
  lesson('吃牌', '只能吃上家弃牌。本人两张真实手牌可与弃牌组成同花色数字顺子、中发白或任意三种不同风牌。宝可按本牌吃碰杠，不能替代缺张。', [31,32,33], api => {
    let state=api.game.adoptRules(api.table([[31,32],[],[],[33]],3,9));
    const target=state.players[3].hand.find(id=>api.tile(id).type===33);
    const result=api.game.dispatch(state,api.game.makeAction(state,'DISCARD',3,{tileId:target}));
    if(!result.ok)throw Error(result.error);
    const legal=api.game.legalActions(result.state,0).find(action=>action.choice==='CHOW');
    if(!legal)throw Error('中发吃白板的规则示例不可用');
    return question('上家打出白板，手中哪两张可以吃？',[cards([27,28]),cards(legal.tileIds.map(id=>api.tile(id).type)),cards([31,31])],1,
      '中、发与上家的白板组成中发白。这一组允许吃牌；宝只能按本牌使用。');
  }),
  lesson('碰牌', '任一家打出牌时，手中有两张同种牌即可申请碰。同级响应仍按引擎优先级裁决。', [4,4,4], api =>
    question('手中两张五条，其他玩家打出五条，可以碰吗？', ['可申请碰', '必须是上家才可以'],
      api.game.legalActions(incoming(api, 2), 0).some(action => action.choice === 'PONG') ? 0 : 1,
      '碰牌可以响应任一家弃牌。碰成后，认领的那张牌移入该副露。')),
  lesson('明杠、暗杠、补杠', '三张同牌可直杠他家打出的第四张。手中四张可暗杠，已有碰组可用第四张补杠。杠成从墙尾补牌。', [4,4,4,4], api =>
    question('引擎分别验证了手中四张、已有碰组再拿一张、直杠弃牌。这些操作都合法时，哪种需要已有碰组？',
      ['暗杠', '补杠', '明杠'], kongActions(api).every(Boolean) ? 1 : -1, '只有补杠以已组成的碰组为前提。')),
  lesson('普通胡牌', '四组顺子、刻子或杠，加一对将牌。顺子包含中发白和任意三种不同风牌。宝参与替代时，按带宝牌形结算。', ordinary, api =>
    ownWinQuiz(api, '上方这副牌能普通胡吗？', ordinary, 'normal', '引擎找到了四组顺子及一对东作为将牌。')),
  lesson('碰碰胡与十三烂', '碰碰胡由刻或杠与将组成，吃过不能算。七小对要求无副露、14张组成七对，四张相同计两对；无宝替代底分8，宝替代底分2，宝当本牌仍算无替代。十三烂没有公开组，字牌至少五种，数字同花色不重复且间隔至少三。七种字牌齐全为七星。', scattered,
    api => ownWinQuiz(api, '上方各花色数字隔三、五种不同字牌，可构成十三烂吗？', scattered, 'scattered',
      '引擎实际判定为十三烂，使用完整散牌结构。七星十三烂要求七种字牌齐全。')),
  lesson('宝牌与替代', '胡牌时宝可在满足真实牌型和枚数约束的前提下替代缺失的牌。本牌能够成型时，引擎优先查本牌方案。', [], api => {
    const proof = api.huExample(2).result;
    const substitution = proof?.substitutions[0];
    const quiz = question('引擎是否找到实际宝牌替代？', ['找到替代', '无法胡牌'], substitution ? 0 : 1,
      substitution ? '这次判定中，' + names[faceOfType(substitution.fromType)] + '承担了' +
        names[faceOfType(substitution.toType)] + '的位置。' : '该牌形没有可用的宝牌替代证据。');
    return { ...quiz, example: substitution ? proof.groups[substitution.group].cards.map(publicCard) : [] };
  }),
  lesson('飞宝与亮四宝', '弃宝计一次飞宝，胡牌时按次数领取独立奖励。起手或自摸持有四宝可亮一次，每家付 20 分，牌不从手中移走。', [4,4,4,4], api => {
    const state = api.table([[4,4,4,4], [], [], []], 0, 4);
    const reveal = api.game.legalActions(state, 0).find(action => action.type === 'REVEAL_FOUR');
    const next = api.send(state, reveal.type, 0, reveal);
    const discarded = api.send(state, 'DISCARD', 0, { tileId: state.players[0].hand[0] });
    return question('亮四宝后，手中四张宝是否移走？', ['全部移走', '仍留手中'], Number(next.players[0].hand.length === state.players[0].hand.length),
      '亮四宝保留手牌。另一个独立的弃宝案例记录了 ' + discarded.players[0].flyRecords[0].count + ' 次飞宝。');
  }),
  lesson('流局与下一局', '单人胡牌（自摸或点炮胡）由胡家坐下一局庄；一炮三响由点炮者坐下一局庄。摸牌或补牌时若牌墙已空，牌局结束，原庄连庄。已支付的杠分等即时积分保留。', [], api =>
    question('流局时会撤回已支付的杠分吗？', ['撤回', '保留'], Number(api.RULES.reservedTiles === 0), '引擎结算以本局真实累计积分为准，普通摸牌没有保留牌。')),
  lesson('看懂真实计分', '每条账本记录都包含支付家、接收家与实际金额。普通胡牌可查实际底分及倍数，固定分和奖励单独入账。', ordinary, api => {
    const review = scoreExample(api);
    const line = review.entries[0];
    return question(review.players[line.from].nickname + '向庄家支付的这一条自摸胡牌分是多少？',
      [line.amount + ' 分', (line.amount + 2) + ' 分'], 0, '底分 ' + line.factors.base + ' × 自摸 ' + line.factors.win + ' × 庄家 ' + line.factors.dealer + '，实际入账 ' + line.amount + ' 分。');
  }),
  lesson('使用智能出牌助手', '推荐排序使用可见牌况、向听与有效剩余张数估计。点击候选可定位实体，选牌后仍须自己确认。', [], api => {
    const [best, next] = api.teachingExample(1).rows;
    const faces = cards([best.type, next.type]);
    return question('按本例的实际排序，哪张列在前面？', faces, 0,
      '首项向听 ' + best.shanten + '，有效余张估计 ' + best.effective + '。' +
      (best.value === next.value ? '两张同分，按牌种编号排序。' : '其综合评分更高。'));
  }),
  lesson('综合练习', '核对给定牌型的合法路径。成牌判断与积分明细均来自当前规则引擎。', sevenStars, api => {
    const seven = win(api, sevenStars).some(proof => proof.type === 'sevenStars');
    const peng = win(api, triplets).some(proof => proof.type === 'triplets');
    return question('上面的牌，在七种不同字牌齐全时符合哪种特殊结构？', ['碰碰胡', '七星十三烂'],
      seven && peng ? 1 : -1, '本题实际判定为七星十三烂。碰碰胡要求刻或杠与将，并非散牌结构。');
  }),
];

export const lessonProgressKey = 'lintable.v2.lesson-progress';
export function readProgress(storage) {
  try {
    const { selected, completed } = JSON.parse(storage.getItem(lessonProgressKey) || '{}');
    const valid = index => Number.isInteger(index) && index >= 0 && index < lessons.length;
    return { selected: valid(selected) ? selected : 0, completed: Array.isArray(completed) ? [...new Set(completed.filter(valid))] : [] };
  } catch {
    return { selected: 0, completed: [] };
  }
}

export const tileCatalogue = api => api.TILES.filter((_, index) => index % 4 === 0).map(publicCard);
