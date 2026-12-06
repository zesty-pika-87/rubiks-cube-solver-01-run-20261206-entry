// Faithful TypeScript port of min2phase Util.java
// Original: Copyright (C) 2015 Shuang Chen, GPL-3.0-or-later.
// This port is a hand-written line-by-line translation (no code copied from
// any other entry). Java int semantics are preserved via Int32Array / |0.

// ---- global switches (Search.USE_TWIST_FLIP_PRUN etc.) ----
export const USE_TWIST_FLIP_PRUN = true;
export const USE_COMBP_PRUN = USE_TWIST_FLIP_PRUN;
export const USE_CONJ_PRUN = USE_TWIST_FLIP_PRUN;

// ---- coordinate sizes ----
export const N_SLICE = 495;
export const N_TWIST = 2187;
export const N_TWIST_SYM = 324;
export const N_FLIP = 2048;
export const N_FLIP_SYM = 336;
export const N_PERM = 40320;
export const N_PERM_SYM = 2768;
export const N_MPERM = 24;
export const N_COMB = USE_COMBP_PRUN ? 140 : 70;
export const P2_PARITY_MOVE = USE_COMBP_PRUN ? 0xA5 : 0;

// ---- verbose flags (Search.*) ----
export const USE_SEPARATOR = 0x1;
export const INVERSE_SOLUTION = 0x2;
export const APPEND_LENGTH = 0x4;
export const OPTIMAL_SOLUTION = 0x8;

// ---- moves (std order) ----
export const Ux1 = 0; export const Ux2 = 1; export const Ux3 = 2;
export const Rx1 = 3; export const Rx2 = 4; export const Rx3 = 5;
export const Fx1 = 6; export const Fx2 = 7; export const Fx3 = 8;
export const Dx1 = 9; export const Dx2 = 10; export const Dx3 = 11;
export const Lx1 = 12; export const Lx2 = 13; export const Lx3 = 14;
export const Bx1 = 15; export const Bx2 = 16; export const Bx3 = 17;

// ---- facelet centers (for verify) ----
export const U5 = 4; export const R5 = 13; export const F5 = 22;
export const D5 = 31; export const L5 = 40; export const B5 = 49;

// ---- colors ----
export const U = 0; export const R = 1; export const F = 2;
export const D = 3; export const L = 4; export const B = 5;

export const cornerFacelet: number[][] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
export const edgeFacelet: number[][] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];

export const move2str: string[] = [
  "U ", "U2", "U'", "R ", "R2", "R'", "F ", "F2", "F'",
  "D ", "D2", "D'", "L ", "L2", "L'", "B ", "B2", "B'",
];
export const ud2std: number[] = [Ux1, Ux2, Ux3, Rx2, Fx2, Dx1, Dx2, Dx3, Lx2, Bx2, Rx1, Rx3, Fx1, Fx3, Lx1, Lx3, Bx1, Bx3];
export const std2ud: number[] = new Array(18);
export const ckmv2bit: number[] = new Array(11);
export const Cnk: number[][] = [];
for (let i = 0; i < 13; i++) Cnk.push(new Array(13).fill(0));

for (let i = 0; i < 18; i++) std2ud[ud2std[i]] = i;
for (let i = 0; i < 10; i++) {
  const ix = (ud2std[i] / 3) | 0;
  ckmv2bit[i] = 0;
  for (let j = 0; j < 10; j++) {
    const jx = (ud2std[j] / 3) | 0;
    ckmv2bit[i] |= ((ix === jx) || ((ix % 3 === jx % 3) && (ix >= jx)) ? 1 : 0) << j;
  }
}
ckmv2bit[10] = 0;
for (let i = 0; i < 13; i++) {
  Cnk[i][0] = Cnk[i][i] = 1;
  for (let j = 1; j < i; j++) Cnk[i][j] = Cnk[i - 1][j - 1] + Cnk[i - 1][j];
}

// A cubie cube in structural form (ca/ea arrays) — used so Util does not
// need to import CubieCube (avoids a circular import).
export interface CubieLike { ca: Int32Array; ea: Int32Array; }

export class Solution {
  length = 0;
  depth1 = 0;
  verbose = 0;
  urfIdx = 0;
  moves: Int32Array = new Int32Array(31);

  setArgs(verbose: number, urfIdx: number, depth1: number): void {
    this.verbose = verbose;
    this.urfIdx = urfIdx;
    this.depth1 = depth1;
  }

  appendSolMove(curMove: number): void {
    if (this.length === 0) {
      this.moves[this.length++] = curMove;
      return;
    }
    const axisCur = (curMove / 3) | 0;
    const axisLast = (this.moves[this.length - 1] / 3) | 0;
    if (axisCur === axisLast) {
      const pow = (curMove % 3 + this.moves[this.length - 1] % 3 + 1) % 4;
      if (pow === 3) {
        this.length--;
      } else {
        this.moves[this.length - 1] = axisCur * 3 + pow;
      }
      return;
    }
    if (this.length > 1
      && axisCur % 3 === axisLast % 3
      && axisCur === ((this.moves[this.length - 2] / 3) | 0)) {
      const pow = (curMove % 3 + this.moves[this.length - 2] % 3 + 1) % 4;
      if (pow === 3) {
        this.moves[this.length - 2] = this.moves[this.length - 1];
        this.length--;
      } else {
        this.moves[this.length - 2] = axisCur * 3 + pow;
      }
      return;
    }
    this.moves[this.length++] = curMove;
  }
}

