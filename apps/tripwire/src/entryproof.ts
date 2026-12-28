import type { Day, Ledger } from './ledger.ts';

/** The immutable artifact body. A receipt is invalid if any selected row, rules, input revision, or timestamp has changed.
 *  `gateOn` is left out: it is a later annotation, not part of the selection. stampGateOn() backfills it once the feed's gate
 *  history reaches the data day, often after the seal, and including it broke every receipt sealed before that (12 Dec 2026:
 *  the sealed nights of 3, 4, 7 and 8 Dec read as missed). Every receipt on file was sealed over picks without the field, so
 *  their hashes still match. */
export const entryProofPayload = (ledger: Ledger, d: Day) => JSON.stringify({
  schema: 'tripwire-entry-proof/1', asOf: d.asOf, recorded: d.recorded, rules: d.rules, entryInput: d.entryInput,
  picks: (ledger.proofPicks ?? ledger.picks).filter((p) => p.asOf === d.asOf).map(({ gateOn: _annotation, ...selection }) => selection),
});

// Small FIPS 180-4 SHA-256 for synchronous, identical validation in the writer, the static build and browser book.
// Node crypto independently checks the digest before it is persisted. No signing secret is needed; trust is derived from the authenticated artifact receipt.
const initial = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
const round = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
const rotate = (x: number, n: number) => (x >>> n) | (x << (32 - n));
export function entryProofHash(s: string): string {
  const src = new TextEncoder().encode(s);
  const padded = new Uint8Array(Math.ceil((src.length + 9) / 64) * 64);
  padded.set(src); padded[src.length] = 0x80;
  const data = new DataView(padded.buffer);
  data.setUint32(padded.length - 8, Math.floor(src.length / 0x20000000));
  data.setUint32(padded.length - 4, src.length * 8);
  const words = new Uint32Array(64);
  const state = initial.slice();
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let j = 0; j < 16; j++) words[j] = data.getUint32(offset + j * 4);
    for (let j = 16; j < 64; j++) {
      const a = words[j - 15], b = words[j - 2];
      words[j] = words[j - 16] + (rotate(a, 7) ^ rotate(a, 18) ^ (a >>> 3)) + words[j - 7] + (rotate(b, 17) ^ rotate(b, 19) ^ (b >>> 10));
    }
    let [a,b,c,d,e,f,g,h] = state;
    for (let j = 0; j < 64; j++) {
      const t1 = (h + (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) + ((e & f) ^ (~e & g)) + round[j] + words[j]) >>> 0;
      const t2 = ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      [a,b,c,d,e,f,g,h] = [(t1 + t2) >>> 0,a,b,c,(d + t1) >>> 0,e,f,g];
    }
    [a,b,c,d,e,f,g,h].forEach((word, j) => { state[j] = (state[j] + word) >>> 0; });
  }
  return state.map((v) => v.toString(16).padStart(8, '0')).join('');
}
