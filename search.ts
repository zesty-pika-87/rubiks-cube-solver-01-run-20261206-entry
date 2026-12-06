// Faithful TypeScript port of min2phase Search.java (non-optimal search path)
// Original: Copyright (C) 2015 Shuang Chen, GPL-3.0-or-later.
// Hand-written line-by-line translation. searchopt()/phase1opt() are NOT
// ported (only needed for optimal solving, not for this bounty).

import * as U from './util.ts';
import * as C from './cubie.ts';
import * as K from './coord.ts';

export const MAX_PRE_MOVES = 20;
export const TRY_INVERSE = true;
export const TRY_THREE_AXES = true;
export const MIN_P1LENGTH_PRE = 7;
export const MAX_DEPTH2 = 12;

export interface SolveResult {
  moves: number[] | null;
  error: string | null;
  probes: number;
  length: number;
  urfIdx: number;
}

export class Search {
  move: Int32Array = new Int32Array(31);
  nodeUD: K.CoordCube[] = [];
  selfSym = 0;
  conjMask = 0;
  urfIdx = 0;
  // Order in which the 6 orientations (3 axes x forward/inverse) are tried
  // at each length1. Default = Java order. Permuting this changes the DFS
  // exploration order and thus which solutions are found within probeMin.
  urfOrder: number[] = [0, 1, 2, 3, 4, 5];
  length1 = 0;
  depth1 = 0;
  maxDep2 = 0;
  solLen = 0;
  solution: U.Solution | null = null;
  probe = 0;
  probeMax = 0;
  probeMin = 0;
  verbose = 0;
  valid1 = 0;
  allowShorter = false;
  // Cap on pre-moves tried before phase 1 (Java default MAX_PRE_MOVES=20).
  // 0 disables pre-moves: all probes go to the direct phase-1 path.
  preMovesLimit = MAX_PRE_MOVES;
  cc: C.CubieCube = new C.CubieCube();
  urfCubieCube: C.CubieCube[] = [];
  urfCoordCube: K.CoordCube[] = [];
  phase1Cubie: C.CubieCube[] = [];
  preMoveCubes: C.CubieCube[] = [];
  preMoves: Int32Array = new Int32Array(MAX_PRE_MOVES);
  preMoveLen = 0;
  maxPreMoves = 0;
  isRec = false;

  constructor() {
    for (let i = 0; i < 21; i++) {
      this.nodeUD.push(new K.CoordCube());
      this.phase1Cubie.push(new C.CubieCube());
    }
    for (let i = 0; i < 6; i++) {
      this.urfCubieCube.push(new C.CubieCube());
      this.urfCoordCube.push(new K.CoordCube());
    }
    for (let i = 0; i <= MAX_PRE_MOVES; i++) this.preMoveCubes.push(new C.CubieCube());
  }

  solve(facelets: string, maxDepth: number, probeMax: number, probeMin: number, verbose = 0): SolveResult {
    const check = this.verify(facelets);
    if (check !== 0) {
      return { moves: null, error: 'Error ' + Math.abs(check), probes: 0, length: 0, urfIdx: -1 };
    }
    this.solLen = maxDepth + 1;
    this.probe = 0;
    this.probeMax = probeMax;
    this.probeMin = Math.min(probeMin, probeMax);
    this.verbose = verbose;
    this.solution = null;
    this.isRec = false;

    K.init(false);
    this.initSearch();

    const res = this.search();
    if (res === 'OK' && this.solution !== null) {
      return { moves: this.solutionMoves(), error: null, probes: this.probe, length: this.solLen, urfIdx: this.urfIdx };
    }
    return { moves: null, error: res, probes: this.probe, length: 0, urfIdx: -1 };
  }

  // Convert the stored Solution to standard-orientation moves
  // (mirrors Util.Solution.toString without the string formatting).
  solutionMoves(): number[] | null {
    if (this.solution === null) return null;
    const sol = this.solution;
    const urf = (this.verbose & U.INVERSE_SOLUTION) !== 0 ? (sol.urfIdx + 3) % 6 : sol.urfIdx;
    const out: number[] = [];
    if (urf < 3) {
      for (let s = 0; s < sol.length; s++) out.push(C.urfMove[urf][sol.moves[s]]);
    } else {
      for (let s = sol.length - 1; s >= 0; s--) out.push(C.urfMove[urf][sol.moves[s]]);
    }
    return out;
  }

