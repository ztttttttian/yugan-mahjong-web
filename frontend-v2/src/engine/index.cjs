// Restored from the verified production rules kernel. Source SHA256: 50964e457912b7f0cfb6d4a94bfc7742e5574f02f305905ecc8769e5ba41617b
"use strict";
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
  var { RULES: m } = m0();
  const DRAGON_RULES = Object.freeze({ ...m, dragonSequence: true, dragonChow: true });
  const L = Object.freeze({ ...DRAGON_RULES, windSequence: true, windChow: true });
  function F(S) {
    if (!S || typeof S !== "object") throw Error("规则配置无效");
    const k = S.windSequence !== undefined || S.windChow !== undefined ? L :
      S.dragonSequence === undefined && S.dragonChow === undefined ? m : DRAGON_RULES;
    for (const N of Object.keys(k)) if (JSON.stringify(S[N]) !== JSON.stringify(k[N])) throw Error("不支持的规则：" + N);
    for (const N of ["dragonSequence", "dragonChow", "windSequence", "windChow"])
      if (S[N] !== k[N]) throw Error("字牌规则无效：" + N);
    return S;
  }
  w.exports = { RULES: L, LEGACY_RULES: m, DRAGON_RULES, validateRules: F };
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
  const WIND_SEQUENCES = Object.freeze([[27,28,29],[27,28,30],[27,29,30],[28,29,30]].map(Object.freeze));
  function I(o, c = m) {
    const a = o.slice().sort((y, P) => y - P);
    if (a.length === 3 && c.windChow === true && WIND_SEQUENCES.some(group => group.every((type, i) => type === a[i]))) return true;
    return a.length === 3 && c.dragonChow === true && a.join(",") === "31,32,33" ? true : a.length === 3 && a[0] < 27 && Math.floor(a[0] / 9) === Math.floor(a[2] / 9) && a[1] === a[0] + 1 && a[2] === a[1] + 1;
  }
  w.exports = { TILES: k, tile: B, name: _, face: R, nextBao: v, countsOf: h, sortIds: l, isSequence: I, WIND_SEQUENCES };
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
  var { tile: m, countsOf: L, isSequence: F, WIND_SEQUENCES: windSets } = s0(), { RULES: S } = l0(), k = /* @__PURE__ */ new Map(), N = 2400;
  function B(a, y) {
    return k.size >= N && k.clear(), k.set(a, y), y;
  }
  function _(a, y, P, T, p, g, U, winds = false) {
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
    if (!T && winds && E >= 27 && E <= 30) for (const types of windSets)
      if (types.includes(E)) u.push({kind: "sequence", types});
    for (const s of u) {
      const t = a.slice();
      let f = 0;
      if (s.types.forEach((C) => {
        t[C] > 0 ? t[C]-- : f++;
      }), f > y) continue;
      const G = _(t, y - f, P - 1, T, p, g, U, winds);
      if (G) {
        const C = [s].concat(G);
        return U.set(d, C), C;
      }
    }
    return U.set(d, null), null;
  }
  function R(a, y, P, T, p, g, winds = false) {
    const U = ["standard", T, p, y, g, winds, a.join(","), P.map((t) => t.kind + ":" + t.tiles.map((f) => m(f).type).join(".")).join("|")].join("/");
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
      const C = _(G, E - (2 - f), u, T === "triplets", y, g, /* @__PURE__ */ new Map(), winds);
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
      let u = R(U, p, T, E, false, y.dragonSequence === true, y.windSequence === true);
      if (!u && p !== null && U[p] && (u = R(U, p, T, E, true, y.dragonSequence === true, y.windSequence === true)), !u) continue;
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
  var { RULES: m, LEGACY_RULES: L, DRAGON_RULES: dragonRules, validateRules: F } = l0(), { TILES: S, tile: k, countsOf: N, name: B, isSequence: _ } = s0(), { freshSeed: R, seedValue: v, randomFromState: h, rollDice: l } = c0(), { targetSeat: I, buildWall: o, deal: c } = L0(), { evaluateHand: a } = D0(), { flyCount: y, scoreWins: P } = h0(), { isLegalChow: T, chowOptions: p } = z0(), g = Object.freeze({ DEALER_ROLL: "DEALER_ROLL", OPEN_ROLL: "OPEN_ROLL", DEAL: "DEAL", INITIAL: "INITIAL", DRAW: "DRAW", DISCARD: "DISCARD", RESPONSE: "RESPONSE", SUPPLEMENT: "SUPPLEMENT", SETTLED: "SETTLED", DRAWN: "DRAWN" }), U = 0;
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
    r.choice === "CHOW" && E(T(A.hand, i.fromSeat, r.seat, i.tileId, r.tileIds, e.rules), "吃牌须用两张真实手牌与上家弃牌组成同色数字顺子、中发白或三种不同风牌"), j(A, r.tileIds);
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
      E(i === null && !e.rules.dragonChow, "\u5F53\u524D\u724C\u5C40\u65E0\u9700\u5347\u7EA7\u4E09\u5143\u724C\u89C4\u5219"), e.initialRules || (e.initialRules = d(e.rules)), e.rules = d(dragonRules);
      return;
    }
    if (r.type === "ADOPT_WIND_RULES") {
      E(i === null && e.rules.dragonChow === true && !e.rules.windChow, "当前牌局无需升级风牌规则");
      e.initialRules || (e.initialRules = d(e.rules)); e.rules = d(m);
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
      E(e.phase === g.RESPONSE && M && r.eventId === M.eventId && r.targetId === M.tileId, "\u54CD\u5E94\u4E8B\u4EF6\u5DF2\u8FC7\u671F\u6216\u76EE\u6807\u5F03\u724C\u4E0D\u5339\u914D"), r.choice === "CHOW" && E(T(e.players[i].hand, M.fromSeat, i, M.tileId, r.tileIds, e.rules), "吃牌须用两张真实手牌与上家弃牌组成同色数字顺子、中发白或三种不同风牌");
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
    let state = e;
    for (const [flag, type] of [["dragonChow", "ADOPT_DRAGON_RULES"], ["windChow", "ADOPT_WIND_RULES"]]) {
      if (state.rules[flag]) continue;
      const next = i0(state, y0(state, type, null)); E(next.ok, next.error); state = next.state;
    }
    return state;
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
  var { tile: m, TILES: L, countsOf: F, WIND_SEQUENCES: windSets } = s0(), { evaluateHand: S, SUIT_SETS: k } = D0(), { flyReward: N } = h0(), { seedValue: B, randomFromState: _ } = c0(), { SPEEDS: R } = g0(), { RULES: v } = l0(), h = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  function I(s, t, f, G) {
    return s.size >= G && s.clear(), s.set(t, f), f;
  }
  function o(s, t, f, winds = false) {
    const G = (t ? "s" : f ? "d" : "h") + ":" + winds + ":" + s.join("");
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
      o(X, t, f, winds).forEach(([J, Y, Q]) => {
        if (J += K, Y += z, Q += q, J > 4 || Y > 4 || Q > 1) return;
        const e0 = J + ":" + Q;
        (!b.has(e0) || b.get(e0)[1] < Y) && b.set(e0, [J, Y, Q]);
      });
    }
    if (W([C], 0, 0, 0), s[C] >= 3 && W([C, C, C], 1, 0, 0), s[C] >= 2 && (W([C, C], 0, 1, 0), W([C, C], 0, 0, 1)), t) {
      C <= 6 && s[C + 1] && s[C + 2] && W([C, C + 1, C + 2], 1, 0, 0);
      for (const j of [1, 2]) C + j <= 8 && s[C + j] && W([C, C + j], 0, 1, 0);
    }
    if (!t && winds && C < 4) {
      for (const group of windSets) { const indices = group.map(type => type - 27); if (indices.includes(C)) W(indices, 1, 0, 0); }
      for (let j = C + 1; j < 4; j++) W([C, j], 0, 1, 0);
    }
    if (!t && f && C >= 4) {
      W([4, 5, 6], 1, 0, 0);
      for (let j = C + 1; j <= 6; j++) W([C, j], 0, 1, 0);
    }
    return I(h, G, Array.from(b.values()), 18e3);
  }
  function c(s, t, f = true, winds = true) {
    let G = [[0, 0, 0]];
    for (let C = 0; C < 4; C++) {
      const b = o(s.slice(C * 9, C === 3 ? 34 : C * 9 + 9), C < 3, C === 3 && f, C === 3 && winds), W = /* @__PURE__ */ new Map();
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
  function P(s, t, f, G = true, winds = true) {
    const C = s.join("") + "/" + f + "/" + G + "/" + winds + "/" + t.map((q) => q.kind).sort().join(",");
    if (l.has(C)) return l.get(C);
    const b = s.slice(), W = f === null ? 0 : s[f];
    f !== null && (b[f] = 0);
    const j = Math.min(c(s, t.length, G, winds), c(b, t.length, G, winds) - W), K = t.some((q) => q.kind === "CHOW") ? 1 / 0 : Math.min(a(s, t.length, 0), a(b, t.length, W)), z = t.length ? 1 / 0 : Math.min(y(s, 0), y(b, W));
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
    const C = F(s), b = P(C, t, f.baoType, (f.rules || v).dragonSequence === true, (f.rules || v).windSequence === true);
    let W = Math.max(0, b.best), j = 0;
    for (let K = 0; K < 34; K++) {
      const z = Math.max(0, 4 - G[K]);
      z && (W === 0 ? p(s, t, f.baoType, K, f.rules || v) && (j += z) : (C[K]++, P(C, t, f.baoType, (f.rules || v).dragonSequence === true, (f.rules || v).windSequence === true).best < W && (j += z), C[K]--));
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
    const c = JSON.stringify([v.slice().sort(), h.map((y) => [y.kind, y.tiles.slice().sort()]), R.baoType, l.dragonChow, l.dragonSequence, l.windChow, l.windSequence]);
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
  w.exports = { game: m, LocalSession: L, buildView: S, publicFeedback: k, visibleAdviceView: N, rank: B, table: _, send: R, createScenario: v, huExample: h, teachingExample: l, evaluateHand: I, TILES: c, tile: a, RULES: E, SYSTEM: F, LEGACY_RULES: u, waitingTiles: s, validateMelds: o, countsOf: y, nextBao: P, chooseAction: g, routeShanten: U, visibleCounts: d, decisionDelay: p, face: T, DRAGON_RULES: l0().DRAGON_RULES, WIND_SEQUENCES: s0().WIND_SEQUENCES, isSequence: s0().isSequence };
} });
var e1 = $0();
var d0 = { featureVersion: 1, layers: [{ inputSize: 162, outputSize: 32, weights: [-0.1567377, 0.0579792, -0.373588, 0.2428794, -0.0676817, -0.0643952, 0.0407055, -0.3813015, 0.3096703, -0.1727412, -0.1492186, 0.0556369, -0.1048318, 0.1962777, -0.4011888, -0.1844207, -0.0769176, 48878e-7, 0.0393835, 0.0149988, 0.0569311, 0.2797992, 0.2931293, 0.1283083, 0.1797049, 0.0472488, -0.1606959, 0.1307776, -0.032209, -0.1483961, -0.3082253, -0.1323291, 0.0365925, -0.0129118, -0.606715, 0.1092525, 0.1911479, -0.1430206, -0.2575133, 57106e-7, -0.5748901, 0.0917832, -0.105298, -0.1365263, -0.1591895, 0.0822264, -0.2988073, 0.0655764, 0.2106571, -0.1499236, -0.3546455, 0.2178449, -0.3933272, 0.2557098, 0.7439068, 0.0140577, 0.3930293, -0.110314, 0.3955464, -0.1098399, 0.3440544, -0.0425954, -0.7439254, 0.0823516, -0.7701881, 0.1344153, -0.0902414, 0.1871749, 0.2380828, 0.1300151, -0.2951753, -0.0992997, 0.2269696, -0.1569159, -0.6386602, 0.2184383, -0.4784373, -0.4111687, -0.4233354, 0.0717511, -0.050359, 0.0130638, 0.3076974, -0.3089911, -0.3764162, -0.1115097, -0.0535716, -0.2619388, 0.0332162, -0.1463302, -0.7618835, 0.5223507, -0.0826011, 0.5047381, 0.1499452, -0.5045348, 1.073997, 0.4482338, -76067e-7, 0.4057676, -0.1328251, 0.7089341, -41836e-7, -0.1480291, -0.309101, -0.1706392, 0.4201641, 0.3329218, -0.2981143, 0.5517237, -0.6813322, -0.7880503, -0.4406768, -0.6437374, 0.6144766, 0.61259, 0.1510986, -0.4000048, -1.0670507, -0.9928745, 0.6581306, 0.7964188, -0.446588, 0.5399045, 0.5990809, 0.4614773, 0.3639898, 0.0563073, 0.3166404, -0.3087215, -0.6012241, -0.3895583, -0.3696008, -0.4531829, 0.1013634, -0.042035, 70364e-7, -0.3097868, 0.5895514, -0.3026036, -0.5112201, 0.0826087, -0.3282195, -0.5716127, 0.7999084, 5384e-6, 0.5144956, 0.171064, 0.5023964, 0.1727325, 0.949553, -0.2061112, -0.8847003, -1.2519439, -0.4207362, -0.0572413, -0.1276413, -0.4130039, 0.0857299, -0.0441605, -0.377651, 0.04622, -0.0543762, -0.131214, -0.1668973, 0.1370377, 0.0396978, -0.0710984, -0.1621918, 0.1756296, -0.1289455, 0.1255691, -0.194739, 0.1213807, -0.0457354, -0.0624361, -0.1724583, -0.0733539, -0.099629, -0.1325445, 0.1231284, -0.160436, 0.1464176, 0.0684957, -0.0466846, 0.0326043, 0.0126458, -0.030922, -0.3674764, 0.1372847, -10224e-7, 0.089985, -0.070016, 0.0603734, -0.1802518, -0.0379624, -0.09427, 0.0981199, 0.0139997, -0.0987664, -8303e-6, 0.0800801, -0.1264564, 0.0717518, 0.0730795, -0.1294973, -0.0890516, -0.1401661, -0.1486651, 0.128333, -0.2177468, 0.0312725, -0.1528285, -0.0494899, -0.3092012, 0.0980851, 0.1069637, -0.0316582, 0.0245978, -0.1864653, -0.1997723, 0.1611391, -0.1077656, 0.1508405, 0.1568933, -0.2725317, 0.3860413, 0.1851625, 0.0615862, -0.0349805, -0.1818397, 0.0735746, -0.2475819, -0.2127245, 0.2079084, -0.0176811, 0.0736776, -0.2743388, 0.2015024, 0.4319806, 54999e-7, -0.0651469, -15434e-7, -0.1524483, -0.1577741, -0.1559984, -0.2739326, 0.1301118, 0.0940046, -0.0661753, -0.1900602, 0.1500101, 0.2268999, -0.1341216, 0.2217052, 0.2966306, 0.0640538, 0.1421901, 0.0785718, 0.352002, 0.1056562, -0.0352623, 0.0471719, 0.0516882, 0.6165903, 0.0236156, 0.4374433, -0.1819701, -0.1539832, 0.3399232, -0.0220922, -0.1773027, -0.2068769, 0.3355287, -0.1794016, 0.1130475, 0.1799838, -0.2288319, -0.4978332, -0.3443407, 0.1601121, -0.1864524, 0.0310756, -0.1405429, 0.2249823, -31849e-7, 0.2010399, -0.42165, -0.2388911, -0.2161261, -0.0233715, 0.114066, 0.1463868, 0.1757113, -0.0330475, 0.0446836, -77997e-7, -0.4455048, -0.1875215, 0.4911155, 0.1446513, 0.1023543, 0.4457328, 0.8523054, 0.3584948, 0.2998258, -0.0415608, 0.6533473, 0.1185089, 0.2481231, 0.3331766, 0.4984572, 0.298192, 0.4980234, 0.6452685, 0.8893549, 0.1764624, 0.3514888, 35748e-7, 0.6996662, -86067e-7, -0.1457663, -0.2507705, -0.0513792, 0.3568243, 0.1462882, -0.3688635, 25155e-7, -1.0323614, -0.2355689, 0.2926173, -0.156242, -0.3545004, -0.0368673, -0.5071308, -0.1022378, 0.3443261, -0.02529, -0.8371778, 0.146574, -0.4726706, 0.1142268, 0.635625, -0.0135334, -0.5987172, -0.0171158, -0.8089588, 0.1337205, 0.2639911, -0.1096678, -1.0039624, -0.1988956, -0.7526487, -36582e-7, 0.2981005, -0.088687, -0.4779053, 0.0656946, -0.4382686, 0.0796725, 0.4007235, -0.3143102, -0.1605651, -0.026195, -0.7147848, -0.0681446, 0.1352556, -99087e-7, -0.5557449, 0.015427, -0.3057963, -0.1612979, 0.1075079, 0.1093735, -0.0596781, -0.0984271, 0.0778828, -0.1723554, 0.2879023, 0.0205457, 0.4846017, -0.2056884, 0.3399904, -0.1960316, 0.1725541, 0.0519855, 0.1346675, -0.0169877, 0.2527985, 0.1186446, 0.0813655, -0.0544004, -0.4821787, 0.1944774, 0.217358, 0.3137452, -0.1567907, 0.1536513, -0.5189034, -0.6216672, -0.2397923, -0.1427101, -0.293365, -0.2989757, -0.3129788, 0.0457029, -0.3791046, 0.0248335, 0.2469528, 0.1419324, 71569e-7, -0.0374633, -0.028519, -0.0564939, 0.0442816, 0.582848, 0.1987846, -0.2426919, 0.0971674, 0.0115368, -0.3297461, -0.1109944, -0.0449049, 0.2042477, -0.0367633, -0.1457724, -1.155171, 0.0201879, 0.3817639, -0.192436, -1.8634165, -0.5208802, 0.510511, -0.7207198, -0.7611808, -0.1228138, -1.2458352, -1.0224085, -0.4211588, -0.6970303, -2.3520298, -1.8410719, -1.0502161, -1.4545329, -0.85228, -0.5046877, -1.5401156, -1.0365978, -1.0809996, -1.9676588, -0.6440039, -1.3901626, -2.0921272, -1.6677675, -0.5342853, -2.5703924, -1.9936731, -0.7959715, -0.8808287, -1.6458985, -2.1223301, -0.8533886, -0.9511863, -0.9293168, 0.3955651, -0.8406507, -0.8256377, 0.3760703, 0.4189476, -0.1028882, 0.509429, -1.1237249, -0.336266, -0.7836348, -0.0481543, -0.2677282, -0.3510105, 0.9797633, -0.0170291, -0.3159551, -0.0981589, 0.5408147, -0.2174827, -0.1775048, -0.2859003, 0.1791401, 0.416457, -0.1588292, -0.2403303, -0.1693224, -0.2543898, 0.0165271, 0.0220203, -0.028928, -0.2830484, -0.1476959, 0.177594, 0.0918548, 0.4220758, -0.0454638, -0.3358043, -0.0161175, -0.3429989, -0.0155675, 0.2234111, -0.1668333, -0.1927218, 0.2153675, -0.1360985, -0.0675743, -0.1860288, -0.0173614, -0.0582268, -0.0189852, -0.3179251, -0.0517453, 0.5138756, -0.0244053, -0.0832814, 0.1162662, 0.1674208, 0.1846958, 0.047918, 0.0897652, 0.031956, -0.0487899, -0.3252226, -32783e-7, 0.1587943, 0.1262234, -0.2098602, 50463e-7, -0.1322249, 0.0738346, -0.2524511, -0.1333928, -0.1009966, -0.2028026, -0.0693901, -0.1408326, -0.1348755, -0.0586681, -0.4709577, 72169e-7, -0.1105618, 0.0600732, 0.7827434, -0.0466874, -0.1800544, -0.040806, 0.1410558, -0.05195, -0.4612126, 0.0426262, -0.0562385, 0.1742783, -0.485822, 0.0256588, -0.1435248, -0.1177013, 0.2713828, -0.2689716, -0.3641739, 0.1703705, 0.1728776, 0.1137857, -0.3917968, -0.1178554, -0.4922626, -0.1174314, -0.1230873, 0.0121821, 0.3083773, -0.1220817, -0.2895555, -0.0748563, 0.7094204, -0.8199016, 0.1806112, 0.1360883, 0.0976605, 0.1964811, -0.4386725, 0.1384723, -0.0537375, 0.1082608, 0.0386016, 0.1521925, 0.1440592, -0.2111838, 0.2354772, 0.0326545, -0.5135317, 0.3359987, 0.102762, -0.3459819, -0.1737282, 0.4561468, -0.2003699, 0.166045, 0.3790677, -75547e-7, -0.0768352, 0.0505863, 0.0386692, -0.3581546, -0.2957976, -83528e-7, 0.0712115, 0.3598039, 0.359296, -0.0295806, 0.0878159, 0.5611166, -0.3915802, 0.057391, 0.1797536, -0.0395511, 0.200128, 0.1221582, 0.2192187, -0.3294134, 0.1085252, 0.2274684, -0.238473, 0.4269716, 0.5436321, 0.5596745, 0.7342304, 0.3400866, 0.0874275, 0.1465034, 0.7904217, 0.1573375, 0.3878096, 0.6838832, 0.4901623, 0.770347, -0.0997322, 0.4211942, 0.4182583, 0.3868785, -0.0353887, 0.945562, -0.1529303, 0.0778335, 0.0258069, -0.0888944, -0.0926125, -0.0628112, 0.1174091, -0.2820489, 0.2084221, -0.0153977, -0.1625476, -0.139007, -0.3536196, -0.1493091, 0.1121859, -0.0147697, 0.0433337, 0.0883618, 0.0510603, 0.0801043, -0.4688425, 0.0825686, -0.059508, -0.1368312, -0.0181208, -0.1972182, -0.1752485, -0.1823961, -0.251993, -0.0927325, -0.0588089, 0.1189725, -0.3646128, 0.2039905, 0.1442762, 0.01663, 0.0475578, 0.0734802, -0.2517055, -0.211129, -0.5994037, 0.2494843, -0.0205904, 0.1366874, -0.4333855, -0.0310219, -0.0675083, -0.0870274, -0.0305841, 0.0413571, -0.1053485, 0.0245714, -0.2125706, -0.1489531, 0.0414199, -0.1612352, 0.1436027, 0.1402616, -0.8138032, 12685e-7, -0.1780726, 0.0586138, -0.2870208, 0.1618193, 0.2443614, -0.1887912, -0.5179908, 0.0105399, 0.1011612, -0.1090173, -0.1119181, -0.022622, -0.1462851, -0.2083306, -0.1114941, 0.0374035, -0.0708816, 0.0550093, 0.3235076, -0.0872914, 0.0239724, 0.1701368, 0.1920751, -0.3203976, 65136e-7, -0.1424358, 0.0476163, -0.0760264, -0.0608418, 0.3704845, 0.3448307, -0.1572904, -0.1266051, 0.0442119, -0.2150409, -0.2031422, 0.2379473, -0.1324621, 0.4809572, -0.2234927, 0.1722044, -0.0475514, 0.1989595, -0.1699576, 0.247177, -0.1500939, 0.6978549, -0.217174, 0.4133929, -0.1946679, 0.4845265, 0.4437092, -0.4556342, 0.2309476, -0.0405136, 0.8376341, 0.2025914, 0.1809854, 0.0965557, 0.1689169, 0.0440023, 0.3251733, 0.073298, -0.1485456, -0.1463525, -0.0300543, 0.2675753, 0.2320329, 0.0506661, 0.1420709, -0.0139463, 0.1611563, 0.2191178, 0.3460602, 0.0820392, 0.4800046, 0.1118836, 0.0952679, 0.1052354, -0.2290816, 0.0502663, 0.7534225, 0.6391618, 0.2089351, 0.1032871, 0.1394549, 0.953818, 0.7200021, 0.3833575, 0.6129282, 0.5348991, 0.3510241, 0.6927144, 0.4085619, 0.4624303, 0.6326251, 0.5977353, 0.5913254, 0.7791067, 0.4246461, -0.0845545, 0.4389932, -0.1418394, 0.025545, -0.1856342, -0.3831357, -0.0176033, -0.0915706, -0.2680644, 0.117198, -0.362826, 0.1419342, 0.1404875, -0.0384193, 0.247804, -0.0699541, -0.1861907, 0.220085, 0.3025074, 0.0793928, -0.1143192, -0.048277, 0.1098842, 0.142521, 0.0961946, 0.0671217, -0.247326, 0.0797992, -0.4112036, 0.1363114, 0.0639183, 0.1858252, 0.1084551, -0.1726928, -0.1803439, 0.1093206, 0.2999151, -0.0561536, -0.0766477, 0.0338887, -36593e-7, 0.0654131, -0.0877574, 0.1459336, 0.0691115, -0.1756652, 0.0836526, -0.0271547, 0.3039701, -0.068585, -0.190081, 0.0789684, -0.0641987, -0.230584, -0.217224, -0.0126457, -0.1241701, -0.0195603, -0.2885295, 3568e-7, -0.0495371, 0.2165194, -0.2043554, 0.1731687, -0.064717, 866e-5, 0.0720383, 0.1171048, 0.3630451, 0.0994817, -0.3771831, 0.1393355, -0.1079348, 0.0222847, -0.0508464, -0.4358565, -0.1766769, 0.165101, -0.0575292, -0.0599651, 0.0340985, 0.3994663, -0.0101837, 0.3660515, 0.0455743, -0.2574111, 0.2947148, -0.1868856, 0.0207258, 0.0304216, -0.0500329, -0.2361929, -0.282464, 8586e-7, 0.0147438, 0.2413211, 0.2074032, -0.5979894, 0.0409833, -0.06718, 0.0372763, 0.2118187, 0.061844, 0.1020961, 0.1874554, -0.5183059, 0.1711783, -0.0686955, 0.4333916, -0.1017834, 0.5962187, 0.0490193, -0.2681584, 0.6405887, -0.2114514, -0.1973714, 0.6119646, 0.8993035, 0.124778, 0.1643451, 0.539226, 0.0964478, 0.1373701, 0.4022624, 1.0471111, -0.2231655, -0.2301909, 0.0615246, -0.0398666, -0.4710315, -0.0568744, -0.3903335, -0.0982058, 0.4455633, -0.3796944, -30891e-7, 0.3071471, 0.196029, 0.2912124, 0.018751, 0.3156099, -0.3100757, -0.4221712, 0.8004801, 0.1998999, 0.2732043, 0.4143361, 0.5904317, 1.0187447, 0.9375164, -0.16289, 0.2544446, -0.0654696, 0.1257563, -0.0146788, -0.1606082, -15341e-7, 0.4994818, 0.4836965, 0.7487191, -0.0866778, 0.2931867, 0.1791197, 0.417891, -0.0805652, 0.0848023, 0.0514767, -0.0788741, 0.2610249, 0.2000005, -0.0191153, -0.1702484, 0.3334238, 0.0226684, 0.4627795, 0.0382931, 15567e-7, -0.1320932, -0.591869, 0.1757792, -0.1080431, 0.1933511, 0.2660538, -0.0432186, -0.4505758, -0.0905694, 0.3756055, -0.1253206, 0.0860533, -0.0374058, 0.1826272, -0.0335031, -0.0772271, -0.0959916, 0.6646459, -0.0126327, 0.1609551, -72386e-7, -0.0788616, 0.2466598, -0.0637022, 0.120977, 0.1069379, -0.1796676, -0.0723923, -0.0851355, -0.1408097, 0.0239166, -0.3448369, 0.2822829, -0.0578473, 0.0505265, 0.1095748, -0.0724647, -0.0262707, -0.1926898, -0.2875605, 0.1086039, 0.3112577, 0.1562785, -0.1039195, -0.0547732, 0.0276508, -0.1292618, -0.4133338, 0.0993493, 0.2581523, -1938e-6, 0.2373438, 0.0342789, 0.1409625, 0.1905852, 0.49139, 0.0331054, 0.1655782, 0.0379106, 0.2825474, 0.3206813, -0.0913708, 0.44859, 0.1119038, 0.4713228, -0.7146404, -0.1840768, -0.1003294, -0.4015972, -0.1147212, 0.3655326, 0.3784415, -0.1897866, 0.4147722, -0.2151909, 0.2112558, 0.181097, -13585e-7, 0.0720826, 0.2971253, -0.5508416, 0.0458099, 0.2158655, -0.3406573, -0.0730726, 0.3510972, -0.4157917, 0.0231935, -0.0836037, 0.1297359, -0.2070554, -0.3500967, -0.0643646, 0.0970428, -0.032002, 0.3262983, 0.034016, 0.0484129, -0.1421065, 0.185583, 0.1781901, 0.0947916, 0.6171491, 0.7441567, 0.6558526, 0.5775441, 0.0444338, -0.4041682, -0.4668603, -0.2891907, -0.2337358, 0.2392217, 0.5604074, 0.9335035, 0.9906942, 1.5694389, 0.8515106, 0.5163311, 0.351259, -0.3207319, -0.2145508, -0.0670755, -0.271151, 0.2750095, 3151e-7, 0.0229672, -0.1309476, -0.0320946, 0.488925, 1.1636743, 0.8457739, 0.2989443, 0.2374481, -0.7462951, -0.4270989, 0.219067, 0.1900087, 0.7113049, 0.3018323, 1.1337016, 1.399512, 0.5992966, -0.3889462, 0.0815045, 0.2640206, -0.3825855, -0.2582051, 0.3427404, 0.4354902, 0.0592703, 0.1658077, 0.0117087, 0.2942401, -0.2686271, 86129e-7, 0.0358569, -0.1065201, 0.0379229, -0.2291525, 0.020893, 0.1547397, -0.0883407, -0.269562, 98627e-7, -0.1296936, 0.0655215, -0.0209095, -0.1137568, -0.0708295, -0.291339, -0.0722801, -0.3441335, 0.1134687, 0.12627, 0.0618359, 0.058562, 0.1532168, -0.1063392, -0.0446999, 0.1322719, -0.1944589, -0.0582008, -0.0339684, 0.1497855, 0.0513159, 0.084252, 0.0473067, 0.3681687, 0.1110198, -0.0410915, -0.0612069, -0.2819713, 0.1307818, -0.0216445, -0.0439666, 0.0639058, -0.1549073, -0.1507401, -0.1128455, -0.1485376, -0.1801617, -0.0226091, -0.1775488, -0.182059, 0.1125155, 0.0436815, 0.1087318, -0.0151908, 0.0460129, -0.4549786, 0.1145251, -0.2002302, 0.1444197, 0.0281977, 0.0331471, 0.3239587, -0.0779316, 0.2008104, 0.1619208, -0.2124716, -4469e-7, -0.4081089, -0.1165534, 0.2867735, 0.1592215, 0.063085, -0.3007294, -0.0264061, 0.0557401, -0.0777418, 0.4467665, 0.1212235, 0.2400046, 0.1065978, 0.0281666, -0.3389846, -0.1729627, 0.3655266, -0.0240623, -0.185309, -0.1046312, -0.0486903, 0.026711, 0.2323638, 0.0114532, -0.1093176, 0.1355286, 0.3366268, 0.3587919, 0.0206966, 0.0568338, 0.0470943, 0.0522526, 0.247731, -0.1183133, 0.775911, -0.1765335, 0.3893596, -0.1199586, 0.1945313, -0.1662549, 0.0341244, 0.04489, -0.1825016, 0.4991164, 0.1513278, 0.0111269, 0.2689961, -94538e-7, 0.1419817, 0.4217267, 0.6139912, 0.9092346, 0.1065035, -0.1070476, 0.124817, 0.1385525, 0.4263486, 0.1765855, 0.4231314, 0.749948, 0.2131606, 0.1108912, 0.2594681, 0.4972667, 0.0398611, 0.0505336, 0.1366633, 0.1101984, 0.1771424, 0.2398755, 0.3204093, 0.2228162, 0.418937, 0.6928395, 0.6379891, 0.1056572, 0.5562838, -0.2040956, 0.25655, -0.1104499, -0.0119409, 0.1885963, 0.2513019, 0.5618521, 0.3243073, 0.1648055, 0.3415663, 0.0996214, 0.2239303, 0.2741141, -0.0347627, 0.1151439, 0.0397636, -0.1139059, 0.0815265, -0.0376479, 0.3676713, -0.2451765, 0.125372, 0.0859856, -0.0136244, -0.1309616, 0.1341209, -4953e-6, 0.0133576, 0.1552702, -0.0781842, -0.0563733, 0.3312841, 0.0375982, 0.1169279, 0.1645167, -0.2413325, -0.077819, 0.2230776, -0.0486739, 0.3005393, -0.0779044, 0.2956184, -0.2093366, 0.3216428, -0.1964161, 0.0225325, 0.2438832, -0.0757766, 0.0192739, 0.3622415, -0.0194424, 0.1445103, 0.1812309, -0.2377699, -0.0286745, -0.0745734, 0.1013001, 0.0549273, -0.0582348, -0.0893079, 0.0135531, 0.0265492, 0.0850773, 0.0294415, -0.0648028, 0.2011273, 0.2004622, 0.1627807, -0.0622984, 0.3809098, 0.1481602, -0.4642335, 0.2319757, 0.6683572, -0.0945837, -0.1259543, 0.2122343, 0.6751278, -0.1911597, -0.0981948, 0.148405, -0.2191252, 0.051316, 0.1553465, 0.1097442, -0.3674774, -0.2476262, 0.1197253, 0.0116234, -0.0957352, -0.0461787, 0.2049237, 0.0709225, -0.0555554, 0.2366822, -0.1490725, -0.219026, -0.1838545, 0.2535292, 0.2078937, -0.0794302, -82933e-7, -0.1144546, 0.4425695, 0.1616777, 0.4066117, -0.1246097, -0.0127939, 0.1187697, -0.4902738, -0.1283118, -0.1764559, -0.3673896, -0.0436775, 0.163353, -0.1681839, -0.1345564, 0.4637326, -0.1614694, -0.3403216, 0.1066718, -0.419457, -0.1174163, 0.0329922, -0.3614191, 0.3502307, 0.3617281, -0.0324393, -0.4989313, 0.1520216, -0.2118502, -0.34773, 0.0753613, 0.2834265, 0.1456196, -0.3247883, -0.0987691, 0.0570568, 0.1817664, -0.0564571, 0.1042331, -0.0962769, -0.2416756, 0.0624767, -0.3772402, -0.1889081, -0.6423112, -0.351397, -0.3567047, -0.2457501, -0.0731895, -0.3831998, 0.1370136, -0.0808824, -0.222071, -0.392522, -0.4736144, -0.3325754, -0.9831638, -0.0271454, 0.0311091, -0.7364326, 0.1540565, -0.3437793, -0.17699, -22258e-7, -0.6415645, -0.7115344, -0.5633484, -0.676995, -0.7655021, -0.2879958, -0.2889026, -0.0248375, -1.1045903, 0.3138431, 0.2886413, 0.126369, -0.1088018, -0.351729, 0.1981425, 0.4517596, 0.0554084, 0.0985591, -0.051512, 0.4451872, -0.2260966, -0.1394114, -0.1783526, 52956e-7, 0.0321653, 0.1953004, 0.058232, -0.1417985, 0.0267721, -0.1888022, 0.0817605, -0.1814134, 0.2343664, -0.0700639, 0.0937141, -0.1228309, 0.0965866, 0.1883105, -0.0779519, 0.2612216, -0.0449119, 0.0190984, -0.1414426, 0.2278802, -0.0131137, -0.5851675, 0.2626743, 0.0396938, 0.0904822, 0.1508689, 0.0759637, -0.1186769, 0.0709308, 0.0140118, -0.162582, -0.0677937, 0.0110212, -0.010153, 0.0948083, -0.2228295, 0.0761233, -0.1365809, -0.0714623, 0.1355189, -0.1252146, 0.3026068, 0.1328776, -0.0881233, 0.0234551, -0.1186906, 0.0652702, 0.0426205, 0.1362423, 0.1543871, 0.175359, 0.327668, 0.0972745, 0.6758612, -0.2263111, -0.1399035, -0.1025297, 0.0648654, -0.1575967, -0.1868097, -0.1867779, -0.0389371, 0.2049167, -0.0653012, 0.020699, -0.3342997, -0.1965562, -0.1517488, 0.0334859, 0.012175, -0.4473366, 0.0738656, 0.8063541, -0.099296, -0.0886971, -0.3610709, -0.1338226, -0.242823, -0.019297, -0.3825407, 0.0848434, 0.1248949, -0.4327023, 0.3295345, -0.1435566, 0.2750998, 0.3908288, 0.0774497, 0.0607104, 0.4157562, -0.1613593, -0.5499264, 0.2606491, -0.5708846, 0.1698867, -0.228405, -0.8995296, 0.52986, -0.3569263, 0.0304284, -0.08143, -0.0154248, -0.0753879, -0.0893976, 0.1768111, 0.5158208, -0.074625, -0.5342325, -0.2195889, -0.0909089, -27409e-7, -0.2767584, -0.2069984, -0.1166265, 0.0133202, -0.0759011, -0.2077425, -0.0839163, -0.4583753, -0.2284881, -0.1136743, -0.2370584, -0.0775845, -0.4225701, 0.2722082, -0.0569971, -1.0028547, 0.1151608, -0.4575725, -0.5488996, -0.4622004, -0.71041, -0.8975575, -0.5468405, -0.6382727, -0.2616202, -0.2940615, -0.1719007, -0.5872279, -0.9249075, -0.5636414, -0.475711, -0.2038081, -0.8230404, -0.6075573, -0.3851599, -1.1071399, -0.0514594, 0.0679569, 0.2055465, 0.0766537, -0.3377386, 0.1172384, 0.0531088, -0.1050767, 0.708423, -0.1457148, -0.3645199, 0.0804737, -0.3089337, 0.0738762, 0.1003726, -0.1810292, -0.2684155, 0.2141684, -0.1967004, 0.0383483, 0.6734031, 0.1229371, -0.4440997, 0.224103, 0.0595439, -0.2370391, 0.1752784, 0.1060091, -0.0313656, -0.0615101, 0.3632067, 0.1743737, 33593e-7, 0.1155129, 0.2109604, -0.0438099, 0.2872758, -0.1357927, 0.1903392, 0.172287, 0.1716136, 0.2194705, -0.2143317, 0.0426281, 0.4058547, -0.0328376, -0.1520379, -0.1870552, -0.46766, -0.0426963, -59619e-7, 0.0950047, -0.0924616, -0.1607963, -0.3143284, 0.1616902, 0.2001577, -0.019558, 0.0388227, -0.1768012, -0.1408313, 0.0940015, -0.0212895, -8659e-7, -0.3411148, 0.1142156, 0.1046569, 0.2362801, 0.1319446, -0.1359524, 0.1265921, -0.1357576, -0.1035824, 0.2492434, 0.2507725, -85816e-7, -0.3170645, -0.4152907, -0.044736, -0.2421738, 0.2040627, 0.1257303, -0.1080468, -0.119008, -0.0815307, 0.3140828, 0.1363907, 43197e-7, 0.027464, -0.3429302, 0.2415266, 0.2270069, 0.2157576, 0.1358646, -0.312379, 0.132922, 0.0224034, 0.2429281, 0.0281026, -0.2147061, 0.0766826, 0.3249068, -0.1150716, 0.4899469, 0.0831006, 0.5166916, 0.658982, 0.0313859, -0.3445931, -0.1077756, 0.4939032, -0.1043974, -0.1663101, 0.1017178, -0.7442193, -0.1573911, -0.1843377, 0.0304638, -0.3420516, -0.0415726, 0.6588786, 1.0486317, 1.4537922, 0.9733921, 0.2287694, 0.6254431, 0.8704121, 0.7067196, 0.7957825, 1.3335525, 0.9999222, 1.4990323, 1.2978304, 0.4717782, 0.4359497, 0.4432367, -0.1971723, 0.0687484, 0.2267833, 0.5052762, 0.0704326, -0.3354306, -0.0279191, -0.1917767, -0.6399005, -0.370826, 0.106943, 0.4024383, 0.1987486, -0.2754247, -0.0333768, 0.0981351, 0.8825929, 0.6574793, 0.7047866, 0.4612206, 0.3594891, -0.828045, 0.0578956, -0.452945, -0.2083648, -1.2215648, -0.15166, 0.1464441, -0.0701345, -0.019327, -0.0348054, -0.0792624, 0.2288711, -0.0719267, 0.3144266, -0.0513066, -0.1637993, -0.051535, -0.0523913, 0.0700681, 0.2279508, 0.0699551, -0.4533862, 0.1728507, -0.0515577, -0.0628112, -0.1835964, 0.292031, -89539e-7, 0.1619129, 0.1187133, -0.1711535, 0.3112624, -0.0347136, -0.3016049, -0.0397598, 0.2226434, -0.017931, -0.1259701, 0.0803448, -0.0736165, 0.0384728, 0.018603, -0.0952277, -0.5065664, 0.1548695, -0.1141954, 0.2819592, 0.0321277, -0.0684983, 0.3534725, 0.1494644, -0.0945457, -0.0608742, 0.3521504, 0.0523785, 0.1384525, -0.0832119, 0.0627688, 0.0911102, -0.2857133, -0.1491649, 0.0148719, -0.0251335, -0.1418383, -0.1587781, 0.0757268, 0.0965119, 0.0773271, -0.0515175, -0.1902688, 0.0848888, -0.2188454, 0.3331717, -0.1097532, -0.0326383, -0.1388717, 0.1124781, -0.1700658, -0.0152554, 0.0207928, -0.2455308, -0.1981882, 0.2270098, -0.1677499, -0.1053884, -0.0109474, 0.3951776, 0.4984559, -0.2476433, 0.0683819, -0.1586042, 0.5219249, 0.3566932, 0.10859, -0.3269299, 0.0748978, 0.2321589, 0.0237349, 0.2959944, -0.2123598, 0.0871826, 0.0581984, 0.4997937, -0.0320455, -0.0651869, -0.2131444, 0.2727226, 70557e-7, 0.0922277, 67529e-7, 0.2917893, 0.4676983, -0.0805257, -0.3140943, -0.0629093, 1.1950508, 0.1816585, -0.3342755, 0.483932, 0.3653205, 0.4790235, 0.70101, 0.283555, 0.266354, 0.1327245, 0.7296714, 0.6011703, 0.3358652, 0.8656309, 0.5740839, 0.2700934, 0.4837408, 0.4590446, 0.4726682, 1.1103334, 0.3733247, 0.1930562, 1.0945377, 0.8757255, 0.1278377, 1.4225408, 1.1478273, 0.3429341, 0.5753774, 0.8920966, 1.184013, 0.1141946, 0.9173032, 0.4346247, 0.1708054, -0.1706561, -0.209959, -0.2029532, 0.3713122, -0.1616917, -0.4604943, 0.5376621, -0.1374259, 0.5211839, -0.1847718, 0.0539673, 0.8819342, -0.7317531, -0.2183397, 0.219206, -0.1407932, -0.6361351, 0.1701241, -0.0941962, 0.2511142, -0.0126896, -0.7086856, 0.3172843, -0.3864947, -0.0447572, -0.4506543, -0.2665436, -0.2687694, -0.1793598, -0.0757416, -0.401453, 0.6481412, 0.1213005, 0.6241417, -0.1160963, -0.5234024, -0.046971, 97606e-7, 0.022026, -0.0687863, 0.0191274, 0.4878521, -0.3127312, -0.1613651, 0.2526223, -0.2407965, 0.2619736, 0.4102111, 0.210829, 0.1716255, 0.2131599, 0.1335261, -0.0850791, -0.0360504, 0.195558, -0.0371636, -0.1085054, -0.4263349, -0.0622264, 0.3061508, -0.2663004, 0.5843477, -0.1940404, -0.0563453, -0.2246677, -0.2086449, -0.1564161, 0.1927895, 0.0712487, 0.0845982, -0.2161702, 0.1111745, -0.0569284, -0.2933896, 0.0645838, 0.2334921, -768e-7, -0.0809059, 0.2871205, -0.0879668, 0.1604686, 0.1561655, 0.3122285, -0.8252334, 0.1340291, -0.5089425, 0.1036385, -0.6363446, 0.0289042, 0.2238316, 0.2345792, 0.0723502, -0.174815, 0.0150441, 0.2548462, 0.0322571, 0.8851115, 0.6054126, -0.1784103, 0.3271096, -0.0742856, 0.5480774, -0.0778939, -0.4742309, -0.2483656, 0.4821509, 0.6358331, -0.028755, -0.131161, -0.4259183, 0.2670954, -0.0106076, 0.3360549, -0.5281649, 0.0550146, -0.175052, -0.1448785, 0.215035, 0.6427012, 0.4765478, 0.0485034, 0.4815966, -0.2528363, -0.0159725, 0.0245002, 0.2009098, -0.2006965, 0.0847945, -0.111198, -0.0902185, 0.6309905, -0.7261542, -0.747108, -0.8361893, -0.7064447, -0.3517295, 0.3539532, 0.7826829, 0.5432238, 0.5268324, 0.740051, 0.6114017, 0.1263543, 0.0169613, 0.625155, 0.0539516, 0.3529344, 0.8888996, 0.7483156, 1.1978107, 0.8318795, 0.7950099, 0.316311, 0.4349645, 0.392006, 1.0219674, 0.7937863, 0.1619279, -0.5193995, 0.1586122, -0.3911775, -0.2612983, 0.1114833, 0.8120717, -0.1557975, 0.9723692, -0.372769, 0.3800205, 0.468447, -0.2759472, 0.8771389, 0.6382146, 0.4722414, 0.3284202, -0.3679496, -0.1162216, 0.1501416, 0.5309539, -1.0065658, -0.3460758, 0.1308668, -33963e-7, -0.0946249, -0.165186, 0.0365485, 0.1580932, -0.0945326, 0.0208688, -0.0973408, -0.09586, 0.0983335, 0.2087405, -0.0993, 0.0198104, -0.0676805, -0.1219102, 0.0430622, 1566e-6, -0.074398, -0.0160079, 0.2447715, -0.0272667, 0.1050364, 0.2449386, -0.1955899, 0.2850334, 0.1214826, -94805e-7, 0.1420986, 0.2212783, 0.1468397, -0.1835796, 0.1964975, 0.2902902, 0.2045716, 0.0694451, -0.1718511, 0.3388498, -0.200788, -0.2149586, -0.1351481, 0.1476138, -0.1389124, -0.2354283, 0.1040608, -0.2118048, 0.1375394, 0.2054205, 0.1429498, 0.0966335, 0.1302786, -0.0721171, 0.1437944, -0.0256646, -0.064743, -0.3162376, -0.0731703, 0.5545456, -0.1825616, -0.1646784, 0.1356978, -0.0530691, 0.1553629, -0.1365854, -0.1655726, -0.1204115, 1033e-7, -0.1245855, 0.0543406, -0.5230726, 0.1813053, -0.3637899, -0.0184869, 0.2528091, 0.0626231, 0.234253, 0.0591434, 0.2928189, 0.094226, 0.3407489, 0.209885, 57931e-7, 0.3590758, 0.010667, -35974e-7, -0.049442, 0.0506636, -0.0382767, 0.2524171, 0.1545995, -0.0929073, -0.1333266, 0.3092648, -35582e-7, 0.2964722, -0.0211293, 0.0421596, -0.2130618, 0.2988071, -0.2086906, -0.1344261, -0.2650606, -0.0593546, 0.1320243, -0.6308726, -0.2460918, 0.1428137, -0.2439727, 0.1063995, 0.5189923, -0.1413574, -0.2403581, 0.0859867, 0.0973872, -0.0147427, 0.362824, -0.1714463, -0.0853559, 0.2790182, 0.4280127, 0.1458114, -0.0462558, 0.6210189, 0.285885, -0.2364543, -0.1131104, 0.0892474, -0.2735594, 0.1386472, -0.3301394, -0.155443, 0.3554492, 0.0419433, -0.3228266, 0.2146037, 0.1465401, 0.0547278, -42966e-7, 0.5139187, 0.5754104, -0.2379725, 0.5431077, -0.2383548, -0.544555, -0.1469794, -0.0676098, -0.4695696, -0.0587177, -0.1771061, -0.5255306, 0.1680531, -0.2635675, -0.5108976, -0.7091575, -0.2127233, 0.0618951, -0.4521121, -0.2114543, -0.2996098, -0.165742, -0.7048212, 0.1734779, 0.1734472, -0.232041, -0.0552323, -0.3309695, -0.1206995, 0.2645318, -0.1737732, -0.0404439, -0.2022773, -0.4322076, 0.0422247, -0.3247729, 27248e-7, -0.1613415, 0.1165099, -0.0998147, -0.0126532, -0.3361106, 97735e-7, 0.2963091, -0.1561858, 0.3614851, -0.0233284, -0.1269897, -0.0461267, 0.3880016, -0.0992817, 0.06551, -0.1458699, 0.3301617, -0.0450418, 0.157625, -0.1840836, 0.0354705, -0.0433424, -0.193047, -0.020965, -0.110299, 0.1816703, 0.4047515, -0.0412646, -0.2259526, 0.0910327, -0.1875133, -0.1495565, 0.2813429, -0.2572651, -0.2802064, 0.2191889, 0.1453107, -0.1626197, -0.067257, 0.1252653, -0.060513, -0.0783906, -0.1942818, -0.0587108, 0.0699779, 0.0259965, 0.1602964, -0.1342609, 0.110887, 0.0748001, -0.2240515, 0.1780919, 0.0741405, -0.1804375, 0.1794507, 0.1549027, 0.1678129, -0.1534896, -0.3510707, 0.2476888, 0.2163253, -0.3520594, 0.1596709, -0.379385, -0.0280558, -0.3461602, 0.0672276, -0.1315211, -35393e-7, 0.2977964, 0.0940425, -0.4562156, -0.3826414, -0.4107847, 0.4119625, 0.2302565, 0.1340651, -0.4030527, -0.5195017, 0.0732378, -0.0906559, 69952e-7, -0.3266967, -0.0660353, 0.2388029, 0.3082786, -0.5746767, -0.1560821, 0.2433473, 0.0343868, -0.1491999, -0.1655045, -0.1287371, 0.0944293, -0.0786842, 0.0270678, 0.4278312, -0.2601934, 31464e-7, 0.1334902, -0.1532814, -0.447234, -0.5334085, -0.4040661, -0.8413511, -0.3171606, -0.0236107, -0.1017013, -0.197575, 0.8192034, 0.4395626, 0.040461, 0.0476253, 0.296573, 0.2236912, 0.2725016, 0.2235861, -0.2218176, 0.2941252, 0.0188205, -0.2394771, 0.1793369, -0.135032, 0.0261014, -0.4750342, 0.2662935, 0.2812131, -0.9391656, -0.2359939, -0.8186839, -1.0446031, -0.6011051, -0.615482, -0.3307773, 0.1351761, -0.1654898, 0.2420459, -0.2893717, -0.1415405, 0.5116726, -0.0598371, -0.408802, -0.7048891, -0.1876949, -0.1609366, -0.2857134, -0.4258509, -0.3312786, -0.1299227, 0.2295423, -0.0447727, 0.0100524, -0.3138601, -0.0544334, -0.5713749, 0.0388883, 0.1627972, 0.2204559, 0.0383466, 0.0272201, 0.3321661, -0.1371529, -0.0390186, 0.1004831, -0.0904368, 0.0510983, -0.5270986, -0.1684191, -0.2830406, -36104e-7, 0.4352637, -0.1964148, -0.1580348, -0.0426549, -0.7653955, 0.2609758, 0.0300244, -0.225495, 0.3564752, -0.108678, 0.2052594, 0.0479545, 0.3067606, -0.1107165, 0.2087048, -0.2103185, 0.2447326, 0.0751381, -0.3252266, 0.1466424, 0.5248377, -0.0570453, 23929e-7, -0.0938008, 0.1036303, 0.0259088, -0.0651478, -0.1721141, 0.0741178, -0.1077962, 0.1344251, 0.0719616, 0.1371644, -0.1915297, -0.137519, -0.0480516, 0.0389878, -0.1772695, 0.1133432, -0.1346059, -0.0684148, -0.0141253, 0.3214367, 0.1262096, -0.1119966, -0.0373703, -0.1749581, 0.0784432, -0.4146066, -0.1079098, -0.5023699, -0.3666666, -0.0941998, 0.1102517, 0.2405419, -0.2570571, -0.3605478, -0.3938288, -0.4627727, -0.0585343, -0.087685, -0.565358, 0.424792, 0.395994, -0.1240466, -0.0734292, -0.1501512, 93024e-7, 0.3340207, -0.0368353, -0.0957924, 0.1904156, 0.5362184, 0.0910588, 0.7029137, 9347e-6, 0.0165674, -0.030602, -0.0239459, 0.5889779, -0.0293373, -0.4037481, 0.1075368, -0.3055786, -3319e-6, -0.109916, 0.0169624, -0.0133153, 0.1227036, 0.1232401, -0.0488157, -0.2476649, -0.8301743, -1.092977, -0.6345458, -0.4934948, -0.3252306, -0.5145352, -0.4597488, -0.850912, -0.7612314, 0.5326127, -0.2119389, -0.5592417, -0.2251593, 0.3310576, -0.1715327, 0.0183437, 0.1969965, -0.2023327, 0.0136934, 0.5160311, 0.1725266, 0.2691336, 0.2262852, -0.2495356, 0.1593221, 0.7678954, 0.3067962, -0.8600031, -1.1673788, -0.8620791, -0.249036, -0.8290145, -0.5597763, -1.2761342, -0.1019947, -0.2320972, -0.5831882, 0.0730962, -0.1392231, -0.2017883, -0.065632, 0.5664828, 0.2710355, 0.3286325, 0.5156809, -0.1133948, -0.3818846, 0.3605901, -0.1317342, 33551e-7, 0.1917955, -0.2489347, 0.6258604, -0.3580082, -0.3193628, 0.1195997, 0.1862592, -0.1073274, 0.1230718, 0.2034474, 0.3889358, -0.1808973, -0.1708072, 0.1042308, 0.1312745, -0.1836085, 0.4682963, 0.230255, 0.3751265, 0.0167262, 0.372216, -0.033368, 0.5391508, 0.0423432, -0.1232371, -0.0452606, 0.0203188, -0.0176082, -0.2493869, 0.0251183, -0.1628461, 0.1265098, 0.0446147, -0.1081697, 0.3043575, -0.0130179, -0.2208898, 0.2463519, -0.4890992, 0.0610777, -0.4037079, 0.0753607, 0.3940895, 0.0776912, 0.4009067, 0.1564544, 0.2834868, 0.1298695, 0.2132631, -0.2202051, -0.2735736, 70439e-7, 0.0206294, -0.0371961, 0.2800911, -0.0122167, 0.0189937, -0.1592157, -0.6604981, 0.2706607, -0.4509348, 0.2241947, -0.517185, 0.1217855, 0.5699676, 0.1567603, 0.3784415, -0.04389, 0.7012129, 0.0261111, -0.2354965, 0.4475372, 0.3216641, -0.1829922, 0.8504164, -0.3709141, -0.1605374, 0.7585944, -96957e-7, 0.4716573, 0.5049503, -0.1339186, -0.1628013, 0.2333878, -0.1834356, -0.2282532, 0.151884, 0.1621492, 0.1056086, 1.5362103, 0.5036035, -0.323721, -0.4698161, -0.3680328, 0.4537081, 0.186635, 0.7359335, 0.4936241, 5269e-7, -0.7588464, 0.0506516, 1.2732291, 0.2090502, -0.2797066, -0.3553448, 0.1217045, 0.043993, -0.1164981, -0.733786, -0.4477049, 0.5424294, 0.6100612, 0.8972081, -0.4945511, -0.2770683, -0.157573, 0.1319045, 0.129533, 0.0515305, 0.1434398, 0.3033379, -0.3758804, -0.12629, -0.0932419, -0.0655804, -0.0584094, -0.356283, -0.222353, 0.2330014, -0.3222122, -0.4306913, -0.3277096, -0.0332868, -0.2224376, 0.0937521, -0.1050375, -0.8542003, -0.1222336, 0.3409413, -0.345157, -1.2541661, -0.0121114, 75591e-7, -0.2356367, -0.6242547, -0.0909187, 0.173528, -0.4216613, -0.5924836, -0.1200798, -0.1759053, -0.296745, -0.3288966, -0.3763816, -0.5853744, 0.5911853, -0.7517214, -0.5434595, 0.0683292, 0.2302924, 0.3163547, 0.2286588, 0.0532316, -0.0456163, -0.1950987, -0.1625729, -0.1737764, -0.0636246, 0.3329261, -0.2722219, -0.1152648, 363e-6, -0.0266729, -0.1715749, 0.0822585, -0.02512, 0.012921, 0.0719563, -0.0242712, 0.0713591, -0.1168812, 0.0608793, -0.4635067, 0.2067156, 0.0262301, -0.0191817, -0.3677873, 0.1347622, -0.0332046, 0.1713694, 0.0955584, -0.2274967, -0.0411179, 0.0335798, -0.2376202, 0.1772297, 0.1352139, -0.0252657, 0.0542548, 0.1179243, -0.0264789, 0.0928392, 0.4700805, -0.0274532, -0.2192061, -0.0173758, 0.0158805, -0.1618153, 0.1287414, -0.0129912, -0.1328319, -0.0280194, 0.2266164, -0.080333, 0.0352916, 0.1328648, 0.2658617, -0.0955278, -0.1670292, -0.1875159, 0.0664237, -0.197555, 0.1332845, 0.1111368, -0.0706205, -0.152477, -0.1987591, 0.1683251, -0.2671021, -0.1168031, -0.1567797, -0.0453055, -0.0266056, 0.1299604, 0.2446518, 0.1632461, -87022e-7, 0.2279014, -0.1519798, 0.0322745, 0.1653139, -0.3080378, 0.0356207, -0.1783049, -0.0774283, -0.0326832, -0.2922684, -0.1773605, 0.1148402, 0.0967932, -0.0750158, 0.0681056, 0.2576968, -0.1349264, -0.1225371, 0.1258584, 0.1214343, 0.2124844, -0.1684832, -30667e-7, 0.1763938, 0.0288619, -0.1895152, -0.1382821, -0.0295366, 0.2370176, -0.5232729, 0.0898598, -0.5678459, 0.0133331, -0.0845773, -0.4643126, 0.0746695, -0.0155264, 0.0962033, -0.2348524, 0.0874634, 0.0577135, -0.13303, 0.3892547, 0.4251782, 0.1978702, -87747e-7, -0.588803, -0.7908402, -0.9920076, -0.5958267, -0.1024869, -0.3872421, -0.1542077, 0.038035, -0.0575637, 0.0703764, 0.113536, -0.1300737, -0.0574213, -0.0828083, -0.0556088, -0.0172706, 0.0441292, 0.1676685, -0.3551082, -0.5658878, -0.1790987, -0.3406677, -0.2469489, 98079e-7, -0.0146417, -1.0610442, -1.1349725, -0.8182991, -0.1142536, -0.312192, 0.1528453, -0.1248459, -0.0311434, -0.1733383, -0.6288099, -0.0757665, -0.2004972, -0.4872137, -0.4648778, 0.1527927, -0.2016534, 0.0767299, -0.0153285, -0.0677432, -0.0289454, -0.3132137, -0.1887154, 30906e-7, 0.0189523, -0.0722656, -0.2612831, 0.0444232, 0.0901055, -0.0930317, 0.2259374, -0.4789181, 0.1373933, 0.2305924, -0.013449, 0.1380707, 0.1198821, 0.0167646, -0.0795707, -0.4246972, -0.0320609, 0.0370209, 0.1290819, 0.0930238, -0.1616067, 0.0546833, 0.0501931, 0.1896792, -0.1199556, 0.2464908, 0.0888666, 0.0914925, -0.1234855, 0.1890536, 0.1507494, -0.1672327, 0.0362073, 0.1085617, -0.2295945, -0.0951985, 0.0391813, -0.1293476, -0.1887468, -0.0300895, 0.115797, -0.2107896, -0.0680773, 0.2221665, -27058e-7, -0.1345892, -0.1090921, 0.5810677, 0.0357269, -0.1549135, -0.1694433, 0.3690035, -0.0754868, 0.3515087, 0.0520849, 0.1646133, -0.1140902, -0.2151371, 0.0907525, -0.0760657, 0.0461131, 0.3703339, -0.1246115, 0.0169261, -0.294367, 0.3274276, -0.3915088, -0.4443777, -0.5261728, -0.0425097, -0.271854, -0.3223116, 0.1888346, 0.2459219, 0.4317864, 0.0416138, -0.0246581, -0.3312353, -0.0398191, 0.1785633, -0.579646, 0.0717534, -0.0314731, 0.2271564, 0.3058053, 0.4541093, 0.3102043, -0.0475076, -0.0127795, 0.2030887, -0.0161028, 0.1190175, 0.1528246, -0.2832275, 0.0426589, -0.1588776, -0.1628002, -0.158942, 0.065997, 0.1799851, -5546e-7, -0.1590099, -0.1685805, 0.3128805, -0.1787702, -2.1288071, -1.6135448, -1.2972586, -0.294889, -0.3566284, -0.0952955, -0.1519731, 0.0894162, 0.0586928, 0.6140422, -0.1852399, 0.0576981, 0.0622403, 0.3100638, 0.0954065, 0.1795533, 0.2972343, 0.4662062, -0.1786137, 0.0663171, 0.0911201, -0.1523603, 0.0633758, -0.2254726, -0.3836838, -0.3664995, -0.3976415, -1.2723458, -1.5701777, -1.086707, -0.0607197, -0.2551307, -0.0208617, -0.2101159, 0.119293, -0.1019669, 0.5832663, -0.1493959, 0.1113274, -0.171936, 0.3172719, 0.2685466, -0.0469296, 0.4520735, 0.2555887, -0.471617, -0.2883769, 0.1130854, -0.1129991, 0.1200159, 0.1171552, 0.1983322, -66365e-7, 0.1007245, -0.046646, -0.1602684, 0.0899179, -0.2225588, -0.0813399, -0.0552229, 0.5702843, 0.0554472, 0.4215253, -0.0594831, 0.1070265, -0.1423993, -0.4156624, 0.0557574, 0.1948391, 0.048094, 0.0139272, -0.2261017, -0.1985101, 0.1311169, 0.2602101, 31728e-7, 0.6544984, -0.2216273, 0.6434605, -0.1403399, 0.1936708, 0.0756678, -0.4966593, 0.0256964, 0.2357521, -0.1567459, -0.2773374, 0.254541, -0.5553789, 0.2998551, 0.2934282, 0.1220357, 0.1269174, 0.1360245, -0.5906427, -0.328639, 0.1054691, -0.1634616, -0.0533142, 0.2136801, -0.0438929, 0.1013142, -0.1276055, -0.2132128, 0.1173852, 0.0339564, -0.7288622, 0.249498, -0.0688419, 0.1462016, 0.0567022, 0.0730188, -0.2347487, 0.3102046, -0.2601712, 0.2025116, -0.113094, 0.0346295, 0.0463925, -0.1945886, -0.6265905, 0.1030941, 0.3167936, 0.1503427, 0.5873685, 0.1699128, -0.3875098, 0.3619737, -0.0828255, 0.347325, -0.5439931, 0.107792, 0.1423857, 0.2022374, 0.2001326, 0.3060596, 0.1503704, -0.1876574, 0.0283387, 0.1316972, -0.2118562, -0.3283334, -0.1918251, 0.6206302, -0.0337251, -0.1035245, 0.0789163, 0.1753666, 0.6884632, -0.186257, -0.2415153, 0.3949825, -0.01327, 0.1225557, -0.0510568, 0.0226917, 0.146397, -0.124043, 1.1817317, 0.2045858, -0.4873641, -0.3740589, -0.4490305, 0.0328044, 0.0250928, 0.8571552, 1.6338314, 1.0533993, 1.7003925, 1.1624739, 1.5218741, 2.5003877, 1.4232386, 1.2261813, 2.6705473, 1.214239, 1.1851808, 1.0621628, 0.354617, 0.2135656, 0.3189683, 0.2215406, -0.0318945, -0.1310922, -0.157086, -0.1667412, -0.2183124, -0.0544955, -0.5012721, -0.064557, 5745e-6, 0.8342823, 0.8257752, 1.2368512, 0.5268076, 1.0143495, 1.3845529, 1.3142357, 1.3696316, 0.4071908, 0.815782, 23022e-7, -75513e-7, 0.0868036, -0.2026526, -0.4421748, -0.3657549, -0.4832064, -0.0917364, -0.3551264, 0.3858907, 0.1968658, -0.1849619, -0.1864107, -0.1960226, -0.0147092, 0.0185414, -0.0410965, -0.5485082, 0.1964788, -0.2018469, 0.1054212, -0.4802004, 0.2830459, -0.4472342, 0.0327743, -0.1307876, 0.2226763, 0.10713, 0.1391669, 0.1001443, -0.0453528, -0.0321732, 0.2112528, -0.4775096, 94861e-7, -0.1436056, 0.032868, 0.2205659, -0.1420461, 0.2567471, 0.0656832, 0.154028, 0.1226106, 0.4709814, 0.1598046, -0.370895, 0.0636495, -0.1654001, 0.2357487, -0.1250767, -42104e-7, 0.1604403, 0.0469852, 0.0369502, -0.0344326, -0.2157379, 0.0522998, 0.084349, 0.0829243, 0.2209418, -0.035995, -99347e-7, -63297e-7, 0.3678508, 0.0563987, 0.5777412, -0.0577203, 0.3852215, -0.089273, -0.1300464, 0.0577914, -0.0810973, -0.0473758, -0.2420419, -0.1015307, 31472e-7, -0.1316814, 0.0478476, 0.071739, -0.1372815, 0.0489266, -0.3095716, 0.3457331, 0.6906075, -0.4659777, -0.0624867, -0.4433763, -0.2254777, 0.2995242, 0.3639727, -0.1438883, -0.024882, 0.5505875, 0.292933, 0.4457217, -0.2126819, -0.208067, -0.3859887, 0.5782167, 0.2304854, 0.0232363, -0.3700877, 0.198256, -0.2212518, 0.4897867, 0.2364054, 0.0826059, 0.7982872, -0.1024212, 0.3388978, -0.058974, -0.4444417, -0.1829018, -0.0142105, 0.2112116, -0.074404, 0.07616, 0.2045536, -0.0472091, 0.2292438, 0.1997012, -0.012127, 0.5573387, -0.400919, -0.1741002, -0.3032722, -0.4643198, -0.7057508, -0.479984, -0.1745411, 61927e-7, 0.558786, -0.166645, -0.1055484, 0.3588988, 0.2408055, 0.490665, 0.7611014, 0.4097094, 0.3560085, 0.1344145, 0.3059085, 0.2567618, 0.2508783, 0.1412535, 0.3737425, 1.0640762, 0.4918498, 0.5992797, 0.2602504, -0.2790138, -0.3081829, -0.4711095, -0.8756014, -0.5663516, -0.1210827, 0.3745569, 0.2646736, -0.3660881, 0.0300102, -47583e-7, 0.6409504, 0.50423, 0.1476969, 0.2674813, 0.28448, 0.4528631, 0.7280167, 1.6517286, 1.0352303, 1.1240458, -0.0478631, -0.0395834, 0.238363, -0.04655, -0.3998208, -0.13822, -0.1383765, 0.2087412, 0.0601468, -0.145257, -0.2895536, 0.0722321, 0.1789404, -0.2301245, -0.2303906, 10844e-7, -0.1593748, -0.0819158, 0.2410129, -0.0645708, 0.1859079, -92895e-7, -93984e-7, -0.1105131, 0.238315, -0.0716241, -0.0893959, -0.0556995, -0.1129101, -0.0476222, -0.0634545, -0.1639787, 0.2474333, -0.2164722, 0.0575989, -0.2395616, 0.1324555, -0.210571, -0.2695979, 0.239555, -0.1559007, -0.1601322, 0.1142108, -0.1635491, 0.2371178, -0.0227197, -0.0318953, -0.1827544, -0.1754292, 0.2271385, -0.0876962, -0.0223273, 0.1135274, -0.031471, 0.5712453, -0.0872334, 0.1446607, -0.112097, 0.0437813, -0.1438019, 0.3463574, -0.1740617, -0.9332935, 0.1985867, -0.05933, -0.1987508, -0.0287376, 0.0471432, -0.5999936, 0.2632185, -0.3318857, 0.0330847, -0.1172717, -0.2126121, -0.4013775, -0.015956, 0.0821014, 0.1678627, 0.2808221, 0.0655673, 0.1434141, 0.3102614, 0.3120448, 0.2964116, -0.2889058, 0.1687855, -0.1109722, -0.5418598, 0.0827085, -0.2049022, -0.1209379, 0.1109092, -0.1016035, 0.0227969, 0.0641626, 0.2119149, -0.2921646, -64482e-7, -0.4851429, 58837e-7, 0.4487916, -0.6448631, 0.4401523, 0.3886136, 0.2268973, 0.1104823, 0.4179084, -0.017906, 0.4166882, -0.0837613, 0.4687004, 0.8268011, -0.1627443, 0.1787293, -0.0105942, 0.422486, 0.1517911, 0.2822248, 0.5175616, -0.2188776, -0.4815629, -0.3995433, 0.0666887, -0.2020956, 0.1206644, -0.1008337, 0.337875, 0.2652492, 0.5250468, 0.4493349, -0.0156805, 0.2402905, -0.0765338, -0.1253029, 0.313611, 0.1995391, 0.1113983, 0.2122452, 0.2072102, -0.4336729, -0.0667023, 0.7405335, 0.6603422, 0.4662723, 0.5588161, 0.4621763, 0.2983668, 0.5610905, 0.4157208, 0.6331606, 0.1636721, 0.6063876, 0.3831764, 0.7776372, 0.4115103, 29608e-7, 0.3113901, 0.4246311, 0.5639616, 0.3230525, 0.5393189, 0.6465194, 0.0512344, 0.012944, 0.0955267, -0.0244257, 0.2780079, -0.0459216, -0.1952585, -0.010298, 0.1658878, -0.0238633, -0.0964992, 0.0590907, -0.0878806, -0.0796403, -0.1156859, -0.1431138, -0.2367886, -0.1021102, -0.2435254, 0.1586453, 0.1664355, 0.1438439, -0.1379024, 0.086779, -0.1507413, 0.0210359, -0.1115363, -0.0873708, -0.0520577, -0.0201955, -0.0955353, -0.153189, 0.3522899, -0.2648819, 0.1668562, -0.0320363, 0.0666822, -0.0709839, 0.2266027, 84586e-7, -0.12204, -0.0825706, -0.2767348, -0.1270487, -0.1460752, 0.2138733, 0.0220743, 0.0970964, -0.0812345, -0.0532727, -0.2080702, -0.0325756, -741e-7, -0.1800206, -42664e-7, -0.1612609, 10937e-7, -0.2122132, 0.1009204, 0.0576439, -0.0414753, -0.1649735, -0.2357737, 0.0145476, -0.721243, 0.0148947, -0.0731974, 0.0879576, 0.4521318, 0.0108268, 0.2261141, 0.1022013, -0.6482262, -0.1180524, -0.2330029, 0.3306949, -0.1018497, 0.0406714, -0.2007168, -0.213129, -0.0130189, -0.0826275, 0.0530983, 0.1445867, -0.3264696, 0.2235489, 0.3009588, -0.0284431, 0.1475677, -0.3858499, -0.2432282, 0.2178737, 0.2011045, 0.0698327, -15902e-7, 52732e-7, 0.1395602, -0.5891795, 0.0361797, 0.2451474, -0.2612191, -0.1245172, -0.0960253, 0.156828, 0.1878537, 0.2259173, 0.1624647, -0.0523953, 0.0992607, 0.1381815, -0.049925, 0.3722761, -0.173548, 0.0969209, -0.0766177, 0.5595494, -0.0474013, 0.2616098, 0.3155636, -0.1233093, -0.1736406, -0.1923378, 0.4782017, 0.4614652, 0.2864838, 0.0350607, 0.1519297, 0.1705695, 0.4385696, 0.3727407, 0.1363168, 0.3796605, -0.1384481, -0.1403163, 0.0820581, 0.0489924, 0.2196209, 63238e-7, 0.2443227, -0.1161952, -0.1326999, 0.5301768, 0.2875411, 0.5039689, 0.1541276, 0.6021892, -0.0536686, 0.3902382, 0.4830781, 0.5591857, 0.0418535, 44103e-7, 0.1651614, 0.1855774, 0.2459504, 0.1003375, 0.6016726, 0.1984523, 0.431704, 0.3591841, 0.2781771, 0.6750901, -0.1178795, 0.1161277, -0.0837478, 0.1732198, 0.4588879, -0.3227248, -0.7086851, 0.1372602, -0.6095345, 0.4127565, -0.5353982, 0.3282114, -0.2008184, 0.026587, -0.0103731, 0.0214243, -0.1074815, 0.1701198, 0.2882108, 0.1465316, -0.0521024, -0.0517166, -0.4315702, -0.0535226, -96829e-7, -0.1694226, -0.3826483, 0.0745872, -0.0521574, -0.225825, -22572e-7, 0.0857569, -0.3562208, 0.1619141, 0.1868874, 0.1397115, 0.2853867, -0.0473192, 0.0384589, 0.087402, 0.1103512, 0.0152101, -0.448112, 0.0577605, -0.098444, 0.3429511, 0.2358911, 0.1514742, 0.0473355, -0.3536062, -1.1657708, 0.0430645, -0.0886827, 49709e-7, -0.0309917, -0.0260496, -0.0384763, 0.1049217, 0.1689035, -0.125453, 0.5524169, -0.0305488, 0.0928568, 0.0644202, 0.5196022, 0.0612806, 0.3547301, 0.135175, 0.0818978, -0.2004625, 0.0503677, 0.0193551, 0.3094655, -0.3481278, -0.0404808, 0.0374608, -0.4592888, 0.7445832, -0.1229037, -0.0617443, -0.2964267, -0.0283968, 0.6275327, -0.0797465, 0.3129466, -0.1461623, 0.2543496, 0.3322677, -0.313603, -0.0513441, -0.2100778, 0.873518, -0.157748, -0.2101153, 3469e-7, -0.0250278, -0.43048, 0.7533247, -0.1976709, -0.0764458, 0.121821, -0.3282089, -0.4539317, -0.3467043, -0.2001411, -0.4279257, 0.3464064, -0.1595098, -0.1389776, -0.115318, -0.5524447, 0.6123463, 0.141584, 0.0101173, -1.371808, -1.3664416, -1.5678472, -0.6095199, -0.0832537, 0.1250661, -0.4714015, -0.3526846, 36918e-7, -1.0617187, -0.5380562, 0.3734317, 0.3091537, 0.2157029, -0.3910865, -0.577796, 0.2210549, 0.9867559, -0.9125923, -1.1299086, 0.4028583, 0.0127449, 0.0522508, -0.4782107, -0.739812, -1.2768225, -1.2890108, -1.076503, -1.7340291, -0.4672454, -0.1649938, 0.3059975, -1.0578847, 0.730309, -0.3045045, 0.2200378, 0.1694463, 0.2786777, 0.5138471, -0.0331859, -11658e-7, -0.4061934, 0.2727823, 0.1586588, 0.6827752, -0.1000322, -0.1127288, 0.1633327, -0.0975667, -0.1676303, -0.2887262, 0.3285706, 0.0900319, 0.0632877, -0.1511934, 0.2149128, 0.4418778, 0.0902694, -0.2584827, 0.2834525, -0.0473023, -0.0743388, 0.6766631, -0.184538, -0.2582126, 0.1373974, 0.4629359, -0.0985513, -0.1615295, 94079e-7, 0.0881858, -0.1343323, -0.1918576, -0.0737399, 0.8382532, -94367e-7, 0.038734, 0.1267885, 0.1568763, -0.0836407, 0.2129958, 0.0669954, -0.4152511, 69477e-7, -0.0901689, 0.0633642, -0.0430283, -0.0658571, -0.1564366, 0.1808262, 0.29206, 0.0238465, 0.7638307, -0.340655, -0.1997336, -95956e-7, 0.6875163, 0.1193521, 0.7119824, -0.2146797, 0.0855546, 0.1604998, 0.1615568, -0.0452024, -0.0988765, 0.1740684, -0.5639531, -0.1108875, -0.4253643, 9587e-6, -0.4039916, 33781e-7, -0.1116423, 0.1660901, -0.4505731, 0.0943598, 0.0778613, -0.0536285, -0.0983973, 0.0891312, 0.5331119, 0.347237, -0.0627254, -0.1942173, 0.0207021, 0.12042, -0.3640233, -0.2684966, 0.0650015, -0.3293576, 0.4940453, 9566e-7, -0.021932, -0.1352021, 0.6424373, 0.8672419, -0.2354814, -0.1607187, -0.0973824, 0.2110303, 0.0729225, 0.1632622, -0.3914471, 0.3433871, -0.0420479, -0.0944287, -0.0405725, 0.2287443, -27093e-7, -0.1015901, -0.1060514, -0.0345128, -0.0344643, -0.2387858, -0.1693726, 0.0892927, -0.1404764, 0.0556574, 0.9735392, 0.1212193, -0.3048185, 0.037289, 0.9579794, 0.9833865, 0.4904641, 0.2940492, -0.5591294, -0.1186377, 0.2884281, 1.254628, 0.9669775, 1.5704905, 0.3536527, 0.741101, 1.3163329, 0.436142, 0.4173494, 0.8131265, -0.0886251, -0.2279789, 2.3382461, 1.8554713, 2.2326224, 2.5492048, 1.329695, 0.9841325, 1.3073704, 1.6231342, 1.0198968, 0.8629109, 0.4273993, 0.2859461, 0.1332003, -1.0088527, -0.1064205, 0.2070034, 0.0583718, 0.3142154, 0.3686052, 0.0874733, -0.4466476, 0.2791065, -0.0868847, 1.6879966, 0.8939481, 0.6913344, 0.3969804, 0.8698016, 0.7823014, 0.5114537, -0.0301808, -0.1325429, 0.2180111, -0.2047282, 0.3606081, -0.0256024, 0.0765118, -0.0953417, 0.1711673, 0.1902427, 0.1353542, -0.2122364, -0.5796574, -0.0228276, -0.1332451, 60467e-7, 0.0396132, 63373e-7, 0.2152521, -0.0442401, 0.3390348, -0.1460817, 0.0652709, -0.2399721, 0.521643, -0.1703641, 0.055062, -87503e-7, 0.2003227, -0.0388277, -0.152861, 0.1350575, 0.1471832, -0.0855409, 0.2317714, -0.0728234, 0.0735183, 0.0873553, 0.3775551, -0.0488229, -0.1905882, -0.2286114, -0.2593929, -0.0351963, -0.279031, -0.0144578, -0.3402022, 0.0471745, 0.0270895, -0.0540299, 0.0311319, 0.0426319, -0.2251165, -0.0920978, 0.0308752, 0.059172, -0.5265973, -0.1076675, -0.0369854, 0.0305847, -0.1727072, 0.0949341, -0.2136213, -0.2950733, -0.060737, 0.1848371, 0.0903032, -0.0551349, 0.052896, -0.1420978, -0.189832, -0.0508714, -0.0317731, -0.4616091, -1.0532018, 0.1734445, -0.1265786, -0.0874744, 0.2609522, -0.02821, 0.1363509, 0.1843601, -0.1942399, 0.169011, -0.1219161, 0.2305469, 0.5249056, 0.2621748, -0.0854866, 0.0909807, -0.3838063, -0.3545109, -0.1432341, 0.0346431, 0.2604049, -0.4908829, 0.1748427, -0.1134264, -0.4339651, -0.4542473, 0.4197604, -0.1720205, 0.5837881, -0.2786099, -0.6154684, 0.1833022, 0.0426046, -0.1514417, -0.046638, 0.0407487, 0.1927719, -0.109041, -0.0360229, -0.520078, -0.0414221, -0.4520275, -0.2582939, -0.1890682, -0.1989627, -0.1118479, 0.2974525, 0.5351039, 0.0173708, 1.0204587, 0.8155632, 0.2314921, 0.3094697, 0.2232426, 0.3943933, 0.6309767, -0.0182497, -0.1848235, -0.2080667, -0.448981, -1.0196205, -0.5195688, -0.6487118, -0.5622442, -0.5957346, -0.5740457, -0.4590747, -0.3402229, 0.391668, 0.3090783, 0.2076163, 0.0279294, 0.0427983, 0.2005249, 0.3180401, 0.6115417, -0.0924581, 0.0989558, 0.7155835, 0.3875345, -0.2145814, -0.8162689, -0.6367381, -1.3644314, -0.919215, -1.1386132, -0.5189429, -1.205389, 0.1303162, 0.2177374, -0.1972983, -0.164451, -0.5273558, 0.1083861, -0.6137387, 0.0308113, -0.5330377, -0.1215183, -0.0514482, -0.1557113, -0.35085, 0.238816, 0.0984832, -0.0146089, 0.2004847, -0.1005575, 0.4147748, -0.0498565, -0.1194785, -0.1042661, -0.1525087, 0.1767142, 0.4078017, 0.1477184, -0.0646198, 0.2292707, 0.2931665, 0.0461009, -33176e-7, 0.1538437, 0.0466028, 0.1679476, -0.4025006, -0.1831465, -0.0125911, 0.1408597, -0.41312, 0.1111503, -0.0515524, -0.0205654, -0.4290536, -0.0162165, 0.1636564, 0.2393044, 0.0628323, 0.1349962, 0.1432039, -30872e-7, -0.3706067, 0.062071, -0.2787087, 0.0386844, 0.3545322, 0.0390845, -0.197252, -39747e-7, 0.1656022, -0.074681, 0.2816292, 0.0728865, 0.0735477, 0.1457385, -0.4809574, 0.0332181, 0.1177124, -37115e-7, 15545e-7, 0.0779386, -0.1827693, -0.0218709, 0.3653179, -0.2781155, -0.2778315, -0.455941, 0.3447946, 0.2340386, -0.2467202, 0.8100423, -0.1316996, -0.1900251, -0.1403729, -0.6758474, 0.2551814, 0.03544, 0.0793801, 0.1209, -0.3715714, 0.2145538, -0.3248845, 0.9797682, -0.2664172, -0.0970042, -0.3533861, 86563e-7, -0.2998269, 0.1012708, -0.2665787, -0.0776346, 0.1865346, 0.1137313, 0.9455099, -0.1999679, 0.033947, 0.1859711, 0.1270274, -0.2548367, -0.2584516, 0.0359194, -0.023845, 0.2447437, -0.1266868, 0.2663881, -0.8657535, -0.5800569, -0.3215253, -0.0280984, -0.2871008, 0.0195935, -0.2649273, -0.0222266, -0.3624577, -1.5025648, -0.0331217, 0.1222854, 0.2813427, 0.2100832, -0.2188497, -0.4384679, -0.1323583, -0.1808409, 0.2133088, -0.4574168, 0.184322, -0.0608552, 7935e-6, 0.3045881, 0.0718131, -0.5299606, -0.4729883, -0.3882498, -0.1955078, -0.1145603, -0.2959304, -0.1213245, -0.1618314, 0.2927828, 0.2587452, 0.1069375, -0.0970994, 0.9473218, 0.3616786, 0.1625911, 0.3375285, -0.086355, 0.3211742, -0.0552462, 0.0931504, 0.4573193, 0.4081293, 0.1318405, -0.0597342, -0.0231901, -0.2066951, -0.1142772, -0.5650313, -0.0949873, 0.4526694, 0.0687192, -0.3722871, 0.0858435, 0.3168802, 0.236657, -0.3023949, 0.4817351, -0.0322718, -0.0760811, -0.0133513, -0.1397621, -0.1880525, -0.130922, -0.1605616, 0.1539213, 0.2738334, 0.1258308, -0.0185902, -72469e-7, 0.2258689, 0.045783, 0.3213938, 0.0241885, 0.2572566, 0.0629624, -0.4478003, 0.2354355, 0.112701, 0.1084243, -0.1200123, -0.1512836, -0.1658183, 0.058272, 0.084244, 0.0801816, 0.1785241, -0.1852955, 0.1540802, -0.0998304, -0.165452, -0.0711516, -0.5156531, 0.0138198, -0.0333241, -0.2169673, -0.0668672, -0.281563, -0.3106005, -0.2148488, -0.0871638, -0.0440087, -0.4032048, 0.1585779, -0.1765646, -17446e-7, 0.1276465, 0.0682201, -0.1013325, 0.1556249, 0.0107174, -0.0169091, 0.108676, 0.0605287, -0.378638, -0.0100607, -0.4244634, 0.4719633, 0.1840632, -0.2014381, -0.1114772, 0.3780868, 0.1825702, 0.5144013, 0.6871409, 0.5936664, -0.1763611, -0.3188378, -0.0426488, -0.071512, 0.2472166, 0.1319632, 0.1654174, 1.0854768, -0.5666122, -0.0736137, -0.1199948, 0.8496495, -0.2203315, -0.7941, -0.3621219, -0.6555611, 0.1670269, 0.6108247, -0.1884504, -0.2272622, 0.4130897, -0.0137453, 0.0752013, 0.1759216, 0.5915828, -0.0420442, -0.1887739, 0.1299589, 0.0998102, -0.0273586, 0.0951207, 0.2136022, 0.2908437, 0.5245543, -0.0177023, -0.0414742, -0.4302895, -0.2027011, -0.0440735, 0.5533686, 0.8928963, 1.0338889, 0.244364, 0.1109427, 0.3106493, -0.4538816, -0.4583197, -0.5224246, -0.4576532, -0.5528877, 0.1450079, -0.0575317, 0.1800238, -0.1988047, -0.489069, 0.1878849, -0.1113198, 0.220167, -0.0253563, 0.334034, -0.9155539, -0.4228756, -0.431102, 0.2784168, 0.3616281, 0.3441863, 0.6836711, -0.1166174, -0.5340328, 0.153841, 0.0213829, 0.0896467, -0.5680248, -0.1111011, 1.3617404, -0.0146349, 0.1341149, -0.0467826, -0.0118273, -0.887813, -57703e-7, 0.2087225, -0.2631503, -0.0990961, 0.1528936, -0.0367915, -0.0796774, -0.0296717, 0.1863931, 0.0933758, 0.021924, -0.1985678, 0.0648759, -0.1444997, 0.0145147, -0.1649046, -0.0353404, -0.0436021, -0.1272992, 0.1058359, -0.1034145, -0.1061734, -0.0247649, 0.194724, -0.052452, -0.0255624, -0.2019235, 0.2098033, 17287e-7, -0.0835112, -0.2450418, 0.0411687, -0.0675948, -0.0960107, -0.0253113, -0.0176693, -0.1203056, -0.1053939, 0.1312936, 0.1358031, 0.2661005, -0.1954844, -0.1708106, 0.1752379, 0.0166807, 0.099641, -0.208348, 0.0132177, -0.0699227, -0.0824263, -0.0896826, 25386e-7, -0.134212, -0.0233155, 0.0634387, -0.151103, 0.0850253, 0.1552741, 0.0657191, 0.1535009, -0.1441539, -0.0596646, -0.3173394, 95607e-7, -0.1151272, 0.1075031, -0.3070101, -0.079636, -0.1135635, -18072e-7, 0.1693529, 0.1130847, -0.590384, 0.082238, 0.0337136, -0.0104604, 0.3313751, -0.0440831, -0.0381746, -0.3321286, -0.1842648, -0.1461329, -0.1341642, -0.2990797, -0.215242, 0.0547248, -0.024948, -0.0608108, 0.0368002, -0.0576972, -0.2044982, 0.1111596, 0.2081284, -0.2254059, -0.3104558, -0.0625352, 0.1188394, 0.1026897, 0.5840276, 0.0215809, 0.305234, 0.0744459, -0.1205268, 0.2013572, 0.0475806, 0.2341781, 0.4845659, -0.1898822, -0.0246545, 0.0438183, 0.3228288, 0.1745461, -0.0751934, 0.3528604, 0.643244, 0.7906995, 0.3482506, 0.0665718, 0.6069729, -0.121115, 0.1543516, -64705e-7, 0.0331709, 0.0350033, 0.342211, 0.0555011, 0.0651441, 0.1621735, 0.6493617, 0.7639627, 0.2895081, 0.4416914, 0.022394, 0.0558568, -0.2156899, 0.1755711, 0.1383501, -0.0621288, -0.0495118, -0.2146018, 0.1393049, 0.6716848, 0.7256922, 0.5664681, 0.4929074, 0.313665, 0.3016011, -0.0191588, 0.5969416, 0.1944505, -0.1188249, 0.1530199, 0.182001, 0.2560854, 0.7667632, 0.0516098, -0.0292432, -0.1937591, 0.1321448, 0.0125789, 0.0877217, 0.6494227, -0.0468107, -8219e-6, -0.1215886, -0.1282654, -0.0393519, 0.0523218, -0.4634072, -0.1596469, 0.1585711, -0.1697685, 0.158163, 22718e-7, 0.1496307, 0.1237261, 0.1308417, 0.1035836, 0.2725318, -0.1074193, 95806e-7, 0.0454314, -0.0777421, -0.015698, 0.2434184, -34289e-7, 0.1909251, -0.1666411, 0.0322848, 0.1115229, -0.0407794, 0.0273805, -0.0582518, -0.1015605, 0.1732315, -0.1697034, -0.0930146, -0.2481665, -0.3052297, -0.1091076, -0.6450179, -0.0555217, 0.2344952, -0.0986535, 0.1034337, 0.1111461, 0.2464266, -0.3237736, 0.0495205, -0.0676738, 0.0121781, 0.2355453, 0.0940269, -0.0429305, -0.045956, 0.0475732, 0.1015568, 0.019991, -0.2305186, -0.0376139, -0.2842482, -0.1643208, 0.4664232, -0.2433901, 0.3313374, -0.0268469, 0.3035924, 0.1046091, -1.0362485, -0.0700638, -1.0791109, 0.3237844, -0.0830386, 0.116687, -0.8399978, 0.6356112, 0.1432807, -0.3580177, 0.0450069, -0.9190609, -0.2478176, 0.2151783, 0.1024396, -0.5370591, 22961e-7, -0.0342673, -0.323397, 0.3234556, -0.210617, -0.3106526, -0.6010743, 0.6096153, 0.1555784, 0.4804817, 0.1932175, 0.0767497, 0.1965557, 0.1961365, -0.0361751, 0.153428, -0.0777255, -0.3570928, 0.0406987, 0.0352772, -0.1059331, -0.4451663, -0.0134911, 0.1227416, -0.0417297, -0.0146385, 0.3173067, 0.1275082, 0.263938, 0.4518699, -0.2353792, 0.4223117, 0.9076049, 1.0986398, 0.2518054, 0.1617935, 0.2240925, -0.121739, -0.4399486, -0.1236657, 0.3834665, -5624e-6, 0.2669168, -0.4892589, -0.4194596, -0.1274736, 0.0273253, -0.3094209, -0.5203866, -0.4190533, 0.4883357, 0.3428742, -0.0543373, -0.2240744, -0.3264759, 0.0582513, 0.3364972, 0.1258475, 0.1723189, 0.8416713, 0.5090487, 0.4116362, 0.8649116, -0.3438775, 0.9484306, 0.3883908, 0.308676, 0.3707551, -0.3290096, 0.2275931, 0.1713899, 0.1619353, 0.532261, 0.8689907, 0.0993216, 1.0664295, 0.5744859, 0.7356874, -0.1500178, 0.7762519, -0.0541864, -0.1020817, 0.1055694, -0.0643792, -0.0740651, -0.0609245, 0.0813885, -0.0598678, -0.0468497, 0.2296351, 0.1338449, 0.0131812, 0.2802627, 31196e-7, -0.1218908, 0.176891, 0.2311034, -0.1095442, 0.0443939, -0.2506457, -0.2637429, 0.0334725, -0.0153833, -0.0770424, -0.0180976, 0.0707464, 0.0474234, 0.0922775, -0.4483228, 0.081493, 0.1855025, -0.0204843, 0.2587644, -0.1899006, -0.0211648, -0.0612972, -0.0925647, -0.2145772, 0.2996764, -0.1467031, -0.3616326, -0.0196938, -0.241777, -0.1126769, -0.0366764, 0.1620085, -0.1801079, -0.1883403, -0.0190268, -0.0581223, 0.3554183, -0.0946234, 0.0954868, -0.0277505, 0.3738871, -0.3175337, -0.5674784, -0.0839214, -0.1112368, 0.1554237, -0.0378364, -0.1199246, 0.0472039, 0.1163087, 0.1100998, 0.0264564, -0.1911066, -0.1313888, 0.0221604, 0.073385, -0.1390734, 0.0743586, -0.4425496, -0.345791, 0.0269979, 0.1572401, -0.1206186, 0.0926424, 0.1315379, -0.702959, -0.0982516, 0.0769746, 0.0998276, 0.1397434, -0.017029, 0.13175, 0.2279782, 0.2547277, 0.1764582, -0.9050433, -0.0303454, -0.1017619, 0.0265768, 0.0221526, -0.0980562, -0.0109528, -46897e-7, -0.1048525, 0.326413, 0.0628942, -0.3853057, 0.0990925, 0.2068403, -0.1663621, -0.439578, 0.1809229, 0.0511359, -0.0852971, -0.3471554, -0.1119806, 0.1595224, -0.505505, 0.071099, -0.6476447, 0.0801125, -0.3804644, -0.3063905, -0.2306246, 0.1195829, -0.0497603, 0.1900289, -0.0186347, -0.4779607, 0.8516067, 0.1320755, -0.5062434, -0.7041021, -0.0868939, 0.5352065, 0.4449691, -0.1840309, -0.2849268, -0.140345, -0.2484746, -0.5975394, -0.0379538, 0.0667637, -0.1137867, -0.0249663, 0.6916869, 0.4464127, -0.6318311, -0.2961068, -0.0510828, 0.168404, 0.3438346, 0.1907199, -0.5476967, -0.3396333, -0.3722236, -0.7674605, -0.5571398, 0.2660442, -0.0126953, -0.1313675, -0.5894421, -0.7161434, -0.3430936, -0.0123093, -0.0868514, -0.2042657, -0.1689227, 0.0765047, 0.1251015, -65501e-7, -0.0160925, -0.0773156, 0.0362755, -0.2223753, -0.1588515, 0.0771578, -0.1455027, -0.0101374, -0.0137556, 0.0261163, 0.0111776, -0.0436165, 0.0464584, -0.0631939, -0.0483963, -0.2026058, -0.0772159, -0.2965763, -0.1367586, -0.2013526, 0.0412673, -38248e-7, 0.0123666, -0.3372195, 0.1142646, -0.1587846, -0.0738127, 0.0155715, -0.2610534, -0.0764253, -76736e-7, -0.2439675, -0.0858796, -0.1167948, 0.1093219, 0.1713232, 0.0238369, -0.0689808, 0.1502416, -0.2869604, 0.0199227, 0.1456462, -0.1285898, 53945e-7, 0.078718, -0.0294566, 0.0406631, -0.193486, 0.0514823, -0.2721807, -0.044581, -0.0633148, 0.0352201, -0.0264487, 0.015292, -0.1453909, 9486e-6, -0.1256197, 0.0329764, -0.2169924, 0.1171628, -0.5336988, 0.1942745, -13451e-7, -0.2019178, 0.2822281, -0.0388885, 0.3218127, -0.0586857, -0.1041916, 0.066996, 0.164754, -0.2431144, -0.281855, -0.1958125, 0.326131, -0.2108444, 0.1184847, 0.364463, 0.09902, -0.3453683, 0.0235271, 0.1729047, -0.0365249, 0.0743089, 0.338946, -0.1383381, -0.1109249, -0.0381676, 0.019097, 0.2245191, -0.0468768, -0.2311018, 0.1037579, 0.2643425, -0.1053244, 0.3446268, -0.0177464, 0.0602463, 0.1692488, 0.1407192, 0.1957458, -0.2101544, 0.4503111, 0.0941578, 0.5890284, 0.0613191, 0.1157339, 0.3841645, -0.1681344, -0.1966887, -0.3728623, 0.4742116, 0.0374866, 0.3905245, 0.37203, -0.3777771, -0.3511187, -0.0380246, 0.3184575, 0.2887413, 77488e-7, 0.0850946, 0.2255934, 0.2020892, 0.079652, -0.160403, 0.2033108, 0.2516221, -0.198908, -0.1840116, 0.0314622, 0.1589573, -0.038154, 0.0922322, -0.110358, -0.1941827, -0.1230345, 0.4207691, 0.1988306, 0.3503716, 0.473274, 0.6600952, 0.270402, 0.6011391, 0.6186496, 0.2571019, 0.3304197, 0.2620219, 0.4007412, 0.6910106, 0.4764045, 0.372362, 0.5209438, 0.758479, 0.3942135, 0.7938357, -0.0424655, 0.4135229, -0.2116789, -0.0178921, -0.1202845, -0.1225835], biases: [-0.0936498, -0.0155972, -0.0780691, -0.0159948, -0.0532156, 0.0183211, 0.0240288, 0.0258637, 0.0492771, 0.0325289, 0.0337646, 0.031926, -0.0676869, -0.0150913, 47511e-7, -85883e-7, 0.0143345, -0.0505592, 0.0120105, 0.0466808, -818e-5, 58452e-7, 77373e-7, -0.0358206, 0.0134049, -3e-5, -0.0834461, 14962e-7, 0.0277101, -0.0270175, 0.0171187, -0.0154329] }, { inputSize: 32, outputSize: 16, weights: [0.4692714, 0.1385458, -0.3821797, 0.3095442, -0.1075391, 0.2014626, -0.0609408, 0.4547722, 0.3083923, 0.2091105, 0.1338265, -0.1674716, 0.2698865, -0.3199201, 0.3227639, 0.264007, -0.2157866, 0.2531547, 0.6923427, 0.322178, -0.4438624, 0.3210279, -98198e-7, 0.4082412, -0.3256065, 0.4495457, -0.0954464, -0.1706998, 0.3306211, -0.5255768, 0.2533651, 0.4511207, 0.3080916, -0.1138921, 0.2573441, -0.279141, 0.2558791, -0.0284871, 0.5615877, 0.0410521, 0.2512065, 0.1498218, -0.0310978, 0.0144879, 0.0823381, -0.106484, -0.2471402, -0.4547165, -0.17717, -0.1893178, 71999e-7, 0.1381655, 0.0472045, 0.0229115, 0.2697854, 0.3129344, -0.0699607, -0.034603, 0.0698157, -0.1286143, 0.1390136, -0.4551984, -0.0732602, -0.2660139, -0.2977594, 0.308393, 0.3664403, -0.2843315, -0.1509796, -0.1548384, -0.1826555, -0.0577781, 0.3473779, 0.4386731, -0.4195398, -0.2441483, 0.0247924, 0.2231476, 0.2557214, 0.2273735, 0.4823605, 0.311715, -0.2048533, -0.5913644, 0.2762153, -0.1912563, -0.3772849, 0.6368472, -0.645967, 0.1256487, 0.5060845, 0.2974156, -0.2671833, -0.1791069, -0.2589531, -0.1997439, 0.4482838, -0.1722904, 0.0154166, -0.3696696, -0.1074896, 0.0157122, -0.0133854, -0.49536, 0.1830272, 0.2806049, 0.137197, 0.1537031, -0.2795773, -0.3330507, -0.2030401, -0.4156697, 0.3567409, 0.021595, -0.7743134, -0.0855499, 0.1753318, -0.0965065, -0.2053248, -0.2055635, -0.2187189, -0.1924133, 0.3266297, 0.5872328, 0.2150842, 0.0205511, -0.0874668, -0.2091654, 0.7500363, -0.3448077, 0.6285824, -0.1078274, 0.2376786, 0.2317691, -0.0562467, -0.2979841, -0.2867378, -0.1879955, -0.2810048, -0.1505246, -0.0393551, 0.329982, 0.0325244, 0.040567, -0.4148782, -0.2276955, 0.1164274, 0.2533676, 0.2336838, 0.2958788, -0.1802924, -0.0390649, -0.2833995, -0.3892557, 0.44599, -0.1681008, 0.1413076, 0.5623735, -0.4921781, -0.0244314, -0.3354062, -0.2928256, -0.4203723, -0.3178631, -0.3250882, -0.3894829, -0.4231453, -0.2394923, 0.4689059, 0.1353598, 0.0566846, 0.2529279, -0.4324234, 0.3230185, 0.3198355, 0.059439, 0.4087904, 0.2733831, 0.0730318, 0.1421885, -0.4001046, -0.3707784, 0.31637, 0.2810302, 0.1171714, 0.1292591, -0.2045754, 0.096009, -0.128052, -0.2471452, 0.2282261, 0.1127394, -0.3352544, -0.6730853, -0.3959729, -0.218605, 0.1733807, -0.1746369, 0.2383141, 0.4580409, 0.0528934, 0.0987773, 0.4940837, 0.2854747, 0.0653807, -0.1458712, -0.0915961, 0.1879741, -0.1496258, 0.1661862, 0.2217876, 0.5511851, -0.2022742, 0.3048537, 0.0921584, -0.1104892, 0.7414423, 0.0672047, -0.0762004, -0.0824009, 0.2863109, 0.1265779, 0.2705101, 0.2119301, 0.0515718, 0.6074666, 0.4176143, -60272e-7, 0.248719, 0.1854961, 0.0717278, -0.6779889, -0.2261134, -0.5424333, 0.0796649, 19545e-7, -1.2664102, -0.4847676, -0.0349238, -0.2114244, -0.2801814, -0.4642623, 0.3886508, -0.0221336, -0.0283112, 0.1790478, 0.0987236, 0.4672249, -0.0950912, -0.5150768, 0.0336626, -0.0700944, -0.0575377, -0.1087142, 0.1503287, 0.3298237, 0.2017806, 74657e-7, -0.962802, -0.104964, 0.321488, 0.28274, 0.1096604, 0.5840456, 0.0715897, 0.3715767, 0.7322794, 0.6870665, 0.3074893, 0.4041188, 0.158156, -0.2457539, -0.3207946, -0.1559211, -0.4158746, 0.0628167, 0.3039148, -0.0496565, -0.1054964, -0.2491281, 0.2284526, 0.3419545, -0.0824035, 0.2559878, 0.212278, -0.3471297, 0.1736876, -0.1847429, 0.6134938, 0.1251838, 0.3809615, -0.0198849, -0.4111194, -0.410617, -0.060646, -0.4784364, -0.0153988, 0.1829735, -0.0615877, -0.3415079, 0.010099, -0.1592745, -0.269302, -0.141917, 0.1444317, -0.2146217, 0.067306, -0.5052717, -9758e-6, -0.3382506, -0.306753, 0.5554564, -0.6460466, 0.1353777, 0.4790524, -0.3937465, -0.0916099, -0.3141449, -0.18223, -0.2073737, 0.107526, 0.1330136, -0.299971, 0.2186287, -0.094906, 0.2773893, 0.1841878, 0.3920109, -0.1029869, 0.3432313, -2884e-6, 0.1059762, 0.7410723, -0.1028031, -0.1924474, 0.374391, 0.2607307, 0.0926447, 0.0175854, 0.1732802, -0.2473947, -0.3091565, -0.149381, -0.5668286, 0.4108271, 0.1315793, 0.0520163, -0.2935915, 0.0485177, -0.2561593, -0.0699494, -0.2113163, -0.0223381, -0.6336604, 0.0454533, 70687e-7, -0.5043916, 0.2068792, 0.31676, -0.0583619, 0.4662369, 0.5031313, -25225e-7, -0.1940838, -0.0162561, -0.1161201, 0.3662968, -0.1446721, 0.3360881, 0.1685673, 0.4126362, -0.6434947, -0.2353029, -0.36041, -0.5552585, -0.0268809, -0.4747292, -0.0766083, -0.4623356, 0.1037358, -0.3107031, -0.4308426, 0.0641893, -0.3196924, -0.1112808, 0.0648349, -0.2622886, 0.18384, -0.1091567, 0.2142981, 0.0682819, -0.2178059, -0.3676994, 0.0943354, -0.4977738, 0.0720833, -0.4637068, 0.1593385, 0.2647774, 0.0376723, 0.0233082, -0.2091271, -0.425026, -0.2996186, -0.489337, 0.2925484, 0.0455155, -0.5696218, -0.0490765, 0.3015487, -0.3967293, -0.4449043, 0.1439807, 0.3185098, 0.3970692, -0.2063534, -0.5208988, 0.5810297, 0.0125521, -0.1524231, -0.1471421, 0.0713654, -0.4476659, 0.1209754, 0.0638783, -0.4085475, -0.1428133, -0.2129206, 0.5616564, -0.0859537, 0.3606144, 0.3683997, 0.2865401, 0.1876715, 0.1747784, 0.2063679, -0.2684104, 98746e-7, -0.3173706, -0.2704202, 0.32181, 0.4386034, -0.2499788, 0.2955467, -0.3564218, 0.5888692, 0.3805964, 0.5961338, 0.5316558, -0.2412675, 0.1534633, -0.3004711, -0.5317349, -0.4162269, 0.0207595, -0.170891, 0.1854142, 0.1527936, 0.0861023, 0.4689722, 0.0899426, -26109e-7, 0.3935631, 0.0871691, -0.1476847, 0.2828407, -0.0420993, 0.2747422, -0.2242759, -0.2151233, -0.111916, -0.3680805, 0.3152349, 0.1188368, 0.1871473, -0.0865958, 0.2972958, 0.3946273, 0.25033, -0.3479587, -0.4500629, -0.4508608, 0.4640381, 0.1430435, 0.011768, -0.0883237, -0.177011, -0.0745825, 0.261139, -0.2314129, 0.2243934, -0.3546207, 0.8307281, 0.1126247, 0.0710778, -0.2520618, -0.0121488, -22934e-7, -0.256815, 0.1945301, 0.3599957, 0.0744885, -0.4688307, 0.9036102, 0.2590891, -0.2546032, 0.3972486, -0.120054, -0.5056026, -0.1792018, -0.3968505, 0.4576483], biases: [-0.0343303, 0.0458857, 0.0188741, 0.0367458, 0.1152851, -0.0308097, 0.0360653, 0.1022128, -3141e-6, -0.0337546, -0.0894985, 0.0266221, -0.079914, -63231e-7, -0.062006, -0.0136876] }, { inputSize: 16, outputSize: 1, weights: [-0.5537493, 0.5268526, -0.5776437, 0.721192, 0.2134285, -0.8650381, 0.1118241, 0.3377817, -0.7253651, -0.5079533, -0.1935839, -0.4351267, -0.5484104, -0.4209029, -0.6109431, 0.2919374], biases: [0.1387093] }], id: "lintable-value-mlp-v2-dragon", training: { method: "supervised state-value distillation with v2 dragon group rules", seed: 20261213, hands: 1300, examples: 12656, validationExamples: 2082, epochs: 36, baselineMSE: 0.022792838795979337, validationMSE: 0.009161848507306428 } };
const n1 = Object.freeze([{ value: "rules", label: "\u89C4\u5219", description: "\u6309\u5411\u542C\u6570\u4E0E\u6709\u6548\u8FDB\u5F20\u8BC4\u4F30\u53D6\u820D\u3002", detail: "\u89C4\u5219\u8BC4\u4F30" }, { value: "mcts", label: "MCTS \u641C\u7D22\u6811", description: "\u62BD\u6837\u53EF\u80FD\u7684\u6478\u724C\u5E76\u641C\u7D22\u540E\u7EED\u6478\u6253\u3002", detail: "\u8499\u7279\u5361\u6D1B\u6811\u641C\u7D22" }, { value: "neural", label: "\u795E\u7ECF\u7F51\u7EDC", description: "\u5DF2\u8BAD\u7EC3\u7684\u672C\u5730\u8F7B\u91CF\u7F51\u7EDC\u8BC4\u4F30\u724C\u5F62\u3002", detail: "\u672C\u5730\u6A21\u578B\u63A8\u7406" }, { value: "hybrid", label: "\u4E09\u8005\u7ED3\u5408", description: "\u89C4\u5219\u4E0E\u7F51\u7EDC\u5171\u540C\u5F15\u5BFC\u6811\u641C\u7D22\u3002", detail: "\u89C4\u5219 + MCTS + \u795E\u7ECF\u7F51\u7EDC" }]);
d0.id, d0.training, d0.layers.map((x) => [x.inputSize, x.outputSize]);
module.exports = e1;
