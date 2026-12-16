/*
 * Тоғызқұмалақ қозғалтқышы.
 *
 * Ереже + бағалау + іздеу. Браузерде `window.TZ`, Node-та `require('./engine.js')`.
 *
 * Іздеу: iterative deepening, PVS (principal variation search), alpha-beta,
 * Zobrist хэші бар транспозиция кестесі, killer/history жүріс реттеу,
 * тактикалық quiescence (қармау/тұздық тізбектері).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TZ = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WIN = 82;
  const PITS = 18;
  const INF = 1e9;

  /* ------------------------------------------------------------------ */
  /* Ереже                                                               */
  /* ------------------------------------------------------------------ */

  function init() {
    return { p: new Array(PITS).fill(9), k: [0, 0], t: [-1, -1], turn: 0, over: false };
  }

  function cl(s) {
    return { p: s.p.slice(), k: s.k.slice(), t: s.t.slice(), turn: s.turn, over: s.over };
  }

  // Жүріс жасауға болатын отаулар (0..8, өз жағынан санағанда).
  function legal(s) {
    const r = [];
    const b = s.turn * 9;
    for (let i = 0; i < 9; i++) if (s.p[b + i] > 0) r.push(i);
    return r;
  }

  function drop(s, x) {
    if (x === s.t[0]) s.k[0]++;
    else if (x === s.t[1]) s.k[1]++;
    else s.p[x]++;
  }

  // Бір жүрісті орындайды (s мутацияланады).
  function mov(s, i) {
    const pl = s.turn;
    const f = pl * 9 + i;
    const n = s.p[f];
    s.p[f] = 0;
    let last;
    if (n === 1) {
      last = (f + 1) % PITS;
      drop(s, last);
    } else {
      for (let k = 0; k < n; k++) drop(s, (f + k) % PITS);
      last = (f + n - 1) % PITS;
    }

    const opp = pl === 0 ? last >= 9 : last < 9;
    if (opp && last !== s.t[0] && last !== s.t[1]) {
      const c = s.p[last];
      if (c > 0 && c % 2 === 0) {
        // жұп сан — қарсыластың отауы қазанға түседі
        s.k[pl] += c;
        s.p[last] = 0;
      } else if (
        c === 3 &&
        s.t[pl] < 0 &&
        last % 9 !== 8 &&
        (s.t[1 - pl] < 0 || s.t[1 - pl] % 9 !== last % 9)
      ) {
        // дәл 3 құмалақ — тұздық
        s.t[pl] = last;
        s.k[pl] += 3;
        s.p[last] = 0;
      }
    }

    s.turn = 1 - pl;

    if (s.k[0] >= WIN || s.k[1] >= WIN) {
      s.over = true;
    } else if (!legal(s).length) {
      // Келесі ойыншының жүрісі жоқ: қалған құмалақтар қарсыластың қазанына кетеді.
      const o = 1 - s.turn;
      for (let j = o * 9; j < o * 9 + 9; j++) {
        s.k[o] += s.p[j];
        s.p[j] = 0;
      }
      s.over = true;
    }
    return s;
  }

  /* ------------------------------------------------------------------ */
  /* Zobrist                                                             */
  /* ------------------------------------------------------------------ */

  const CNT = 18 * 163; // [отау][құмалақ саны]
  const TURN = CNT;
  const TZ0 = CNT + 2;
  const TZ1 = CNT + 21;
  const K0 = CNT + 40;
  const K1 = CNT + 203;
  const OVER = CNT + 366;
  const HASH_N = CNT + 367;

  const R1 = new Int32Array(HASH_N);
  const R2 = new Int32Array(HASH_N);
  (function seed() {
    let x = 0x9e3779b9 | 0;
    const rnd = () => {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      return x | 0;
    };
    for (let i = 0; i < HASH_N; i++) {
      R1[i] = rnd();
      R2[i] = rnd();
    }
  })();

  let _h1 = 0;
  let _h2 = 0;
  function hashState(s) {
    let a = 0;
    let b = 0;
    const p = s.p;
    for (let i = 0; i < 18; i++) {
      const n = p[i];
      if (n) {
        const k = i * 163 + n;
        a ^= R1[k];
        b ^= R2[k];
      }
    }
    a ^= R1[TURN + s.turn];
    b ^= R2[TURN + s.turn];
    a ^= R1[TZ0 + s.t[0] + 1];
    b ^= R2[TZ0 + s.t[0] + 1];
    a ^= R1[TZ1 + s.t[1] + 1];
    b ^= R2[TZ1 + s.t[1] + 1];
    a ^= R1[K0 + s.k[0]];
    b ^= R2[K0 + s.k[0]];
    a ^= R1[K1 + s.k[1]];
    b ^= R2[K1 + s.k[1]];
    if (s.over) {
      a ^= R1[OVER];
      b ^= R2[OVER];
    }
    _h1 = a | 0;
    _h2 = b | 0;
  }

  /* ------------------------------------------------------------------ */
  /* Бағалау (0-ші ойыншы көзімен, "сантиқазан")                         */
  /* ------------------------------------------------------------------ */

  function terminal(s) {
    const d = s.k[0] - s.k[1];
    return d > 0 ? 400000 + d : d < 0 ? -400000 + d : 0;
  }

  // pl-дің бір жүріспен ала алатын ең үлкен материалдық пайдасы.
  function threat(s, pl) {
    const p = s.p;
    const t = s.t;
    const base = pl * 9;
    const ob = (1 - pl) * 9;
    let best = 0;
    for (let i = 0; i < 9; i++) {
      const n = p[base + i];
      if (!n) continue;
      const f = base + i;
      const last = (f + (n === 1 ? 1 : n - 1)) % PITS;
      if (last < ob || last >= ob + 9) continue; // қарсылас жағында емес
      if (last === t[0] || last === t[1]) continue;
      const c = p[last] + 1;
      if (c % 2 === 0) {
        if (c > best) best = c;
      } else if (
        c === 3 &&
        t[pl] < 0 &&
        last % 9 !== 8 &&
        (t[1 - pl] < 0 || t[1 - pl] % 9 !== last % 9)
      ) {
        if (best < 3) best = 3;
      }
    }
    return best;
  }

  // pl-дің барлық алу мүмкіндіктерінің қосындысы (тұздық 3 деп есептеледі).
  function capSum(s, pl) {
    const p = s.p;
    const t = s.t;
    const base = pl * 9;
    const ob = (1 - pl) * 9;
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      const n = p[base + i];
      if (!n) continue;
      const f = base + i;
      const last = (f + (n === 1 ? 1 : n - 1)) % PITS;
      if (last < ob || last >= ob + 9) continue;
      if (last === t[0] || last === t[1]) continue;
      const c = p[last] + 1;
      if (c % 2 === 0) sum += c;
      else if (
        c === 3 &&
        t[pl] < 0 &&
        last % 9 !== 8 &&
        (t[1 - pl] < 0 || t[1 - pl] % 9 !== last % 9)
      )
        sum += 3;
    }
    return sum;
  }

  // Тұздық құны: қарсыластың 9-отауындағы тұздық оның "соңғы отау" ағынын
  // бөгейді, сондықтан сәл қымбат тұрады.
  function tuzW(s, pl) {
    const t = s.t[pl];
    if (t < 0) return 0;
    return 50 + (t % 9 === 8 ? 8 : 0);
  }

  /* ------------------------------------------------------------------ */
  /* Атсырату бағасы (екінші ұту жолы)                                  */
  /* ------------------------------------------------------------------ */

  // pl-дің өз жағындағы (0..8) тас саны.
  function sideStones(s, pl) {
    let n = 0;
    const b = pl * 9;
    for (let i = 0; i < 9; i++) n += s.p[b + i];
    return n;
  }

  // Қарсыласты атсыратуға қаншалықты жақынбыз (0..1).
  // Тақтадағы тас саны ешқашан көбеймейді (тек қазанға кетеді немесе орнын
  // ауыстырады), сондықтан қарсылас жағындағы тас нөлге ұмтылған сайын
  // атсырау жақындайды. Бос отаулардың көбеюі де соған ықпал етеді.
  function asyP(s, pl) {
    const ob = (1 - pl) * 9;
    let opp = 0;
    let pits = 0;
    for (let i = 0; i < 9; i++) {
      const n = s.p[ob + i];
      opp += n;
      if (n) pits++;
    }
    if (!opp) return 0;
    const near = 1 - opp / 81;
    const sparse = 1 - pits / 9;
    return near * near * (0.65 + 0.35 * sparse);
  }

  // Атсырағанда өз жағындағы қалған тас түгел қазанға түседі, сондықтан
  // баға «жақындық × өз тастарым» болып өседі.
  function asyW(s, pl) {
    const a = asyP(s, pl);
    return a ? a * sideStones(s, pl) * 45 : 0;
  }

  // 82-ге жету қиындаған сайын атсырату жолының салмағы артады:
  // қазаннан артта қалсақ — қуып жету қиын, ал қарсылас 81-ге жетсе —
  // 82-ге жету мүмкін емес, атсырату жалғыз жол болып қалады.
  function asyWeight(s, pl) {
    if (s.k[1 - pl] >= WIN - 1) return 3.5;
    const lead = s.k[1 - pl] - s.k[pl];
    return lead > 0 ? 1 + Math.min(2, lead / 25) : 1;
  }

  function ev0(s) {
    if (s.over) return terminal(s);
    const p = s.p;
    let own = 0;
    let opp = 0;
    let open = 0;
    for (let i = 0; i < 9; i++) {
      const a = p[i];
      const b = p[9 + i];
      own += a;
      opp += b;
      if (a) open++;
      if (b) open--;
    }
    let v = (s.k[0] - s.k[1]) * 100; // қазан — ең басты өлшем
    v += (own - opp) * 5; // өз жағындағы тастар
    v += (capSum(s, 0) - capSum(s, 1)) * 3; // алу әлеуеті / қауіп
    v += tuzW(s, 0) - tuzW(s, 1);
    v += 7 * (threat(s, 0) - threat(s, 1));
    v += open * 2; // жүріс таңдауы (ашық отаулар)
    v += s.turn === 0 ? 4 : -4; // темп
    // Атсырату жолы: 82-ге жету қиындағанда бағасы мен салмағы өседі.
    v += asyW(s, 0) * asyWeight(s, 0);
    v -= asyW(s, 1) * asyWeight(s, 1);
    return v;
  }

  function evPl(s, pl) {
    const v = ev0(s);
    return pl === 0 ? v : -v;
  }

  // 100-шкаладағы жеңіс мүмкіндігі (%).
  function wp(v) {
    return 100 / (1 + Math.exp(-v / 300));
  }

  /* ------------------------------------------------------------------ */
  /* Іздеу                                                               */
  /* ------------------------------------------------------------------ */

  const TT = new Map();
  const KILL = [];
  // Тарих эвристикасы: жақ × отау (0..17), әр жақтың өз жүрісі бөлек бағаланады.
  let HIST = new Int32Array(18);
  let nodes = 0;
  let deadline = 0;
  let stopped = false;
  let lastDepth = 0;

  /*
   * Жүрісті кері қайтару: әр түйінде cl(s) арқылы жаңа объект жасаудың
   * орнына позиция стенкаға жазылып, жүрістен кейін сол күйге қайтарылады.
   * Бұл тармақтау жылдамдығын бірнеше есе арттырады, демек тереңдікті де.
   */
  const MAXP = 256;
  const SP = new Int16Array(MAXP * PITS);
  const SK = new Int16Array(MAXP * 2);
  const ST = new Int8Array(MAXP * 2);
  const SU = new Int8Array(MAXP);
  const SOVER = new Uint8Array(MAXP);
  let SPN = 0;

  function snap(s) {
    const b = SPN * PITS;
    const k = SPN * 2;
    const p = s.p;
    for (let i = 0; i < PITS; i++) SP[b + i] = p[i];
    SK[k] = s.k[0];
    SK[k + 1] = s.k[1];
    ST[k] = s.t[0];
    ST[k + 1] = s.t[1];
    SU[SPN] = s.turn;
    SOVER[SPN] = s.over ? 1 : 0;
    SPN++;
  }

  function unsnap(s) {
    SPN--;
    const b = SPN * PITS;
    const k = SPN * 2;
    const p = s.p;
    for (let i = 0; i < PITS; i++) p[i] = SP[b + i];
    s.k[0] = SK[k];
    s.k[1] = SK[k + 1];
    s.t[0] = ST[k];
    s.t[1] = ST[k + 1];
    s.turn = SU[SPN];
    s.over = SOVER[SPN] === 1;
  }

  const now =
    typeof performance !== "undefined" && performance.now
      ? () => performance.now()
      : () => Date.now();

  function timedOut() {
    if (stopped) return true;
    if ((nodes & 511) === 0 && now() > deadline) {
      stopped = true;
      return true;
    }
    return false;
  }

  // Жүрістің бірден алатын пайдасы (есептеусіз, болжам).
  function gainOf(s, i) {
    const pl = s.turn;
    const p = s.p;
    const f = pl * 9 + i;
    const n = p[f];
    if (!n) return 0;
    const last = (f + (n === 1 ? 1 : n - 1)) % PITS;
    if (pl === 0 ? last < 9 : last >= 9) return 0;
    if (last === s.t[0] || last === s.t[1]) return 0;
    const c = p[last] + 1;
    if (c % 2 === 0) return c;
    if (
      c === 3 &&
      s.t[pl] < 0 &&
      last % 9 !== 8 &&
      (s.t[1 - pl] < 0 || s.t[1 - pl] % 9 !== last % 9)
    )
      return 3;
    return 0;
  }

  function orderMoves(s, moves, ttMove, ply) {
    const ks = KILL[ply];
    const scored = [];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      let v;
      if (m === ttMove) v = 1e7;
      else {
        const g = gainOf(s, m);
        v = g > 0 ? 1e6 + g * 1000 : 0;
        if (ks) {
          if (m === ks[0]) v += 9e5;
          else if (m === ks[1]) v += 8e5;
        }
        v += HIST[s.turn * 9 + m];
      }
      scored.push([v, m]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    for (let i = 0; i < moves.length; i++) moves[i] = scored[i][1];
    return moves;
  }

  function quiesce(s, alpha, beta, qd) {
    nodes++;
    if (timedOut()) return 0;
    let stand = evPl(s, s.turn);
    if (s.over || qd >= 4) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;

    const moves = legal(s);
    if (!moves.length) return stand;
    const tactical = [];
    // Қарсылас жағында аз тас қалса, атсыратуға әкелетін «тыныш» жүріс те
    // тактикалық: ойын бірден бітіп, қалған тас қазанға кетеді.
    const gated = sideStones(s, 1 - s.turn) <= 9;
    for (let i = 0; i < moves.length; i++) {
      const g = gainOf(s, moves[i]);
      if (g > 0) tactical.push([g, moves[i]]);
      else if (gated) {
        const c = cl(s);
        mov(c, moves[i]);
        if (c.over) tactical.push([200, moves[i]]);
      }
    }
    if (!tactical.length) return stand;
    tactical.sort((a, b) => b[0] - a[0]);

    for (let i = 0; i < tactical.length; i++) {
      snap(s);
      mov(s, tactical[i][1]);
      const v = -quiesce(s, -beta, -alpha, qd + 1);
      unsnap(s);
      if (stopped) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply) {
    nodes++;
    if (timedOut()) return 0;
    if (s.over) return evPl(s, s.turn); // партия бітті, түрі маңызды емес
    // Қарсылас жағында 3 тастан аз қалса — атсырау бір–екі жүрісте шешіледі,
    // сондықтан соңына дейін қараймыз (ұзарту шектелген, тереңдік өспесін).
    if (ply < 40 && depth <= 2 && sideStones(s, 1 - s.turn) <= 3) depth += 1;
    if (depth <= 0) return quiesce(s, alpha, beta, 0);

    hashState(s);
    const key = _h1;
    const chk = _h2;
    let ttMove = -1;
    const e = TT.get(key);
    if (e && e.h === chk) {
      ttMove = e.m;
      if (e.d >= depth) {
        if (e.f === 0) return e.v;
        if (e.f === 1 && e.v <= alpha) return e.v;
        if (e.f === 2 && e.v >= beta) return e.v;
      }
    }

    const moves = legal(s);
    if (!moves.length) return evPl(s, s.turn);
    orderMoves(s, moves, ttMove, ply);

    const startAlpha = alpha;
    // Late move pruning: тар терезеде (PV емес) тереңдік 1-де соңғы тыныш
    // жүрістер қаралмайды — босаған уақыт тереңдікке жұмсалады.
    const lmp = depth === 1 && beta - alpha <= 1 ? 5 : 0;
    let best = -INF;
    let bestMove = moves[0];
    let flag = 1; // 1 = upper, 0 = exact, 2 = lower
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      // Тыныш па (бірден алатын пайдасы жоқ па) — жүріс жасалмай тұрып есептеледі.
      const quiet = gainOf(s, m) === 0;
      if (lmp && i >= lmp && m !== ttMove && quiet) continue;
      snap(s);
      mov(s, m);
      const c = s;
      let v;
      if (i === 0) {
        v = -negamax(c, depth - 1, -beta, -alpha, ply + 1);
      } else {
        // Late move reduction: кейінгі тыныш жүрістер тайыз ізделеді,
        // альфадан асса — толық тереңдікпен қайта тексеріледі.
        let red = 0;
        if (depth >= 3 && i >= 3 && m !== ttMove && quiet) {
          red = 1;
          if (i >= 6 && depth >= 5) red = 2;
        }
        v = -negamax(c, depth - 1 - red, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && !stopped) {
          v = -negamax(c, depth - 1, -beta, -alpha, ply + 1);
        }
      }
      unsnap(s);
      if (stopped) return 0;
      if (v > best) {
        best = v;
        bestMove = m;
        if (v > alpha) {
          alpha = v;
          flag = 0;
          if (v >= beta) {
            flag = 2;
            break;
          }
        }
      }
    }
    if (best <= startAlpha) flag = 1;

    TT.set(key, { d: depth, v: best, f: flag, m: bestMove, h: chk });
    if (TT.size > 300000) TT.clear();
    if (flag === 2) {
      const ks = KILL[ply] || (KILL[ply] = [-1, -1]);
      if (ks[0] !== bestMove) {
        ks[1] = ks[0];
        ks[0] = bestMove;
      }
      const hi = s.turn * 9 + bestMove;
      if (HIST[hi] < 1e6) HIST[hi] += depth * depth;
    }
    return best;
  }

  // Барлық мүмкін жүрістің бағасы (талдау режимі үшін).
  function root(s, depth, ms) {
    nodes = 0;
    stopped = false;
    deadline = now() + (ms || 900);
    SPN = 0;
    const moves = legal(s);
    const out = [];
    if (!moves.length) return out;
    orderMoves(s, moves, -1, 0);
    for (let i = 0; i < moves.length; i++) {
      const c = cl(s);
      mov(c, moves[i]);
      const v = -negamax(c, Math.max(1, depth) - 1, -INF, INF, 1);
      out.push({ i: moves[i], v });
    }
    out.sort((a, b) => b.v - a.v);
    nodes = 0;
    stopped = false;
    return out;
  }

  // Бір тереңдіктегі түбір жүрістерін тар терезеде іздеу (aspiration).
  // fail — терезе жеткіліксіз болды, шақырушы кеңейтіп қайта іздейді.
  // Талдау үшін: әр түбір жүрісі толық терезеде ізделеді, сондықтан
  // барлық баға дәл (PVS-тің «үзілген» шекаралары емес).
  function searchRootExact(s, moves, depth) {
    const list = [];
    for (let k = 0; k < moves.length; k++) {
      const c = cl(s);
      mov(c, moves[k]);
      const v = -negamax(c, depth - 1, -INF, INF, 1);
      if (stopped) break;
      list.push({ i: moves[k], v });
    }
    return { list, fail: false };
  }

  function searchRoot(s, moves, depth, alphaIn, betaIn) {
    const list = [];
    let alpha = alphaIn;
    for (let k = 0; k < moves.length; k++) {
      const c = cl(s);
      mov(c, moves[k]);
      let v;
      if (k === 0) v = -negamax(c, depth - 1, -betaIn, -alpha, 1);
      else {
        v = -negamax(c, depth - 1, -alpha - 1, -alpha, 1);
        if (v > alpha && v < betaIn && !stopped)
          v = -negamax(c, depth - 1, -betaIn, -alpha, 1);
      }
      if (stopped) break;
      list.push({ i: moves[k], v });
      if (v > alpha) alpha = v;
      if (v >= betaIn) return { list, fail: true };
    }
    return { list, fail: alpha <= alphaIn };
  }

  /*
   * Уақыт шектеулі іздеу. Қайтарады: [{i, v}, ...] — ең жақсы жүріс бірінші.
   * ms — миллисекунд, maxd — ең үлкен тереңдік, onProg — әр тереңдіктен кейін
   * шақырылатын функция ({d, nodes, ms, v}).
   */
  function think(s, ms, maxd, onProg, exact) {
    const t0 = now();
    nodes = 0;
    stopped = false;
    lastDepth = 0;
    deadline = t0 + Math.max(60, ms | 0);
    SPN = 0;
    KILL.length = 0;
    HIST = new Int32Array(18);
    if (TT.size > 250000) TT.clear();

    let moves = legal(s);
    if (!moves.length) return [];
    orderMoves(s, moves, -1, 0);

    // бастапқы (тереңдіксіз) бағалар — таймаут болса да көрсетуге болады
    let best = moves.map((m) => {
      const c = cl(s);
      mov(c, m);
      return { i: m, v: evPl(c, s.turn) };
    });
    best.sort((a, b) => b.v - a.v);

    const cap = maxd || 40;
    let prev = null;
    let aw = 350;
    for (let d = 2; d <= cap; ) {
      const wide = d < 4 || prev === null || Math.abs(prev) > 350000;
      const lo = wide ? -INF : prev - aw;
      const hi = wide ? INF : prev + aw;
      const r = exact ? searchRootExact(s, moves, d) : searchRoot(s, moves, d, lo, hi);
      if (r.fail && !wide && !stopped) {
        aw = Math.min(400000, aw * 4); // терезе тар — кеңейтіп қайталаймыз
        continue;
      }
      if (stopped || r.fail || r.list.length !== moves.length) break;
      r.list.sort((a, b) => b.v - a.v);
      best = r.list;
      lastDepth = d;
      prev = best[0].v;
      aw = 350;
      moves = best.map((x) => x.i);
      if (onProg) {
        try {
          onProg({ d, nodes, ms: now() - t0, v: best[0].v });
        } catch (e) {}
      }
      if (Math.abs(best[0].v) > 350000) break; // нәтиже анық
      if (now() > deadline) break;
      d++;
    }

    const out = best.map((x) => ({ i: x.i, v: x.v }));
    out.depth = lastDepth;
    out.nodes = nodes;
    out.ms = now() - t0;
    nodes = 0;
    stopped = false;
    return out;
  }

  function resetTT() {
    TT.clear();
  }

  return {
    init,
    cl,
    clone: cl,
    legal,
    mov,
    ev0,
    evPl,
    wp,
    asyW,
    asyP,
    sideStones,
    root,
    think,
    resetTT,
    info: () => ({ nodes, depth: lastDepth, tt: TT.size }),
  };
});