  initSearch(): void {
    this.conjMask = (TRY_INVERSE ? 0 : 0x38) | (TRY_THREE_AXES ? 0 : 0x36);
    this.selfSym = this.cc.selfSymmetry();
    const s = this.selfSym;
    this.conjMask |= (Math.floor(s / 65536) % 65536 !== 0) ? 0x12 : 0;
    this.conjMask |= (Math.floor(s / 4294967296) % 65536 !== 0) ? 0x24 : 0;
    this.conjMask |= (Math.floor(s / 281474976710656) % 65536 !== 0) ? 0x38 : 0;
    this.selfSym = s % 281474976710656;
    this.maxPreMoves = this.conjMask > 7 ? 0 : this.preMovesLimit;

    for (let i = 0; i < 6; i++) {
      this.urfCubieCube[i].copy(this.cc);
      this.urfCoordCube[i].setWithPrun(this.urfCubieCube[i], 20);
      this.cc.URFConjugate();
      if (i % 3 === 2) this.cc.invCubieCube();
    }
  }

  verify(facelets: string): number {
    let count = 0x000000;
    const f = new Int32Array(54);
    try {
      const center = [
        facelets.charAt(U.U5), facelets.charAt(U.R5), facelets.charAt(U.F5),
        facelets.charAt(U.D5), facelets.charAt(U.L5), facelets.charAt(U.B5),
      ].join('');
      for (let i = 0; i < 54; i++) {
        f[i] = center.indexOf(facelets.charAt(i));
        if (f[i] === -1) return -1;
        count += 1 << (f[i] << 2);
      }
    } catch (e) {
      return -1;
    }
    if (count !== 0x999999) return -1;
    U.toCubieCube(f, this.cc);
    return this.cc.verify();
  }

  phase1PreMoves(maxl: number, lm: number, cc: C.CubieCube, ssym: number): number {
    this.preMoveLen = this.maxPreMoves - maxl;
    if (this.isRec ? this.depth1 === this.length1 - this.preMoveLen
      : (this.preMoveLen === 0 || ((0x36FB7 >> lm) & 1) === 0)) {
      this.depth1 = this.length1 - this.preMoveLen;
      this.phase1Cubie[0] = cc;
      this.allowShorter = this.depth1 === MIN_P1LENGTH_PRE && this.preMoveLen !== 0;

      if (this.nodeUD[this.depth1 + 1].setWithPrun(cc, this.depth1)
        && this.phase1(this.nodeUD[this.depth1 + 1], ssym, this.depth1, -1) === 0) {
        return 0;
      }
    }

    if (maxl === 0 || this.preMoveLen + MIN_P1LENGTH_PRE >= this.length1) return 1;

    let skipMoves = C.CubieCube.getSkipMoves(ssym);
    if (maxl === 1 || this.preMoveLen + 1 + MIN_P1LENGTH_PRE >= this.length1) {
      skipMoves |= 0x36FB7;
    }

    lm = (((lm / 3) | 0) * 3);
    for (let m = 0; m < 18; m++) {
      if (m === lm || m === lm - 9 || m === lm + 9) {
        m += 2;
        continue;
      }
      if ((this.isRec && m !== this.preMoves[this.maxPreMoves - maxl])
        || (skipMoves & (1 << m)) !== 0) {
        continue;
      }
      C.CubieCube.CornMult(C.moveCube[m], cc, this.preMoveCubes[maxl]);
      C.CubieCube.EdgeMult(C.moveCube[m], cc, this.preMoveCubes[maxl]);
      this.preMoves[this.maxPreMoves - maxl] = m;
      const ret = this.phase1PreMoves(maxl - 1, m, this.preMoveCubes[maxl], ssym & C.moveCubeSym[m]);
      if (ret === 0) return 0;
    }
    return 1;
  }

  search(): string {
    for (this.length1 = this.isRec ? this.length1 : 0; this.length1 < this.solLen; this.length1++) {
      this.maxDep2 = Math.min(MAX_DEPTH2, this.solLen - this.length1 - 1);
      for (let oi = 0; oi < 6; oi++) {
        this.urfIdx = this.urfOrder[oi];
        if ((this.conjMask & (1 << this.urfIdx)) !== 0) continue;
        if (this.phase1PreMoves(this.maxPreMoves, -30, this.urfCubieCube[this.urfIdx], (this.selfSym % 65536) | 0) === 0) {
          return this.solution === null ? 'Error 8' : 'OK';
        }
      }
    }
    return this.solution === null ? 'Error 7' : 'OK';
  }

