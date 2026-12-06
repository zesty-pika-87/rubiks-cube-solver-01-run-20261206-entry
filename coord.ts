// Faithful TypeScript port of min2phase CoordCube.java
// Original: Copyright (C) 2015 Shuang Chen, GPL-3.0-or-later.
// Hand-written line-by-line translation. Java int semantics via Int32Array/|0.

import * as U from './util.ts';
import * as C from './cubie.ts';

export const N_MOVES = 18;
export const N_MOVES2 = 10;

// phase 1 move tables
export const UDSliceMove: Int32Array[] = [];
export const TwistMove: Int32Array[] = [];
export const FlipMove: Int32Array[] = [];
export const UDSliceConj: Int32Array[] = [];
for (let i = 0; i < U.N_SLICE; i++) { UDSliceMove.push(new Int32Array(N_MOVES)); UDSliceConj.push(new Int32Array(8)); }
for (let i = 0; i < U.N_TWIST_SYM; i++) TwistMove.push(new Int32Array(N_MOVES));
for (let i = 0; i < U.N_FLIP_SYM; i++) FlipMove.push(new Int32Array(N_MOVES));

// phase 1 pruning tables (4-bit packed)
export const UDSliceTwistPrun: Int32Array = new Int32Array(((U.N_SLICE * U.N_TWIST_SYM / 8) | 0) + 1);
export const UDSliceFlipPrun: Int32Array = new Int32Array(((U.N_SLICE * U.N_FLIP_SYM / 8) | 0) + 1);
export const TwistFlipPrun: Int32Array = U.USE_TWIST_FLIP_PRUN
  ? new Int32Array(((U.N_FLIP * U.N_TWIST_SYM / 8) | 0) + 1) : new Int32Array(0);

// phase 2 move tables
export const CPermMove: Int32Array[] = [];
export const EPermMove: Int32Array[] = [];
export const MPermMove: Int32Array[] = [];
export const MPermConj: Int32Array[] = [];
export const CCombPConj: Int32Array[] = [];
for (let i = 0; i < U.N_PERM_SYM; i++) { CPermMove.push(new Int32Array(N_MOVES2)); EPermMove.push(new Int32Array(N_MOVES2)); }
for (let i = 0; i < U.N_MPERM; i++) { MPermMove.push(new Int32Array(N_MOVES2)); MPermConj.push(new Int32Array(16)); }
for (let i = 0; i < U.N_COMB; i++) CCombPConj.push(new Int32Array(16));
export let CCombPMove: Int32Array[] = [];

// phase 2 pruning tables (4-bit packed)
export const MCPermPrun: Int32Array = new Int32Array(((U.N_MPERM * U.N_PERM_SYM / 8) | 0) + 1);
export const EPermCCombPPrun: Int32Array = new Int32Array(((U.N_COMB * U.N_PERM_SYM / 8) | 0) + 1);

export let initLevel = 0;

export function init(fullInit: boolean): void {
  if (initLevel === 2 || (initLevel === 1 && !fullInit)) return;
  if (initLevel === 0) {
    C.initPermSym2Raw();
    initCPermMove();
    initEPermMove();
    initMPermMoveConj();
    initCombPMoveConj();
    C.initFlipSym2Raw();
    C.initTwistSym2Raw();
    initFlipMove();
    initTwistMove();
    initUDSliceMoveConj();
  }
  initMCPermPrun(fullInit);
  initPermCombPPrun(fullInit);
  initSliceTwistPrun(fullInit);
  initSliceFlipPrun(fullInit);
  if (U.USE_TWIST_FLIP_PRUN) initTwistFlipPrun(fullInit);
  initLevel = fullInit ? 2 : 1;
}

export function setPruning(table: Int32Array, index: number, value: number): void {
  table[index >> 3] ^= value << (index << 2);
}

export function getPruning(table: Int32Array, index: number): number {
  return (table[index >> 3] >> (index << 2)) & 0xf;
}

export function initUDSliceMoveConj(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_SLICE; i++) {
    c.setUDSlice(i);
    for (let j = 0; j < N_MOVES; j += 3) {
      C.CubieCube.EdgeMult(c, C.moveCube[j], d);
      UDSliceMove[i][j] = d.getUDSlice();
    }
    for (let j = 0; j < 16; j += 2) {
      C.CubieCube.EdgeConjugate(c, C.SymMultInv[0][j], d);
      UDSliceConj[i][j >> 1] = d.getUDSlice();
    }
  }
  for (let i = 0; i < U.N_SLICE; i++) {
    for (let j = 0; j < N_MOVES; j += 3) {
      let udslice = UDSliceMove[i][j];
      for (let k = 1; k < 3; k++) {
        udslice = UDSliceMove[udslice][j];
        UDSliceMove[i][j + k] = udslice;
      }
    }
  }
}

