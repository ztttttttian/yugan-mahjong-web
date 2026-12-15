const game = require('../engine/game.js');
const { LocalSession, SYSTEM } = require('../engine/session.js');
const { buildView } = require('../engine/view-model.js');
const { publicFeedback } = require('../engine/public-feedback.js');
const { visibleAdviceView, rank } = require('../engine/advice.js');
const { table, send, createScenario } = require('../../../web/src/scenarios.js');
const { huExample, teachingExample } = require('../../../web/src/teaching.js');
const { evaluateHand, validateMelds } = require('../engine/hu.js');
const { TILES, tile, countsOf, nextBao, face, isSequence, WIND_SEQUENCES } = require('../engine/tiles.js');
const { decisionDelay } = require('../../../web/src/engine/pacing.js');
const { chooseAction, routeShanten, visibleCounts } = require('../engine/ai.js');
const {RULES,WIND_RULES,LEGACY_RULES,DRAGON_RULES}=require('../engine/config.js');
const {waitingTiles}=require('../engine/ting.js');
module.exports = { game, LocalSession, buildView, publicFeedback, visibleAdviceView, rank,
  table, send, createScenario, huExample, teachingExample, evaluateHand, TILES, tile, RULES,
  SYSTEM, LEGACY_RULES, waitingTiles, validateMelds, countsOf, nextBao, chooseAction, routeShanten, visibleCounts, decisionDelay, face, DRAGON_RULES, WIND_RULES, isSequence, WIND_SEQUENCES };