  initPhase2Pre(): number {
    this.isRec = false;
    if (this.probe >= (this.solution === null ? this.probeMax : this.probeMin)) return 0;
    ++this.probe;

    for (let i = this.valid1; i < this.depth1; i++) {
      C.CubieCube.CornMult(this.phase1Cubie[i], C.moveCube[this.move[i]], this.phase1Cubie[i + 1]);
      C.CubieCube.EdgeMult(this.phase1Cubie[i], C.moveCube[this.move[i]], this.phase1Cubie[i + 1]);
    }
    this.valid1 = this.depth1;

    let p2corn = this.phase1Cubie[this.depth1].getCPermSym();
    let p2csym = p2corn & 0xf;
    p2corn >>= 4;
    let p2edge = this.phase1Cubie[this.depth1].getEPermSym();
    let p2esym = p2edge & 0xf;
    p2edge >>= 4;
    let p2mid = this.phase1Cubie[this.depth1].getMPerm();
    let edgei = C.CubieCube.getPermSymInv(p2edge, p2esym, false);
    let corni = C.CubieCube.getPermSymInv(p2corn, p2csym, true);

    const lastMove = this.depth1 === 0 ? -1 : this.move[this.depth1 - 1];
    const lastPre = this.preMoveLen === 0 ? -1 : this.preMoves[this.preMoveLen - 1];

    let ret = 0;
    const p2switchMax = (this.preMoveLen === 0 ? 1 : 2) * (this.depth1 === 0 ? 1 : 2);
    for (let p2switch = 0, p2switchMask = (1 << p2switchMax) - 1; p2switch < p2switchMax; p2switch++) {
      if (((p2switchMask >> p2switch) & 1) !== 0) {
        p2switchMask &= ~(1 << p2switch);
        ret = this.initPhase2(p2corn, p2csym, p2edge, p2esym, p2mid, edgei, corni);
        if (ret === 0 || ret > 2) break;
        else if (ret === 2) p2switchMask &= 0x4 << p2switch;
      }
      if (p2switchMask === 0) break;
      if ((p2switch & 1) === 0 && this.depth1 > 0) {
        const m = U.std2ud[(((lastMove / 3) | 0) * 3) + 1];
        this.move[this.depth1 - 1] = U.ud2std[m] * 2 - this.move[this.depth1 - 1];

        p2mid = K.MPermMove[p2mid][m];
        p2corn = K.CPermMove[p2corn][C.SymMoveUD[p2csym][m]];
        p2csym = C.SymMult[p2corn & 0xf][p2csym];
        p2corn >>= 4;
        p2edge = K.EPermMove[p2edge][C.SymMoveUD[p2esym][m]];
        p2esym = C.SymMult[p2edge & 0xf][p2esym];
        p2edge >>= 4;
        corni = C.CubieCube.getPermSymInv(p2corn, p2csym, true);
        edgei = C.CubieCube.getPermSymInv(p2edge, p2esym, false);
      } else if (this.preMoveLen > 0) {
        const m = U.std2ud[(((lastPre / 3) | 0) * 3) + 1];
        this.preMoves[this.preMoveLen - 1] = U.ud2std[m] * 2 - this.preMoves[this.preMoveLen - 1];

        p2mid = C.MPermInv[K.MPermMove[C.MPermInv[p2mid]][m]];
        p2corn = K.CPermMove[corni >> 4][C.SymMoveUD[corni & 0xf][m]];
        corni = (p2corn & ~0xf) | C.SymMult[p2corn & 0xf][corni & 0xf];
        p2corn = C.CubieCube.getPermSymInv(corni >> 4, corni & 0xf, true);
        p2csym = p2corn & 0xf;
        p2corn >>= 4;
        p2edge = K.EPermMove[edgei >> 4][C.SymMoveUD[edgei & 0xf][m]];
        edgei = (p2edge & ~0xf) | C.SymMult[p2edge & 0xf][edgei & 0xf];
        p2edge = C.CubieCube.getPermSymInv(edgei >> 4, edgei & 0xf, false);
        p2esym = p2edge & 0xf;
        p2edge >>= 4;
      }
    }
    if (this.depth1 > 0) this.move[this.depth1 - 1] = lastMove;
    if (this.preMoveLen > 0) this.preMoves[this.preMoveLen - 1] = lastPre;
    return ret === 0 ? 0 : 2;
  }

  initPhase2(p2corn: number, p2csym: number, p2edge: number, p2esym: number, p2mid: number, edgei: number, corni: number): number {
    const prun = Math.max(
      K.getPruning(K.EPermCCombPPrun,
        ((edgei >> 4) * U.N_COMB) + K.CCombPConj[C.Perm2CombP[corni >> 4] & 0xff][C.SymMultInv[edgei & 0xf][corni & 0xf]]),
      Math.max(
        K.getPruning(K.EPermCCombPPrun,
          p2edge * U.N_COMB + K.CCombPConj[C.Perm2CombP[p2corn] & 0xff][C.SymMultInv[p2esym][p2csym]]),
        K.getPruning(K.MCPermPrun,
          p2corn * U.N_MPERM + K.MPermConj[p2mid][p2csym])));

    if (prun > this.maxDep2) return prun - this.maxDep2;

    let depth2: number;
    for (depth2 = this.maxDep2; depth2 >= prun; depth2--) {
      const ret = this.phase2(p2edge, p2esym, p2corn, p2csym, p2mid, depth2, this.depth1, 10);
      if (ret < 0) break;
      depth2 -= ret;
      this.solLen = 0;
      this.solution = new U.Solution();
      this.solution.setArgs(this.verbose, this.urfIdx, this.depth1);
      for (let i = 0; i < this.depth1 + depth2; i++) this.solution.appendSolMove(this.move[i]);
      for (let i = this.preMoveLen - 1; i >= 0; i--) this.solution.appendSolMove(this.preMoves[i]);
      this.solLen = this.solution.length;
    }

    if (depth2 !== this.maxDep2) {
      this.maxDep2 = Math.min(MAX_DEPTH2, this.solLen - this.length1 - 1);
      return this.probe >= this.probeMin ? 0 : 1;
    }
    return 1;
  }