export function initFlipMove(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_FLIP_SYM; i++) {
    c.setFlip(C.FlipS2R[i]);
    for (let j = 0; j < N_MOVES; j++) {
      C.CubieCube.EdgeMult(c, C.moveCube[j], d);
      FlipMove[i][j] = d.getFlipSym();
    }
  }
}

export function initTwistMove(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_TWIST_SYM; i++) {
    c.setTwist(C.TwistS2R[i]);
    for (let j = 0; j < N_MOVES; j++) {
      C.CubieCube.CornMult(c, C.moveCube[j], d);
      TwistMove[i][j] = d.getTwistSym();
    }
  }
}

export function initCPermMove(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_PERM_SYM; i++) {
    c.setCPerm(C.EPermS2R[i]);
    for (let j = 0; j < N_MOVES2; j++) {
      C.CubieCube.CornMult(c, C.moveCube[U.ud2std[j]], d);
      CPermMove[i][j] = d.getCPermSym();
    }
  }
}

export function initEPermMove(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_PERM_SYM; i++) {
    c.setEPerm(C.EPermS2R[i]);
    for (let j = 0; j < N_MOVES2; j++) {
      C.CubieCube.EdgeMult(c, C.moveCube[U.ud2std[j]], d);
      EPermMove[i][j] = d.getEPermSym();
    }
  }
}

export function initMPermMoveConj(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  for (let i = 0; i < U.N_MPERM; i++) {
    c.setMPerm(i);
    for (let j = 0; j < N_MOVES2; j++) {
      C.CubieCube.EdgeMult(c, C.moveCube[U.ud2std[j]], d);
      MPermMove[i][j] = d.getMPerm();
    }
    for (let j = 0; j < 16; j++) {
      C.CubieCube.EdgeConjugate(c, C.SymMultInv[0][j], d);
      MPermConj[i][j] = d.getMPerm();
    }
  }
}

export function initCombPMoveConj(): void {
  const c = new C.CubieCube();
  const d = new C.CubieCube();
  CCombPMove = [];
  for (let i = 0; i < U.N_COMB; i++) CCombPMove.push(new Int32Array(N_MOVES2));
  for (let i = 0; i < U.N_COMB; i++) {
    c.setCComb(i % 70);
    for (let j = 0; j < N_MOVES2; j++) {
      C.CubieCube.CornMult(c, C.moveCube[U.ud2std[j]], d);
      CCombPMove[i][j] = d.getCComb() + 70 * (((U.P2_PARITY_MOVE >> j) & 1) ^ ((i / 70) | 0));
    }
    for (let j = 0; j < 16; j++) {
      C.CubieCube.CornConjugate(c, C.SymMultInv[0][j], d);
      CCombPConj[i][j] = d.getCComb() + 70 * ((i / 70) | 0);
    }
  }
}

export function hasZero(val: number): boolean {
  return ((((val - 0x11111111) | 0) & ~val & 0x88888888) !== 0);
}

