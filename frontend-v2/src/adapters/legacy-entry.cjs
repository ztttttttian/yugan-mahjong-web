const game = require('../../../web/src/engine/game.js');
const { LocalSession, SYSTEM } = require('../../../web/src/engine/session.js');
const { buildView } = require('../../../web/src/view-model.js');
const { publicFeedback } = require('../../../web/src/public-feedback.js');
const { visibleAdviceView, rank } = require('../../../web/src/advice.js');
const { table, send, createScenario } = require('../../../web/src/scenarios.js');
const { huExample, teachingExample } = require('../../../web/src/teaching.js');
const { evaluateHand, validateMelds } = require('../../../web/src/engine/hu.js');
const { TILES, tile, countsOf, nextBao, face } = require('../../../web/src/engine/tiles.js');
const { decisionDelay } = require('../../../web/src/engine/pacing.js');
const { chooseAction, routeShanten, visibleCounts } = require('../../../web/src/engine/ai.js');
const { RULES } = require('../../../web/src/engine/config.js');
module.exports = { game, LocalSession, buildView, publicFeedback, visibleAdviceView, rank,
  table, send, createScenario, huExample, teachingExample, evaluateHand, TILES, tile, RULES,
  SYSTEM, validateMelds, countsOf, nextBao, chooseAction, routeShanten, visibleCounts, decisionDelay, face };