  phase1(node: K.CoordCube, ssym: number, maxl: number, lm: number): number {
    if (node.prun === 0 && maxl < 5) {
      if (this.allowShorter || maxl === 0) {
        this.depth1 -= maxl;
        const ret = this.initPhase2Pre();
        this.depth1 += maxl;
        return ret;
      } else {
        return 1;
      }
    }

    const skipMoves = C.CubieCube.getSkipMoves(ssym);

    for (let axis = 0; axis < 18; axis += 3) {
      if (axis === lm || axis === lm - 9) continue;
      for (let power = 0; power < 3; power++) {
        const m = axis + power;

        if ((this.isRec && m !== this.move[this.depth1 - maxl])
          || (skipMoves !== 0 && (skipMoves & (1 << m)) !== 0)) {
          continue;
        }

        let prun = this.nodeUD[maxl].doMovePrun(node, m, true);
        if (prun > maxl) break;
        else if (prun === maxl) continue;

        if (U.USE_CONJ_PRUN) {
          prun = this.nodeUD[maxl].doMovePrunConj(node, m);
          if (prun > maxl) break;
          else if (prun === maxl) continue;
        }

        this.move[this.depth1 - maxl] = m;
        this.valid1 = Math.min(this.valid1, this.depth1 - maxl);
        const ret = this.phase1(this.nodeUD[maxl], ssym & C.moveCubeSym[m], maxl - 1, axis);
        if (ret === 0) return 0;
        else if (ret >= 2) break;
      }
    }
    return 1;
  }

  // -1: no solution found
  // X: solution with X moves shorter than expectation; length = depth - X
  phase2(edge: number, esym: number, corn: number, csym: number, mid: number, maxl: number, depth: number, lm: number): number {
    if (edge === 0 && corn === 0 && mid === 0) return maxl;
    const moveMask = U.ckmv2bit[lm];
    for (let m = 0; m < 10; m++) {
      if (((moveMask >> m) & 1) !== 0) {
        m += (0x42 >> m) & 3;
        continue;
      }
      const midx = K.MPermMove[mid][m];
      let cornx = K.CPermMove[corn][C.SymMoveUD[csym][m]];
      const csymx = C.SymMult[cornx & 0xf][csym];
      cornx >>= 4;
      let edgex = K.EPermMove[edge][C.SymMoveUD[esym][m]];
      const esymx = C.SymMult[edgex & 0xf][esym];
      edgex >>= 4;
      const edgei = C.CubieCube.getPermSymInv(edgex, esymx, false);
      const corni = C.CubieCube.getPermSymInv(cornx, csymx, true);

      let prun = K.getPruning(K.EPermCCombPPrun,
        ((edgei >> 4) * U.N_COMB) + K.CCombPConj[C.Perm2CombP[corni >> 4] & 0xff][C.SymMultInv[edgei & 0xf][corni & 0xf]]);
      if (prun > maxl + 1) return maxl - prun + 1;
      else if (prun >= maxl) {
        m += ((0x42 >> m) & 3) & (maxl - prun);
        continue;
      }
      prun = Math.max(
        K.getPruning(K.MCPermPrun, cornx * U.N_MPERM + K.MPermConj[midx][csymx]),
        K.getPruning(K.EPermCCombPPrun,
          edgex * U.N_COMB + K.CCombPConj[C.Perm2CombP[cornx] & 0xff][C.SymMultInv[esymx][csymx]]));
      if (prun >= maxl) {
        m += ((0x42 >> m) & 3) & (maxl - prun);
        continue;
      }
      const ret = this.phase2(edgex, esymx, cornx, csymx, midx, maxl - 1, depth + 1, m);
      if (ret >= 0) {
        this.move[depth] = U.ud2std[m];
        return ret;
      }
      if (ret < -2) break;
      if (ret < -1) {
        m += (0x42 >> m) & 3;
      }
    }
    return -1;
  }
}
