const game = require('../../../web/src/engine/game.js');
const { LocalSession } = require('../../../web/src/engine/session.js');
const { buildView } = require('../../../web/src/view-model.js');
const { publicFeedback } = require('../../../web/src/public-feedback.js');
const { visibleAdviceView, rank } = require('../../../web/src/advice.js');
module.exports = { game, LocalSession, buildView, publicFeedback, visibleAdviceView, rank };