// PrunFlag: | MIN_DEPTH | MAX_DEPTH | INV_DEPTH | Padding | P2 | E2C | SYM_SHIFT |
export function initRawSymPrun(
  PrunTable: Int32Array,
  RawMove: Int32Array[] | null, RawConj: Int32Array[] | null,
  SymMove: Int32Array[], SymState: Int32Array,
  PrunFlag: number, fullInit: boolean
): void {
  const SYM_SHIFT = PrunFlag & 0xf;
  const SYM_E2C_MAGIC = ((PrunFlag >> 4) & 1) === 1 ? C.SYM_E2C_MAGIC : 0x00000000;
  const IS_PHASE2 = ((PrunFlag >> 5) & 1) === 1;
  const INV_DEPTH = (PrunFlag >> 8) & 0xf;
  const MAX_DEPTH = (PrunFlag >> 12) & 0xf;
  const MIN_DEPTH = (PrunFlag >> 16) & 0xf;
  const SEARCH_DEPTH = fullInit ? MAX_DEPTH : MIN_DEPTH;

  const SYM_MASK = (1 << SYM_SHIFT) - 1;
  const ISTFP = RawMove === null;
  const N_RAW = ISTFP ? U.N_FLIP : (RawMove as Int32Array[]).length;
  const N_SIZE = N_RAW * SymMove.length;
  const N_MOVES = IS_PHASE2 ? 10 : 18;
  const NEXT_AXIS_MAGIC = N_MOVES === 10 ? 0x42 : 0x92492;

  let depth = getPruning(PrunTable, N_SIZE) - 1;
  let done = 0;

  if (depth === -1) {
    for (let i = 0; i < ((N_SIZE / 8) | 0) + 1; i++) PrunTable[i] = 0x11111111;
    setPruning(PrunTable, 0, 0 ^ 1);
    depth = 0;
    done = 1;
  }

  while (depth < SEARCH_DEPTH) {
    const mask = (((depth + 1) * 0x11111111) ^ 0xffffffff) | 0;
    for (let i = 0; i < PrunTable.length; i++) {
      let val = (PrunTable[i] ^ mask) | 0;
      val = (val & (val >> 1)) | 0;
      PrunTable[i] = (PrunTable[i] + ((val & (val >> 2)) & 0x11111111)) | 0;
    }

    const inv = depth > INV_DEPTH;
    const select = inv ? depth + 2 : depth;
    const selArrMask = (select * 0x11111111) | 0;
    const check = inv ? depth : depth + 2;
    depth++;
    const xorVal = depth ^ (depth + 1);
    let val = 0;
    for (let i = 0; i < N_SIZE; i++, val >>= 4) {
      if ((i & 7) === 0) {
        val = PrunTable[i >> 3];
        if (!hasZero(val ^ selArrMask)) {
          i += 7;
          continue;
        }
      }
      if ((val & 0xf) !== select) continue;
      const raw = i % N_RAW;
      const sym = (i / N_RAW) | 0;
      let flip = 0, fsym = 0;
      if (ISTFP) {
        flip = C.FlipR2S[raw];
        fsym = flip & 7;
        flip >>= 3;
      }

      for (let m = 0; m < N_MOVES; m++) {
        let symx = SymMove[sym][m];
        let rawx: number;
        if (ISTFP) {
          rawx = C.FlipS2RF[
            FlipMove[flip][C.Sym8Move[(m << 3) | fsym]] ^
            fsym ^ (symx & SYM_MASK)];
        } else {
          rawx = (RawConj as Int32Array[])[(RawMove as Int32Array[])[raw][m]][symx & SYM_MASK];
        }
        symx >>= SYM_SHIFT;
        const idx = symx * N_RAW + rawx;
        const prun = getPruning(PrunTable, idx);
        if (prun !== check) {
          if (prun < depth - 1) {
            m += (NEXT_AXIS_MAGIC >> m) & 3;
          }
          continue;
        }
        done++;
        if (inv) {
          setPruning(PrunTable, i, xorVal);
          break;
        }
        setPruning(PrunTable, idx, xorVal);
        for (let j = 1, symState = SymState[symx]; (symState >>= 1) !== 0; j++) {
          if ((symState & 1) !== 1) continue;
          let idxx = symx * N_RAW;
          if (ISTFP) {
            idxx += C.FlipS2RF[C.FlipR2S[rawx] ^ j];
          } else {
            idxx += (RawConj as Int32Array[])[rawx][j ^ ((SYM_E2C_MAGIC >> (j << 1)) & 3)];
          }
          if (getPruning(PrunTable, idxx) === check) {
            setPruning(PrunTable, idxx, xorVal);
            done++;
          }
        }
      }
    }
  }
}

export function initTwistFlipPrun(fullInit: boolean): void {
  initRawSymPrun(TwistFlipPrun, null, null, TwistMove, C.SymStateTwist, 0x19603, fullInit);
}

export function initSliceTwistPrun(fullInit: boolean): void {
  initRawSymPrun(UDSliceTwistPrun, UDSliceMove, UDSliceConj, TwistMove, C.SymStateTwist, 0x69603, fullInit);
}

export function initSliceFlipPrun(fullInit: boolean): void {
  initRawSymPrun(UDSliceFlipPrun, UDSliceMove, UDSliceConj, FlipMove, C.SymStateFlip, 0x69603, fullInit);
}

export function initMCPermPrun(fullInit: boolean): void {
  initRawSymPrun(MCPermPrun, MPermMove, MPermConj, CPermMove, C.SymStatePerm, 0x8ea34, fullInit);
}

export function initPermCombPPrun(fullInit: boolean): void {
  initRawSymPrun(EPermCCombPPrun, CCombPMove, CCombPConj, EPermMove, C.SymStatePerm, 0x7d824, fullInit);
}

const conjScratch = new C.CubieCube();