export function toCubieCube(f: Int32Array, ccRet: CubieLike): void {
  for (let i = 0; i < 8; i++) ccRet.ca[i] = 0;
  for (let i = 0; i < 12; i++) ccRet.ea[i] = 0;
  let col1: number, col2: number;
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    for (; ori < 3; ori++) {
      if (f[cornerFacelet[i][ori]] === U || f[cornerFacelet[i][ori]] === D) break;
    }
    col1 = f[cornerFacelet[i][(ori + 1) % 3]];
    col2 = f[cornerFacelet[i][(ori + 2) % 3]];
    for (let j = 0; j < 8; j++) {
      if (col1 === ((cornerFacelet[j][1] / 9) | 0) && col2 === ((cornerFacelet[j][2] / 9) | 0)) {
        ccRet.ca[i] = ((ori % 3) << 3) | j;
        break;
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      if (f[edgeFacelet[i][0]] === ((edgeFacelet[j][0] / 9) | 0)
        && f[edgeFacelet[i][1]] === ((edgeFacelet[j][1] / 9) | 0)) {
        ccRet.ea[i] = j << 1;
        break;
      }
      if (f[edgeFacelet[i][0]] === ((edgeFacelet[j][1] / 9) | 0)
        && f[edgeFacelet[i][1]] === ((edgeFacelet[j][0] / 9) | 0)) {
        ccRet.ea[i] = (j << 1) | 1;
        break;
      }
    }
  }
}

export function toFaceCube(cc: CubieLike): string {
  const f: string[] = new Array(54);
  const ts = ['U', 'R', 'F', 'D', 'L', 'B'];
  for (let i = 0; i < 54; i++) f[i] = ts[(i / 9) | 0];
  for (let c = 0; c < 8; c++) {
    const j = cc.ca[c] & 0x7;
    const ori = cc.ca[c] >> 3;
    for (let n = 0; n < 3; n++) {
      f[cornerFacelet[c][(n + ori) % 3]] = ts[((cornerFacelet[j][n] / 9) | 0)];
    }
  }
  for (let e = 0; e < 12; e++) {
    const j = cc.ea[e] >> 1;
    const ori = cc.ea[e] & 1;
    for (let n = 0; n < 2; n++) {
      f[edgeFacelet[e][(n + ori) % 2]] = ts[((edgeFacelet[j][n] / 9) | 0)];
    }
  }
  return f.join('');
}

export function getNParity(idx: number, n: number): number {
  let p = 0;
  for (let i = n - 2; i >= 0; i--) {
    p ^= idx % (n - i);
    idx = (idx / (n - i)) | 0;
  }
  return p & 1;
}

export function setVal(val0: number, val: number, isEdge: boolean): number {
  return isEdge ? ((val << 1) | (val0 & 1)) : (val | (val0 & ~7));
}

export function getVal(val0: number, isEdge: boolean): number {
  return isEdge ? val0 >> 1 : val0 & 7;
}

// Lehmer-code permutation rank (equivalent to the Java 64-bit nibble trick).
export function getNPerm(arr: Int32Array, n: number, isEdge: boolean): number {
  let idx = 0;
  const used = new Uint8Array(16);
  for (let i = 0; i < n - 1; i++) {
    const v = getVal(arr[i], isEdge);
    let rank = 0;
    for (let j = 0; j < v; j++) if (used[j] === 0) rank++;
    idx = idx * (n - i) + rank;
    used[v] = 1;
  }
  return idx;
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320, 362880, 3628800, 39916800];

export function setNPerm(arr: Int32Array, idx: number, n: number, isEdge: boolean): void {
  const rem: number[] = [];
  for (let i = 0; i < n; i++) rem.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const d = (idx / f) | 0;
    idx -= d * f;
    arr[i] = setVal(arr[i], rem[d], isEdge);
    rem.splice(d, 1);
  }
}

export function getComb(arr: Int32Array, mask: number, isEdge: boolean): number {
  const end = arr.length - 1;
  let idxC = 0, r = 4;
  for (let i = end; i >= 0; i--) {
    const perm = getVal(arr[i], isEdge);
    if ((perm & 0xc) === mask) idxC += Cnk[i][r--];
  }
  return idxC;
}

export function setComb(arr: Int32Array, idxC: number, mask: number, isEdge: boolean): void {
  const end = arr.length - 1;
  let r = 4, fill = end;
  for (let i = end; i >= 0; i--) {
    if (idxC >= Cnk[i][r]) {
      idxC -= Cnk[i][r--];
      arr[i] = setVal(arr[i], r | mask, isEdge);
    } else {
      if ((fill & 0xc) === mask) fill -= 4;
      arr[i] = setVal(arr[i], fill--, isEdge);
    }
  }
}
