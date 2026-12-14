// Restored implementation: rule policy, UCT MCTS, trained MLP inference and PUCT hybrid.
// Original production Worker SHA256: 50964e457912b7f0cfb6d4a94bfc7742e5574f02f305905ecc8769e5ba41617b
import { model as recoveredModel } from "./model.js";
var K0 = Object.getOwnPropertyNames;
var $ = (x, w) => function() {
  try {
    return w || (0, x[K0(x)[0]])((w = { exports: {} }).exports, w), w.exports;
  } catch (L) {
    throw w = 0, L;
  }
};
var m0 = $({ "../web/src/engine/config.js"(x, w) {
  var m = Object.freeze({ wallOrder: "right-to-left-clockwise", normalDraw: "head", supplementDraw: "tail", reservedTiles: 0, remainingAfterDeal: 82, dealerPolicy: "dealer-win-or-draw-stays-else-clockwise", robAddedKong: false, immediateRewardsSurviveDraw: true, fixedHeavenEarth: true, highestPayout: true, naturalFirstPerPattern: true, fourBaoSource: "dealt-or-self-drawn-and-still-concealed", concealedBaoKongAutoReward: false, claimOrder: "hu-pong-kong-chow", nonHuTie: "nearest-clockwise", twoHuTie: "nearest-counterclockwise", restrictPassedHu: false, revealFourChangesTurn: false, heavenPayment: 20, earthDealerPayment: 20, earthOtherPayment: 10, tripleHuBonus: 20, fourBaoPerPayer: 20, baoKongLiability: 40, exposedKongPerPayer: 1, concealedKongPerPayer: 2, flyRewards: Object.freeze([0, 15, 45, 135, 405]), bases: Object.freeze({ normalNatural: 2, normalWild: 1, tripletsNatural: 8, tripletsWild: 2, scattered: 4, sevenStars: 8 }) });
  function L(F) {
    return Object.keys(m).forEach((S) => {
      if (JSON.stringify(F[S]) !== JSON.stringify(m[S])) throw new Error("\u9996\u7248\u4E0D\u652F\u6301\u7684\u89C4\u5219\u914D\u7F6E\uFF1A" + S);
    }), F;
  }
  w.exports = { RULES: m, validateRules: L };
} });
var l0 = $({ "src/engine/config.js"(x, w) {
  var { RULES: m } = m0(), L = Object.freeze({ ...m, dragonSequence: true, dragonChow: true });
  function F(S) {
    if (!S || typeof S != "object") throw Error("\u89C4\u5219\u914D\u7F6E\u65E0\u6548");
    const k = S.dragonSequence === void 0 && S.dragonChow === void 0 ? m : L;
    for (const N of Object.keys(k)) if (JSON.stringify(S[N]) !== JSON.stringify(k[N])) throw Error("\u4E0D\u652F\u6301\u7684\u89C4\u5219\uFF1A" + N);
    if (S.dragonSequence !== k.dragonSequence || S.dragonChow !== k.dragonChow) throw Error("\u4E09\u5143\u724C\u89C4\u5219\u65E0\u6548");
    return S;
  }
  w.exports = { RULES: L, LEGACY_RULES: m, validateRules: F };
} });
var s0 = $({ "src/engine/tiles.js"(x, w) {
  var { RULES: m } = l0(), L = ["\u6761", "\u4E07", "\u7B52"], F = ["\u4E1C", "\u5357", "\u897F", "\u5317", "\u4E2D", "\u53D1", "\u767D"], S = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"], k = [], N = /* @__PURE__ */ Object.create(null);
  for (let o = 0; o < 34; o++) for (let c = 0; c < 4; c++) {
    const a = Object.freeze({ id: "t" + String(o).padStart(2, "0") + "-" + c, type: o });
    k.push(a), N[a.id] = a;
  }
  Object.freeze(k);
  function B(o) {
    if (!N[o]) throw new Error("\u65E0\u6548\u5B9E\u4F53\u724C ID\uFF1A" + o);
    return N[o];
  }
  function _(o) {
    return o < 27 ? S[o % 9] + L[Math.floor(o / 9)] : F[o - 27];
  }
  function R(o) {
    const c = B(o);
    return { id: o, type: c.type, label: _(c.type), rank: c.type < 27 ? S[c.type % 9] : F[c.type - 27], suit: c.type < 27 ? L[Math.floor(c.type / 9)] : "", color: c.type < 9 ? "bamboo" : c.type < 18 ? "character" : c.type < 27 ? "dot" : c.type === 31 ? "red" : c.type === 32 ? "bamboo" : "honor" };
  }
  function v(o) {
    if (!Number.isInteger(o) || o < 0 || o > 33) throw new Error("\u65E0\u6548\u724C\u79CD");
    return o < 27 ? Math.floor(o / 9) * 9 + (o + 1) % 9 : o < 31 ? 27 + (o - 26) % 4 : 31 + (o - 30) % 3;
  }
  function h(o) {
    const c = Array(34).fill(0);
    return o.forEach((a) => c[B(a).type]++), c;
  }
  function l(o) {
    return o.slice().sort((c, a) => B(c).type - B(a).type || c.localeCompare(a));
  }
  function I(o, c = m) {
    const a = o.slice().sort((y, P) => y - P);
    return a.length === 3 && c.dragonChow === true && a.join(",") === "31,32,33" ? true : a.length === 3 && a[0] < 27 && Math.floor(a[0] / 9) === Math.floor(a[2] / 9) && a[1] === a[0] + 1 && a[2] === a[1] + 1;
  }
  w.exports = { TILES: k, tile: B, name: _, face: R, nextBao: v, countsOf: h, sortIds: l, isSequence: I };
} });
var c0 = $({ "../web/src/engine/random.js"(x, w) {
  var m = 0;
  function L() {
    const B = new Uint32Array(4);
    return globalThis.crypto && typeof globalThis.crypto.getRandomValues == "function" ? (globalThis.crypto.getRandomValues(B), "random-" + Array.from(B, (_) => _.toString(16).padStart(8, "0")).join("")) : "random-" + Date.now().toString(36) + "-" + ++m + "-" + Math.random().toString(36).slice(2);
  }
  function F(B) {
    let _ = 2166136261;
    for (const R of String(B)) _ ^= R.charCodeAt(0), _ = Math.imul(_, 16777619);
    return _ >>> 0 || 1;
  }
  function S(B) {
    let _ = B.rng >>> 0;
    return _ ^= _ << 13, _ ^= _ >>> 17, _ ^= _ << 5, B.rng = _ >>> 0, B.rng / 4294967296;
  }
  function k(B, _) {
    const R = B.slice();
    for (let v = R.length - 1; v > 0; v--) {
      const h = Math.floor(_() * (v + 1));
      if (h < 0 || h > v) throw new Error("\u968F\u673A\u6E90\u5FC5\u987B\u8FD4\u56DE [0, 1)");
      const l = R[v];
      R[v] = R[h], R[h] = l;
    }
    return R;
  }
  function N(B) {
    return [1 + Math.floor(B() * 6), 1 + Math.floor(B() * 6)];
  }
  w.exports = { freshSeed: L, seedValue: F, randomFromState: S, shuffle: k, rollDice: N };
} });
var o0 = $({ "../web/src/engine/tiles.js"(x, w) {
  var m = ["\u6761", "\u4E07", "\u7B52"], L = ["\u4E1C", "\u5357", "\u897F", "\u5317", "\u4E2D", "\u53D1", "\u767D"], F = ["\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"], S = [], k = /* @__PURE__ */ Object.create(null);
  for (let I = 0; I < 34; I++) for (let o = 0; o < 4; o++) {
    const c = Object.freeze({ id: "t" + String(I).padStart(2, "0") + "-" + o, type: I });
    S.push(c), k[c.id] = c;
  }
  Object.freeze(S);
  function N(I) {
    if (!k[I]) throw new Error("\u65E0\u6548\u5B9E\u4F53\u724C ID\uFF1A" + I);
    return k[I];
  }
  function B(I) {
    return I < 27 ? F[I % 9] + m[Math.floor(I / 9)] : L[I - 27];
  }
  function _(I) {
    const o = N(I);
    return { id: I, type: o.type, label: B(o.type), rank: o.type < 27 ? F[o.type % 9] : L[o.type - 27], suit: o.type < 27 ? m[Math.floor(o.type / 9)] : "", color: o.type < 9 ? "bamboo" : o.type < 18 ? "character" : o.type < 27 ? "dot" : o.type === 31 ? "red" : o.type === 32 ? "bamboo" : "honor" };
  }
  function R(I) {
    if (!Number.isInteger(I) || I < 0 || I > 33) throw new Error("\u65E0\u6548\u724C\u79CD");
    return I < 27 ? Math.floor(I / 9) * 9 + (I + 1) % 9 : I < 31 ? 27 + (I - 26) % 4 : 31 + (I - 30) % 3;
  }
  function v(I) {
    const o = Array(34).fill(0);
    return I.forEach((c) => o[N(c).type]++), o;
  }
  function h(I) {
    return I.slice().sort((o, c) => N(o).type - N(c).type || o.localeCompare(c));
  }
  function l(I) {
    const o = I.slice().sort((c, a) => c - a);
    return o.length === 3 && o[0] < 27 && Math.floor(o[0] / 9) === Math.floor(o[2] / 9) && o[1] === o[0] + 1 && o[2] === o[1] + 1;
  }
  w.exports = { TILES: S, tile: N, name: B, face: _, nextBao: R, countsOf: v, sortIds: h, isSequence: l };
} });
var L0 = $({ "../web/src/engine/wall.js"(x, w) {
  var { TILES: m, nextBao: L, tile: F } = o0(), { shuffle: S } = c0();
  function k(_, R) {
    if (!Number.isInteger(_) || _ < 0 || _ > 3 || !Array.isArray(R) || R.length !== 2 || R.some((v) => !Number.isInteger(v) || v < 1 || v > 6)) throw new Error("\u5EA7\u4F4D\u6216\u9AB0\u5B50\u65E0\u6548");
    return (_ + R[0] + R[1] - 1) % 4;
  }
  function N(_, R, v) {
    const h = k(_, R), l = Math.min(R[0], R[1]), I = S(m.map((a) => a.id), v), o = I.map((a, y) => ({ id: a, side: Math.floor(y / 34), stackFromRight: Math.floor(y % 34 / 2), layer: y % 2 === 0 ? "upper" : "lower" })), c = h * 34 + l * 2;
    return { side: h, skippedStacks: l, coordinates: o, order: I.slice(c).concat(I.slice(0, c)) };
  }
  function B(_, R) {
    const v = _.slice(), h = [[], [], [], []], l = [];
    function I(c, a, y) {
      for (let P = 0; P < a; P++) {
        const T = v.shift();
        h[c].push(T), l.push({ id: T, seat: c, stage: y });
      }
    }
    for (let c = 0; c < 3; c++) for (let a = 0; a < 4; a++) I((R + a) % 4, 4, "four-" + c);
    [R, (R + 1) % 4, (R + 2) % 4, (R + 3) % 4, R].forEach((c, a) => I(c, 1, "jump-" + a));
    const o = v.shift();
    return l.push({ id: o, seat: null, stage: "indicator" }), { hands: h, remaining: v, indicator: o, baoType: L(F(o).type), trace: l };
  }
  w.exports = { targetSeat: k, buildWall: N, deal: B };
} });
var D0 = $({ "src/engine/hu.js"(x, w) {
  var { tile: m, countsOf: L, isSequence: F } = s0(), { RULES: S } = l0(), k = /* @__PURE__ */ new Map(), N = 2400;
  function B(a, y) {
    return k.size >= N && k.clear(), k.set(a, y), y;
  }
  function _(a, y, P, T, p, g, U) {
    if (P === 0) return y === 0 && a.every((s) => s === 0) ? [] : null;
    const d = a.join("") + ":" + y + ":" + P;
    if (U.has(d)) return U.get(d);
    const E = a.findIndex((s) => s > 0);
    if (E < 0) {
      const s = y === P * 3 ? Array.from({ length: P }, () => ({ kind: "triplet", types: [p, p, p] })) : null;
      return U.set(d, s), s;
    }
    const u = [{ kind: "triplet", types: [E, E, E] }];
    if (!T && E < 27) {
      const s = Math.floor(E / 9) * 9;
      for (let t = Math.max(s, E - 2); t <= E && t <= s + 6; t++) u.push({ kind: "sequence", types: [t, t + 1, t + 2] });
    }
    !T && g && E >= 31 && u.push({ kind: "sequence", types: [31, 32, 33] });
    for (const s of u) {
      const t = a.slice();
      let f = 0;
      if (s.types.forEach((C) => {
        t[C] > 0 ? t[C]-- : f++;
      }), f > y) continue;
      const G = _(t, y - f, P - 1, T, p, g, U);
      if (G) {
        const C = [s].concat(G);
        return U.set(d, C), C;
      }
    }
    return U.set(d, null), null;
  }
  function R(a, y, P, T, p, g) {
    const U = ["standard", T, p, y, g, a.join(","), P.map((t) => t.kind + ":" + t.tiles.map((f) => m(f).type).join(".")).join("|")].join("/");
    if (k.has(U)) return k.get(U);
    if (T === "triplets" && P.some((t) => t.kind === "CHOW")) return B(U, null);
    const d = a.slice(), E = p && y !== null ? d[y] : 0;
    p && y !== null && (d[y] = 0);
    const u = 4 - P.length, s = Array.from({ length: 34 }, (t, f) => f);
    s.sort((t, f) => d[f] - d[t] || t - f);
    for (const t of s) {
      const f = Math.min(2, d[t]);
      if (2 - f > E) continue;
      const G = d.slice();
      G[t] -= f;
      const C = _(G, E - (2 - f), u, T === "triplets", y, g, /* @__PURE__ */ new Map());
      if (C) return B(U, { groups: C, pair: { kind: "pair", types: [t, t] } });
    }
    return B(U, null);
  }
  var v = [];
  for (let a = 0; a < 512; a++) {
    const y = [];
    for (let P = 0; P < 9; P++) a & 1 << P && y.push(P);
    y.every((P, T) => T === 0 || P - y[T - 1] >= 3) && v.push({ mask: a, ranks: y, size: y.length });
  }
  function h(a, y) {
    if (a.some((T) => T > 1) || a.reduce((T, p) => T + p, 0) !== 14 || a.slice(27).reduce((T, p) => T + p, 0) < (y ? 7 : 5)) return false;
    for (let T = 0; T < 3; T++) {
      let p = -3;
      for (let g = 0; g < 9; g++) if (a[T * 9 + g]) {
        if (g - p < 3) return false;
        p = g;
      }
    }
    return true;
  }
  function l(a, y, P, T) {
    const p = ["scattered", P, T, y, a.join(",")].join("/");
    if (k.has(p)) return k.get(p);
    if (!T) return B(p, h(a, P) ? a.flatMap((u, s) => u ? [s] : []) : null);
    const g = a.slice(), U = g[y];
    if (g[y] = 0, !U || g.some((u) => u > 1)) return B(p, null);
    const d = [];
    for (let u = 0; u < 3; u++) {
      let s = 0;
      for (let f = 0; f < 9; f++) g[u * 9 + f] && (s |= 1 << f);
      const t = v.filter((f) => (f.mask & s) === s);
      if (!t.length) return B(p, null);
      d.push(t);
    }
    let E = 0;
    for (let u = 0; u < 7; u++) g[27 + u] && (E |= 1 << u);
    for (let u = 0; u < 128; u++) {
      if ((u & E) !== E) continue;
      const s = [];
      for (let t = 0; t < 7; t++) u & 1 << t && s.push(27 + t);
      if (!(s.length < (P ? 7 : 5))) for (const t of d[0]) for (const f of d[1]) for (const G of d[2]) {
        if (t.size + f.size + G.size + s.length !== 14) continue;
        const C = t.ranks.concat(f.ranks.map((b) => b + 9), G.ranks.map((b) => b + 18), s);
        return B(p, C);
      }
    }
    return B(p, null);
  }
  function I(a, y = S) {
    return a.length <= 4 && a.every((P) => {
      if (!P || !Array.isArray(P.tiles)) return false;
      const T = P.tiles.map((g) => m(g).type);
      if (P.kind === "CHOW") return F(T, y);
      const p = P.kind === "PONG" ? 3 : ["EXPOSED_KONG", "ADDED_KONG", "CONCEALED_KONG"].includes(P.kind) ? 4 : 0;
      return T.length === p && T.every((g) => g === T[0]);
    });
  }
  function o(a, y, P) {
    const T = Array.from({ length: 34 }, () => []);
    a.forEach((d) => T[m(d).type].push(d));
    const p = P.groups.concat(P.pair ? [P.pair] : []), g = [], U = p.map((d) => ({ kind: d.kind, cards: d.types.map((E) => ({ asType: E, id: T[E].shift() || null })) }));
    return U.forEach((d, E) => d.cards.forEach((u, s) => {
      if (!u.id && (u.id = T[y].shift(), !u.id)) throw new Error("\u80E1\u724C\u6210\u724C\u8BC1\u636E\u4E0D\u5B8C\u6574");
      u.type = m(u.id).type, u.wild = u.type !== u.asType, u.wild && g.push({ tileId: u.id, fromType: u.type, toType: u.asType, group: E, position: s });
    })), { groups: U, substitutions: g, usesWild: g.length > 0 };
  }
  function c(a) {
    const y = a.rules || S, P = a.hand, T = a.melds || [], p = a.baoType === void 0 ? null : a.baoType;
    if (!Array.isArray(P) || !I(T, y) || P.length !== 14 - T.length * 3) return [];
    if (p !== null && (!Number.isInteger(p) || p < 0 || p > 33)) return [];
    const g = P.concat(T.flatMap((E) => E.tiles));
    if (new Set(g).size !== g.length || L(g).some((E) => E > 4)) return [];
    const U = L(P), d = [];
    for (const E of ["normal", "triplets"]) {
      let u = R(U, p, T, E, false, y.dragonSequence === true);
      if (!u && p !== null && U[p] && (u = R(U, p, T, E, true, y.dragonSequence === true)), !u) continue;
      const s = o(P, p, u);
      d.push(Object.assign({ type: E, label: E === "normal" ? "\u666E\u901A\u80E1" : "\u78B0\u78B0\u80E1", base: S.bases[E + (s.usesWild ? "Wild" : "Natural")], openMelds: T }, s));
    }
    if (T.length === 0) for (const E of [false, true]) {
      let u = l(U, p, E, false);
      if (!u && p !== null && U[p] && (u = l(U, p, E, true)), !u) continue;
      const s = o(P, p, { groups: [{ kind: "scattered", types: u }] });
      d.push(Object.assign({ type: E ? "sevenStars" : "scattered", label: E ? "\u4E03\u661F\u5341\u4E09\u70C2" : "\u5341\u4E09\u70C2", base: E ? S.bases.sevenStars : S.bases.scattered, openMelds: [] }, s));
    }
    return d.sort((E, u) => u.base - E.base || Number(E.usesWild) - Number(u.usesWild) || E.substitutions.length - u.substitutions.length);
  }
  w.exports = { evaluateHand: c, validateMelds: I, SUIT_SETS: v, scatteredNatural: h };
} });
var h0 = $({ "../web/src/engine/scoring.js"(x, w) {
  var { RULES: m } = m0();
  function L(k) {
    return k.flyRecords.reduce((N, B) => N + B.count, 0);
  }
  function F(k) {
    if (!Number.isInteger(k) || k < 0 || k > 4) throw new Error("\u98DE\u5B9D\u8BA1\u6570\u4E0D\u5408\u6CD5");
    return m.flyRewards[k];
  }
  function S(k) {
    const { dealer: N, discarder: B, winners: _, selfDraw: R, kongWin: v, special: h } = k, l = _.length === 3, I = [], o = [];
    function c(a, y, P, T, p) {
      if (a === y || !Number.isInteger(P) || P <= 0) throw new Error("\u7ED3\u7B97\u8F6C\u8D26\u65E0\u6548");
      I.push({ from: a, to: y, amount: P, reason: T, factors: p || null });
    }
    return _.forEach((a) => {
      const y = l ? [B] : [0, 1, 2, 3].filter((p) => p !== a.seat), P = { seat: a.seat, candidate: a.candidate, singleWait: a.singleWait, selfDraw: R, kongWin: !!v && R, special: h || null, flyCount: a.flyCount, payments: [] };
      y.forEach((p) => {
        let g, U;
        h === "heaven" ? g = m.heavenPayment : h === "earth" ? g = p === B ? m.earthDealerPayment : m.earthOtherPayment : (U = { base: a.candidate.base, win: R || p === B ? 2 : 1, dealer: a.seat === N || p === N ? 2 : 1, kong: R && v ? 2 : 1, single: a.singleWait ? 2 : 1 }, g = U.base * U.win * U.dealer * U.kong * U.single), c(p, a.seat, g, h === "heaven" ? "\u5929\u80E1\u56FA\u5B9A\u5206" : h === "earth" ? "\u5730\u80E1\u56FA\u5B9A\u5206" : "\u80E1\u724C\u5206", U), P.payments.push({ from: p, amount: g, factors: U || null });
      });
      const T = F(a.flyCount);
      T && (R ? y.forEach((p) => c(p, a.seat, T / 3, "\u98DE\u5B9D\u5956\u52B1")) : c(B, a.seat, T, "\u98DE\u5B9D\u5956\u52B1")), l && c(B, a.seat, m.tripleHuBonus, "\u4E00\u70AE\u4E09\u54CD\u8FFD\u52A0"), o.push(P);
    }), { lines: I, details: o, triple: l };
  }
  w.exports = { flyCount: L, flyReward: F, scoreWins: S };
} });
var z0 = $({ "src/engine/chow.js"(x, w) {
  var { tile: m, isSequence: L } = s0(), { RULES: F } = l0();
  function S(N, B, _, R, v, h = F) {
    if (!Number.isInteger(B) || !Number.isInteger(_) || B < 0 || B > 3 || _ < 0 || _ > 3 || (B + 1) % 4 !== _ || !Array.isArray(v) || v.length !== 2 || new Set(v).size !== 2 || v.includes(R) || !v.every((l) => N.includes(l))) return false;
    try {
      return L(v.concat(R).map((l) => m(l).type), h);
    } catch {
      return false;
    }
  }
  function k(N, B, _, R, v = F) {
    if ((B + 1) % 4 !== _) return [];
    const h = [];
    for (let l = 0; l < N.length; l++) for (let I = l + 1; I < N.length; I++) {
      const o = [N[l], N[I]];
      S(N, B, _, R, o, v) && h.push(o);
    }
    return h;
  }
  w.exports = { isLegalChow: S, chowOptions: k };
} });
var p0 = $({ "src/engine/game.js"(x, w) {
  var { RULES: m, LEGACY_RULES: L, validateRules: F } = l0(), { TILES: S, tile: k, countsOf: N, name: B, isSequence: _ } = s0(), { freshSeed: R, seedValue: v, randomFromState: h, rollDice: l } = c0(), { targetSeat: I, buildWall: o, deal: c } = L0(), { evaluateHand: a } = D0(), { flyCount: y, scoreWins: P } = h0(), { isLegalChow: T, chowOptions: p } = z0(), g = Object.freeze({ DEALER_ROLL: "DEALER_ROLL", OPEN_ROLL: "OPEN_ROLL", DEAL: "DEAL", INITIAL: "INITIAL", DRAW: "DRAW", DISCARD: "DISCARD", RESPONSE: "RESPONSE", SUPPLEMENT: "SUPPLEMENT", SETTLED: "SETTLED", DRAWN: "DRAWN" }), U = 0;
  function d(e) {
    return JSON.parse(JSON.stringify(e));
  }
  function E(e, r) {
    if (!e) throw new Error(r);
  }
  function u(e, r) {
    return (r - e + 4) % 4;
  }
  function s(e, r) {
    return (e - r + 4) % 4;
  }
  function t(e, r, i) {
    return { seat: e, nickname: r, score: i || 0, hand: [], melds: [], selfDrawn: [], flyRecords: [], fourBaoRevealed: false };
  }
  function f(e, r) {
    e.roundId = e.sessionId + ":" + e.round, e.players = e.players.map((i) => t(i.seat, i.nickname, i.score)), e.roundStartScores = e.players.map((i) => i.score), e.dealer = r, e.phase = r === null ? g.DEALER_ROLL : g.OPEN_ROLL, e.currentSeat = r, e.dealerRoll = null, e.openRoll = null, e.wall = [], e.wallCoordinates = [], e.dealTrace = [], e.indicator = null, e.baoType = null, e.dealt = false, e.discards = [], e.response = null, e.lastDraw = null, e.discardCount = 0, e.eventSequence = 0, e.skyEligible = false, e.settlement = null;
  }
  function G(e) {
    const r = e || {}, i = String(r.seed === void 0 ? R() : r.seed);
    F(r.rules || m);
    const A = { version: 1, seed: i, sessionId: r.sessionId || "local-" + Date.now() + "-" + ++U, rng: v(i), rules: d(r.rules || m), round: 1, revision: 0, paused: false, players: (r.names || ["\u6211", "\u5C0F\u7AF9", "\u963F\u4E07", "\u5706\u5706"]).map((O, M) => t(M, O, 0)), ledger: [], actionLog: [] };
    return E(A.players.length === 4, "\u5FC5\u987B\u6709\u56DB\u4F4D\u73A9\u5BB6"), A.initialNames = A.players.map((O) => O.nickname), f(A, null), A;
  }
  function C(e, r, i) {
    r.forEach((A) => {
      E(Number.isInteger(A.amount) && A.amount > 0 && A.from !== A.to && e.players[A.from] && e.players[A.to], "\u975E\u6CD5\u8D26\u672C\u8F6C\u8D26");
      const O = Object.assign({}, A, { id: e.sessionId + ":tx:" + e.ledger.length, roundId: e.roundId, reference: i });
      e.players[O.from].score -= O.amount, e.players[O.to].score += O.amount, e.ledger.push(O);
    });
  }
  function b(e, r, i, A, O) {
    C(e, [0, 1, 2, 3].filter((M) => M !== r).map((M) => ({ from: M, to: r, amount: i, reason: A })), O);
  }
  function W(e, r) {
    return e.hand.filter((i) => k(i).type === r);
  }
  function j(e, r) {
    E(new Set(r).size === r.length && r.every((i) => e.hand.includes(i)), "\u6240\u9009\u5B9E\u4F53\u724C\u4E0D\u5728\u5F53\u524D\u6697\u624B\u4E2D"), r.forEach((i) => e.hand.splice(e.hand.indexOf(i), 1));
  }
  function K(e, r) {
    return r === 0 ? [[]] : e.flatMap((i, A) => K(e.slice(A + 1), r - 1).map((O) => [i].concat(O)));
  }
  function z(e, r) {
    return Array.isArray(e) && Array.isArray(r) && e.length === r.length && e.slice().sort().join("|") === r.slice().sort().join("|");
  }
  function q(e, r) {
    const i = e.players[r];
    if (!i || i.fourBaoRevealed || e.baoType === null) return false;
    const A = W(i, e.baoType);
    return A.length === 4 && A.every((O) => i.selfDrawn.includes(O));
  }
  function X(e, r) {
    if (e.currentSeat !== r || ![g.DISCARD, g.INITIAL].includes(e.phase)) return [];
    if (!e.skyEligible && (!e.lastDraw || e.lastDraw.seat !== r)) return [];
    const i = e.players[r];
    return a({ hand: i.hand, melds: i.melds, baoType: e.baoType, rules: e.rules });
  }
  function J(e, r) {
    const i = e.response;
    if (e.phase !== g.RESPONSE || !i || i.fromSeat === r || i.answers.some((Z) => Z.seat === r)) return [];
    const A = e.players[r], O = k(i.tileId).type, M = [], H = a({ hand: A.hand.concat(i.tileId), melds: A.melds, baoType: e.baoType, rules: e.rules });
    H.length && M.push({ type: "RESPOND", choice: "HU", label: "\u80E1", candidates: H });
    const V = W(A, O);
    return K(V, 2).forEach((Z) => M.push({ type: "RESPOND", choice: "PONG", label: "\u78B0", tileIds: Z })), V.length === 3 && M.push({ type: "RESPOND", choice: "KONG", label: "\u76F4\u6760", tileIds: V }), p(A.hand, i.fromSeat, r, i.tileId, e.rules).forEach((Z) => M.push({ type: "RESPOND", choice: "CHOW", label: "\u5403", tileIds: Z })), M.push({ type: "RESPOND", choice: "PASS", label: "\u8FC7" }), M.map((Z) => Object.assign(Z, { eventId: i.eventId, targetId: i.tileId }));
  }
  function Y(e, r) {
    if (!Number.isInteger(r) || r < 0 || r > 3 || e.paused || !e.dealt) return [];
    if (e.phase === g.RESPONSE) return J(e, r);
    if (![g.DISCARD, g.INITIAL].includes(e.phase) || e.currentSeat !== r) return [];
    const i = e.players[r], A = [], O = X(e, r);
    return O.length && A.push({ type: "HU", label: e.skyEligible ? "\u5929\u80E1" : "\u80E1", candidates: O }), q(e, r) && A.push({ type: "REVEAL_FOUR", label: "\u4EAE\u56DB\u5B9D" }), N(i.hand).forEach((H, V) => {
      H === 4 && A.push({ type: "KONG", kind: "CONCEALED_KONG", tileIds: W(i, V), label: "\u6697\u6760 " + B(V) });
    }), i.melds.filter((H) => H.kind === "PONG").forEach((H) => {
      const V = k(H.tiles[0]).type;
      W(i, V).forEach((Z) => A.push({ type: "KONG", kind: "ADDED_KONG", meldId: H.id, tileIds: [Z], label: "\u8865\u6760 " + B(V) }));
    }), i.hand.forEach((H) => A.push({ type: "DISCARD", tileId: H, label: "\u51FA " + B(k(H).type) })), A;
  }
  function Q(e, r, i) {
    const A = e.players[r], O = i ? A.hand.concat(i) : A.hand, M = a({ hand: O, melds: A.melds, baoType: e.baoType, rules: e.rules });
    E(M.length > 0, "\u5F53\u524D\u724C\u5F62\u4E0D\u80FD\u80E1");
    const H = i ? A.hand.length : e.lastDraw ? e.lastDraw.handSizeBefore : 13;
    return { seat: r, candidate: M[0], alternatives: M.map((V) => ({ label: V.label, base: V.base, usesWild: V.usesWild })), singleWait: A.melds.length === 4 && H === 1, flyCount: y(A) };
  }
  function e0(e, r, i, A, O) {
    E(!e.settlement, "\u672C\u5C40\u5DF2\u7ED3\u7B97");
    const M = i === null, H = M && e.skyEligible ? "heaven" : O ? "earth" : null, V = r.map((u0) => Q(e, u0, M ? null : A)), Z = P({ dealer: e.dealer, discarder: i, winners: V, selfDraw: M, kongWin: M && e.lastDraw && e.lastDraw.kind === "supplement", special: H });
    C(e, Z.lines, "win-" + e.roundId), M || (e.discards.find((u0) => u0.id === A && u0.active).winBy = r), e.settlement = { kind: "win", winners: r, details: Z.details, alternatives: V.map((u0) => ({ seat: u0.seat, choices: u0.alternatives })), selfDraw: M, winningId: A, discarder: i, special: H, triple: Z.triple, nextDealer: r.includes(e.dealer) ? e.dealer : (e.dealer + 1) % 4, delta: e.players.map((u0, a1) => u0.score - e.roundStartScores[a1]) }, e.phase = g.SETTLED, e.response = null;
  }
  function n0(e) {
    E(!e.settlement, "\u672C\u5C40\u5DF2\u7ED3\u7B97"), e.settlement = { kind: "draw", winners: [], nextDealer: e.dealer, delta: e.players.map((r, i) => r.score - e.roundStartScores[i]), details: [] }, e.phase = g.DRAWN, e.response = null, e.lastDraw = null;
  }
  function r0(e, r, i, A, O) {
    if (k(i.tiles[0]).type !== e.baoType || i.kind === "CONCEALED_KONG") return;
    const M = r.flyRecords.find((H) => H.meldId === i.id);
    M ? (M.count = O, M.tileIds = A) : r.flyRecords.push({ id: i.id + ":bao", kind: "meld", meldId: i.id, tileIds: A, count: O });
  }
  function t0(e, r) {
    const i = e.response, A = e.players[r.seat];
    r.choice === "CHOW" && E(T(A.hand, i.fromSeat, r.seat, i.tileId, r.tileIds, e.rules), "\u5403\u724C\u987B\u7528\u4E24\u5F20\u771F\u5B9E\u624B\u724C\u4E0E\u4E0A\u5BB6\u5F03\u724C\u7EC4\u6210\u6570\u5B57\u987A\u5B50\u6216\u4E2D\u53D1\u767D"), j(A, r.tileIds);
    const O = r.choice === "CHOW" ? "CHOW" : r.choice === "PONG" ? "PONG" : "EXPOSED_KONG", M = { id: i.eventId + ":meld", kind: O, tiles: r.tileIds.concat(i.tileId), fromSeat: i.fromSeat, claimedId: i.tileId };
    A.melds.push(M);
    const H = e.discards.find((V) => V.eventId === i.eventId);
    H.active = false, H.claimedBy = { seat: r.seat, meldId: M.id }, O !== "CHOW" && r0(e, A, M, r.tileIds, O === "PONG" ? 2 : 3), e.currentSeat = r.seat, e.lastDraw = null, e.skyEligible = false, O === "EXPOSED_KONG" ? (b(e, r.seat, m.exposedKongPerPayer, "\u660E\u6760\u5206", M.id), k(i.tileId).type === e.baoType && C(e, [{ from: i.fromSeat, to: r.seat, amount: m.baoKongLiability, reason: "\u5F03\u5B9D\u76F4\u6760\u8D23\u4EFB\u5206" }], M.id), e.phase = g.SUPPLEMENT) : e.phase = g.DISCARD, e.response = null;
  }
  function a0(e) {
    const r = e.response;
    E(r.answers.length === 3, "\u5FC5\u987B\u6536\u9F50\u4E09\u5BB6\u54CD\u5E94");
    const i = r.answers.filter((O) => O.choice === "HU");
    if (i.length) {
      const O = i.length === 3 ? i.map((M) => M.seat).sort((M, H) => u(r.fromSeat, M) - u(r.fromSeat, H)) : [i.slice().sort((M, H) => s(r.fromSeat, M.seat) - s(r.fromSeat, H.seat))[0].seat];
      e0(e, O, r.fromSeat, r.tileId, r.isDealerFirstDiscard);
      return;
    }
    const A = r.answers.filter((O) => ["PONG", "KONG", "CHOW"].includes(O.choice)).sort((O, M) => (O.choice === "CHOW" ? 1 : 0) - (M.choice === "CHOW" ? 1 : 0) || u(r.fromSeat, O.seat) - u(r.fromSeat, M.seat));
    A.length ? t0(e, A[0]) : (e.currentSeat = (r.fromSeat + 1) % 4, e.phase = g.DRAW, e.response = null, e.lastDraw = null);
  }
  function N0(e, r) {
    const i = r.seat;
    if (r.type === "ADOPT_DRAGON_RULES") {
      E(i === null && !e.rules.dragonChow, "\u5F53\u524D\u724C\u5C40\u65E0\u9700\u5347\u7EA7\u4E09\u5143\u724C\u89C4\u5219"), e.initialRules || (e.initialRules = d(e.rules)), e.rules = d(m);
      return;
    }
    if (r.type === "PAUSE" || r.type === "RESUME") {
      E(i === 0, "\u4EC5\u771F\u4EBA\u53EF\u6682\u505C\u6216\u7EE7\u7EED"), E(e.paused === (r.type === "RESUME"), "\u6682\u505C\u72B6\u6001\u5DF2\u53D8\u5316"), e.paused = r.type === "PAUSE";
      return;
    }
    if (E(!e.paused, "\u724C\u5C40\u5DF2\u6682\u505C"), r.type === "NEXT_ROUND") {
      E(i === 0 && [g.SETTLED, g.DRAWN].includes(e.phase), "\u5C1A\u4E0D\u80FD\u5F00\u59CB\u4E0B\u4E00\u5C40");
      const M = e.settlement.nextDealer;
      e.round++, f(e, M);
      return;
    }
    const A = () => h(e);
    if (["ROLL_DEALER", "ROLL_OPEN", "DEAL", "BEGIN", "DRAW", "SUPPLEMENT"].includes(r.type)) {
      E(i === null, "\u6D41\u7A0B\u52A8\u4F5C\u5FC5\u987B\u7531\u7CFB\u7EDF\u53D1\u8D77");
      const M = { ROLL_DEALER: g.DEALER_ROLL, ROLL_OPEN: g.OPEN_ROLL, DEAL: g.DEAL, BEGIN: g.INITIAL, DRAW: g.DRAW, SUPPLEMENT: g.SUPPLEMENT }[r.type];
      if (E(e.phase === M, "\u6D41\u7A0B\u9636\u6BB5\u4E0D\u5339\u914D"), r.type === "ROLL_DEALER") {
        const H = Math.floor(A() * 4), V = l(A);
        e.dealer = I(H, V), e.currentSeat = e.dealer, e.dealerRoll = { rollerSeat: H, dice: V, targetSeat: e.dealer }, e.phase = g.OPEN_ROLL;
      } else if (r.type === "ROLL_OPEN") {
        const H = l(A);
        e.openRoll = { rollerSeat: e.dealer, dice: H, targetSeat: I(e.dealer, H), skippedStacks: Math.min(H[0], H[1]) }, e.phase = g.DEAL;
      } else if (r.type === "DEAL") {
        const H = o(e.dealer, e.openRoll.dice, A), V = c(H.order, e.dealer);
        e.wallCoordinates = H.coordinates, e.dealTrace = V.trace, e.wall = V.remaining, e.indicator = V.indicator, e.baoType = V.baoType, e.players.forEach((Z, u0) => {
          Z.hand = V.hands[u0], Z.selfDrawn = Z.hand.slice();
        }), e.dealt = true, e.skyEligible = true, e.lastDraw = { seat: e.dealer, tileId: e.players[e.dealer].hand.slice(-1)[0], kind: "deal", handSizeBefore: 13 }, e.phase = g.INITIAL;
      } else if (r.type === "BEGIN") e.phase = g.DISCARD;
      else {
        if (e.wall.length <= m.reservedTiles) {
          n0(e);
          return;
        }
        const H = e.players[e.currentSeat], V = H.hand.length, Z = r.type === "DRAW" ? e.wall.shift() : e.wall.pop();
        H.hand.push(Z), H.selfDrawn.push(Z), e.lastDraw = { seat: e.currentSeat, tileId: Z, handSizeBefore: V, kind: r.type === "DRAW" ? "normal" : "supplement" }, e.skyEligible = false, e.phase = g.DISCARD;
      }
      return;
    }
    if (E(Number.isInteger(i) && i >= 0 && i <= 3, "\u65E0\u6548\u64CD\u4F5C\u5EA7\u4F4D"), r.type === "RESPOND") {
      const M = e.response;
      E(e.phase === g.RESPONSE && M && r.eventId === M.eventId && r.targetId === M.tileId, "\u54CD\u5E94\u4E8B\u4EF6\u5DF2\u8FC7\u671F\u6216\u76EE\u6807\u5F03\u724C\u4E0D\u5339\u914D"), r.choice === "CHOW" && E(T(e.players[i].hand, M.fromSeat, i, M.tileId, r.tileIds, e.rules), "\u5403\u724C\u987B\u7528\u4E24\u5F20\u771F\u5B9E\u624B\u724C\u4E0E\u4E0A\u5BB6\u5F03\u724C\u7EC4\u6210\u6570\u5B57\u987A\u5B50\u6216\u4E2D\u53D1\u767D");
      const H = J(e, i).find((V) => V.choice === r.choice && (!V.tileIds || z(V.tileIds, r.tileIds)));
      E(H, "\u4E0D\u5408\u6CD5\u6216\u91CD\u590D\u7684\u54CD\u5E94"), M.answers.push({ seat: i, choice: r.choice, tileIds: H.tileIds || [] }), M.answers.length === 3 && a0(e);
      return;
    }
    E([g.DISCARD, g.INITIAL].includes(e.phase) && e.currentSeat === i, "\u5C1A\u672A\u8F6E\u5230\u8BE5\u73A9\u5BB6\u64CD\u4F5C");
    const O = e.players[i];
    if (r.type === "HU") E(X(e, i).length > 0, "\u5F53\u524D\u4E0D\u80FD\u81EA\u6478\u80E1"), e0(e, [i], null, e.lastDraw && e.lastDraw.tileId, false);
    else if (r.type === "REVEAL_FOUR") E(q(e, i), "\u56DB\u5B9D\u6765\u6E90\u3001\u6301\u6709\u6570\u91CF\u6216\u9886\u53D6\u72B6\u6001\u4E0D\u6EE1\u8DB3"), O.fourBaoRevealed = true, b(e, i, m.fourBaoPerPayer, "\u4EAE\u56DB\u5B9D\u5956\u52B1", e.roundId + ":four:" + i);
    else if (r.type === "KONG") {
      const M = Y(e, i).find((V) => V.type === "KONG" && V.kind === r.kind && V.meldId === r.meldId && z(V.tileIds, r.tileIds));
      E(M, "\u975E\u6CD5\u6760\u724C\u5B9E\u4F53\u3001\u6570\u91CF\u6216\u76EE\u6807\u724C\u7EC4"), j(O, M.tileIds);
      let H;
      if (M.kind === "ADDED_KONG") {
        H = O.melds.find((Z) => Z.id === M.meldId), H.kind = "ADDED_KONG", H.tiles.push(M.tileIds[0]);
        const V = H.tiles.filter((Z) => Z !== H.claimedId);
        r0(e, O, H, V, 3);
      } else H = { id: e.roundId + ":dark:" + ++e.eventSequence, kind: "CONCEALED_KONG", tiles: M.tileIds, fromSeat: i, claimedId: null }, O.melds.push(H);
      b(e, i, M.kind === "CONCEALED_KONG" ? m.concealedKongPerPayer : m.exposedKongPerPayer, M.kind === "CONCEALED_KONG" ? "\u6697\u6760\u5206" : "\u660E\u6760\u5206", H.id), e.phase = g.SUPPLEMENT, e.lastDraw = null, e.skyEligible = false;
    } else if (r.type === "DISCARD") {
      E(typeof r.tileId == "string" && O.hand.includes(r.tileId), "\u53EA\u80FD\u6253\u51FA\u5F53\u524D\u624B\u4E2D\u7684\u5B9E\u4F53\u724C"), j(O, [r.tileId]);
      const M = e.roundId + ":discard:" + ++e.eventSequence;
      k(r.tileId).type === e.baoType && O.flyRecords.push({ id: M + ":fly", kind: "discard", tileIds: [r.tileId], count: 1 }), e.discards.push({ id: r.tileId, seat: i, eventId: M, active: true, claimedBy: null, winBy: [] }), e.response = { eventId: M, tileId: r.tileId, fromSeat: i, answers: [], isDealerFirstDiscard: e.discardCount === 0 && i === e.dealer }, e.discardCount++, e.skyEligible = false, e.lastDraw = null, e.phase = g.RESPONSE;
    } else throw new Error("\u672A\u77E5\u52A8\u4F5C\uFF1A" + r.type);
  }
  function y0(e, r, i, A) {
    return Object.assign({}, A || {}, { type: r, seat: i, roundId: e.roundId, revision: e.revision, actionId: e.roundId + ":a:" + e.revision + ":" + i + ":" + r });
  }
  function i0(e, r) {
    try {
      E(r && typeof r.actionId == "string" && r.actionId.length > 0 && r.roundId === e.roundId && r.revision === e.revision, "\u52A8\u4F5C\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u4F7F\u7528\u6700\u65B0\u724C\u5C40\u72B6\u6001"), E(!e.actionLog.some((A) => A.actionId === r.actionId), "\u91CD\u590D\u52A8\u4F5C");
      const i = d(e);
      return N0(i, r), i.revision++, i.actionLog.push(d(r)), f0(i), { ok: true, state: i };
    } catch (i) {
      return { ok: false, state: e, error: i.message };
    }
  }
  function f0(e) {
    E(e.version === 1 && e.players.length === 4 && Object.values(g).includes(e.phase), "\u5B58\u6863\u7ED3\u6784\u65E0\u6548"), F(e.rules), e.initialRules && F(e.initialRules), E(e.revision === e.actionLog.length, "\u52A8\u4F5C\u65E5\u5FD7\u4E0E\u7248\u672C\u4E0D\u4E00\u81F4");
    const r = [0, 0, 0, 0], i = /* @__PURE__ */ new Set();
    if (e.ledger.forEach((O) => {
      E(!i.has(O.id) && Number.isInteger(O.amount) && O.amount > 0 && O.from !== O.to && r[O.from] !== void 0 && r[O.to] !== void 0, "\u8D26\u672C\u65E0\u6548\u6216\u91CD\u590D"), i.add(O.id), r[O.from] -= O.amount, r[O.to] += O.amount;
    }), E(e.players.every((O, M) => O.seat === M && Number.isSafeInteger(O.score) && O.score === r[M]), "\u79EF\u5206\u4E0D\u5B88\u6052\u6216\u8D26\u672C\u4E0D\u4E00\u81F4"), !e.dealt) return true;
    E(e.baoType >= 0 && e.baoType < 34, "\u5B9D\u724C\u65E0\u6548");
    const A = e.wall.concat(e.indicator);
    return e.players.forEach((O) => {
      A.push(...O.hand), O.melds.forEach((V) => {
        V.kind === "CHOW" && E(V.fromSeat === (O.seat + 3) % 4 && _(V.tiles.map((Z) => k(Z).type), e.rules), "\u5403\u724C\u526F\u9732\u987B\u6765\u81EA\u4E0A\u5BB6\u4E14\u4E3A\u771F\u5B9E\u6570\u5B57\u987A\u5B50\u6216\u4E2D\u53D1\u767D"), A.push(...V.tiles);
      });
      const M = O.seat === e.currentSeat && ([g.INITIAL, g.DISCARD].includes(e.phase) || e.phase === g.SETTLED && e.settlement.selfDraw) ? 1 : 0;
      E(O.hand.length === 13 - 3 * O.melds.length + M, "\u73A9\u5BB6" + O.seat + "\u6697\u624B\u5F20\u6570\u4E0D\u7B26\uFF1A" + O.hand.length), E(y(O) >= 0 && y(O) <= 4, "\u98DE\u5B9D\u5B9E\u4F53\u8BA1\u6570\u8D85\u8FC7\u56DB\u5F20");
      const H = O.flyRecords.flatMap((V) => V.tileIds);
      E(new Set(H).size === H.length && H.every((V) => k(V).type === e.baoType), "\u91CD\u590D\u6216\u975E\u6CD5\u98DE\u5B9D\u8BA1\u6570");
    }), e.discards.forEach((O) => {
      O.active ? A.push(O.id) : E(O.claimedBy && e.players[O.claimedBy.seat].melds.some((M) => M.id === O.claimedBy.meldId && M.tiles.includes(O.id)), "\u5F03\u724C\u8BA4\u9886\u5173\u7CFB\u65E0\u6548");
    }), E(A.length === 136 && new Set(A).size === 136 && A.every((O) => S.some((M) => M.id === O)), "136\u5F20\u5B9E\u4F53\u724C\u4E0D\u5B88\u6052\u6216\u4F4D\u7F6E\u91CD\u590D"), E(e.wallCoordinates.length === 136 && new Set(e.wallCoordinates.map((O) => O.id)).size === 136, "\u724C\u5899\u5750\u6807\u6620\u5C04\u65E0\u6548"), e.phase === g.RESPONSE && E(e.response && new Set(e.response.answers.map((O) => O.seat)).size === e.response.answers.length && e.response.answers.every((O) => O.seat !== e.response.fromSeat), "\u54CD\u5E94\u72B6\u6001\u65E0\u6548"), true;
  }
  function B0(e, r) {
    return E(Number.isInteger(r) && r >= 0 && r < 4, "\u89C6\u56FE\u5EA7\u4F4D\u65E0\u6548"), d({ roundId: e.roundId, revision: e.revision, seat: r, phase: e.phase, paused: e.paused, dealer: e.dealer, currentSeat: e.currentSeat, baoType: e.baoType, indicator: e.indicator, wallRemaining: e.wall.length, rules: e.rules, players: e.players.map((i) => ({ seat: i.seat, nickname: i.nickname, score: i.score, handCount: i.hand.length, melds: i.melds, flyCount: y(i), fourBaoRevealed: i.fourBaoRevealed })), hand: e.players[r].hand.map((i) => ({ id: i, type: k(i).type })), discards: e.discards, response: e.response ? { eventId: e.response.eventId, tileId: e.response.tileId, fromSeat: e.response.fromSeat, responded: e.response.answers.map((i) => i.seat) } : null, lastDraw: e.lastDraw && e.lastDraw.seat === r ? e.lastDraw : null, legal: Y(e, r) });
  }
  function R0(e) {
    f0(e);
    const r = JSON.stringify(e);
    return JSON.stringify({ format: 1, checksum: v(r), payload: r });
  }
  function F0(e) {
    const r = JSON.parse(e);
    E(r.format === 1 && v(r.payload) === r.checksum, "\u5B58\u6863\u635F\u574F\u6216\u683C\u5F0F\u4E0D\u652F\u6301");
    const i = JSON.parse(r.payload);
    return f0(i), i;
  }
  function w0(e) {
    let r = G({ seed: e.seed, sessionId: e.sessionId, names: e.names, rules: e.rules || L });
    return e.actions.forEach((i) => {
      const A = i0(r, i);
      E(A.ok, "\u56DE\u653E\u5931\u8D25\uFF1A" + A.error), r = A.state;
    }), r;
  }
  function n(e) {
    return { version: 1, seed: e.seed, sessionId: e.sessionId, names: e.initialNames, rules: d(e.initialRules || e.rules), actions: d(e.actionLog) };
  }
  function D(e) {
    if (e.rules.dragonChow) return e;
    const r = i0(e, y0(e, "ADOPT_DRAGON_RULES", null));
    return E(r.ok, r.error), r.state;
  }
  w.exports = { adoptRules: D, PHASE: g, createGame: G, dispatch: i0, makeAction: y0, legalActions: Y, responseOptions: J, getPlayerView: B0, assertState: f0, serialize: R0, restore: F0, replay: w0, replayRecord: n, fourBaoAvailable: q, distanceClockwise: u, distanceCounterclockwise: s };
} });
var g0 = $({ "../web/src/engine/pacing.js"(x, w) {
  var { seedValue: m } = c0(), L = Object.freeze({ fast: 1200, normal: 2400, relaxed: 3800 });
  function F(S, k = "normal") {
    const N = L[k] || L.normal, B = m([S.roundId, S.revision, S.seat, S.phase].join(":")) % 401;
    return S.phase === "RESPONSE" ? Math.max(950, Math.round(N * 0.7) + B % 201) : N + B;
  }
  w.exports = { SPEEDS: L, decisionDelay: F };
} });
var C0 = $({ "src/engine/ai.js"(x, w) {
  var { tile: m, TILES: L, countsOf: F } = s0(), { evaluateHand: S, SUIT_SETS: k } = D0(), { flyReward: N } = h0(), { seedValue: B, randomFromState: _ } = c0(), { SPEEDS: R } = g0(), { RULES: v } = l0(), h = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  function I(s, t, f, G) {
    return s.size >= G && s.clear(), s.set(t, f), f;
  }
  function o(s, t, f) {
    const G = (t ? "s" : f ? "d" : "h") + s.join("");
    if (h.has(G)) return h.get(G);
    const C = s.findIndex((j) => j > 0);
    if (C < 0) return [[0, 0, 0]];
    const b = /* @__PURE__ */ new Map();
    function W(j, K, z, q) {
      const X = s.slice();
      for (const J of j) {
        if (!X[J]) return;
        X[J]--;
      }
      o(X, t, f).forEach(([J, Y, Q]) => {
        if (J += K, Y += z, Q += q, J > 4 || Y > 4 || Q > 1) return;
        const e0 = J + ":" + Q;
        (!b.has(e0) || b.get(e0)[1] < Y) && b.set(e0, [J, Y, Q]);
      });
    }
    if (W([C], 0, 0, 0), s[C] >= 3 && W([C, C, C], 1, 0, 0), s[C] >= 2 && (W([C, C], 0, 1, 0), W([C, C], 0, 0, 1)), t) {
      C <= 6 && s[C + 1] && s[C + 2] && W([C, C + 1, C + 2], 1, 0, 0);
      for (const j of [1, 2]) C + j <= 8 && s[C + j] && W([C, C + j], 0, 1, 0);
    }
    if (!t && f && C >= 4) {
      W([4, 5, 6], 1, 0, 0);
      for (let j = C + 1; j <= 6; j++) W([C, j], 0, 1, 0);
    }
    return I(h, G, Array.from(b.values()), 18e3);
  }
  function c(s, t, f = true) {
    let G = [[0, 0, 0]];
    for (let C = 0; C < 4; C++) {
      const b = o(s.slice(C * 9, C === 3 ? 34 : C * 9 + 9), C < 3, C === 3 && f), W = /* @__PURE__ */ new Map();
      G.forEach((j) => b.forEach((K) => {
        const z = j[0] + K[0], q = Math.min(4, j[1] + K[1]), X = j[2] + K[2];
        if (z + t > 4 || X > 1) return;
        const J = z + ":" + X;
        (!W.has(J) || W.get(J)[1] < q) && W.set(J, [z, q, X]);
      })), G = Array.from(W.values());
    }
    return Math.min(...G.map(([C, b, W]) => 8 - (C + t) * 2 - Math.min(b, 4 - C - t) - W));
  }
  function a(s, t, f) {
    const G = 4 - t;
    let C = Array.from({ length: G + 1 }, () => [-1 / 0, -1 / 0]);
    C[0][0] = 0;
    for (let W = 0; W < 34; W++) {
      const j = Array.from({ length: G + 1 }, () => [-1 / 0, -1 / 0]);
      for (let K = 0; K <= G; K++) for (let z = 0; z <= 1; z++) if (Number.isFinite(C[K][z])) for (let q = 0; K + q <= G; q++) for (let X = 0; z + X <= 1; X++) j[K + q][z + X] = Math.max(j[K + q][z + X], C[K][z] + Math.min(s[W], q * 3 + X * 2));
      C = j;
    }
    const b = G * 3 + 2;
    return b - Math.min(b, C[G][1] + f) - 1;
  }
  function y(s, t) {
    const f = [];
    for (let b = 0; b < 3; b++) {
      const W = [-1 / 0, -1 / 0, -1 / 0, -1 / 0];
      k.forEach((j) => {
        W[j.size] = Math.max(W[j.size], j.ranks.reduce((K, z) => K + (s[b * 9 + z] > 0 ? 1 : 0), 0));
      }), f.push(W);
    }
    const G = s.slice(27).filter((b) => b > 0).length;
    let C = 0;
    for (let b = 5; b <= 7; b++) for (let W = 0; W <= 3; W++) for (let j = 0; j <= 3; j++) {
      const K = 14 - b - W - j;
      K < 0 || K > 3 || (C = Math.max(C, Math.min(b, G) + f[0][W] + f[1][j] + f[2][K]));
    }
    return 13 - Math.min(14, C + t);
  }
  function P(s, t, f, G = true) {
    const C = s.join("") + "/" + f + "/" + G + "/" + t.map((q) => q.kind).sort().join(",");
    if (l.has(C)) return l.get(C);
    const b = s.slice(), W = f === null ? 0 : s[f];
    f !== null && (b[f] = 0);
    const j = Math.min(c(s, t.length, G), c(b, t.length, G) - W), K = t.some((q) => q.kind === "CHOW") ? 1 / 0 : Math.min(a(s, t.length, 0), a(b, t.length, W)), z = t.length ? 1 / 0 : Math.min(y(s, 0), y(b, W));
    return I(l, C, { normal: j, triplets: K, scattered: z, best: Math.max(-1, Math.min(j, K, z)) }, 9e3);
  }
  function T(s) {
    const t = F(s.hand.map((f) => f.id));
    return s.players.forEach((f) => f.melds.forEach((G) => G.tiles.forEach((C) => t[m(C).type]++))), s.discards.filter((f) => f.active).forEach((f) => t[m(f.id).type]++), s.indicator && t[m(s.indicator).type]++, t;
  }
  function p(s, t, f, G, C = v) {
    const b = new Set(s.concat(t.flatMap((j) => j.tiles))), W = L.find((j) => j.type === G && !b.has(j.id));
    return W && S({ hand: s.concat(W.id), melds: t, baoType: f, rules: C }).length > 0;
  }
  function g(s, t, f, G) {
    const C = F(s), b = P(C, t, f.baoType, (f.rules || v).dragonSequence === true);
    let W = Math.max(0, b.best), j = 0;
    for (let K = 0; K < 34; K++) {
      const z = Math.max(0, 4 - G[K]);
      z && (W === 0 ? p(s, t, f.baoType, K, f.rules || v) && (j += z) : (C[K]++, P(C, t, f.baoType, (f.rules || v).dragonSequence === true).best < W && (j += z), C[K]--));
    }
    return W === 0 && j === 0 && (W = 1), { shanten: W, effective: j, routes: b, value: -W * 100 + j * 0.7 };
  }
  function U(s, t, f, G) {
    const C = /* @__PURE__ */ new Set(), b = [];
    return s.forEach((W) => {
      const j = m(W).type;
      if (C.has(j)) return;
      C.add(j);
      const K = s.filter((J) => J !== W), z = g(K, t, f, G);
      let q = z.value;
      if (j === f.baoType) {
        const J = f.players[f.seat].flyCount, Y = J < 4 ? N(J + 1) - N(J) : 0, Q = z.shanten === 0 ? 0.3 : z.shanten === 1 ? 0.1 : 0.015;
        q += Y * Q * 0.15;
      }
      const X = f.players.filter((J) => J.seat !== f.seat && J.melds.length >= 3).length;
      q += X * Math.max(0, G[j] - F(s)[j]) * 0.2, b.push({ tileId: W, type: j, shanten: z.shanten, effective: z.effective, routes: z.routes, value: q });
    }), b.sort((W, j) => j.value - W.value || W.type - j.type);
  }
  function d(s, t) {
    const f = { rng: B([s.roundId, s.revision, s.seat, t, s.hand.map((G) => G.id).slice().sort().join(",")].join("/")) };
    return _(f);
  }
  function E(s, t) {
    const f = s[0], G = f.shanten >= 2 ? 1 : 0, C = s.filter((j) => j.shanten <= f.shanten + G && (j.type !== t.baoType || j === f)).slice(0, 4), b = d(t, "discard"), W = b < 0.5 ? 0 : b < 0.77 ? 1 : b < 0.94 ? 2 : 3;
    return C[Math.min(W, C.length - 1)] || f;
  }
  function u(s, t = {}) {
    if (s.paused || !s.legal.length) return null;
    const f = s.legal.find((q) => q.type === "HU" || q.choice === "HU");
    if (f) return f;
    const G = s.legal.find((q) => q.type === "REVEAL_FOUR");
    if (G) return G;
    const C = s.hand.map((q) => q.id), b = s.players[s.seat].melds, W = T(s), j = t.difficulty === "casual", K = s.legal.filter((q) => q.type === "DISCARD");
    if (K.length) {
      const q = U(C, b, s, W), X = q[0];
      for (const Y of s.legal.filter((Q) => Q.type === "KONG")) {
        const Q = C.filter((r0) => !Y.tileIds.includes(r0)), e0 = Y.kind === "ADDED_KONG" ? b : b.concat({ kind: "CONCEALED_KONG", tiles: Y.tileIds }), n0 = g(Q, e0, s, W);
        if (s.wallRemaining > 0 && n0.value + 2 >= X.value && (m(Y.tileIds[0]).type !== s.baoType || n0.shanten < X.shanten)) return Y;
      }
      const J = j ? E(q, s) : X;
      return K.find((Y) => Y.tileId === J.tileId);
    }
    const z = s.legal.find((q) => q.choice === "PASS");
    if (z) {
      let X = g(C, b, s, W).value + (j ? 7 : 1.5), J = z;
      const Y = /* @__PURE__ */ new Set();
      for (const Q of s.legal.filter((e0) => ["CHOW", "PONG", "KONG"].includes(e0.choice))) {
        const e0 = Q.choice + Q.tileIds.map((a0) => m(a0).type).sort().join(",");
        if (Y.has(e0)) continue;
        Y.add(e0);
        const n0 = C.filter((a0) => !Q.tileIds.includes(a0)), r0 = b.concat({ kind: Q.choice === "KONG" ? "EXPOSED_KONG" : Q.choice, tiles: Q.tileIds.concat(Q.targetId) });
        let t0;
        Q.choice === "KONG" ? t0 = s.wallRemaining ? g(n0, r0, s, W).value + 3 : -1 / 0 : t0 = U(n0, r0, s, W)[0].value, t0 > X && (X = t0, J = Q);
      }
      return J;
    }
    return null;
  }
  w.exports = { SPEEDS: R, standardShanten: c, scatteredShanten: y, routeShanten: P, visibleCounts: T, rankDiscards: U, chooseAction: u };
} });
var q0 = $({ "src/engine/session.js"(x, w) {
  var { dispatch: m, makeAction: L, getPlayerView: F } = p0(), { chooseAction: S } = C0(), { decisionDelay: k } = g0(), N = Object.freeze({ DEALER_ROLL: "ROLL_DEALER", OPEN_ROLL: "ROLL_OPEN", DEAL: "DEAL", INITIAL: "BEGIN", DRAW: "DRAW", SUPPLEMENT: "SUPPLEMENT" }), B = class {
    constructor(_, R) {
      this.state = _, this.options = Object.assign({ speed: "normal", difficulty: "casual", animations: true, onChange: () => {
      }, onError: () => {
      } }, R), this.timer = null, this.epoch = 0, this.disposed = false;
      const v = this.options.setTimer || setTimeout, h = this.options.clearTimer || clearTimeout;
      this.setTimer = (l, I) => v(l, I), this.clearTimer = (l) => h(l), this.flushForcedPasses(), this.options.onChange(this.state), this.schedule();
    }
    cancel() {
      this.epoch++, this.timer !== null && this.clearTimer(this.timer), this.timer = null;
    }
    send(_) {
      if (this.disposed) return { ok: false, error: "\u9875\u9762\u4F1A\u8BDD\u5DF2\u9000\u51FA" };
      const R = m(this.state, _);
      return R.ok ? (this.cancel(), this.state = R.state, this.flushForcedPasses(), this.options.onChange(this.state), this.schedule(), { ok: true, state: this.state }) : (this.options.onError(R.error), R);
    }
    flushForcedPasses() {
      for (let _ = 0; _ < 3 && !this.disposed && !this.state.paused && this.state.phase === "RESPONSE"; _++) {
        const R = this.state, v = R.response;
        let h = null;
        for (let I = 1; I <= 3; I++) {
          const o = (v.fromSeat + I) % 4;
          if (v.answers.some((a) => a.seat === o)) continue;
          const c = F(R, o).legal;
          if (c.length === 1 && c[0].choice === "PASS") {
            h = { seat: o, option: c[0] };
            break;
          }
        }
        if (!h) break;
        const l = m(R, L(R, "RESPOND", h.seat, Object.assign({}, h.option, { automatic: true })));
        if (!l.ok) {
          this.options.onError(l.error);
          break;
        }
        this.state = l.state;
      }
    }
    control(_) {
      return this.send(L(this.state, _, 0));
    }
    configure(_) {
      Object.assign(this.options, _), this.schedule();
    }
    schedule() {
      if (this.cancel(), this.disposed || this.state.paused) return;
      const _ = this.state;
      let R = null;
      const v = N[_.phase];
      if (!v) {
        if (_.phase === "RESPONSE") for (let a = 1; a <= 3; a++) {
          const y = (_.response.fromSeat + a) % 4;
          if (y !== 0 && !_.response.answers.some((P) => P.seat === y)) {
            R = y;
            break;
          }
        }
        else _.phase === "DISCARD" && _.currentSeat !== 0 && (R = _.currentSeat);
        if (R === null) return;
      }
      const h = this.epoch, l = _.revision, I = _.roundId, o = v ? null : F(_, R), c = v ? this.options.animations && ["ROLL_DEALER", "ROLL_OPEN", "DEAL", "BEGIN"].includes(v) ? 700 : 90 : k(o, this.options.speed);
      this.timer = this.setTimer(() => {
        if (this.timer = null, this.disposed || this.epoch !== h || this.state.revision !== l || this.state.roundId !== I || this.state.paused) return;
        const a = v ? { type: v } : S(F(this.state, R), { difficulty: this.options.difficulty });
        if (!a) {
          this.options.onError("\u7535\u8111\u672A\u627E\u5230\u5408\u6CD5\u884C\u52A8");
          return;
        }
        this.send(L(this.state, a.type, R, a));
      }, c);
    }
    dispose() {
      this.cancel(), this.disposed = true;
    }
  };
  w.exports = { LocalSession: B, SYSTEM: N };
} });
var T0 = $({ "src/engine/ting.js"(x, w) {
  var { TILES: m, countsOf: L, name: F } = s0(), { RULES: S } = l0(), { evaluateHand: k, validateMelds: N } = D0(), B = /* @__PURE__ */ new Map();
  function _(R) {
    const { hand: v } = R, h = R.melds || [], l = R.rules || S;
    if (!Array.isArray(v) || v.length !== 13 - 3 * h.length || !N(h, l)) return [];
    const I = v.concat(h.flatMap((y) => y.tiles)), o = new Set(I);
    if (o.size !== I.length || L(I).some((y) => y > 4)) return [];
    const c = JSON.stringify([v.slice().sort(), h.map((y) => [y.kind, y.tiles.slice().sort()]), R.baoType, l.dragonChow, l.dragonSequence]);
    if (B.has(c)) return B.get(c);
    const a = [];
    for (let y = 0; y < 34; y++) {
      const P = m.find((p) => p.type === y && !o.has(p.id));
      if (!P) continue;
      const T = k({ ...R, hand: v.concat(P.id), melds: h, rules: l });
      T.length && a.push({ type: y, label: F(y), candidates: T });
    }
    return B.size >= 256 && B.clear(), B.set(c, a), a;
  }
  w.exports = { waitingTiles: _ };
} });
var V0 = $({ "src/engine/view-model.js"(x, w) {
  var { face: m, sortIds: L, name: F } = s0(), { legalActions: S, makeAction: k } = p0(), { flyCount: N } = h0(), { waitingTiles: B } = T0(), _ = { CHOW: "\u5403", PONG: "\u78B0", EXPOSED_KONG: "\u660E\u6760", ADDED_KONG: "\u8865\u6760", CONCEALED_KONG: "\u6697\u6760" };
  function R(l, I) {
    return { id: l.id, label: _[l.kind], cards: L(l.tiles).map(m), ownerSeat: I, fromSeat: l.fromSeat, claimedId: l.claimedId };
  }
  function v(l) {
    const I = l.settlement;
    return I ? { title: I.kind === "draw" ? "\u672C\u5C40\u6D41\u5C40" : I.triple ? "\u4E00\u70AE\u4E09\u54CD" : I.special === "heaven" ? "\u5929\u80E1" : I.special === "earth" ? "\u5730\u80E1" : I.selfDraw ? "\u81EA\u6478\u80E1\u724C" : "\u70B9\u70AE\u80E1\u724C", subtitle: I.kind === "draw" ? "\u724C\u5899\u5DF2\u7A7A\uFF0C\u6760\u5206\u548C\u5DF2\u9886\u53D6\u7684\u5956\u52B1\u4FDD\u7559\u3002" : I.winners.map((o) => l.players[o].nickname).join("\u3001") + "\u80E1\u724C" + (I.selfDraw ? "" : "\uFF0C" + l.players[I.discarder].nickname + "\u70B9\u70AE") + "\u3002", kind: I.kind, winningCard: I.winningId ? m(I.winningId) : null, selfDraw: I.selfDraw, discarder: I.discarder, winners: I.winners, nextDealer: l.players[I.nextDealer].nickname, players: l.players.map((o) => ({ seat: o.seat, nickname: o.nickname, dealer: o.seat === l.dealer, hand: L(o.hand).map(m), melds: o.melds.map((c) => R(c, o.seat)), score: o.score, delta: I.delta[o.seat], winner: I.winners.includes(o.seat), discarder: I.kind === "win" && !I.selfDraw && I.discarder === o.seat, incoming: I.kind === "win" && !I.selfDraw && I.winners.includes(o.seat) ? m(I.winningId) : null })), details: I.details.map((o) => ({ seat: o.seat, nickname: l.players[o.seat].nickname, label: o.candidate.label, base: o.candidate.base, usesWild: o.candidate.usesWild, fly: o.flyCount, singleWait: o.singleWait, kongWin: o.kongWin, special: o.special, groups: o.candidate.groups.map((c) => ({ kind: c.kind, cards: c.cards.map((a) => ({ ...m(a.id), asType: a.asType, wild: a.wild })) })), open: o.candidate.openMelds.map((c) => R(c, o.seat)), substitutions: o.candidate.substitutions.map((c) => ({ ...c, from: F(c.fromType), to: F(c.toType) })) })), lines: l.ledger.filter((o) => o.roundId === l.roundId).map((o) => ({ id: o.id, from: l.players[o.from].nickname, to: l.players[o.to].nickname, fromSeat: o.from, toSeat: o.to, amount: o.amount, reason: o.reason, formula: o.factors ? o.factors.base + " \xD7 \u80E1" + o.factors.win + " \xD7 \u5E84" + o.factors.dealer + " \xD7 \u6760\u5F00" + o.factors.kong + " \xD7 \u5355\u540A" + o.factors.single : null })) } : null;
  }
  function h(l, I = true, o = null) {
    const c = S(l, 0), a = !!l.settlement, y = /* @__PURE__ */ new Map();
    c.filter((t) => t.type !== "DISCARD").forEach((t) => {
      const f = t.choice || t.type;
      y.has(f) || y.set(f, []);
      let G = (t.tileIds || []).slice();
      t.kind === "ADDED_KONG" && (G = l.players[0].melds.find((b) => b.id === t.meldId).tiles.concat(G)), t.targetId && G.push(t.targetId);
      const C = (t.kind || "") + ":" + G.map((b) => m(b).type).sort((b, W) => b - W).join(",");
      y.get(f).some((b) => b.key === C) || y.get(f).push({ key: C, label: t.label, owned: (t.tileIds || []).map(m), target: t.targetId ? m(t.targetId) : null, cards: L(G).map(m), action: k(l, t.type, 0, t) });
    });
    const P = l.players.map((t) => ({ seat: t.seat, nickname: t.nickname, score: t.score, dealer: t.seat === l.dealer, active: !a && !l.paused && (l.currentSeat === t.seat && ["INITIAL", "DRAW", "SUPPLEMENT", "DISCARD"].includes(l.phase) || l.response && l.response.fromSeat !== t.seat && !l.response.answers.some((f) => f.seat === t.seat)), handCount: t.hand.length, hand: t.seat === 0 || a ? L(t.hand).map(m) : [], melds: t.melds.map((f) => R(f, t.seat)), fly: N(t), delta: a ? l.settlement.delta[t.seat] : null })), T = l.lastDraw && l.lastDraw.seat === 0 ? l.lastDraw.tileId : null;
    let p = I ? L(l.players[0].hand) : l.players[0].hand.slice();
    I && T && p.includes(T) && (p = p.filter((t) => t !== T).concat(T));
    const g = l.discards[l.discards.length - 1], U = l.players.map((t) => ({ seat: t.seat, cards: l.discards.filter((f) => f.seat === t.seat && f.active).map((f) => ({ ...m(f.id), latest: g?.eventId === f.eventId, won: f.winBy.length > 0 })) })), d = c.some((t) => t.type === "DISCARD"), E = [...y.keys()].filter((t) => t !== "PASS"), u = { DEALER_ROLL: "\u63B7\u9AB0\u5B9A\u5E84", OPEN_ROLL: "\u5E84\u5BB6\u5F00\u724C", DEAL: "\u6B63\u5728\u53D1\u724C", INITIAL: "\u8D77\u624B\u5224\u65AD", DRAW: "\u6B63\u5728\u6478\u724C", SUPPLEMENT: "\u6760\u540E\u8865\u724C" };
    let s = a ? "\u56DB\u5BB6\u5DF2\u4EAE\u724C\uFF0C\u8BF7\u6838\u5BF9\u540E\u8FDB\u5165\u4E0B\u4E00\u5C40" : l.paused ? "\u5BF9\u5C40\u5DF2\u6682\u505C" : d ? o ? "\u5DF2\u9009" + m(o).label : "\u8F6E\u5230\u4F60\u51FA\u724C" : l.phase === "RESPONSE" ? E.length ? "\u4F60\u53EF\u4EE5" + E.map((t) => ({ CHOW: "\u5403", PONG: "\u78B0", KONG: "\u6760", HU: "\u80E1" })[t] || t).join("\u3001") : "\u5176\u4ED6\u73A9\u5BB6\u6B63\u5728\u9009\u62E9" : u[l.phase] || P[l.currentSeat]?.nickname + "\u6B63\u5728\u601D\u8003";
    return { round: l.round, phase: l.phase, paused: l.paused, ended: a, canDiscard: d, status: s, players: P, groups: y, waits: !a && l.dealt ? B({ hand: l.players[0].hand, melds: l.players[0].melds, baoType: l.baoType, rules: l.rules }) : [], wallRemaining: l.wall.length, baoType: l.baoType, indicator: l.indicator ? m(l.indicator) : null, hand: p.map((t) => ({ ...m(t), selected: t === o, drawn: t === T, isBao: m(t).type === l.baoType, fresh: t === T && m(t).type === l.baoType && l.lastDraw.kind !== "deal" })), rivers: U, latest: g?.active ? { ...m(g.id), seat: g.seat, won: g.winBy.length > 0 } : null, response: l.response ? { seat: l.response.fromSeat, target: m(l.response.tileId), waiting: [0, 1, 2, 3].filter((t) => t !== l.response.fromSeat && !l.response.answers.some((f) => f.seat === t)) } : null, review: v(l), dice: (l.openRoll || l.dealerRoll)?.dice || null };
  }
  w.exports = { buildView: h, reviewView: v };
} });
var J0 = $({ "src/engine/public-feedback.js"(x, w) {
  var { dispatch: m } = p0(), { tile: L } = s0(), F = { OPEN: "\u5F00\u5C40", SHUFFLE: "\u6D17\u724C", DEAL: "\u53D1\u724C", DRAW: "\u6478\u724C", DRAW_BAO: "\u6478\u5230\u5B9D", DISCARD: "\u51FA\u724C", FLY_BAO: "\u98DE\u5B9D", CHOW: "\u5403", PONG: "\u78B0", EXPOSED_KONG: "\u660E\u6760", CONCEALED_KONG: "\u6697\u6760", ADDED_KONG: "\u8865\u6760", HU: "\u80E1", FOUR_BAO: "\u4EAE\u56DB\u5B9D", DRAWN: "\u6D41\u5C40", SETTLE: "\u7ED3\u7B97" }, S = { CHOW: "\u5403", PONG: "\u78B0", EXPOSED_KONG: "\u6760", CONCEALED_KONG: "\u6760", ADDED_KONG: "\u6760", HU: "\u80E1\u4E86", FLY_BAO: "\u98DE\u5B9D", FOUR_BAO: "\u56DB\u5B9D", DRAWN: "\u6D41\u5C40" };
  function k(v, h, l, I = null, o = {}) {
    return { eventId: h.actionId + ":" + l + ":" + I, roundId: v.roundId, revision: v.revision, type: l, kind: l.endsWith("_KONG") ? "KONG" : l, seat: I, label: F[l], voice: S[l], ...o };
  }
  function N(v, h = { actionId: v.roundId + ":mount" }) {
    return k(v, h, "OPEN", v.dealer);
  }
  function B(v, h, l) {
    const I = [], o = (c, a = null, y) => I.push(k(h, l, c, a, y));
    if (l.type === "NEXT_ROUND") return [N(h, l)];
    if (l.type === "DEAL" && !v.dealt && h.dealt && (o("SHUFFLE"), o("DEAL", h.dealer)), ["DRAW", "SUPPLEMENT"].includes(l.type) && h.lastDraw) {
      const c = h.lastDraw, a = c.seat === 0;
      o(a && L(c.tileId).type === h.baoType ? "DRAW_BAO" : "DRAW", c.seat, a ? { tileId: c.tileId } : void 0);
    }
    if (l.type === "DISCARD") {
      const c = h.discards.at(-1);
      if (c?.id === l.tileId && c.seat === l.seat) {
        const a = { tileId: c.id, discardId: c.eventId };
        o("DISCARD", c.seat, a), L(c.id).type === h.baoType && o("FLY_BAO", c.seat, a);
      }
    }
    return (l.type === "RESPOND" || l.type === "KONG") && h.players.forEach((c, a) => {
      for (const y of c.melds) {
        if (v.players[a].melds.some((T) => T.id === y.id && T.kind === y.kind) || !Object.hasOwn(F, y.kind)) continue;
        const P = y.kind === "CONCEALED_KONG" && a !== 0 ? {} : { meldId: y.id, fromSeat: y.fromSeat, claimedId: y.claimedId };
        o(y.kind, a, P);
      }
    }), l.type === "REVEAL_FOUR" && h.players[l.seat].fourBaoRevealed && !v.players[l.seat].fourBaoRevealed && o("FOUR_BAO", l.seat), !v.settlement && h.settlement && (h.settlement.kind === "win" ? h.settlement.winners.forEach((c) => o("HU", c, h.settlement.selfDraw ? { label: "\u81EA\u6478", voice: "\u81EA\u6478" } : void 0)) : o("DRAWN"), o("SETTLE")), I;
  }
  function _(v, h) {
    if (!v || h.revision <= v.revision || h.revision - v.revision > 32) return [];
    const l = h.actionLog.slice(v.revision, h.revision);
    let I = v;
    const o = [];
    for (const c of l) {
      const a = m(I, c);
      if (!a.ok) return [];
      o.push(...B(I, a.state, c)), I = a.state;
    }
    return I.revision !== h.revision || JSON.stringify(I) !== JSON.stringify(h) ? [] : o;
  }
  var R = class {
    constructor(v) {
      this.consume = v, this.reset();
    }
    reset() {
      this.round = null, this.seen = /* @__PURE__ */ new Set(), this.revision = -1;
    }
    accept(v) {
      for (const h of v) !h?.eventId || h.revision < this.revision || (h.roundId !== this.round && (this.seen.clear(), this.round = h.roundId), !this.seen.has(h.eventId) && (this.seen.add(h.eventId), this.revision = h.revision, this.seen.size > 128 && this.seen.delete(this.seen.values().next().value), this.consume(h)));
    }
  };
  w.exports = { publicFeedback: _, openingEvent: N, FeedbackConsumer: R };
} });
var X0 = $({ "src/engine/advice.js"(x, w) {
  var m = p0(), { rankDiscards: L, visibleCounts: F, chooseAction: S } = C0(), k = [["off", "\u5173\u95ED\u63D0\u793A"], ["simple", "\u7B80\u6D01\u63D0\u793A"], ["detail", "\u8BE6\u7EC6\u63D0\u793A"]], N = { HU: "\u80E1", CHOW: "\u5403", PONG: "\u78B0", KONG: "\u6760", PASS: "\u8FC7", REVEAL_FOUR: "\u4EAE\u56DB\u5B9D" };
  function B(h, l = 0) {
    const I = m.getPlayerView(h, l), { roundId: o, revision: c, seat: a, paused: y, baoType: P, indicator: T, hand: p, legal: g, wallRemaining: U, rules: d } = I;
    return { roundId: o, revision: c, seat: a, paused: y, baoType: P, indicator: T, hand: p, legal: g, wallRemaining: U, rules: d, discards: I.discards.filter((E) => E.active).map((E) => ({ id: E.id, active: true })), players: I.players.map((E) => ({ seat: E.seat, flyCount: E.seat === l ? E.flyCount : 0, melds: E.melds.map((u) => ({ kind: u.kind, tiles: E.seat !== l && u.kind === "CONCEALED_KONG" ? [] : u.tiles })) })) };
  }
  function _(h) {
    const l = new Set(h.legal.filter((c) => c.type === "DISCARD").map((c) => c.tileId));
    if (!l.size) return [];
    const I = h.hand.map((c) => c.id), o = new Map(h.hand.filter((c) => l.has(c.id)).map((c) => [c.type, c.id]));
    return L(I, h.players[h.seat].melds, h, F(h)).filter((c) => o.has(c.type)).map((c) => l.has(c.tileId) ? c : { ...c, tileId: o.get(c.type) });
  }
  function R(h, l = "challenge") {
    const I = performance.now(), o = _(h), c = !o.length || h.legal.some((y) => y.type === "KONG" || y.type === "HU" || y.type === "REVEAL_FOUR") ? S(h, { difficulty: l }) : null, a = c?.type === "DISCARD" ? null : c;
    return { rows: o, suggestion: a ? a.choice || a.type : null, canHu: h.legal.some((y) => y.type === "HU" || y.choice === "HU"), elapsed: performance.now() - I };
  }
  var v = class {
    constructor(h, l = () => new Worker("./advice-worker.js")) {
      this.change = h, this.create = l, this.key = null, this.result = null, this.id = 0, this.busy = false;
    }
    request(h, l) {
      h !== this.key && (this.key = h, this.result = null, this.id++, this.pending = h ? { id: this.id, ...l() } : null, this.pump());
    }
    pump() {
      if (!this.pending || this.busy) return;
      const h = this.pending;
      this.pending = null;
      try {
        if (!this.worker) {
          const l = this.create();
          this.worker = l, l.onmessage = (I) => {
            this.worker === l && (this.busy = false, I.data.id === this.id && this.key && (this.result = I.data.result || { error: true }, this.change()), this.pump());
          }, l.onerror = () => {
            this.worker === l && (l.terminate(), this.worker = null, this.busy = false, this.key && (this.pending = null, this.result = { error: true }, this.change()));
          };
        }
        this.busy = true, this.worker.postMessage(h);
      } catch {
        this.worker?.terminate(), this.worker = null, this.busy = false;
        const l = h.id;
        queueMicrotask(() => {
          this.id === l && this.key && (this.result = { error: true }, this.change());
        });
      }
    }
    clear() {
      this.worker?.terminate(), this.worker = null, this.busy = false, this.key = null, this.pending = null, this.result = null, this.id++;
    }
  };
  w.exports = { MODES: k, ACTION_NAMES: N, visibleAdviceView: B, rank: _, evaluateAdvice: R, AdviceWorker: v };
} });
var A0 = $({ "../web/src/engine/hu.js"(x, w) {
  var { tile: m, countsOf: L, isSequence: F } = o0(), { RULES: S } = m0(), k = /* @__PURE__ */ new Map(), N = 2400;
  function B(a, y) {
    return k.size >= N && k.clear(), k.set(a, y), y;
  }
  function _(a, y, P, T, p, g) {
    if (P === 0) return y === 0 && a.every((u) => u === 0) ? [] : null;
    const U = a.join("") + ":" + y + ":" + P;
    if (g.has(U)) return g.get(U);
    const d = a.findIndex((u) => u > 0);
    if (d < 0) {
      const u = y === P * 3 ? Array.from({ length: P }, () => ({ kind: "triplet", types: [p, p, p] })) : null;
      return g.set(U, u), u;
    }
    const E = [{ kind: "triplet", types: [d, d, d] }];
    if (!T && d < 27) {
      const u = Math.floor(d / 9) * 9;
      for (let s = Math.max(u, d - 2); s <= d && s <= u + 6; s++) E.push({ kind: "sequence", types: [s, s + 1, s + 2] });
    }
    for (const u of E) {
      const s = a.slice();
      let t = 0;
      if (u.types.forEach((G) => {
        s[G] > 0 ? s[G]-- : t++;
      }), t > y) continue;
      const f = _(s, y - t, P - 1, T, p, g);
      if (f) {
        const G = [u].concat(f);
        return g.set(U, G), G;
      }
    }
    return g.set(U, null), null;
  }
  function R(a, y, P, T, p) {
    const g = ["standard", T, p, y, a.join(","), P.map((s) => s.kind + ":" + s.tiles.map((t) => m(t).type).join(".")).join("|")].join("/");
    if (k.has(g)) return k.get(g);
    if (T === "triplets" && P.some((s) => s.kind === "CHOW")) return B(g, null);
    const U = a.slice(), d = p && y !== null ? U[y] : 0;
    p && y !== null && (U[y] = 0);
    const E = 4 - P.length, u = Array.from({ length: 34 }, (s, t) => t);
    u.sort((s, t) => U[t] - U[s] || s - t);
    for (const s of u) {
      const t = Math.min(2, U[s]);
      if (2 - t > d) continue;
      const f = U.slice();
      f[s] -= t;
      const G = _(f, d - (2 - t), E, T === "triplets", y, /* @__PURE__ */ new Map());
      if (G) return B(g, { groups: G, pair: { kind: "pair", types: [s, s] } });
    }
    return B(g, null);
  }
  var v = [];
  for (let a = 0; a < 512; a++) {
    const y = [];
    for (let P = 0; P < 9; P++) a & 1 << P && y.push(P);
    y.every((P, T) => T === 0 || P - y[T - 1] >= 3) && v.push({ mask: a, ranks: y, size: y.length });
  }
  function h(a, y) {
    if (a.some((T) => T > 1) || a.reduce((T, p) => T + p, 0) !== 14 || a.slice(27).reduce((T, p) => T + p, 0) < (y ? 7 : 5)) return false;
    for (let T = 0; T < 3; T++) {
      let p = -3;
      for (let g = 0; g < 9; g++) if (a[T * 9 + g]) {
        if (g - p < 3) return false;
        p = g;
      }
    }
    return true;
  }
  function l(a, y, P, T) {
    const p = ["scattered", P, T, y, a.join(",")].join("/");
    if (k.has(p)) return k.get(p);
    if (!T) return B(p, h(a, P) ? a.flatMap((u, s) => u ? [s] : []) : null);
    const g = a.slice(), U = g[y];
    if (g[y] = 0, !U || g.some((u) => u > 1)) return B(p, null);
    const d = [];
    for (let u = 0; u < 3; u++) {
      let s = 0;
      for (let f = 0; f < 9; f++) g[u * 9 + f] && (s |= 1 << f);
      const t = v.filter((f) => (f.mask & s) === s);
      if (!t.length) return B(p, null);
      d.push(t);
    }
    let E = 0;
    for (let u = 0; u < 7; u++) g[27 + u] && (E |= 1 << u);
    for (let u = 0; u < 128; u++) {
      if ((u & E) !== E) continue;
      const s = [];
      for (let t = 0; t < 7; t++) u & 1 << t && s.push(27 + t);
      if (!(s.length < (P ? 7 : 5))) for (const t of d[0]) for (const f of d[1]) for (const G of d[2]) {
        if (t.size + f.size + G.size + s.length !== 14) continue;
        const C = t.ranks.concat(f.ranks.map((b) => b + 9), G.ranks.map((b) => b + 18), s);
        return B(p, C);
      }
    }
    return B(p, null);
  }
  function I(a) {
    return a.length <= 4 && a.every((y) => {
      if (!y || !Array.isArray(y.tiles)) return false;
      const P = y.tiles.map((p) => m(p).type);
      if (y.kind === "CHOW") return F(P);
      const T = y.kind === "PONG" ? 3 : ["EXPOSED_KONG", "ADDED_KONG", "CONCEALED_KONG"].includes(y.kind) ? 4 : 0;
      return P.length === T && P.every((p) => p === P[0]);
    });
  }
  function o(a, y, P) {
    const T = Array.from({ length: 34 }, () => []);
    a.forEach((d) => T[m(d).type].push(d));
    const p = P.groups.concat(P.pair ? [P.pair] : []), g = [], U = p.map((d) => ({ kind: d.kind, cards: d.types.map((E) => ({ asType: E, id: T[E].shift() || null })) }));
    return U.forEach((d, E) => d.cards.forEach((u, s) => {
      if (!u.id && (u.id = T[y].shift(), !u.id)) throw new Error("\u80E1\u724C\u6210\u724C\u8BC1\u636E\u4E0D\u5B8C\u6574");
      u.type = m(u.id).type, u.wild = u.type !== u.asType, u.wild && g.push({ tileId: u.id, fromType: u.type, toType: u.asType, group: E, position: s });
    })), { groups: U, substitutions: g, usesWild: g.length > 0 };
  }
  function c(a) {
    const y = a.hand, P = a.melds || [], T = a.baoType === void 0 ? null : a.baoType;
    if (!Array.isArray(y) || !I(P) || y.length !== 14 - P.length * 3) return [];
    if (T !== null && (!Number.isInteger(T) || T < 0 || T > 33)) return [];
    const p = y.concat(P.flatMap((d) => d.tiles));
    if (new Set(p).size !== p.length || L(p).some((d) => d > 4)) return [];
    const g = L(y), U = [];
    for (const d of ["normal", "triplets"]) {
      let E = R(g, T, P, d, false);
      if (!E && T !== null && g[T] && (E = R(g, T, P, d, true)), !E) continue;
      const u = o(y, T, E);
      U.push(Object.assign({ type: d, label: d === "normal" ? "\u666E\u901A\u80E1" : "\u78B0\u78B0\u80E1", base: S.bases[d + (u.usesWild ? "Wild" : "Natural")], openMelds: P }, u));
    }
    if (P.length === 0) for (const d of [false, true]) {
      let E = l(g, T, d, false);
      if (!E && T !== null && g[T] && (E = l(g, T, d, true)), !E) continue;
      const u = o(y, T, { groups: [{ kind: "scattered", types: E }] });
      U.push(Object.assign({ type: d ? "sevenStars" : "scattered", label: d ? "\u4E03\u661F\u5341\u4E09\u70C2" : "\u5341\u4E09\u70C2", base: d ? S.bases.sevenStars : S.bases.scattered, openMelds: [] }, u));
    }
    return U.sort((d, E) => E.base - d.base || Number(d.usesWild) - Number(E.usesWild) || d.substitutions.length - E.substitutions.length);
  }
  w.exports = { evaluateHand: c, validateMelds: I, SUIT_SETS: v, scatteredNatural: h };
} });
var Y0 = $({ "../web/src/engine/chow.js"(x, w) {
  var { tile: m, isSequence: L } = o0();
  function F(k, N, B, _, R) {
    if (!Number.isInteger(N) || !Number.isInteger(B) || N < 0 || N > 3 || B < 0 || B > 3 || (N + 1) % 4 !== B || !Array.isArray(R) || R.length !== 2 || new Set(R).size !== 2 || R.includes(_) || !R.every((v) => k.includes(v))) return false;
    try {
      return L(R.concat(_).map((v) => m(v).type));
    } catch {
      return false;
    }
  }
  function S(k, N, B, _) {
    if ((N + 1) % 4 !== B) return [];
    const R = [];
    for (let v = 0; v < k.length; v++) for (let h = v + 1; h < k.length; h++) {
      const l = [k[v], k[h]];
      F(k, N, B, _, l) && R.push(l);
    }
    return R;
  }
  w.exports = { isLegalChow: F, chowOptions: S };
} });
var O0 = $({ "../web/src/engine/game.js"(x, w) {
  var { RULES: m, validateRules: L } = m0(), { TILES: F, tile: S, countsOf: k, name: N, isSequence: B } = o0(), { freshSeed: _, seedValue: R, randomFromState: v, rollDice: h } = c0(), { targetSeat: l, buildWall: I, deal: o } = L0(), { evaluateHand: c } = A0(), { flyCount: a, scoreWins: y } = h0(), { isLegalChow: P, chowOptions: T } = Y0(), p = Object.freeze({ DEALER_ROLL: "DEALER_ROLL", OPEN_ROLL: "OPEN_ROLL", DEAL: "DEAL", INITIAL: "INITIAL", DRAW: "DRAW", DISCARD: "DISCARD", RESPONSE: "RESPONSE", SUPPLEMENT: "SUPPLEMENT", SETTLED: "SETTLED", DRAWN: "DRAWN" }), g = 0;
  function U(n) {
    return JSON.parse(JSON.stringify(n));
  }
  function d(n, D) {
    if (!n) throw new Error(D);
  }
  function E(n, D) {
    return (D - n + 4) % 4;
  }
  function u(n, D) {
    return (n - D + 4) % 4;
  }
  function s(n, D, e) {
    return { seat: n, nickname: D, score: e || 0, hand: [], melds: [], selfDrawn: [], flyRecords: [], fourBaoRevealed: false };
  }
  function t(n, D) {
    n.roundId = n.sessionId + ":" + n.round, n.players = n.players.map((e) => s(e.seat, e.nickname, e.score)), n.roundStartScores = n.players.map((e) => e.score), n.dealer = D, n.phase = D === null ? p.DEALER_ROLL : p.OPEN_ROLL, n.currentSeat = D, n.dealerRoll = null, n.openRoll = null, n.wall = [], n.wallCoordinates = [], n.dealTrace = [], n.indicator = null, n.baoType = null, n.dealt = false, n.discards = [], n.response = null, n.lastDraw = null, n.discardCount = 0, n.eventSequence = 0, n.skyEligible = false, n.settlement = null;
  }
  function f(n) {
    const D = n || {}, e = String(D.seed === void 0 ? _() : D.seed);
    L(D.rules || m);
    const r = { version: 1, seed: e, sessionId: D.sessionId || "local-" + Date.now() + "-" + ++g, rng: R(e), rules: U(m), round: 1, revision: 0, paused: false, players: (D.names || ["\u6211", "\u5C0F\u7AF9", "\u963F\u4E07", "\u5706\u5706"]).map((i, A) => s(A, i, 0)), ledger: [], actionLog: [] };
    return d(r.players.length === 4, "\u5FC5\u987B\u6709\u56DB\u4F4D\u73A9\u5BB6"), r.initialNames = r.players.map((i) => i.nickname), t(r, null), r;
  }
  function G(n, D, e) {
    D.forEach((r) => {
      d(Number.isInteger(r.amount) && r.amount > 0 && r.from !== r.to && n.players[r.from] && n.players[r.to], "\u975E\u6CD5\u8D26\u672C\u8F6C\u8D26");
      const i = Object.assign({}, r, { id: n.sessionId + ":tx:" + n.ledger.length, roundId: n.roundId, reference: e });
      n.players[i.from].score -= i.amount, n.players[i.to].score += i.amount, n.ledger.push(i);
    });
  }
  function C(n, D, e, r, i) {
    G(n, [0, 1, 2, 3].filter((A) => A !== D).map((A) => ({ from: A, to: D, amount: e, reason: r })), i);
  }
  function b(n, D) {
    return n.hand.filter((e) => S(e).type === D);
  }
  function W(n, D) {
    d(new Set(D).size === D.length && D.every((e) => n.hand.includes(e)), "\u6240\u9009\u5B9E\u4F53\u724C\u4E0D\u5728\u5F53\u524D\u6697\u624B\u4E2D"), D.forEach((e) => n.hand.splice(n.hand.indexOf(e), 1));
  }
  function j(n, D) {
    return D === 0 ? [[]] : n.flatMap((e, r) => j(n.slice(r + 1), D - 1).map((i) => [e].concat(i)));
  }
  function K(n, D) {
    return Array.isArray(n) && Array.isArray(D) && n.length === D.length && n.slice().sort().join("|") === D.slice().sort().join("|");
  }
  function z(n, D) {
    const e = n.players[D];
    if (!e || e.fourBaoRevealed || n.baoType === null) return false;
    const r = b(e, n.baoType);
    return r.length === 4 && r.every((i) => e.selfDrawn.includes(i));
  }
  function q(n, D) {
    if (n.currentSeat !== D || ![p.DISCARD, p.INITIAL].includes(n.phase)) return [];
    if (!n.skyEligible && (!n.lastDraw || n.lastDraw.seat !== D)) return [];
    const e = n.players[D];
    return c({ hand: e.hand, melds: e.melds, baoType: n.baoType });
  }
  function X(n, D) {
    const e = n.response;
    if (n.phase !== p.RESPONSE || !e || e.fromSeat === D || e.answers.some((H) => H.seat === D)) return [];
    const r = n.players[D], i = S(e.tileId).type, A = [], O = c({ hand: r.hand.concat(e.tileId), melds: r.melds, baoType: n.baoType });
    O.length && A.push({ type: "RESPOND", choice: "HU", label: "\u80E1", candidates: O });
    const M = b(r, i);
    return j(M, 2).forEach((H) => A.push({ type: "RESPOND", choice: "PONG", label: "\u78B0", tileIds: H })), M.length === 3 && A.push({ type: "RESPOND", choice: "KONG", label: "\u76F4\u6760", tileIds: M }), T(r.hand, e.fromSeat, D, e.tileId).forEach((H) => A.push({ type: "RESPOND", choice: "CHOW", label: "\u5403", tileIds: H })), A.push({ type: "RESPOND", choice: "PASS", label: "\u8FC7" }), A.map((H) => Object.assign(H, { eventId: e.eventId, targetId: e.tileId }));
  }
  function J(n, D) {
    if (!Number.isInteger(D) || D < 0 || D > 3 || n.paused || !n.dealt) return [];
    if (n.phase === p.RESPONSE) return X(n, D);
    if (![p.DISCARD, p.INITIAL].includes(n.phase) || n.currentSeat !== D) return [];
    const e = n.players[D], r = [], i = q(n, D);
    return i.length && r.push({ type: "HU", label: n.skyEligible ? "\u5929\u80E1" : "\u80E1", candidates: i }), z(n, D) && r.push({ type: "REVEAL_FOUR", label: "\u4EAE\u56DB\u5B9D" }), k(e.hand).forEach((O, M) => {
      O === 4 && r.push({ type: "KONG", kind: "CONCEALED_KONG", tileIds: b(e, M), label: "\u6697\u6760 " + N(M) });
    }), e.melds.filter((O) => O.kind === "PONG").forEach((O) => {
      const M = S(O.tiles[0]).type;
      b(e, M).forEach((H) => r.push({ type: "KONG", kind: "ADDED_KONG", meldId: O.id, tileIds: [H], label: "\u8865\u6760 " + N(M) }));
    }), e.hand.forEach((O) => r.push({ type: "DISCARD", tileId: O, label: "\u51FA " + N(S(O).type) })), r;
  }
  function Y(n, D, e) {
    const r = n.players[D], i = e ? r.hand.concat(e) : r.hand, A = c({ hand: i, melds: r.melds, baoType: n.baoType });
    d(A.length > 0, "\u5F53\u524D\u724C\u5F62\u4E0D\u80FD\u80E1");
    const O = e ? r.hand.length : n.lastDraw ? n.lastDraw.handSizeBefore : 13;
    return { seat: D, candidate: A[0], alternatives: A.map((M) => ({ label: M.label, base: M.base, usesWild: M.usesWild })), singleWait: r.melds.length === 4 && O === 1, flyCount: a(r) };
  }
  function Q(n, D, e, r, i) {
    d(!n.settlement, "\u672C\u5C40\u5DF2\u7ED3\u7B97");
    const A = e === null, O = A && n.skyEligible ? "heaven" : i ? "earth" : null, M = D.map((V) => Y(n, V, A ? null : r)), H = y({ dealer: n.dealer, discarder: e, winners: M, selfDraw: A, kongWin: A && n.lastDraw && n.lastDraw.kind === "supplement", special: O });
    G(n, H.lines, "win-" + n.roundId), A || (n.discards.find((V) => V.id === r && V.active).winBy = D), n.settlement = { kind: "win", winners: D, details: H.details, alternatives: M.map((V) => ({ seat: V.seat, choices: V.alternatives })), selfDraw: A, winningId: r, discarder: e, special: O, triple: H.triple, nextDealer: D.includes(n.dealer) ? n.dealer : (n.dealer + 1) % 4, delta: n.players.map((V, Z) => V.score - n.roundStartScores[Z]) }, n.phase = p.SETTLED, n.response = null;
  }
  function e0(n) {
    d(!n.settlement, "\u672C\u5C40\u5DF2\u7ED3\u7B97"), n.settlement = { kind: "draw", winners: [], nextDealer: n.dealer, delta: n.players.map((D, e) => D.score - n.roundStartScores[e]), details: [] }, n.phase = p.DRAWN, n.response = null, n.lastDraw = null;
  }
  function n0(n, D, e, r, i) {
    if (S(e.tiles[0]).type !== n.baoType || e.kind === "CONCEALED_KONG") return;
    const A = D.flyRecords.find((O) => O.meldId === e.id);
    A ? (A.count = i, A.tileIds = r) : D.flyRecords.push({ id: e.id + ":bao", kind: "meld", meldId: e.id, tileIds: r, count: i });
  }
  function r0(n, D) {
    const e = n.response, r = n.players[D.seat];
    D.choice === "CHOW" && d(P(r.hand, e.fromSeat, D.seat, e.tileId, D.tileIds), "\u5403\u724C\u9700\u8981\u624B\u4E2D\u4E24\u5F20\u540C\u82B1\u8272\u724C\u4E0E\u4E0A\u5BB6\u5F03\u724C\u7EC4\u6210\u987A\u5B50"), W(r, D.tileIds);
    const i = D.choice === "CHOW" ? "CHOW" : D.choice === "PONG" ? "PONG" : "EXPOSED_KONG", A = { id: e.eventId + ":meld", kind: i, tiles: D.tileIds.concat(e.tileId), fromSeat: e.fromSeat, claimedId: e.tileId };
    r.melds.push(A);
    const O = n.discards.find((M) => M.eventId === e.eventId);
    O.active = false, O.claimedBy = { seat: D.seat, meldId: A.id }, i !== "CHOW" && n0(n, r, A, D.tileIds, i === "PONG" ? 2 : 3), n.currentSeat = D.seat, n.lastDraw = null, n.skyEligible = false, i === "EXPOSED_KONG" ? (C(n, D.seat, m.exposedKongPerPayer, "\u660E\u6760\u5206", A.id), S(e.tileId).type === n.baoType && G(n, [{ from: e.fromSeat, to: D.seat, amount: m.baoKongLiability, reason: "\u5F03\u5B9D\u76F4\u6760\u8D23\u4EFB\u5206" }], A.id), n.phase = p.SUPPLEMENT) : n.phase = p.DISCARD, n.response = null;
  }
  function t0(n) {
    const D = n.response;
    d(D.answers.length === 3, "\u5FC5\u987B\u6536\u9F50\u4E09\u5BB6\u54CD\u5E94");
    const e = D.answers.filter((i) => i.choice === "HU");
    if (e.length) {
      const i = e.length === 3 ? e.map((A) => A.seat).sort((A, O) => E(D.fromSeat, A) - E(D.fromSeat, O)) : [e.slice().sort((A, O) => u(D.fromSeat, A.seat) - u(D.fromSeat, O.seat))[0].seat];
      Q(n, i, D.fromSeat, D.tileId, D.isDealerFirstDiscard);
      return;
    }
    const r = D.answers.filter((i) => ["PONG", "KONG", "CHOW"].includes(i.choice)).sort((i, A) => (i.choice === "CHOW" ? 1 : 0) - (A.choice === "CHOW" ? 1 : 0) || E(D.fromSeat, i.seat) - E(D.fromSeat, A.seat));
    r.length ? r0(n, r[0]) : (n.currentSeat = (D.fromSeat + 1) % 4, n.phase = p.DRAW, n.response = null, n.lastDraw = null);
  }
  function a0(n, D) {
    const e = D.seat;
    if (D.type === "PAUSE" || D.type === "RESUME") {
      d(e === 0, "\u4EC5\u771F\u4EBA\u53EF\u6682\u505C\u6216\u7EE7\u7EED"), d(n.paused === (D.type === "RESUME"), "\u6682\u505C\u72B6\u6001\u5DF2\u53D8\u5316"), n.paused = D.type === "PAUSE";
      return;
    }
    if (d(!n.paused, "\u724C\u5C40\u5DF2\u6682\u505C"), D.type === "NEXT_ROUND") {
      d(e === 0 && [p.SETTLED, p.DRAWN].includes(n.phase), "\u5C1A\u4E0D\u80FD\u5F00\u59CB\u4E0B\u4E00\u5C40");
      const A = n.settlement.nextDealer;
      n.round++, t(n, A);
      return;
    }
    const r = () => v(n);
    if (["ROLL_DEALER", "ROLL_OPEN", "DEAL", "BEGIN", "DRAW", "SUPPLEMENT"].includes(D.type)) {
      d(e === null, "\u6D41\u7A0B\u52A8\u4F5C\u5FC5\u987B\u7531\u7CFB\u7EDF\u53D1\u8D77");
      const A = { ROLL_DEALER: p.DEALER_ROLL, ROLL_OPEN: p.OPEN_ROLL, DEAL: p.DEAL, BEGIN: p.INITIAL, DRAW: p.DRAW, SUPPLEMENT: p.SUPPLEMENT }[D.type];
      if (d(n.phase === A, "\u6D41\u7A0B\u9636\u6BB5\u4E0D\u5339\u914D"), D.type === "ROLL_DEALER") {
        const O = Math.floor(r() * 4), M = h(r);
        n.dealer = l(O, M), n.currentSeat = n.dealer, n.dealerRoll = { rollerSeat: O, dice: M, targetSeat: n.dealer }, n.phase = p.OPEN_ROLL;
      } else if (D.type === "ROLL_OPEN") {
        const O = h(r);
        n.openRoll = { rollerSeat: n.dealer, dice: O, targetSeat: l(n.dealer, O), skippedStacks: Math.min(O[0], O[1]) }, n.phase = p.DEAL;
      } else if (D.type === "DEAL") {
        const O = I(n.dealer, n.openRoll.dice, r), M = o(O.order, n.dealer);
        n.wallCoordinates = O.coordinates, n.dealTrace = M.trace, n.wall = M.remaining, n.indicator = M.indicator, n.baoType = M.baoType, n.players.forEach((H, V) => {
          H.hand = M.hands[V], H.selfDrawn = H.hand.slice();
        }), n.dealt = true, n.skyEligible = true, n.lastDraw = { seat: n.dealer, tileId: n.players[n.dealer].hand.slice(-1)[0], kind: "deal", handSizeBefore: 13 }, n.phase = p.INITIAL;
      } else if (D.type === "BEGIN") n.phase = p.DISCARD;
      else {
        if (n.wall.length <= m.reservedTiles) {
          e0(n);
          return;
        }
        const O = n.players[n.currentSeat], M = O.hand.length, H = D.type === "DRAW" ? n.wall.shift() : n.wall.pop();
        O.hand.push(H), O.selfDrawn.push(H), n.lastDraw = { seat: n.currentSeat, tileId: H, handSizeBefore: M, kind: D.type === "DRAW" ? "normal" : "supplement" }, n.skyEligible = false, n.phase = p.DISCARD;
      }
      return;
    }
    if (d(Number.isInteger(e) && e >= 0 && e <= 3, "\u65E0\u6548\u64CD\u4F5C\u5EA7\u4F4D"), D.type === "RESPOND") {
      const A = n.response;
      d(n.phase === p.RESPONSE && A && D.eventId === A.eventId && D.targetId === A.tileId, "\u54CD\u5E94\u4E8B\u4EF6\u5DF2\u8FC7\u671F\u6216\u76EE\u6807\u5F03\u724C\u4E0D\u5339\u914D"), D.choice === "CHOW" && d(P(n.players[e].hand, A.fromSeat, e, A.tileId, D.tileIds), "\u5403\u724C\u9700\u8981\u624B\u4E2D\u4E24\u5F20\u540C\u82B1\u8272\u724C\u4E0E\u4E0A\u5BB6\u5F03\u724C\u7EC4\u6210\u987A\u5B50");
      const O = X(n, e).find((M) => M.choice === D.choice && (!M.tileIds || K(M.tileIds, D.tileIds)));
      d(O, "\u4E0D\u5408\u6CD5\u6216\u91CD\u590D\u7684\u54CD\u5E94"), A.answers.push({ seat: e, choice: D.choice, tileIds: O.tileIds || [] }), A.answers.length === 3 && t0(n);
      return;
    }
    d([p.DISCARD, p.INITIAL].includes(n.phase) && n.currentSeat === e, "\u5C1A\u672A\u8F6E\u5230\u8BE5\u73A9\u5BB6\u64CD\u4F5C");
    const i = n.players[e];
    if (D.type === "HU") d(q(n, e).length > 0, "\u5F53\u524D\u4E0D\u80FD\u81EA\u6478\u80E1"), Q(n, [e], null, n.lastDraw && n.lastDraw.tileId, false);
    else if (D.type === "REVEAL_FOUR") d(z(n, e), "\u56DB\u5B9D\u6765\u6E90\u3001\u6301\u6709\u6570\u91CF\u6216\u9886\u53D6\u72B6\u6001\u4E0D\u6EE1\u8DB3"), i.fourBaoRevealed = true, C(n, e, m.fourBaoPerPayer, "\u4EAE\u56DB\u5B9D\u5956\u52B1", n.roundId + ":four:" + e);
    else if (D.type === "KONG") {
      const A = J(n, e).find((M) => M.type === "KONG" && M.kind === D.kind && M.meldId === D.meldId && K(M.tileIds, D.tileIds));
      d(A, "\u975E\u6CD5\u6760\u724C\u5B9E\u4F53\u3001\u6570\u91CF\u6216\u76EE\u6807\u724C\u7EC4"), W(i, A.tileIds);
      let O;
      if (A.kind === "ADDED_KONG") {
        O = i.melds.find((H) => H.id === A.meldId), O.kind = "ADDED_KONG", O.tiles.push(A.tileIds[0]);
        const M = O.tiles.filter((H) => H !== O.claimedId);
        n0(n, i, O, M, 3);
      } else O = { id: n.roundId + ":dark:" + ++n.eventSequence, kind: "CONCEALED_KONG", tiles: A.tileIds, fromSeat: e, claimedId: null }, i.melds.push(O);
      C(n, e, A.kind === "CONCEALED_KONG" ? m.concealedKongPerPayer : m.exposedKongPerPayer, A.kind === "CONCEALED_KONG" ? "\u6697\u6760\u5206" : "\u660E\u6760\u5206", O.id), n.phase = p.SUPPLEMENT, n.lastDraw = null, n.skyEligible = false;
    } else if (D.type === "DISCARD") {
      d(typeof D.tileId == "string" && i.hand.includes(D.tileId), "\u53EA\u80FD\u6253\u51FA\u5F53\u524D\u624B\u4E2D\u7684\u5B9E\u4F53\u724C"), W(i, [D.tileId]);
      const A = n.roundId + ":discard:" + ++n.eventSequence;
      S(D.tileId).type === n.baoType && i.flyRecords.push({ id: A + ":fly", kind: "discard", tileIds: [D.tileId], count: 1 }), n.discards.push({ id: D.tileId, seat: e, eventId: A, active: true, claimedBy: null, winBy: [] }), n.response = { eventId: A, tileId: D.tileId, fromSeat: e, answers: [], isDealerFirstDiscard: n.discardCount === 0 && e === n.dealer }, n.discardCount++, n.skyEligible = false, n.lastDraw = null, n.phase = p.RESPONSE;
    } else throw new Error("\u672A\u77E5\u52A8\u4F5C\uFF1A" + D.type);
  }
  function N0(n, D, e, r) {
    return Object.assign({}, r || {}, { type: D, seat: e, roundId: n.roundId, revision: n.revision, actionId: n.roundId + ":a:" + n.revision + ":" + e + ":" + D });
  }
  function y0(n, D) {
    try {
      d(D && typeof D.actionId == "string" && D.actionId.length > 0 && D.roundId === n.roundId && D.revision === n.revision, "\u52A8\u4F5C\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u4F7F\u7528\u6700\u65B0\u724C\u5C40\u72B6\u6001"), d(!n.actionLog.some((r) => r.actionId === D.actionId), "\u91CD\u590D\u52A8\u4F5C");
      const e = U(n);
      return a0(e, D), e.revision++, e.actionLog.push(U(D)), i0(e), { ok: true, state: e };
    } catch (e) {
      return { ok: false, state: n, error: e.message };
    }
  }
  function i0(n) {
    d(n.version === 1 && n.players.length === 4 && Object.values(p).includes(n.phase), "\u5B58\u6863\u7ED3\u6784\u65E0\u6548"), L(n.rules), d(n.revision === n.actionLog.length, "\u52A8\u4F5C\u65E5\u5FD7\u4E0E\u7248\u672C\u4E0D\u4E00\u81F4");
    const D = [0, 0, 0, 0], e = /* @__PURE__ */ new Set();
    if (n.ledger.forEach((i) => {
      d(!e.has(i.id) && Number.isInteger(i.amount) && i.amount > 0 && i.from !== i.to && D[i.from] !== void 0 && D[i.to] !== void 0, "\u8D26\u672C\u65E0\u6548\u6216\u91CD\u590D"), e.add(i.id), D[i.from] -= i.amount, D[i.to] += i.amount;
    }), d(n.players.every((i, A) => i.seat === A && Number.isSafeInteger(i.score) && i.score === D[A]), "\u79EF\u5206\u4E0D\u5B88\u6052\u6216\u8D26\u672C\u4E0D\u4E00\u81F4"), !n.dealt) return true;
    d(n.baoType >= 0 && n.baoType < 34, "\u5B9D\u724C\u65E0\u6548");
    const r = n.wall.concat(n.indicator);
    return n.players.forEach((i) => {
      r.push(...i.hand), i.melds.forEach((M) => {
        M.kind === "CHOW" && d(M.fromSeat === (i.seat + 3) % 4 && B(M.tiles.map((H) => S(H).type)), "\u5403\u724C\u526F\u9732\u4E0D\u662F\u4E0A\u5BB6\u5F03\u724C\u7EC4\u6210\u7684\u540C\u82B1\u8272\u987A\u5B50"), r.push(...M.tiles);
      });
      const A = i.seat === n.currentSeat && ([p.INITIAL, p.DISCARD].includes(n.phase) || n.phase === p.SETTLED && n.settlement.selfDraw) ? 1 : 0;
      d(i.hand.length === 13 - 3 * i.melds.length + A, "\u73A9\u5BB6" + i.seat + "\u6697\u624B\u5F20\u6570\u4E0D\u7B26\uFF1A" + i.hand.length), d(a(i) >= 0 && a(i) <= 4, "\u98DE\u5B9D\u5B9E\u4F53\u8BA1\u6570\u8D85\u8FC7\u56DB\u5F20");
      const O = i.flyRecords.flatMap((M) => M.tileIds);
      d(new Set(O).size === O.length && O.every((M) => S(M).type === n.baoType), "\u91CD\u590D\u6216\u975E\u6CD5\u98DE\u5B9D\u8BA1\u6570");
    }), n.discards.forEach((i) => {
      i.active ? r.push(i.id) : d(i.claimedBy && n.players[i.claimedBy.seat].melds.some((A) => A.id === i.claimedBy.meldId && A.tiles.includes(i.id)), "\u5F03\u724C\u8BA4\u9886\u5173\u7CFB\u65E0\u6548");
    }), d(r.length === 136 && new Set(r).size === 136 && r.every((i) => F.some((A) => A.id === i)), "136\u5F20\u5B9E\u4F53\u724C\u4E0D\u5B88\u6052\u6216\u4F4D\u7F6E\u91CD\u590D"), d(n.wallCoordinates.length === 136 && new Set(n.wallCoordinates.map((i) => i.id)).size === 136, "\u724C\u5899\u5750\u6807\u6620\u5C04\u65E0\u6548"), n.phase === p.RESPONSE && d(n.response && new Set(n.response.answers.map((i) => i.seat)).size === n.response.answers.length && n.response.answers.every((i) => i.seat !== n.response.fromSeat), "\u54CD\u5E94\u72B6\u6001\u65E0\u6548"), true;
  }
  function f0(n, D) {
    return d(Number.isInteger(D) && D >= 0 && D < 4, "\u89C6\u56FE\u5EA7\u4F4D\u65E0\u6548"), U({ roundId: n.roundId, revision: n.revision, seat: D, phase: n.phase, paused: n.paused, dealer: n.dealer, currentSeat: n.currentSeat, baoType: n.baoType, indicator: n.indicator, wallRemaining: n.wall.length, players: n.players.map((e) => ({ seat: e.seat, nickname: e.nickname, score: e.score, handCount: e.hand.length, melds: e.melds, flyCount: a(e), fourBaoRevealed: e.fourBaoRevealed })), hand: n.players[D].hand.map((e) => ({ id: e, type: S(e).type })), discards: n.discards, response: n.response ? { eventId: n.response.eventId, tileId: n.response.tileId, fromSeat: n.response.fromSeat, responded: n.response.answers.map((e) => e.seat) } : null, lastDraw: n.lastDraw && n.lastDraw.seat === D ? n.lastDraw : null, legal: J(n, D) });
  }
  function B0(n) {
    i0(n);
    const D = JSON.stringify(n);
    return JSON.stringify({ format: 1, checksum: R(D), payload: D });
  }
  function R0(n) {
    const D = JSON.parse(n);
    d(D.format === 1 && R(D.payload) === D.checksum, "\u5B58\u6863\u635F\u574F\u6216\u683C\u5F0F\u4E0D\u652F\u6301");
    const e = JSON.parse(D.payload);
    return i0(e), e;
  }
  function F0(n) {
    let D = f({ seed: n.seed, sessionId: n.sessionId, names: n.names });
    return n.actions.forEach((e) => {
      const r = y0(D, e);
      d(r.ok, "\u56DE\u653E\u5931\u8D25\uFF1A" + r.error), D = r.state;
    }), D;
  }
  function w0(n) {
    return { version: 1, seed: n.seed, sessionId: n.sessionId, names: n.initialNames, actions: U(n.actionLog) };
  }
  w.exports = { PHASE: p, createGame: f, dispatch: y0, makeAction: N0, legalActions: J, responseOptions: X, getPlayerView: f0, assertState: i0, serialize: B0, restore: R0, replay: F0, replayRecord: w0, fourBaoAvailable: z, distanceClockwise: E, distanceCounterclockwise: u };
} });
var P0 = $({ "../web/src/scenarios.js"(x, w) {
  var m = O0(), { TILES: L, tile: F, nextBao: S } = o0();
  function k(_, R, v) {
    let h = m.createGame({ seed: "practice", sessionId: "practice", names: ["\u6211", "\u5C0F\u7AF9", "\u963F\u4E07", "\u5706\u5706"] });
    for (const o of ["ROLL_DEALER", "ROLL_OPEN", "DEAL", "BEGIN"]) h = m.dispatch(h, m.makeAction(h, o, null)).state;
    const l = L.map((o) => o.id);
    function I(o) {
      const c = l.findIndex((a) => F(a).type === o);
      if (c < 0) throw Error("\u7EC3\u4E60\u724C\u6570\u9519\u8BEF");
      return l.splice(c, 1)[0];
    }
    return h.dealer = 0, h.currentSeat = R, h.phase = "DISCARD", h.baoType = v, h.indicator = I(Array.from({ length: 34 }, (o, c) => c).find((o) => S(o) === v)), h.players.forEach((o, c) => {
      o.hand = _[c].map(I), o.melds = [], o.flyRecords = [], o.fourBaoRevealed = false;
    }), h.players.forEach((o) => {
      for (; o.hand.length < (o.seat === R ? 14 : 13); ) o.hand.push(l.splice(Math.min(9, l.length - 1), 1)[0]);
      o.selfDrawn = o.hand.slice();
    }), h.wall = l, h.discards = [], h.response = null, h.discardCount = 5, h.skyEligible = false, h.lastDraw = { seat: R, tileId: h.players[R].hand.at(-1), kind: "normal", handSizeBefore: 13 }, m.assertState(h), h;
  }
  function N(_, R, v, h) {
    const l = m.dispatch(_, m.makeAction(_, R, v, h));
    if (!l.ok) throw Error(l.error);
    return l.state;
  }
  function B(_) {
    if (_ === "chow") {
      let v = k([[2, 3, 5, 6, 14, 15, 16, 18, 19, 20, 27, 28, 29], [4, 4], [9, 9, 9, 10, 10, 10, 11, 11, 11, 12, 12, 12, 13], [4]], 3, 14);
      return v = N(v, "DISCARD", 3, { tileId: v.players[3].hand.find((h) => F(h).type === 4) }), N(v, "RESPOND", 1, m.legalActions(v, 1).find((h) => h.choice === "PASS"));
    }
    if (_ === "bao") return k([[5, 0, 1, 2, 9, 10, 11, 18, 19, 20, 27, 27, 28, 5], [], [], []], 0, 5);
    let R = k([[30], [0, 1, 2, 3, 4, 5, 6, 7, 8, 27, 27, 27, 30], [9, 10, 11, 12, 13, 14, 15, 16, 17, 28, 28, 28, 30], [18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 29, 29, 30]], 0, 33);
    R = N(R, "DISCARD", 0, { tileId: R.players[0].hand.find((v) => F(v).type === 30) });
    for (const v of [1, 2, 3]) R = N(R, "RESPOND", v, m.legalActions(R, v).find((h) => h.choice === "HU"));
    return R;
  }
  w.exports = { createScenario: B, table: k, send: N };
} });
var M0 = $({ "../web/src/engine/ai.js"(x, w) {
  var { tile: m, TILES: L, countsOf: F } = o0(), { evaluateHand: S, SUIT_SETS: k } = A0(), { flyReward: N } = h0(), { seedValue: B, randomFromState: _ } = c0(), { SPEEDS: R } = g0(), v = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map();
  function l(u, s, t, f) {
    return u.size >= f && u.clear(), u.set(s, t), t;
  }
  function I(u, s) {
    const t = (s ? "s" : "h") + u.join("");
    if (v.has(t)) return v.get(t);
    const f = u.findIndex((b) => b > 0);
    if (f < 0) return [[0, 0, 0]];
    const G = /* @__PURE__ */ new Map();
    function C(b, W, j, K) {
      const z = u.slice();
      for (const q of b) {
        if (!z[q]) return;
        z[q]--;
      }
      I(z, s).forEach(([q, X, J]) => {
        if (q += W, X += j, J += K, q > 4 || X > 4 || J > 1) return;
        const Y = q + ":" + J;
        (!G.has(Y) || G.get(Y)[1] < X) && G.set(Y, [q, X, J]);
      });
    }
    if (C([f], 0, 0, 0), u[f] >= 3 && C([f, f, f], 1, 0, 0), u[f] >= 2 && (C([f, f], 0, 1, 0), C([f, f], 0, 0, 1)), s) {
      f <= 6 && u[f + 1] && u[f + 2] && C([f, f + 1, f + 2], 1, 0, 0);
      for (const b of [1, 2]) f + b <= 8 && u[f + b] && C([f, f + b], 0, 1, 0);
    }
    return l(v, t, Array.from(G.values()), 18e3);
  }
  function o(u, s) {
    let t = [[0, 0, 0]];
    for (let f = 0; f < 4; f++) {
      const G = I(u.slice(f * 9, f === 3 ? 34 : f * 9 + 9), f < 3), C = /* @__PURE__ */ new Map();
      t.forEach((b) => G.forEach((W) => {
        const j = b[0] + W[0], K = Math.min(4, b[1] + W[1]), z = b[2] + W[2];
        if (j + s > 4 || z > 1) return;
        const q = j + ":" + z;
        (!C.has(q) || C.get(q)[1] < K) && C.set(q, [j, K, z]);
      })), t = Array.from(C.values());
    }
    return Math.min(...t.map(([f, G, C]) => 8 - (f + s) * 2 - Math.min(G, 4 - f - s) - C));
  }
  function c(u, s, t) {
    const f = 4 - s;
    let G = Array.from({ length: f + 1 }, () => [-1 / 0, -1 / 0]);
    G[0][0] = 0;
    for (let b = 0; b < 34; b++) {
      const W = Array.from({ length: f + 1 }, () => [-1 / 0, -1 / 0]);
      for (let j = 0; j <= f; j++) for (let K = 0; K <= 1; K++) if (Number.isFinite(G[j][K])) for (let z = 0; j + z <= f; z++) for (let q = 0; K + q <= 1; q++) W[j + z][K + q] = Math.max(W[j + z][K + q], G[j][K] + Math.min(u[b], z * 3 + q * 2));
      G = W;
    }
    const C = f * 3 + 2;
    return C - Math.min(C, G[f][1] + t) - 1;
  }
  function a(u, s) {
    const t = [];
    for (let C = 0; C < 3; C++) {
      const b = [-1 / 0, -1 / 0, -1 / 0, -1 / 0];
      k.forEach((W) => {
        b[W.size] = Math.max(b[W.size], W.ranks.reduce((j, K) => j + (u[C * 9 + K] > 0 ? 1 : 0), 0));
      }), t.push(b);
    }
    const f = u.slice(27).filter((C) => C > 0).length;
    let G = 0;
    for (let C = 5; C <= 7; C++) for (let b = 0; b <= 3; b++) for (let W = 0; W <= 3; W++) {
      const j = 14 - C - b - W;
      j < 0 || j > 3 || (G = Math.max(G, Math.min(C, f) + t[0][b] + t[1][W] + t[2][j]));
    }
    return 13 - Math.min(14, G + s);
  }
  function y(u, s, t) {
    const f = u.join("") + "/" + t + "/" + s.map((K) => K.kind).sort().join(",");
    if (h.has(f)) return h.get(f);
    const G = u.slice(), C = t === null ? 0 : u[t];
    t !== null && (G[t] = 0);
    const b = Math.min(o(u, s.length), o(G, s.length) - C), W = s.some((K) => K.kind === "CHOW") ? 1 / 0 : Math.min(c(u, s.length, 0), c(G, s.length, C)), j = s.length ? 1 / 0 : Math.min(a(u, 0), a(G, C));
    return l(h, f, { normal: b, triplets: W, scattered: j, best: Math.max(-1, Math.min(b, W, j)) }, 9e3);
  }
  function P(u) {
    const s = F(u.hand.map((t) => t.id));
    return u.players.forEach((t) => t.melds.forEach((f) => f.tiles.forEach((G) => s[m(G).type]++))), u.discards.filter((t) => t.active).forEach((t) => s[m(t.id).type]++), u.indicator && s[m(u.indicator).type]++, s;
  }
  function T(u, s, t, f) {
    const G = new Set(u.concat(s.flatMap((b) => b.tiles))), C = L.find((b) => b.type === f && !G.has(b.id));
    return C && S({ hand: u.concat(C.id), melds: s, baoType: t }).length > 0;
  }
  function p(u, s, t, f) {
    const G = F(u), C = y(G, s, t.baoType);
    let b = Math.max(0, C.best), W = 0;
    for (let j = 0; j < 34; j++) {
      const K = Math.max(0, 4 - f[j]);
      K && (b === 0 ? T(u, s, t.baoType, j) && (W += K) : (G[j]++, y(G, s, t.baoType).best < b && (W += K), G[j]--));
    }
    return b === 0 && W === 0 && (b = 1), { shanten: b, effective: W, routes: C, value: -b * 100 + W * 0.7 };
  }
  function g(u, s, t, f) {
    const G = /* @__PURE__ */ new Set(), C = [];
    return u.forEach((b) => {
      const W = m(b).type;
      if (G.has(W)) return;
      G.add(W);
      const j = u.filter((X) => X !== b), K = p(j, s, t, f);
      let z = K.value;
      if (W === t.baoType) {
        const X = t.players[t.seat].flyCount, J = X < 4 ? N(X + 1) - N(X) : 0, Y = K.shanten === 0 ? 0.3 : K.shanten === 1 ? 0.1 : 0.015;
        z += J * Y * 0.15;
      }
      const q = t.players.filter((X) => X.seat !== t.seat && X.melds.length >= 3).length;
      z += q * Math.max(0, f[W] - F(u)[W]) * 0.2, C.push({ tileId: b, type: W, shanten: K.shanten, effective: K.effective, routes: K.routes, value: z });
    }), C.sort((b, W) => W.value - b.value || b.type - W.type);
  }
  function U(u, s) {
    const t = { rng: B([u.roundId, u.revision, u.seat, s, u.hand.map((f) => f.id).slice().sort().join(",")].join("/")) };
    return _(t);
  }
  function d(u, s) {
    const t = u[0], f = t.shanten >= 2 ? 1 : 0, G = u.filter((W) => W.shanten <= t.shanten + f && (W.type !== s.baoType || W === t)).slice(0, 4), C = U(s, "discard"), b = C < 0.5 ? 0 : C < 0.77 ? 1 : C < 0.94 ? 2 : 3;
    return G[Math.min(b, G.length - 1)] || t;
  }
  function E(u, s = {}) {
    if (u.paused || !u.legal.length) return null;
    const t = u.legal.find((z) => z.type === "HU" || z.choice === "HU");
    if (t) return t;
    const f = u.legal.find((z) => z.type === "REVEAL_FOUR");
    if (f) return f;
    const G = u.hand.map((z) => z.id), C = u.players[u.seat].melds, b = P(u), W = s.difficulty === "casual", j = u.legal.filter((z) => z.type === "DISCARD");
    if (j.length) {
      const z = g(G, C, u, b), q = z[0];
      for (const J of u.legal.filter((Y) => Y.type === "KONG")) {
        const Y = G.filter((n0) => !J.tileIds.includes(n0)), Q = J.kind === "ADDED_KONG" ? C : C.concat({ kind: "CONCEALED_KONG", tiles: J.tileIds }), e0 = p(Y, Q, u, b);
        if (u.wallRemaining > 0 && e0.value + 2 >= q.value && (m(J.tileIds[0]).type !== u.baoType || e0.shanten < q.shanten)) return J;
      }
      const X = W ? d(z, u) : q;
      return j.find((J) => J.tileId === X.tileId);
    }
    const K = u.legal.find((z) => z.choice === "PASS");
    if (K) {
      let q = p(G, C, u, b).value + (W ? 7 : 1.5), X = K;
      const J = /* @__PURE__ */ new Set();
      for (const Y of u.legal.filter((Q) => ["CHOW", "PONG", "KONG"].includes(Q.choice))) {
        const Q = Y.choice + Y.tileIds.map((t0) => m(t0).type).sort().join(",");
        if (J.has(Q)) continue;
        J.add(Q);
        const e0 = G.filter((t0) => !Y.tileIds.includes(t0)), n0 = C.concat({ kind: Y.choice === "KONG" ? "EXPOSED_KONG" : Y.choice, tiles: Y.tileIds.concat(Y.targetId) });
        let r0;
        Y.choice === "KONG" ? r0 = u.wallRemaining ? p(e0, n0, u, b).value + 3 : -1 / 0 : r0 = g(e0, n0, u, b)[0].value, r0 > q && (q = r0, X = Y);
      }
      return X;
    }
    return null;
  }
  w.exports = { SPEEDS: R, standardShanten: o, scatteredShanten: a, routeShanten: y, visibleCounts: P, rankDiscards: g, chooseAction: E };
} });
var Q0 = $({ "../web/src/advice.js"(x, w) {
  var m = O0(), { rankDiscards: L, visibleCounts: F, chooseAction: S } = M0(), k = [["off", "\u5173\u95ED\u63D0\u793A"], ["simple", "\u7B80\u6D01\u63D0\u793A"], ["detail", "\u8BE6\u7EC6\u63D0\u793A"]], N = { HU: "\u80E1", CHOW: "\u5403", PONG: "\u78B0", KONG: "\u6760", PASS: "\u8FC7", REVEAL_FOUR: "\u4EAE\u56DB\u5B9D" };
  function B(h, l = 0) {
    const I = m.getPlayerView(h, l), { roundId: o, revision: c, seat: a, paused: y, baoType: P, indicator: T, hand: p, legal: g, wallRemaining: U } = I;
    return { roundId: o, revision: c, seat: a, paused: y, baoType: P, indicator: T, hand: p, legal: g, wallRemaining: U, discards: I.discards.filter((d) => d.active).map((d) => ({ id: d.id, active: true })), players: I.players.map((d) => ({ seat: d.seat, flyCount: d.seat === l ? d.flyCount : 0, melds: d.melds.map((E) => ({ kind: E.kind, tiles: d.seat !== l && E.kind === "CONCEALED_KONG" ? [] : E.tiles })) })) };
  }
  function _(h) {
    const l = new Set(h.legal.filter((c) => c.type === "DISCARD").map((c) => c.tileId));
    if (!l.size) return [];
    const I = h.hand.map((c) => c.id), o = new Map(h.hand.filter((c) => l.has(c.id)).map((c) => [c.type, c.id]));
    return L(I, h.players[h.seat].melds, h, F(h)).filter((c) => o.has(c.type)).map((c) => l.has(c.tileId) ? c : { ...c, tileId: o.get(c.type) });
  }
  function R(h, l = "challenge") {
    const I = performance.now(), o = _(h), c = !o.length || h.legal.some((y) => y.type === "KONG" || y.type === "HU" || y.type === "REVEAL_FOUR") ? S(h, { difficulty: l }) : null, a = c?.type === "DISCARD" ? null : c;
    return { rows: o, suggestion: a ? a.choice || a.type : null, canHu: h.legal.some((y) => y.type === "HU" || y.choice === "HU"), elapsed: performance.now() - I };
  }
  var v = class {
    constructor(h, l = () => new Worker("./advice-worker.js")) {
      this.change = h, this.create = l, this.key = null, this.result = null, this.id = 0, this.busy = false;
    }
    request(h, l) {
      h !== this.key && (this.key = h, this.result = null, this.id++, this.pending = h ? { id: this.id, ...l() } : null, this.pump());
    }
    pump() {
      if (!this.pending || this.busy) return;
      const h = this.pending;
      this.pending = null;
      try {
        if (!this.worker) {
          const l = this.create();
          this.worker = l, l.onmessage = (I) => {
            this.worker === l && (this.busy = false, I.data.id === this.id && this.key && (this.result = I.data.result || { error: true }, this.change()), this.pump());
          }, l.onerror = () => {
            this.worker === l && (l.terminate(), this.worker = null, this.busy = false, this.key && (this.pending = null, this.result = { error: true }, this.change()));
          };
        }
        this.busy = true, this.worker.postMessage(h);
      } catch {
        this.worker?.terminate(), this.worker = null, this.busy = false;
        const l = h.id;
        queueMicrotask(() => {
          this.id === l && this.key && (this.result = { error: true }, this.change());
        });
      }
    }
    clear() {
      this.worker?.terminate(), this.worker = null, this.busy = false, this.key = null, this.pending = null, this.result = null, this.id++;
    }
  };
  w.exports = { MODES: k, ACTION_NAMES: N, visibleAdviceView: B, rank: _, evaluateAdvice: R, AdviceWorker: v };
} });
var Z0 = $({ "../web/src/teaching.js"(x, w) {
  var { TILES: m, tile: L, countsOf: F, isSequence: S } = o0(), { evaluateHand: k } = A0(), { routeShanten: N, visibleCounts: B } = M0(), { table: _, send: R, createScenario: v } = P0(), { visibleAdviceView: h, evaluateAdvice: l } = Q0(), I = O0(), o = [{ id: "normal", title: "\u666E\u901A\u724C\u578B", types: [0, 1, 2, 4, 5, 9, 10, 11, 18, 19, 21, 27, 27, 29], bao: 33 }, { id: "ready", title: "\u5F03\u724C\u540E\u53EF\u542C", types: [0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 20, 27, 30], bao: 33 }, { id: "bao", title: "\u6301\u6709\u5B9D\u724C", types: [0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 19, 27, 33], bao: 33 }], c = [[5, 6, 7], [5, 6, 8], [6, 7, 8], [0, 10, 20], [27, 28, 29], [27, 27, 27]];
  function a(d) {
    const E = o[d];
    if (!E) return null;
    const u = _([E.types, [], [], []], 0, E.bao), s = h(u);
    return { ...E, view: s, ...l(s) };
  }
  function y(d) {
    const E = /* @__PURE__ */ new Set();
    return d.map((u) => {
      const s = m.find((t) => t.type === u && !E.has(t.id));
      if (!s) throw Error("\u8D85\u8FC7\u56DB\u5F20\u540C\u724C");
      return E.add(s.id), s.id;
    });
  }
  function P(d) {
    const E = [0, 1, 2, 3, 4, d === 2 ? 33 : d === 1 ? 7 : 5, 9, 10, 11, 18, 19, 20, 27, 27], u = y(E);
    return { types: E, result: k({ hand: u, melds: [], baoType: 33 })[0] || null };
  }
  function T() {
    const d = v("chow"), E = I.legalActions(d, 0).filter((f) => f.choice === "CHOW");
    let u = R(d, "RESPOND", 0, E[0]);
    const s = u.players[0].melds.length, t = I.legalActions(u, 2).find((f) => f.choice === "PASS");
    return t && (u = R(u, "RESPOND", 2, t)), { types: E[0].tileIds.concat(E[0].targetId).map((f) => L(f).type), interim: s, final: u.players[0].melds.some((f) => f.kind === "CHOW") };
  }
  function p({ view: d, rows: E }) {
    const u = E.find((b) => b.shanten === 0);
    if (!u) return null;
    const s = d.hand.map((b) => b.id).filter((b) => b !== u.tileId), t = d.players[d.seat].melds, f = B(d), G = new Set(s.concat(t.flatMap((b) => b.tiles))), C = [];
    for (let b = 0; b < 34; b++) {
      const W = Math.max(0, 4 - f[b]), j = m.find((K) => K.type === b && !G.has(K.id));
      W && j && k({ hand: s.concat(j.id), melds: t, baoType: d.baoType }).length && C.push({ type: b, available: W });
    }
    return { row: u, kinds: C, total: C.reduce((b, W) => b + W.available, 0) };
  }
  function g(d) {
    const E = d.view.hand.map((s) => s.id).filter((s) => s !== d.rows[0].tileId), u = F(E);
    return [N(u, [], d.bao).best, N(u, [], null).best];
  }
  var U = (d, E) => -100 * d + 0.7 * E;
  w.exports = { EXAMPLES: o, SEQUENCES: c, isSequence: S, teachingExample: a, huExample: P, responseExample: T, effectiveExample: p, baoEstimate: g, baseScore: U };
} });
var $0 = $({ "src/adapters/legacy-entry.cjs"(x, w) {
  var m = p0(), { LocalSession: L, SYSTEM: F } = q0(), { buildView: S } = V0(), { publicFeedback: k } = J0(), { visibleAdviceView: N, rank: B } = X0(), { table: _, send: R, createScenario: v } = P0(), { huExample: h, teachingExample: l } = Z0(), { evaluateHand: I, validateMelds: o } = D0(), { TILES: c, tile: a, countsOf: y, nextBao: P, face: T } = s0(), { decisionDelay: p } = g0(), { chooseAction: g, routeShanten: U, visibleCounts: d } = C0(), { RULES: E, LEGACY_RULES: u } = l0(), { waitingTiles: s } = T0();
  w.exports = { game: m, LocalSession: L, buildView: S, publicFeedback: k, visibleAdviceView: N, rank: B, table: _, send: R, createScenario: v, huExample: h, teachingExample: l, evaluateHand: I, TILES: c, tile: a, RULES: E, SYSTEM: F, LEGACY_RULES: u, waitingTiles: s, validateMelds: o, countsOf: y, nextBao: P, chooseAction: g, routeShanten: U, visibleCounts: d, decisionDelay: p, face: T };
} });
var e1 = $0();
var d0 = recoveredModel;
const n1 = Object.freeze([{ value: "rules", label: "\u89C4\u5219", description: "\u6309\u5411\u542C\u6570\u4E0E\u6709\u6548\u8FDB\u5F20\u8BC4\u4F30\u53D6\u820D\u3002", detail: "\u89C4\u5219\u8BC4\u4F30" }, { value: "mcts", label: "MCTS \u641C\u7D22\u6811", description: "\u62BD\u6837\u53EF\u80FD\u7684\u6478\u724C\u5E76\u641C\u7D22\u540E\u7EED\u6478\u6253\u3002", detail: "\u8499\u7279\u5361\u6D1B\u6811\u641C\u7D22" }, { value: "neural", label: "\u795E\u7ECF\u7F51\u7EDC", description: "\u5DF2\u8BAD\u7EC3\u7684\u672C\u5730\u8F7B\u91CF\u7F51\u7EDC\u8BC4\u4F30\u724C\u5F62\u3002", detail: "\u672C\u5730\u6A21\u578B\u63A8\u7406" }, { value: "hybrid", label: "\u4E09\u8005\u7ED3\u5408", description: "\u89C4\u5219\u4E0E\u7F51\u7EDC\u5171\u540C\u5F15\u5BFC\u6811\u641C\u7D22\u3002", detail: "\u89C4\u5219 + MCTS + \u795E\u7ECF\u7F51\u7EDC" }]);
const r1 = (x) => n1.some((w) => w.value === x);
const t1 = (x) => Math.max(0, Math.min(1, x));
function u1(x) {
  return { ...x, players: x.players.map((w) => w.seat === x.seat ? w : { ...w, melds: w.melds.map((m) => m.kind === "CONCEALED_KONG" ? { ...m, tiles: [], claimedId: null } : m) }) };
}
function _0(x, w) {
  let m = 2166136261;
  for (const L of [w, x.roundId, x.revision, x.seat, x.hand.map((F) => F.id).sort()].join("/")) m = Math.imul(m ^ L.charCodeAt(0), 16777619);
  return () => {
    m = m + 1831565813 >>> 0;
    let L = Math.imul(m ^ m >>> 15, m | 1);
    return L ^= L + Math.imul(L ^ L >>> 7, L | 61), ((L ^ L >>> 14) >>> 0) / 4294967296;
  };
}
function s1(x, w) {
  return { hand: x.countsOf(w.hand.map((m) => m.id)), melds: w.players[w.seat].melds.map((m) => ({ id: m.id, kind: m.kind, types: m.tiles.map((L) => x.tile(L).type) })), unseen: x.visibleCounts(w).map((m) => Math.max(0, 4 - m)), bao: w.baoType, rules: w.rules || x.RULES, wall: w.wallRemaining, stage: "discard", drawCost: 4, drawn: 0 };
}
const S0 = (x) => ({ ...x, hand: x.hand.slice(), unseen: x.unseen.slice(), melds: x.melds.map((w) => ({ ...w, types: w.types.slice() })) });
const v0 = (x) => x.hand.flatMap((w, m) => w ? [m] : []);
function E0(x, w) {
  const m = S0(x);
  return m.hand[w]--, m.stage = "draw", m.drawCost = 4, m;
}
function x0(x, w, m, L) {
  const F = S0(m), S = L.choice || L.type;
  if (S === "DISCARD") return E0(F, x.tile(L.tileId).type);
  if (S === "PASS") return F.stage = "draw", F.drawCost = (w.seat - w.response.fromSeat + 4) % 4, F;
  for (const k of L.tileIds) F.hand[x.tile(k).type]--;
  if (L.kind === "ADDED_KONG") {
    const k = F.melds.find((N) => N.id === L.meldId);
    k.kind = L.kind, k.types.push(x.tile(L.tileIds[0]).type);
  } else F.melds.push({ kind: S === "KONG" ? L.kind || "EXPOSED_KONG" : S, types: [...L.tileIds, ...L.targetId ? [L.targetId] : []].map((k) => x.tile(k).type) });
  return F.stage = S === "KONG" ? "supplement" : "discard", F.drawCost = S === "KONG" ? 1 : 4, F;
}
function G0(x, w) {
  if (x.wall < x.drawCost) return null;
  const m = x.unseen.reduce((k, N) => k + N, 0);
  if (!m) return null;
  let L = w() * m, F = 0;
  for (; F < 34 && (L -= x.unseen[F], !(L < 0)); F++) ;
  const S = S0(x);
  return S.hand[F]++, S.unseen[F]--, S.wall -= S.drawCost, S.drawn++, S.stage = "discard", S.drawCost = 4, { type: F, state: S };
}
function b0(x, w) {
  if (w.hand.reduce((k, N) => k + N, 0) !== 14 - 3 * w.melds.length) return false;
  const m = Array(34).fill(0), L = (k) => "t" + String(k).padStart(2, "0") + "-" + m[k]++, F = w.melds.map((k) => ({ kind: k.kind, tiles: k.types.map(L) })), S = w.hand.flatMap((k, N) => Array.from({ length: k }, () => L(N)));
  return x.evaluateHand({ hand: S, melds: F, baoType: w.bao, rules: w.rules }).length > 0;
}
function i1(x) {
  const { hand: w, unseen: m, bao: L, melds: F } = x, S = [];
  for (let N = 0; N < 34; N++) S.push(w[N] / 4, m[N] / 4);
  for (let N = 0; N < 34; N++) S.push(N === L ? 1 : 0);
  const k = w.reduce((N, B) => N + B, 0);
  S.push(F.length / 4, k / 14, L === null ? 0 : w[L] / 4, k % 3 / 2), S.push(w.reduce((N, B) => N + Math.floor(B / 2), 0) / 7, w.filter((N) => N >= 3).length / 4, w.filter((N) => N === 1).length / 14, w.filter((N) => N === 4).length / 3);
  for (let N = 0; N < 3; N++) for (let B = 0; B < 9; B++) {
    const _ = N * 9 + B;
    let R = 0;
    for (const v of [-2, -1, 1, 2]) B + v >= 0 && B + v < 9 && (R += w[_ + v] * (Math.abs(v) === 1 ? 1 : 0.5));
    S.push(w[_] * R / 32);
  }
  for (let N = 0; N < 3; N++) for (let B = 0; B < 7; B++) {
    const _ = N * 9 + B;
    S.push(Math.min(w[_], w[_ + 1], w[_ + 2]) / 4);
  }
  for (let N = 0; N < 4; N++) S.push(w.slice(N * 9, N === 3 ? 34 : N * 9 + 9).reduce((B, _) => B + _, 0) / 14);
  return S;
}
function l1(x, w = d0, m = false) {
  const L = [x];
  for (let F = 0; F < w.layers.length; F++) {
    const S = w.layers[F], k = L.at(-1), N = new Float64Array(S.outputSize);
    for (let B = 0; B < N.length; B++) {
      let _ = S.biases[B];
      for (let R = 0; R < S.inputSize; R++) _ += S.weights[B * S.inputSize + R] * k[R];
      N[B] = F === w.layers.length - 1 ? 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, _)))) : Math.tanh(_);
    }
    L.push(N);
  }
  return m ? L : L.at(-1)[0];
}
function k0(x, w) {
  return x.stage === "discard" ? Math.max(...v0(x).map((m) => w(E0(x, m)))) : w(x);
}
function W0(x, w, m) {
  if (w.stage !== "supplement") return k0(w, m);
  const L = w.unseen.reduce((S, k) => S + k, 0);
  if (!L) return m(w);
  let F = 0;
  for (let S = 0; S < 34; S++) if (w.unseen[S]) {
    const k = S0(w);
    k.hand[S]++, k.unseen[S]--, k.stage = "discard", F += w.unseen[S] / L * (b0(x, k) ? 1 : k0(k, m));
  }
  return F;
}
function j0(x, w) {
  let m, L = 1 / 0;
  for (const F of v0(x)) {
    let S = (x.hand[F] - 1) * 2.8;
    if (F < 27) for (const k of [-2, -1, 1, 2]) F + k >= 0 && F + k < 27 && Math.floor(F / 9) === Math.floor((F + k) / 9) && (S += x.hand[F + k] * (Math.abs(k) === 1 ? 1 : 0.55));
    F === x.bao && (S += 8), S += w() * 1.8, S < L && (L = S, m = F);
  }
  return m;
}
const I0 = (x) => JSON.stringify([x.type, x.choice, x.kind, x.tileId, x.tileIds, x.meldId, x.targetId]);
function U0(x, w, m) {
  if (x.sort((S, k) => k.value - S.value), !m) return x[0];
  const L = x.filter((S) => S.value >= x[0].value - 0.025).slice(0, 3), F = w();
  return L[Math.min(L.length - 1, F < 0.72 ? 0 : F < 0.93 ? 1 : 2)];
}
function H0(x, w, m, L, F, S, k, N) {
  const B = _0(w, F.algorithm), _ = !!N, R = F.iterations ?? (F.difficulty === "challenge" ? 224 : 128), v = F.horizon ?? (F.difficulty === "challenge" ? 5 : 3), h = F.budgetMs ?? (F.difficulty === "challenge" ? 160 : 100), l = performance.now() + h;
  if (!Number.isInteger(R) || R < L.length || R > 4096 || !Number.isInteger(v) || v < 1 || v > 10 || !(h > 0)) throw Error("\u641C\u7D22\u9884\u7B97\u65E0\u6548");
  const I = (p, g = 1, U = null) => ({ state: p, prior: g, action: U, visits: 0, total: 0, children: null, outcomes: /* @__PURE__ */ new Map() }), o = L.map((p) => x0(x, w, m, p)), c = N ? N(o, L) : L.map(() => 1 / L.length), a = { visits: 0, children: o.map((p, g) => I(p, c[g], L[g])) };
  S.nodes = 1 + a.children.length;
  function y(p, g) {
    const U = p.filter((u) => !u.visits);
    if (U.length) return _ ? U.reduce((u, s) => s.prior > u.prior ? s : u) : U[Math.floor(B() * U.length)];
    let d, E = -1 / 0;
    for (const u of p) {
      const s = u.total / u.visits + (_ ? 1.35 * u.prior * Math.sqrt(g + 1) / (u.visits + 1) : 0.62 * Math.sqrt(Math.log(g + 1) / u.visits));
      s > E && (d = u, E = s);
    }
    return d;
  }
  function P(p) {
    let g = p;
    for (; g.drawn < v; ) {
      g.stage === "discard" && (g = E0(g, j0(g, B)));
      const U = G0(g, B);
      if (!U) break;
      if (g = U.state, S.simulatedDraws++, S.maxDepth = Math.max(S.maxDepth, g.drawn), b0(x, g)) return S.simulatedWins++, 0.99 ** g.drawn;
    }
    return g.stage === "discard" && (g = E0(g, j0(g, B))), k(g) * 0.94;
  }
  for (let p = 0; p < R; p++) {
    if (p >= Math.max(L.length, 16) && p % 8 === 0 && performance.now() >= l) {
      S.budgetStopped = true;
      break;
    }
    const g = y(a.children, a.visits), U = [a, g];
    let d = g, E;
    for (let u = 0; u < 24; u++) {
      if (d.state.drawn >= v) {
        E = P(d.state);
        break;
      }
      if (d.state.stage !== "discard") {
        const s = G0(d.state, B);
        if (!s) {
          E = k(d.state) * 0.9;
          break;
        }
        if (S.simulatedDraws++, S.maxDepth = Math.max(S.maxDepth, s.state.drawn), b0(x, s.state)) {
          S.simulatedWins++, E = 0.99 ** s.state.drawn;
          break;
        }
        let t = d.outcomes.get(s.type);
        if (!t) {
          t = I(s.state), d.outcomes.set(s.type, t), S.nodes++, U.push(t), E = P(t.state);
          break;
        }
        d = t, U.push(d);
      } else {
        if (!d.children) {
          const f = v0(d.state).map((C) => E0(d.state, C)), G = N ? N(f, null) : f.map(() => 1 / f.length);
          d.children = f.map((C, b) => I(C, G[b])), _ && d.children.sort((C, b) => b.prior - C.prior), S.nodes += f.length;
        }
        const s = Math.min(d.children.length, 2 + Math.floor(Math.sqrt(d.visits))), t = y(d.children.slice(0, s), d.visits);
        if (U.push(t), !t.visits) {
          E = P(t.state);
          break;
        }
        d = t;
      }
    }
    E === void 0 && (E = P(d.state));
    for (const u of U) u.visits++, u.total += E;
    S.iterations++;
  }
  const T = a.children.map((p) => ({ action: p.action, visits: p.visits, value: p.visits ? p.total / p.visits : 0 })).sort((p, g) => g.visits - p.visits || g.value - p.value);
  return S.candidates = T.map(({ action: p, ...g }) => ({ type: p.choice || p.type, tileId: p.tileId, ...g })), F.difficulty === "casual" ? U0(T.filter((p) => p.visits >= T[0].visits * 0.5), B, true).action : T[0].action;
}
function o1(x, w, m = {}) {
  const L = m.algorithm ?? "rules";
  if (!r1(L)) throw Error("\u672A\u77E5\u7535\u8111\u7B97\u6CD5\uFF1A" + L);
  const F = u1(w), S = { algorithm: L, ruleEvaluations: 0, networkEvaluations: 0, iterations: 0, nodes: 0, maxDepth: 0, simulatedDraws: 0, simulatedWins: 0, forced: false };
  if (F.paused || !F.legal.length) return { action: null, diagnostics: S };
  const k = F.legal.find((c) => c.type === "HU" || c.choice === "HU") || F.legal.find((c) => c.type === "REVEAL_FOUR");
  if (k) return S.forced = true, { action: k, diagnostics: S };
  const N = /* @__PURE__ */ new Set(), B = F.legal.filter((c) => {
    const a = [c.type, c.choice, c.kind, c.meldId, c.tileId ? x.tile(c.tileId).type : "", (c.tileIds || []).map((y) => x.tile(y).type).sort().join(",")].join("/");
    return N.has(a) ? false : (N.add(a), true);
  });
  if (B.length === 1) return S.forced = true, { action: B[0], diagnostics: S };
  const _ = s1(x, F), R = _0(F, L), v = /* @__PURE__ */ new Map(), h = (c) => (S.ruleEvaluations++, t1((7 - Math.max(0, x.routeShanten(c.hand, c.melds, c.bao, c.rules?.dragonSequence === true,c.rules?.windSequence === true).best)) / 8)), l = (c) => {
    const a = [c.hand.join(""), c.unseen.join(""), c.bao, c.melds.map((P) => P.kind + ":" + P.types.join(".")).join("/")].join("|");
    if (v.has(a)) return v.get(a);
    S.networkEvaluations++;
    const y = l1(i1(c));
    return v.set(a, y), y;
  };
  let I;
  if (L === "rules" && (S.ruleEvaluations++, I = x.chooseAction(F, m)), L === "neural") {
    S.model = d0.id;
    const c = B.map((a) => ({ action: a, value: W0(x, x0(x, F, _, a), l) }));
    I = U0(c, R, m.difficulty === "casual").action;
  }
  if (L === "mcts" && (I = H0(x, F, _, B, m, S, h, null)), L === "hybrid") {
    S.model = d0.id;
    const c = x.chooseAction(F, { difficulty: "challenge" });
    S.ruleEvaluations++, I = H0(x, F, _, B, m, S, (y) => 0.45 * h(y) + 0.55 * l(y), (y, P) => {
      const T = y.map((d, E) => 0.45 * k0(d, h) + 0.55 * W0(x, d, l) + (P && I0(P[E]) === I0(c) ? 0.08 : 0)), p = Math.max(...T), g = T.map((d) => Math.exp((d - p) * 10)), U = g.reduce((d, E) => d + E, 0);
      return g.map((d) => d / U);
    });
  }
  const o = F.legal.find((c) => I0(c) === I0(I));
  if (!o) throw Error("\u7535\u8111\u7B97\u6CD5\u8FD4\u56DE\u975E\u6CD5\u884C\u52A8");
  return { action: o, diagnostics: S };
}
d0.id, d0.training, d0.layers.map((x) => [x.inputSize, x.outputSize]);
const modelInfo = { id: recoveredModel.id, featureVersion: recoveredModel.featureVersion, training: recoveredModel.training, layers: recoveredModel.layers.map((x) => [x.inputSize, x.outputSize]) };
export {
  o1 as decideAction,
  modelInfo
};