export class CoordCube {
  twist = 0;
  tsym = 0;
  flip = 0;
  fsym = 0;
  slice = 0;
  prun = 0;
  twistc = 0;
  flipc = 0;

  set(node: CoordCube): void {
    this.twist = node.twist;
    this.tsym = node.tsym;
    this.flip = node.flip;
    this.fsym = node.fsym;
    this.slice = node.slice;
    this.prun = node.prun;
    if (U.USE_CONJ_PRUN) {
      this.twistc = node.twistc;
      this.flipc = node.flipc;
    }
  }

  calcPruning(_isPhase1: boolean): void {
    this.prun = Math.max(
      Math.max(
        getPruning(UDSliceTwistPrun, this.twist * U.N_SLICE + UDSliceConj[this.slice][this.tsym]),
        getPruning(UDSliceFlipPrun, this.flip * U.N_SLICE + UDSliceConj[this.slice][this.fsym])),
      Math.max(
        U.USE_CONJ_PRUN ? getPruning(TwistFlipPrun, ((this.twistc >> 3) << 11) | C.FlipS2RF[this.flipc ^ (this.twistc & 7)]) : 0,
        U.USE_TWIST_FLIP_PRUN ? getPruning(TwistFlipPrun, (this.twist << 11) | C.FlipS2RF[(this.flip << 3) | (this.fsym ^ this.tsym)]) : 0));
  }

  setWithPrun(cc: C.CubieCube, depth: number): boolean {
    this.twist = cc.getTwistSym();
    this.flip = cc.getFlipSym();
    this.tsym = this.twist & 7;
    this.twist = this.twist >> 3;

    this.prun = U.USE_TWIST_FLIP_PRUN
      ? getPruning(TwistFlipPrun, (this.twist << 11) | C.FlipS2RF[this.flip ^ this.tsym]) : 0;
    if (this.prun > depth) return false;

    this.fsym = this.flip & 7;
    this.flip = this.flip >> 3;

    this.slice = cc.getUDSlice();
    this.prun = Math.max(this.prun, Math.max(
      getPruning(UDSliceTwistPrun, this.twist * U.N_SLICE + UDSliceConj[this.slice][this.tsym]),
      getPruning(UDSliceFlipPrun, this.flip * U.N_SLICE + UDSliceConj[this.slice][this.fsym])));
    if (this.prun > depth) return false;

    if (U.USE_CONJ_PRUN) {
      const pc = conjScratch;
      C.CubieCube.CornConjugate(cc, 1, pc);
      C.CubieCube.EdgeConjugate(cc, 1, pc);
      this.twistc = pc.getTwistSym();
      this.flipc = pc.getFlipSym();
      this.prun = Math.max(this.prun,
        getPruning(TwistFlipPrun, ((this.twistc >> 3) << 11) | C.FlipS2RF[this.flipc ^ (this.twistc & 7)]));
    }

    return this.prun <= depth;
  }

  doMovePrun(cc: CoordCube, m: number, _isPhase1: boolean): number {
    this.slice = UDSliceMove[cc.slice][m];

    this.flip = FlipMove[cc.flip][C.Sym8Move[(m << 3) | cc.fsym]];
    this.fsym = (this.flip & 7) ^ cc.fsym;
    this.flip >>= 3;

    this.twist = TwistMove[cc.twist][C.Sym8Move[(m << 3) | cc.tsym]];
    this.tsym = (this.twist & 7) ^ cc.tsym;
    this.twist >>= 3;

    this.prun = Math.max(
      Math.max(
        getPruning(UDSliceTwistPrun, this.twist * U.N_SLICE + UDSliceConj[this.slice][this.tsym]),
        getPruning(UDSliceFlipPrun, this.flip * U.N_SLICE + UDSliceConj[this.slice][this.fsym])),
      U.USE_TWIST_FLIP_PRUN ? getPruning(TwistFlipPrun, (this.twist << 11) | C.FlipS2RF[(this.flip << 3) | (this.fsym ^ this.tsym)]) : 0);
    return this.prun;
  }

  doMovePrunConj(cc: CoordCube, m: number): number {
    m = C.SymMove[3][m];
    this.flipc = FlipMove[cc.flipc >> 3][C.Sym8Move[(m << 3) | (cc.flipc & 7)]] ^ (cc.flipc & 7);
    this.twistc = TwistMove[cc.twistc >> 3][C.Sym8Move[(m << 3) | (cc.twistc & 7)]] ^ (cc.twistc & 7);
    return getPruning(TwistFlipPrun, ((this.twistc >> 3) << 11) | C.FlipS2RF[this.flipc ^ (this.twistc & 7)]);
  }
}
