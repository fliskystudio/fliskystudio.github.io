/* Mesin bata Flisky Studio. WebGL2 murni, tanpa pustaka luar.
   Satu tumpukan bata yang sama disusun ulang jadi tujuh bentuk mengikuti gulir halaman:
   0 naga + FLISKY, 1 pulau, 2 mobil, 3 rubah, 4 arwana naga, 5 burung + pod, 6 angka 5. */
(() => {
'use strict';
const kanvas = document.getElementById('dunia');
const gl = kanvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) { document.documentElement.classList.add('tanpa3d'); return; }

const N = 1700, NP = 150, NC = 44, SEMUA = N + NP + NC, L = 14;
const PI = Math.PI, { sin, cos, abs, hypot, min, max, floor } = Math;
const tenang = matchMedia('(prefers-reduced-motion:reduce)').matches;
const jepit = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const halus = t => t * t * (3 - 2 * t);
let benih = 7;
const acak = () => { benih = benih + 0x6D2B79F5 | 0; let t = Math.imul(benih ^ benih >>> 15, 1 | benih); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- warna, disimpan linear ---------- */
const simpanan = new Map();
const W = (h, e = 0) => { const k = h + e * 1e9; let w = simpanan.get(k); if (!w) simpanan.set(k, w = [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map(c => Math.pow(c, 2.2)).concat(e)); return w; };

/* ---------- quaternion dan bingkai ---------- */
const Q0 = [0, 0, 0, 1];
const qMul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qX = a => [sin(a/2), 0, 0, cos(a/2)], qY = a => [0, sin(a/2), 0, cos(a/2)], qZ = a => [0, 0, sin(a/2), cos(a/2)];
const qPutar = (q, x, y, z) => { const a = 2*(q[1]*z-q[2]*y), b = 2*(q[2]*x-q[0]*z), c = 2*(q[0]*y-q[1]*x); return [x+q[3]*a+q[1]*c-q[2]*b, y+q[3]*b+q[2]*a-q[0]*c, z+q[3]*c+q[0]*b-q[1]*a]; };
const qArah = (x, y, z) => { const m0 = hypot(x, y, z); x /= m0; y /= m0; z /= m0; const w = 1 + z; if (w < 1e-4) return [0, 1, 0, 0]; const m = hypot(x, y, w); return [-y/m, x/m, 0, w/m]; };
function qBasis(a, b, c, d, e, f, g, h, i) { // kolom X(a,b,c) Y(d,e,f) Z(g,h,i)
  const t = a + e + i; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); return [(f-h)*s, (g-c)*s, (b-d)*s, .25/s]; }
  if (a > e && a > i) { s = 2 * Math.sqrt(1 + a - e - i); return [.25*s, (d+b)/s, (g+c)/s, (f-h)/s]; }
  if (e > i) { s = 2 * Math.sqrt(1 + e - a - i); return [(d+b)/s, .25*s, (h+f)/s, (g-c)/s]; }
  s = 2 * Math.sqrt(1 + i - a - e); return [(g+c)/s, (h+f)/s, .25*s, (b-d)/s];
}
let fx = 0, fy = 0, fz = 0, fa = 0, fb = 0, fc = 0, fd = 1, fs = 1;
const bingkai = (x, y, z, q = Q0, s = 1) => ({ x, y, z, q, s });
const pakai = F => { fx = F.x; fy = F.y; fz = F.z; [fa, fb, fc, fd] = F.q; fs = F.s; };
const poros = (F, px, py, pz, q) => { // putar terhadap titik lokal
  const r = qPutar(q, -px, -py, -pz), w = qPutar(F.q, (r[0]+px)*F.s, (r[1]+py)*F.s, (r[2]+pz)*F.s);
  return bingkai(F.x + w[0], F.y + w[1], F.z + w[2], qMul(F.q, q), F.s);
};
const bintik = Float32Array.from({ length: SEMUA }, () => .86 + acak() * .24);
function taruh(o, i, x, y, z, q, w, h, l, c, k = 1) {
  if (i >= N) return;
  x *= fs; y *= fs; z *= fs;
  const a = q[0], b = q[1], g = q[2], d = q[3], j = i * L, t = bintik[i];
  const tx = 2*(fb*z-fc*y), ty = 2*(fc*x-fa*z), tz = 2*(fa*y-fb*x);
  o[j] = fx+x+fd*tx+fb*tz-fc*ty; o[j+1] = fy+y+fd*ty+fc*tx-fa*tz; o[j+2] = fz+z+fd*tz+fa*ty-fb*tx;
  o[j+3] = w*fs*k; o[j+4] = h*fs*k; o[j+5] = l*fs*k;
  o[j+6] = fd*a+fa*d+fb*g-fc*b; o[j+7] = fd*b-fa*g+fb*d+fc*a; o[j+8] = fd*g+fa*b-fb*a+fc*d; o[j+9] = fd*d-fa*a-fb*b-fc*g;
  o[j+10] = c[0]*t; o[j+11] = c[1]*t; o[j+12] = c[2]*t; o[j+13] = c[3];
}

/* ---------- penyusun bata ---------- */
class Susun {
  constructor() { this.a = []; }
  b(x, y, z, w, h, l, c, g = 0, q = Q0) { this.a.push({ x, y, z, w, h, l, c: Array.isArray(c) ? W(c[0], c[1]) : W(c), g, q }); return this; }
  rantai(x, y, z, d, n, s0, s1, c, g = 0, lk = [0, 0, 0]) {
    let [dx, dy, dz] = d;
    for (let i = 0; i < n; i++) {
      const s = lerp(s0, s1, n > 1 ? i / (n - 1) : 0), m = hypot(dx, dy, dz); dx /= m; dy /= m; dz /= m;
      this.b(x, y, z, s, s, s * 1.5, c, g, qArah(dx, dy, dz));
      x += dx*s*1.15; y += dy*s*1.15; z += dz*s*1.15; dx += lk[0]; dy += lk[1]; dz += lk[2];
    }
    return this;
  }
  voksel(a, b, u, f, g = 0) { // hanya kulit luarnya yang jadi bata
    const n = a.map((v, i) => Math.round((b[i] - v) / u)), c = new Map(), id = (i, j, k) => i + 99 * (j + 99 * k);
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const w = f(a[0] + (i+.5)*u, a[1] + (j+.5)*u, a[2] + (k+.5)*u); if (w != null) c.set(id(i, j, k), w);
    }
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
      const w = c.get(id(i, j, k)); if (w == null) continue;
      const ada = (p, q, r) => p >= 0 && q >= 0 && r >= 0 && c.has(id(p, q, r));
      if (ada(i-1,j,k) && ada(i+1,j,k) && ada(i,j-1,k) && ada(i,j+1,k) && ada(i,j,k-1) && ada(i,j,k+1)) continue;
      const s = u * (.95 + acak() * .13);
      this.b(a[0] + (i+.5)*u, a[1] + (j+.5)*u, a[2] + (k+.5)*u, s, s, s, w, g);
    }
    return this;
  }
  jadi() {
    this.a.sort((p, q) => p.g - q.g);
    this.r = []; this.a.forEach((b, i) => { (this.r[b.g] ||= [i, i])[1] = i + 1; });
    return this;
  }
}
function salin(o, i, S, g, F, k = 1) {
  pakai(F);
  const r = S.r[g]; if (!r) return i;
  for (let n = r[0]; n < r[1]; n++) { const b = S.a[n]; taruh(o, i++, b.x, b.y, b.z, b.q, b.w, b.h, b.l, b.c, k); }
  return i;
}
/* Badan memanjang (naga, ekor, ikan): cincin bata mengikuti kurva P. */
const T = [0, 0, 0], U = [0, 0, 0];
function batang(o, i, n, K, P, ukur, warna, ekstra, tebal = .5, panjang = 1.45) {
  let F;
  for (let j = 0; j < n; j++) {
    const v = j / (n - 1);
    P(v, T); P(v + .012, U);
    let zx = U[0]-T[0], zy = U[1]-T[1], zz = U[2]-T[2]; const m = hypot(zx, zy, zz) || 1; zx /= m; zy /= m; zz /= m;
    let xx = zz, xz = -zx; const mm = hypot(xx, xz) || 1; xx /= mm; xz /= mm;
    F = bingkai(T[0], T[1], T[2], qBasis(xx, 0, xz, zy*xz, zz*xx-zx*xz, -zy*xx, zx, zy, zz));
    pakai(F);
    const [rx, ry] = ukur(v), w = 2*PI*Math.sqrt((rx*rx+ry*ry)/2)/K*1.14, l = m/.012/(n-1)*panjang;
    for (let k = 0; k < K; k++) {
      const h = 2*PI*k/K, s = sin(h), c = cos(h), f = Math.atan2(s*ry, c*rx);
      taruh(o, i++, s*rx, c*ry, 0, qMul(qZ(-f), qX(.2)), w, max(.05, w*tebal), l, warna(j, k, v));
    }
    if (ekstra) i = ekstra(j, v, i, rx, ry, F);
  }
  return [i, F];
}

/* ============================ BENTUK ============================ */
const tunjuk = { x: 0, y: 0, ada: false, v: 0 };
const kamera = { jarak: 20, aspek: 1.6, sx: 0, sy: 0, cy: 0, VP: null };
const FOV = Math.tan(16 * PI / 180);
const duniaTunjuk = () => [(tunjuk.x - kamera.sx) * kamera.jarak * FOV * kamera.aspek, (tunjuk.y - kamera.sy) * kamera.jarak * FOV + kamera.cy];
const demo = {}; for (const k of [2, 3, 4, 5]) demo[k] = { p: 0, tahan: false, selesai: false, teks: '' };
let t = 0;

/* ---------- 0: naga + FLISKY ---------- */
const HURUF = {
  F: ['111111','111111','110000','111110','111110','110000','110000','110000'],
  L: ['110000','110000','110000','110000','110000','110000','111111','111111'],
  I: ['11','11','11','11','11','11','11','11'],
  S: ['011111','111111','110000','111110','011111','000011','111111','111110'],
  K: ['110011','110111','111110','111100','111100','111110','110111','110011'],
  Y: ['110011','110011','111111','011110','001100','001100','001100','001100'],
};
const kata = (() => {
  const S = new Susun(), u = .31; let x = 0;
  for (const h of 'FLISKY') {
    HURUF[h].forEach((b, r) => [...b].forEach((c, k) => {
      if (c === '1') S.b((x+k)*u, (3.5-r)*u, 0, u*.97, u*.97, .56, 0xffffff).b((x+k)*u, (3.5-r)*u - .04, -.24, u*1.95, u*1.95, .34, 0x0c0e13);
    }));
    x += HURUF[h][0].length + 1.25;
  }
  const g = (x - 2.25) * u / 2; S.a.forEach(b => b.x -= g);
  return S.jadi();
})();
const kepalaNaga = (() => {
  const S = new Susun(), M = 0xd81f2f, G = 0x9c1024, E = 0xffb81c, C = 0xfff0cf;
  S.b(0,.1,.06,.62,.46,.6,M).b(0,.3,-.06,.44,.16,.5,G).b(0,.07,.6,.44,.26,.64,M).b(0,.22,.56,.18,.1,.66,E).b(0,.1,.95,.36,.2,.12,G);
  for (const s of [-1, 1]) {
    S.b(s*.34,.0,.12,.16,.36,.5,G).b(s*.14,.22,.88,.13,.13,.16,E).b(s*.27,.25,.36,.12,.13,.18,[0xfff27a,1]);
    S.b(s*.27,.38,.3,.2,.1,.44,E,0,qMul(qZ(s*.35),qX(.3)));
    for (const z of [.42,.58,.74,.88]) S.b(s*.19,-.1,z,.06,.16,.06,C);
    for (const z of [.5,.68]) S.b(s*.14,-.14,z,.05,.12,.05,C,1);
    S.rantai(s*.2,.42,-.08,[s*.28,.5,-.75],8,.19,.05,C,0,[0,.1,.02]);
    S.rantai(s*.34,.5,-.3,[s*.7,.35,-.4],4,.12,.05,C);
    for (const [a, y, n] of [[.9,.3,5],[1,.02,5],[.8,-.24,4]]) S.rantai(s*.36,y,-.12,[s*.55*a,y*.7,-1],n,.17,.05,n === 5 ? 0xff7a1a : E,0,[0,.05,-.05]);
    S.rantai(s*.1,-.34,.42,[s*.15,-1,-.45],3,.1,.04,E,1);
  }
  S.b(0,-.25,.48,.36,.12,.66,G,1).b(0,-.17,.5,.18,.05,.56,0xff6f91,1);
  return S.jadi();
})();
const NAGA = 88, qSirip = qX(-.5);
const wN = [W(0xd81f2f), W(0xb3162a), W(0xe8372f), W(0xffc64a), W(0xffb81c), W(0xfff0cf)];
const awal = { isi(o) {
  let i = 0;
  pakai(bingkai(0, 0, 0));
  const [mx, my] = duniaTunjuk();
  for (const b of kata.a) {
    const d = (b.x-mx)**2 + (b.y-my)**2, k = tunjuk.ada ? Math.exp(-d*1.7) : 0;
    taruh(o, i++, b.x, b.y + sin(t*1.4 + b.x*.55)*.05, b.z + k*.75, b.q, b.w, b.h, b.l, b.c);
  }
  const lx = kamera.aspek < .9 ? 5.2 : 6.1;
  const P = (v, r) => { const u = t*.5 + v*4.05; r[0] = lx*sin(u); r[2] = 2.7*cos(u); r[1] = .2 - 1.75*cos(u) + .42*sin(3*u + .5); };
  let F;
  [i, F] = batang(o, i, NAGA, 9, P,
    v => { const r = .05 + .33 * Math.pow(min(1, v*2.6), .75) * (v > .9 ? 1 - (v-.9)*2.2 : 1); return [r, r]; },
    (j, k) => k === 4 || k === 5 ? wN[3] : wN[(j + k) % 3],
    (j, v, i, rx, ry) => {
      taruh(o, i++, 0, ry + .1, 0, qSirip, .09, j % 2 ? .3 : .19, .17, wN[4]);
      if (j === 27 || j === 62) for (const s of [-1, 1]) {
        const g = sin(t*2 + j)*.12;
        taruh(o, i++, s*.4, -.14, g, qZ(s*.5), .22, .4, .26, wN[1]); taruh(o, i++, s*.56, -.42, .12+g, qX(-.5), .16, .34, .16, wN[0]);
        for (const c of [-1, 0, 1]) taruh(o, i++, s*.56 + c*.1, -.6, .3+g, qY(c*.35), .06, .07, .24, wN[5]);
      }
      if (j < 5) for (const s of [-1, 0, 1]) taruh(o, i++, s*.13, .06, -.16, qMul(qY(s*.5), qX(.2)), .09, .1, .5 - j*.05, wN[4]);
      return i;
    });
  F = bingkai(F.x, F.y, F.z, F.q, 1.18);
  i = salin(o, i, kepalaNaga, 0, F);
  i = salin(o, i, kepalaNaga, 1, poros(F, 0, -.12, .12, qX(.22 + .14*sin(t*1.7))));
  pakai(F);
  for (const s of [-1, 1]) for (let n = 0; n < 10; n++) taruh(o, i++, s*(.2 + n*.08 + sin(t*2.2 - n*.5)*.05), .06 + sin(t*2 - n*.55)*.09, .98 - n*n*.012, qY(-s*(.5 + n*.12)), .05, .05, .2, wN[4]);
  return i;
} };

/* ---------- 1: pulau ---------- */
const petaPulau = (() => {
  const S = new Susun(), u = .5;
  for (let a = -10; a <= 10; a++) for (let b = -9; b <= 9; b++) {
    const x = a*u, z = b*u, h0 = Math.atan2(z, x), r = hypot(x, z*1.12), tepi = 4.1 + .4*sin(h0*3 + 1) + .22*sin(h0*7);
    if (r > tepi) continue;
    const d = hypot(x + 1.3, z + 1.2), sungai = abs(x - 1.6 - .45*sin(z*1.3)) < .36 && z > -1.4, jalan = abs(x + .3 + z*.18) < .3 && z > -.4;
    let h = d < 1.3 ? 1.8 : d < 2 ? 1.2 : d < 2.75 ? .6 : 0;
    if (sungai) h = -.14;
    const dasar = -.55 - Math.pow(1 - r/tepi, .75)*2.7 - acak()*.5;
    S.b(x, (h - .2 + dasar)/2, z, u*.99, h - .2 - dasar, u*.99, acak() < .5 ? 0x8a6a52 : 0x75594a);
    S.b(x, h - .1, z, u*.995, .24, u*.995, sungai ? [0x2fb4ff, .12] : jalan ? 0xf0d9a0 : h > 1 ? 0x9adf5a : acak() < .5 ? 0x5fc94c : 0x4fb944);
  }
  for (let n = 0; n < 9; n++) for (let k = -1; k < 2; k++) S.b(1.65 + k*.24, -.3 - n*.34, 4.02 + min(n, 2)*.08, .22, .32, .16, n > 6 ? 0xe8f8ff : [0x4cc4ff, .16]);
  const pohon = (x, y, z, s, c) => { S.b(x, y + .3*s, z, .16*s, .7*s, .16*s, 0x6a4632); [[.95, .8], [.76, 1.16], [.5, 1.48]].forEach(([w, h]) => S.b(x, y + h*s, z, w*s, .4*s, w*s, c)); };
  [[-3.2,0,1.2,1],[-2.4,0,2.4,.85],[3,0,-1.6,1.1],[2.6,0,.6,.8],[.6,0,-3,1],[-3.6,0,-1,.9],[3.3,0,1.8,.95],[-1.2,0,3.2,.75]].forEach(([x,y,z,s], n) => pohon(x, y, z, s, n % 3 === 1 ? 0xff8fb8 : n % 2 ? 0x2f9e48 : 0x3cb556));
  // pagoda
  for (let k = 0; k < 3; k++) {
    const y = 1.8 + k*.74, w = 1.12 - k*.24, r = w + .62;
    S.b(-1.3, y + .22, -1.2, w, .5, w, 0xfff4e2);
    for (const s of [-1, 1]) for (const v of [-1, 1]) S.b(-1.3 + s*w/2, y + .22, -1.2 + v*w/2, .1, .52, .1, 0xc4252f).b(-1.3 + s*r/2, y + .6, -1.2 + v*r/2, .24, .13, .24, 0xffb81c);
    S.b(-1.3, y + .52, -1.2, r, .14, r, 0xc4252f).b(-1.3, y + .64, -1.2, r*.72, .12, r*.72, 0xa01a28);
    for (const s of [-1, 0, 1]) if (k < 2 || !s) S.b(-1.3 + s*w*.28, y + .22, -1.2 + w/2 + .01, .15, .24, .05, [0xffd86b, .9]);
  }
  S.rantai(-1.3, 4.05, -1.2, [0, 1, 0], 4, .17, .06, 0xffb81c);
  // gapura dan lampu
  for (const s of [-1, 1]) S.b(-.85 + s*.52, .55, 2.9, .15, 1.15, .15, 0xd81f2f);
  S.b(-.85, 1.16, 2.9, 1.62, .15, .2, 0xd81f2f).b(-.85, .92, 2.9, 1.2, .1, .13, 0xb3162a).b(-.85, 1.27, 2.9, 1.82, .09, .27, 0x0c0e13);
  [[-1.5,0,1.7],[.45,0,1.4],[.5,0,.2],[3.2,0,-.3]].forEach(([x,y,z]) => S.b(x, y+.25, z, .08, .55, .08, 0x33271f).b(x, y+.58, z, .2, .2, .2, [0xffe08a, 1]));
  // jembatan dan pulau kecil
  for (let n = 0; n < 9; n++) { const v = n/8, x = 4.1 + v*1.7, y = .05 + sin(v*PI)*.2; S.b(x, y, -.3, .17, .08, .62, 0xb98252); if (n % 2 === 0) for (const s of [-1, 1]) S.b(x, y + .18, -.3 + s*.3, .06, .32, .06, 0x7a4f30); }
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { if (hypot(a, b) > 2.3) continue; const d = -.5 - (2.4 - hypot(a, b))*.45 - acak()*.3; S.b(6.6 + a*.4, d/2 - .1, -.3 + b*.4, .4, -d - .2, .4, 0x75594a).b(6.6 + a*.4, -.06, -.3 + b*.4, .4, .2, .4, 0x5fc94c); }
  for (const s of [-1, 1]) for (let n = 0; n < 4; n++) S.b(6.75, .2 + n*.32, -.3 + s*.5, .26, .3, .24, 0x4a5568);
  S.b(6.75, 1.46, -.3, .28, .24, 1.26, 0x4a5568).b(6.75, .7, -.3, .08, 1.24, .78, [0x46f0d0, .95]);
  S.a.sort((p, q) => p.y - q.y); // dari bawah ke atas, jadi pulaunya terlihat dibangun
  return S.jadi();
})();
const pulau = { tunda: i => jepit(i / petaPulau.a.length), isi(o) { return salin(o, 0, petaPulau, 0, bingkai(-1.2, sin(t*.8)*.08, 0, qMul(qX(.04), qY(-.42 + sin(t*.22)*.38 + tunjuk.x*.14)))); } };

/* ---------- 2: mobil ---------- */
const BIRU = 0x1769ff;
const bodi = (() => {
  const S = new Susun();
  S.voksel([-2.4,.2,-1], [2.4,1.8,1], .2, (x, y, z) => {
    const a = abs(z);
    if (y < .9 && a > .45 && (hypot(x-1.42, y-.38) < .58 || hypot(x+1.4, y-.38) < .58)) return null;
    const atas = x > .9 ? 1.02 - (x-.9)*.24 : 1.02;
    if (y > .24 && y < atas && a < (abs(x) > 2.15 ? .82 : 1)) {
      if (y < .42) return 0x1c2028;
      if (x > 2.15 && a > .45 && y > .5) return [0xfff6c8, .95];
      if (x < -2.2 && a > .4 && y > .6) return [0xff2a2a, .8];
      return a < .22 && y > .8 ? 0xffffff : BIRU;
    }
    const k = y - 1;
    if (k >= 0 && k < .64 && x < .82 - k*1.15 && x > -1.6 + k*.6 && a < .9 - k*.2) return k > .44 ? (a < .22 ? 0xffffff : BIRU) : abs(x + .42) < .1 ? BIRU : 0x0e1a2b;
    return null;
  });
  for (let n = -4; n <= 4; n++) S.b(-2.2, 1.42, n*.22, .4, .1, .215, abs(n) < 1 ? 0xffffff : BIRU);
  for (const s of [-1, 1]) S.b(-2.12, 1.2, s*.62, .14, .36, .1, 0x1c2028).b(1.02, 1.12, s*1.08, .22, .16, .2, BIRU);
  for (let n = 0; n < 4; n++) S.b(2.4, .34, (n-1.5)*.42, .12, .14, .36, 0x9aa7bb);
  const kulit = S.a.filter(b => b.y > .5);
  for (let n = 0; n < 120; n++) { const b = kulit[floor(acak()*kulit.length)], s = .16 + acak()*.2; S.b(b.x*1.03, b.y + .06 + acak()*.06, b.z*1.08, s, s*.8, s, 0x5b3b20, 5, qY(acak()*3)); }
  [[1.42,.86],[1.42,-.86],[-1.4,.86],[-1.4,-.86]].forEach(([x, z], w) => {
    for (let n = 0; n < 12; n++) { const h = n/12*2*PI; S.b(sin(h)*.33, cos(h)*.33, 0, .2, .15, .3, 0x15171c, w+1, qZ(-h)); }
    for (let n = 0; n < 5; n++) { const h = n/5*2*PI; S.b(sin(h)*.14, cos(h)*.14, z > 0 ? .1 : -.1, .08, .26, .12, 0xffc21c, w+1, qZ(-h)); }
  });
  return S.jadi();
})();
const RODA = [[1.42,.86],[1.42,-.86],[-1.4,.86],[-1.4,-.86]];
const kotor = new Float32Array(N).fill(1), lumpur = [W(0x6b4727), W(0x7d5633), W(0x5b3b20)];
const mobil = { isi(o, dt, aktif) {
  const D = demo[2];
  const F = bingkai(0, abs(sin(t*9))*(D.selesai ? .012 : 0), 0, qY(-.62 + (tenang ? 0 : t*.22)));
  let i = 0; const n = bodi.a.length;
  i = salin(o, i, bodi, 0, F);
  RODA.forEach(([x, z], w) => { const p = qPutar(F.q, x, .37, z); i = salin(o, i, bodi, w+1, bingkai(p[0], p[1]+F.y, p[2], qMul(F.q, qZ(D.selesai ? -t*9 : 0)))); });
  i = salin(o, i, bodi, 5, F);
  if (aktif) {
    if (D.tahan && !D.selesai) D.sapu = ((D.sapu ?? 2.7) - dt*2.6);
    if (D.sapu < -2.7) D.sapu = 2.7;
    let total = 0;
    const VP = kamera.VP;
    for (let j = 0; j < n; j++) {
      if (kotor[j] > 0 && !D.selesai) {
        const b = bodi.a[j], r = RODA[b.g-1], x = r ? r[0] : b.x, k = j*L;
        let c = D.tahan && abs(x - D.sapu) < .34 ? dt*7 : 0;
        if (tunjuk.ada && VP) {
          const w = VP[3]*o[k]+VP[7]*o[k+1]+VP[11]*o[k+2]+VP[15], px = (VP[0]*o[k]+VP[4]*o[k+1]+VP[8]*o[k+2]+VP[12])/w, py = (VP[1]*o[k]+VP[5]*o[k+1]+VP[9]*o[k+2]+VP[13])/w;
          if (hypot((px-tunjuk.x)*kamera.aspek, py-tunjuk.y) < .13) c += dt*5;
        }
        if (c) { kotor[j] = max(0, kotor[j]-c); if (acak() < .1) pancar(o[k], o[k+1], o[k+2], (acak()-.5)*2.4, 1+acak()*2, (acak()-.5)*2.4+1, acak() < .3 ? 0xffffff : 0x35b8ff, .1, .8, 6); }
      }
      total += kotor[j];
    }
    D.p = D.selesai ? 1 : jepit((1 - total/n)*1.06);
    if (!D.selesai) D.teks = D.p < .02 ? '' : D.p < .55 ? 'Lumpurnya mulai luntur.' : 'Sedikit lagi.';
    if (D.p > .97 && !D.selesai) { tamat(2, 'Kinclong. Ini inti Wash a Wreck.'); kotor.fill(0); }
  }
  for (let j = 0; j < n; j++) {
    const k = j*L, q = kotor[j]; if (!q) { if (bodi.a[j].g === 5) o[k+3] = o[k+4] = o[k+5] = 0; continue; }
    const m = lumpur[j % 3], b = bintik[j], g = bodi.a[j].g === 5;
    if (g) { o[k+3] *= q; o[k+4] *= q; o[k+5] *= q; }
    const e = q * (g || j % 7 ? 1 : .25); o[k+10] = lerp(o[k+10], m[0]*b, e); o[k+11] = lerp(o[k+11], m[1]*b, e); o[k+12] = lerp(o[k+12], m[2]*b, e); o[k+13] *= 1-q;
  }
  return i;
} };

/* ---------- 3: rubah ---------- */
const OR = 0xf4691a, ORG = 0xd64f10, HT = 0x2b1712, KR = 0xfff1dc;
const E = (x, y, z, a, b, c, p, q, r) => ((x-a)/p)**2 + ((y-b)/q)**2 + ((z-c)/r)**2 < 1;
const rubahB = (() => {
  const S = new Susun(), u = .19;
  S.voksel([-1.14,0,-1.14], [1.14,2.1,1.33], u, (x, y, z) => {
    const a = abs(x);
    if (E(a,y,z,.38,.12,.8,.24,.17,.34) || E(a,y,z,.72,.12,.3,.27,.17,.46)) return HT;
    if (E(a,y,z,.38,.5,.6,.22,.62,.24)) return y < .5 ? HT : OR;
    if (E(a,y,z,.68,.55,-.2,.38,.56,.62)) return ORG;
    if (E(x,y,z,0,1.3,.34,.5,.66,.46)) return KR;
    if (E(x,y,z,0,1.05,-.2,.7,1,.74)) return OR;
    return null;
  });
  S.voksel([-.95,1.71,-.38], [.95,3.61,1.52], u, (x, y, z) => {
    const a = abs(x);
    if (y > 2.6 && y < 3.6 && abs(a - .5 - (y-2.6)*.1) < (3.62-y)*.36 && abs(z-.15) < .2) return y > 3.25 ? HT : z > .2 && abs(a-.52) < .13 ? 0x6b2a18 : OR;
    if (a < .29 && y > 1.88 && y < 2.28 && z > .6 && z < 1.46 - (y-1.88)*.45) return z > 1.22 && y > 2.05 ? 0x16100e : y > 2.18 ? OR : KR;
    if (E(x,y,z,0,2.36,.28,.84,.6,.64)) return y < 2.14 || (a > .5 && y < 2.42) ? KR : OR;
    return null;
  }, 1);
  for (const s of [-1, 1]) {
    [[2.32,1],[2.1,.8],[1.92,.55]].forEach(([y, k]) => S.rantai(s*.74, y, .3, [s, -.22, -.35], 4, .2*k+.04, .06, KR, 1));
    S.b(s*.33, 2.62, .84, .4, .1, .14, HT, 1, qZ(s*.42));
    S.b(s*.33, 2.44, .87, .26, .2, .12, [0xffd23a, .9], 2).b(s*.31, 2.44, .925, .08, .19, .05, 0x120a08, 2);
  }
  for (let n = 0; n < 9; n++) { const h = (n-4)*.3; S.rantai(sin(h)*.44, 1.75 - abs(h)*.12, .5, [sin(h)*.5, -1, .5], 3, .2, .08, KR); }
  S.b(0, 4.42, .3, .3, .72, .3, [0xff3030, 1], 4).b(0, 3.88, .3, .3, .26, .3, [0xff3030, 1], 4);
  for (const [x, z, s] of [[-2.3,1.5,1],[2.35,1.2,1.1],[1.6,2,.7],[-1.7,2.1,.72]]) for (let n = 0; n < 20; n++) { const h = acak()*2*PI, r = acak()*.72*s; S.b(x + cos(h)*r, (.16 + acak()*.72*(1 - r/(1.2*s)))*s, z + sin(h)*r*.7, .3*s, .28*s, .3*s, acak() < .5 ? 0x3da84f : 0x2c8a42, 3, qY(acak())); }
  return S.jadi();
})();
const wE = [W(OR), W(ORG), W(0xff8a2a), W(KR), W(0xffb02e, .55)];
const rubah = { isi(o, dt, aktif) {
  const D = demo[3];
  D.jeda ??= 1.5; D.tatap ??= 0; D.takut ??= 0; D.lihat ??= 0; D.d ??= 0;
  if (aktif) {
    D.takut = max(0, D.takut - dt*1.1);
    if (!D.selesai && D.takut < .3) {
      if (D.tatap > 0) {
        D.tatap += dt;
        if (D.tahan && D.tatap > .55) { D.takut = 1; D.p = 0; D.tatap = 0; D.jeda = 1.4; D.teks = 'Kabur! Dia kaget. Coba lagi.'; }
        else if (D.tatap > 1.35) { D.tatap = 0; D.jeda = .9 + acak()*1.3; D.teks = 'Aman. Tahan lagi.'; }
      } else if (D.tahan) {
        D.p = min(1, D.p + dt*.2); D.jeda -= dt; D.teks = 'Dia mendekat...';
        if (D.p >= 1) tamat(3, 'Jinak. Ini inti Don\'t Scare the Animal!');
        else if (D.jeda < 0) { D.tatap = .01; D.teks = 'Dia menatap. LEPAS!'; }
      }
    }
    D.bahaya = D.tatap > 0;
  }
  D.lihat = lerp(D.lihat, D.tatap > 0 ? 1 : 0, min(1, dt*14)); D.d = lerp(D.d, D.p, min(1, dt*4));
  const jalan = D.tahan && !D.tatap && !D.selesai ? abs(sin(t*7))*.09 : 0;
  const F = bingkai(0, jalan + (D.selesai ? abs(sin(t*3.4))*.16 : 0), lerp(-3.6, .5, D.d), qY(sin(t*.5)*.1 + .1), .98);
  let i = salin(o, 0, rubahB, 0, F);
  const K = poros(F, 0, 1.9, .1, qMul(qY(D.tatap ? 0 : jepit(tunjuk.x, -1, 1)*.35 + sin(t*.9)*.12), qX(D.tatap ? -.1 : .06 + sin(t*1.3)*.05)));
  i = salin(o, i, rubahB, 1, K);
  const m = i; i = salin(o, i, rubahB, 2, K, 1 + D.lihat*.4);
  if (D.lihat > .5) for (let j = m; j < i; j++) if (o[j*L+13]) { o[j*L+10] = 1; o[j*L+11] = .04; o[j*L+12] = .03; }
  const s = F.s, z0 = F.z, y0 = F.y;
  [i] = batang(o, i, 27, 9, (v, r) => { const g = sin(t*1.6 + v*2)*.28*v; r[0] = (.1 + 1.75*sin(v*2.1) + g)*s; r[1] = y0 + (.4 + 2.5*v*v + .25*sin(v*3))*s; r[2] = z0 + (-.75 - 1.15*sin(v*2.6))*s; },
    v => { const r = .1 + .44*Math.pow(sin(PI*jepit(v*.94+.04)), .8); return [r, r]; },
    (j, k, v) => v > .72 ? (j + k) % 4 === 0 ? wE[4] : wE[3] : wE[(j + k) % 3], null, .6, 1.7);
  i = salin(o, i, rubahB, 3, bingkai(0, 0, 0));
  i = salin(o, i, rubahB, 4, F, max(.001, D.lihat));
  if (D.takut > 0) { const k = halus(sin(D.takut*PI)); for (let j = 0; j < i; j++) { const g = j*L; o[g] += sebar[j*3]*k*3.6; o[g+1] += abs(sebar[j*3+1])*k*3; o[g+2] += sebar[j*3+2]*k*3 - k*3; } }
  return i;
} };

/* ---------- 4: arwana naga ---------- */
const IKAN = 40;
const wA = [W(0xffb52e), W(0xff9518), W(0xffd267), W(0xe5392a), W(0xb81f2a), W(0xfff0cf), W(0x9bfff0, 1), W(0x1a0d08), W(0x1a7fc4), W(0x1467a8), W(0x2f9fdc), W(0xe8fbff)];
const ikan = { isi(o, dt, aktif) {
  const D = demo[4]; D.tegang ??= 0; D.putus ??= 0; D.naik ??= 0;
  if (aktif && !D.selesai) {
    D.putus = max(0, D.putus - dt);
    if (D.tahan && !D.putus) {
      D.p = min(1, D.p + dt*.26); D.tegang += dt*.52;
      D.teks = D.tegang > .62 ? 'Tegang! Lepas sebentar.' : 'Tarik terus...';
      if (D.p >= 1) tamat(4, 'Dapat Arwana Naga! Ini inti Raja Laut.');
      else if (D.tegang > 1) { D.p = max(0, D.p-.4); D.putus = 1.1; D.teks = 'Hampir putus. Lepas, lalu tarik lagi.'; }
      if (acak() < .5) pancar((acak()-.5)*3, -1.5, (acak()-.5)*1.4, (acak()-.5)*2, 3+acak()*3, (acak()-.5)*2, 0xdff7ff, .11, .9, 8);
    } else { D.tegang = max(0, D.tegang - dt*1.1); D.p = max(0, D.p - dt*.03); if (D.p > .02 && !D.tahan && D.tegang < .3) D.teks = 'Sekarang tarik lagi.'; }
    D.bahaya = D.tegang > .62;
  } else D.bahaya = false;
  D.naik = lerp(D.naik, D.p, min(1, dt*3));
  const yb = -2.05 + 1.95*halus(D.naik) + sin(t*1.5)*.1, gr = D.tahan ? 7 : 3.2;
  D.fase = (D.fase || 0) + dt*gr;
  let F, i;
  [i, F] = batang(o, 0, IKAN, 14, (v, r) => { r[0] = -(v-.5)*5.3; r[1] = yb + 1.5*sin(PI*(.08 + .66*v)) - .25; r[2] = sin(v*4 - D.fase)*(.55 - .47*v); },
    v => { const k = v < .5 ? .16 + .84*sin(v*PI) : v > .8 ? 1 - ((v-.8)/.2)**2*.3 : 1; return [.38*k, .8*k]; },
    (j, k, v) => k > 5 && k < 9 ? wA[5] : (j + (k & 1)) % 3 === 0 ? wA[3] : wA[(j + k) % 3],
    (j, v, i, rx, ry) => {
      if (j > 3 && j < 17) { const h = .75*sin((j-3)/14*PI); for (const s of [-1, 1]) { taruh(o, i++, 0, s*(ry + h*.3), -.05, qX(-s*.5), .09, h*.75+.12, .17, wA[3]); taruh(o, i++, 0, s*(ry + h*.78), -.22, qX(-s*.75), .06, h*.5+.08, .13, wA[4]); } }
      if (j >= 17 && j < 33 && j % 2) taruh(o, i++, 0, ry + .12, -.04, qX(-.6), .1, .3, .16, wA[1]);
      if (j === 0) for (let n = -4; n <= 4; n++) for (let k = 0; k < 4; k++) taruh(o, i++, 0, sin(n*.24)*(.3 + k*.3), -.12 - cos(n*.24)*k*.27, qX(n*.24), .1 - k*.012, .24, .36, wA[k > 2 ? 0 : 3 + (n & 1)]);
      if (j === 30) for (const s of [-1, 1]) for (let k = 0; k < 7; k++) taruh(o, i++, s*(.36 + k*.17), -.3 - k*.1, -k*.13, qMul(qZ(-s*.55), qY(s*(.5 + sin(D.fase*.5)*.25))), .24, .07, .46 - k*.03, wA[k > 4 ? 0 : 3]);
      return i;
    }, .42, 1.5);
  F.s = 1.45; pakai(F);
  for (const s of [-1, 1]) {
    taruh(o, i++, s*.25, .2, .02, Q0, .12, .24, .24, wA[6]); taruh(o, i++, s*.3, .2, .06, Q0, .06, .13, .12, wA[7]);
    taruh(o, i++, s*.22, .4, .02, qZ(s*.3), .18, .1, .42, wA[4]);
    for (let k = 0; k < 6; k++) taruh(o, i++, s*(.17 + k*.05), .42 + k*.09 + k*k*.012, -.1 - k*.15, qX(.55 + k*.06), .13 - k*.014, .15 - k*.012, .25, wA[5]);
    for (let k = 0; k < 9; k++) taruh(o, i++, s*(.16 + k*.05), -.12 - k*k*.013 + sin(t*2.4 - k*.6)*.03, .56 + k*.085 - k*k*.005, qX(.1 + k*.13), .05, .05, .14, wA[3]);
  }
  taruh(o, i++, 0, .1, .12, qX(.3), .46, .5, .4, wA[1]); taruh(o, i++, 0, .04, .4, qX(.25), .38, .3, .34, wA[0]); taruh(o, i++, 0, .1, .6, qX(.2), .3, .2, .16, wA[3]);
  taruh(o, i++, 0, -.3, .26, qX(-.3), .4, .14, .66, wA[4]); taruh(o, i++, 0, -.22, .3, qX(-.3), .28, .05, .5, wA[5]);
  pakai(bingkai(0, 0, 0));
  for (let a = -8; a <= 8; a++) for (let b = -5; b <= 5; b++) { // permukaan laut
    const x = a*.6, z = b*.6, r = hypot(x*.9, z*1.3); if (r > 4.9) continue;
    const g = sin(x*1.3 + t*1.8)*.1 + cos(z*1.7 - t*1.4)*.1, buih = abs(z) < .7 && abs(abs(x) - 1.6) < .7 && D.naik > .12;
    taruh(o, i++, x, -1.75 + g, z, Q0, .59, .34, .59, buih && (a + b) % 2 ? wA[11] : wA[8 + (a*7 + b*3 & 3) % 3]);
  }
  return i;
} };

/* ---------- 5: burung pembawa pod ---------- */
const NV = 0x1d2b57, PT = 0xffffff, EM = 0xffc02e, TQ = 0x19b8b0;
const burungB = (() => {
  const S = new Susun();
  // kepala
  S.b(0,.42,1.5,.56,.5,.56,PT).b(0,.72,1.42,.4,.16,.5,NV).b(0,.36,1.9,.3,.22,.36,EM).b(0,.3,2.12,.18,.24,.18,0xf09a12).b(0,.12,1.3,.5,.3,.5,PT);
  for (const s of [-1, 1]) { S.b(s*.27,.5,1.62,.08,.15,.15,[0xfff27a,1]).b(s*.25,.64,1.62,.13,.08,.3,NV,0,qX(.25)); S.rantai(s*.16,.78,1.25,[s*.22,.5,-1],5,.17,.06,s > 0 ? EM : TQ); }
  S.rantai(0,.84,1.35,[0,.65,-1],6,.18,.06,EM);
  // ekor
  for (let n = -4; n <= 4; n++) for (let k = 0; k < 4; k++) S.b(sin(n*.17)*(.4 + k*.45), .02 - k*.05, -1.25 - cos(n*.17)*k*.42, .24, .1, .52, k > 2 ? EM : k > 1 ? TQ : n & 1 ? PT : NV, 0, qY(PI + n*.17));
  // penunggang: jas hitam, garis putih, mahkota
  S.b(0,.98,-.1,.56,.6,.34,0x17181d,1).b(0,1.02,.08,.12,.5,.04,PT,1).b(0,1.5,-.08,.42,.42,.42,0xffd9b8,1).b(0,1.7,-.12,.46,.14,.46,0x1a1718,1);
  for (const s of [-1, 1]) S.b(s*.38,1.02,.14,.2,.2,.6,0x17181d,1,qX(.3)).b(s*.38,.92,.46,.2,.18,.12,0xffd9b8,1).b(s*.3,.6,.08,.24,.24,.66,0x17181d,1,qX(.25)).b(s*.09,1.53,.14,.06,.1,.03,0x101114,1);
  S.b(0,1.82,-.1,.36,.1,.36,EM,1); for (let n = 0; n < 6; n++) { const h = n/6*2*PI; S.b(sin(h)*.16, 1.92, -.1 + cos(h)*.16, .08, .16, .08, EM, 1); }
  // pod curian
  S.voksel([-.65,-1.7,-.65], [.65,-.14,.65], .13, (x, y, z) => { const k = y + .92, r = .56 - k*.2; return (x*x + z*z)/(r*r) + k*k/.46 < 1 ? abs(k - .1 - .1*sin(Math.atan2(z, x)*4)) < .07 ? [0xfff2a0, 1] : k > .1 ? 0x7c4dff : 0x5a30d6 : null; }, 2);
  for (const s of [-1, 1]) for (let n = 0; n < 3; n++) S.b(s*.34, -.34 - n*.05, -.16 + n*.16, .1, .34, .09, EM, 2, qZ(-s*.35));
  return S.jadi();
})();
const wB = [W(NV), W(PT), W(TQ), W(EM), W(0xdfe8f5), W(0x2a3d78)];
const burung = { isi(o, dt, aktif) {
  const D = demo[5]; D.y ??= 0; D.kepak ??= 0;
  if (aktif && !D.selesai && D.tahan) {
    D.p = min(1, D.p + dt*.27); D.teks = D.p < .5 ? 'Guardian masih mengejar!' : 'Rumah sudah kelihatan.';
    if (D.p >= 1) tamat(5, 'Pod aman. Ini inti Steal & Glide.');
  }
  if (aktif && acak() < (D.tahan ? .8 : .16)) pancar((acak()-.5)*9, (acak()-.5)*6, 4, 0, 0, -14 - acak()*8, 0xffffff, .045, .7, 0, 14);
  D.y = lerp(D.y, D.tahan ? 1 : 0, min(1, dt*2.4)); D.kepak += dt*(2.2 + D.y*7);
  const F = bingkai(0, D.y*.7 + sin(t*1.1)*.16, 0, qMul(qMul(qY(-.72 + sin(t*.4)*.2 + tunjuk.x*.2), qX(.46 - D.y*.2)), qZ(sin(t*.7)*.12 - tunjuk.x*.18)));
  let i = salin(o, 0, burungB, 0, F);
  i = salin(o, i, burungB, 1, F); i = salin(o, i, burungB, 2, F);
  pakai(F);
  for (let j = 0; j < 15; j++) { // badan
    const v = j/14, z = -1.3 + v*2.5, r = .16 + .4*sin(PI*(.12 + v*.76));
    for (let k = 0; k < 10; k++) { const h = k/10*2*PI; taruh(o, i++, sin(h)*r, .1 + cos(h)*r*.92, z, qMul(qZ(-h), qX(.18)), r*.74, .15, .27, k > 2 && k < 8 ? wB[1 + (j + k & 1)*3] : wB[(j + k) % 3 ? 0 : 5]); }
  }
  for (const s of [-1, 1]) { // sayap tebal berlapis
    let x = .34, y = .3;
    for (let j = 0; j < 17; j++) {
      const m = sin(D.kepak - j*.13)*(.2 + D.y*.42) + .16 - j*.018, q = qZ(s*m), z = .62 - j*.02 - max(0, j-9)*.085;
      x += .235*cos(m); y += .235*sin(m);
      const pj = 1.25 - j*.045;
      taruh(o, i++, s*x, y + .05, z, q, .26, .24, .3, wB[0]);
      taruh(o, i++, s*x, y + .07, z - .25*pj, qMul(q, qX(.1)), .26, .18, .4*pj, wB[j & 1 ? 5 : 0]);
      taruh(o, i++, s*x, y + .02, z - .55*pj, qMul(q, qX(.07)), .25, .14, .44*pj, wB[j & 1 ? 4 : 1]);
      taruh(o, i++, s*x, y - .02, z - .9*pj, q, .24, .1, .46*pj, wB[2]);
      taruh(o, i++, s*x, y - .05, z - 1.24*pj, q, .19, .07, .42*pj, wB[3]);
    }
  }
  return i;
} };

/* ---------- 6: angka 5 di baseplate ---------- */
const lima = (() => {
  const S = new Susun(), u = .42, C = [0x1769ff, 0x1769ff, 0x1769ff, OR, OR, OR, 0xffb52e, 0xffb52e, 0xffb52e, 0xff5c5c, 0xff5c5c];
  ['11111111','11111111','11000000','11000000','11111110','11111111','00000011','00000011','11000011','11111111','01111110'].forEach((b, r) => [...b].forEach((c, k) => {
    if (c !== '1') return;
    const x = (k-3.5)*u, y = (10.5-r)*u + .14;
    for (const a of [-1, 1]) for (const d of [-1, 1]) S.b(x + a*u/4, y + d*u/4, .3, u*.49, u*.49, .46, C[r]);
    S.b(x, y, -.16, u*1.62, u*1.62, .5, 0x0c0e13);
  }));
  for (let a = -6; a <= 6; a++) for (let b = -4; b <= 4; b++) S.b(a*.62, -.1, b*.62, .615, .2, .615, 0x38a852).b(a*.62, .04, b*.62, .3, .1, .3, 0x47bd62);
  return S.jadi();
})();
const nomor = { isi: o => salin(o, 0, lima, 0, bingkai(0, sin(t*.9)*.05, 0, qMul(qX(.05), qY(-.36 + sin(t*.35)*.24 + tunjuk.x*.22)))) };

const BENTUK = [awal, pulau, mobil, rubah, ikan, burung, nomor];
const DUNIA = [ // atas/bawah langit; setengah lebar dan tinggi objek; sisi: 1 kanan, -1 kiri
  { a: 0x1583f5, b: 0xb4e8ff, w: 6.7, h: 3.0, cy: .1, sisi: 0, e: .9, l: 0 },
  { a: 0x2f9fe6, b: 0xffe9b8, w: 6.1, h: 4.0, cy: .5, sisi: 1, e: 5.2, l: 0 },
  { a: 0xffae00, b: 0xffe27a, w: 3.0, h: 2.0, cy: .75, sisi: -1, e: 2.6, l: 1 },
  { a: 0x0c3527, b: 0x2f9460, w: 2.9, h: 2.9, cy: 1.8, sisi: 1, e: 1.3, l: 1 },
  { a: 0x052244, b: 0x128aa8, w: 4.2, h: 3.0, cy: -.1, sisi: -1, e: 2.0, l: 0 },
  { a: 0xee4a50, b: 0xffc48f, w: 4.2, h: 2.9, cy: .3, sisi: 1, e: 6.5, l: 0 },
  { a: 0x1583f5, b: 0xd9f4ff, w: 4.2, h: 3.2, cy: 2.0, sisi: 1, e: 2.2, l: 0 },
].map(d => ({ ...d, a: W(d.a), b: W(d.b) }));

/* ---------- serpihan ---------- */
const serpih = Array.from({ length: NP }, () => ({ u: 0 })); let giliran = 0;
function pancar(x, y, z, vx, vy, vz, c, s, umur, g = 6, lj = 1) { Object.assign(serpih[giliran = (giliran + 1) % NP], { x, y, z, vx, vy, vz, c: W(c, .25), s, u: umur, m: umur, g, lj }); }
function tamat(k, teks) {
  const D = demo[k]; Object.assign(D, { selesai: true, p: 1, teks, bahaya: false });
  const y = DUNIA[k].cy;
  for (let n = 0; n < 90; n++) pancar((acak()-.5)*2, y, (acak()-.5)*2, (acak()-.5)*11, 3 + acak()*8, (acak()-.5)*9, [0xffd02b, 0xffffff, 0x2fcf5b, 0xff4646, 0x1f8fff][n % 5], .17, 1.2 + acak(), 11);
}
const sebar = Float32Array.from({ length: N*3 }, () => acak()*2 - 1);
const awan = Array.from({ length: 11 }, (_, n) => ({ x: acak()*44 - 22, y: (n % 2 ? 1 : -1)*(2.6 + acak()*4.6), z: -9 - acak()*11, s: .8 + acak()*1.1, v: .12 + acak()*.2 }));

/* ============================ GL ============================ */
const program = (v, f) => {
  const p = gl.createProgram();
  for (const [j, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(j); gl.shaderSource(h, '#version 300 es\nprecision highp float;' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
  gl.linkProgram(p); const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
};
const PUTAR = 'vec3 pt(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}';
const KEPALA = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 iP;layout(location=3)in vec3 iS;layout(location=4)in vec4 iQ;layout(location=5)in vec4 iC;uniform mat4 uVP;${PUTAR}`;
const BAYANG = `uniform highp sampler2DShadow uB;uniform mat4 uL;
float bayang(vec3 p,float r){vec3 s=(uL*vec4(p,1.)).xyz*.5+.5;if(any(greaterThan(abs(s-.5),vec3(.5))))return 1.;float a=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)a+=texture(uB,vec3(s.xy+vec2(x,y)*r,s.z-.0012));return a/9.;}`;
const pB = program(KEPALA + `out vec3 vW,vL;flat out vec3 fN,fH;flat out vec4 fQ,fC;void main(){vec3 l=aP*iS;vW=iP+pt(iQ,l);vL=l;fN=aN;fH=iS*.5;fQ=iQ;fC=iC;gl_Position=uVP*vec4(vW,1.);}`,
  `in vec3 vW,vL;flat in vec3 fN,fH;flat in vec4 fQ,fC;uniform vec3 uK,uM,uA,uD;uniform vec2 uF;out vec4 o;${PUTAR}${BAYANG}
  void main(){
    float b=min(min(fH.x,fH.y),fH.z)*.42;vec3 d=fH-abs(vL),k=(1.-smoothstep(0.,b,d))*sign(vL)*(1.-abs(fN));
    vec3 g=pt(fQ,fN),n=normalize(pt(fQ,normalize(fN+k*.8))),v=normalize(uK-vW);
    float s=bayang(vW+g*.05,.0011),nl=max(dot(n,uM),0.)*s;
    vec3 am=mix(uD*.62+.1,uA*.4+.42,n.y*.5+.5);
    vec3 c=fC.rgb*(am+vec3(1.12,1.04,.92)*nl);
    c+=pow(max(dot(n,normalize(v+uM)),0.),38.)*.3*s;
    c+=pow(1.-max(dot(n,v),0.),3.5)*.22*(uD+.15);
    c=mix(c,fC.rgb*1.5+.04,fC.a);
    c=mix(c,uD,smoothstep(uF.x,uF.y,distance(uK,vW))*.9);
    o=vec4(pow(c,vec3(1./2.2)),1.);}`);
const pS = program(KEPALA + 'void main(){gl_Position=uVP*vec4(iP+pt(iQ,aP*iS),1.);}', 'void main(){}');
const SEGITIGA = 'vec2 q(){return vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);}';
const pL = program(SEGITIGA + 'void main(){gl_Position=vec4(q(),1.,1.);}', // langit dari petak bata besar
  `uniform vec3 uA,uD;uniform vec2 uR;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){float s=max(uR.x,uR.y)/30.;vec2 c=floor(gl_FragCoord.xy/s),f=fract(gl_FragCoord.xy/s);float y=(c.y+.5)*s/uR.y;
  vec3 k=mix(uD,uA,smoothstep(.02,.98,y));k*=1.+(h(c)-.5)*.09;float e=max(step(.975,f.x),step(.975,f.y));k*=1.-e*.045;o=vec4(pow(k,vec3(1./2.2)),1.);}`);
const pF = program('uniform mat4 uVP;out vec3 vW;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vW=vec3(p.x*9.,0.,p.y*9.);gl_Position=uVP*vec4(vW,1.);}',
  `in vec3 vW;uniform float uI;out vec4 o;${BAYANG}void main(){float s=bayang(vW,.0035);o=vec4(0.,0.,0.,(1.-s)*.42*uI*(1.-smoothstep(5.,9.,length(vW.xz))));}`);

const kubus = []; for (let d = 0; d < 3; d++) for (const s of [1, -1]) { const n = [0,0,0]; n[d] = s; const a = (d+1)%3, b = (d+2)%3, q = [[-1,-1],[1,-1],[1,1],[-1,1]]; if (s < 0) q.reverse(); for (const i of [0,1,2,0,2,3]) { const p = [0,0,0]; p[d] = s*.5; p[a] = q[i][0]*.5; p[b] = q[i][1]*.5; kubus.push(...p, ...n); } }
const vao = gl.createVertexArray(), kosong = gl.createVertexArray(); gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(kubus), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
const akhir = new Float32Array(SEMUA*L), penyangga = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, penyangga); gl.bufferData(gl.ARRAY_BUFFER, akhir.byteLength, gl.DYNAMIC_DRAW);
[[2,3,0],[3,3,12],[4,4,24],[5,4,40]].forEach(([l, n, s]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, L*4, s); gl.vertexAttribDivisor(l, 1); });

const UB = 1536, texB = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texB); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, UB, UB);
[[gl.TEXTURE_MIN_FILTER, gl.LINEAR],[gl.TEXTURE_MAG_FILTER, gl.LINEAR],[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texB, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

const kali = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4] + a[4+r]*b[c*4+1] + a[8+r]*b[c*4+2] + a[12+r]*b[c*4+3]; return o; };
const lihat = (e, c) => { let z = [e[0]-c[0], e[1]-c[1], e[2]-c[2]]; let m = hypot(...z); z = z.map(v => v/m); let x = [z[2], 0, -z[0]]; m = hypot(...x); x = x.map(v => v/m); const y = [z[1]*x[2]-z[2]*x[1], z[2]*x[0]-z[0]*x[2], z[0]*x[1]-z[1]*x[0]]; return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]), -(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]), -(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]), 1]; };
const MT = (m => [.52/m, .72/m, .62/m])(hypot(.52, .72, .62));

/* ============================ PUTARAN ============================ */
let lebar = 0, tinggi = 0, batas = [], s = 0, sT = 0, lalu = 0, dekatK = -1;
let mutu = 1, bingkaiN = 0, bingkaiMs = 0, sebelum = 0, kunci = false; // resolusi turun sendiri kalau perangkatnya berat
function ukurUlang() {
  const d = devicePixelRatio || 1, r = max(min(d, .9), min(d, 1.5)*mutu);
  lebar = kanvas.clientWidth; tinggi = kanvas.clientHeight; kanvas.width = lebar*r; kanvas.height = tinggi*r;
  batas = [...document.querySelectorAll('[data-dunia]')].map(e => e.getBoundingClientRect().top + scrollY);
}
function bacaGulir() {
  const y = scrollY + innerHeight*.5, v = innerHeight; let n = 0;
  for (let i = 1; i < batas.length; i++) n += halus(jepit((y - (batas[i] - v*.34)) / (v*.56)));
  sT = n;
}
const A = new Float32Array(N*L), B = new Float32Array(N*L);
function bentuk(k, o, dt, aktif) {
  const n = min(BENTUK[k].isi(o, dt, aktif), N);
  for (let i = n; i < N; i++) { const a = i*L, b = (i*7 % n)*L; for (let j = 0; j < L; j++) o[a+j] = o[b+j]; o[a+3] = o[a+4] = o[a+5] = 0; }
  return n;
}
const pas = d => { // jarak kamera supaya objek selalu muat di ruang yang tersedia
  const hp = kamera.aspek < .95, rw = hp ? (d.sisi ? .94 : .97) : d.sisi ? .45 : .74, rh = hp ? (d.sisi ? .4 : .42) : d.sisi ? .7 : .5;
  return { jarak: max(d.w/(FOV*kamera.aspek*rw), d.h/(FOV*rh)) + (d.sisi ? 1.5 : 2.6), sx: hp ? 0 : d.sisi > 0 ? .38 : d.sisi*.46, sy: hp ? (d.sisi ? .3 : .3) : d.sisi ? .03 : .27 };
};
function gambar(ms) {
  requestAnimationFrame(gambar);
  const jeda = ms - lalu;
  if (jeda < 150 && ++bingkaiN) { bingkaiMs += jeda; if (bingkaiN === 40) { 
    const rata = bingkaiMs/40; bingkaiN = bingkaiMs = 0;
    if (!kunci && ms > 1500 && rata > 21) {
      if (sebelum && rata > sebelum*.92) { mutu = 1; kunci = true; } // tidak menolong (layar memang dibatasi 30 fps): kembali tajam
      else { sebelum = rata; mutu *= .7; kunci = mutu < .5; }
      ukurUlang();
    }
  } }
  const dt = min(.05, jeda/1000 || .016); lalu = ms; t += tenang ? dt*.15 : dt;
  if (kanvas.clientWidth !== lebar || kanvas.clientHeight !== tinggi) ukurUlang();
  bacaGulir();
  const beda = sT - s, laju = (1.15 + abs(beda)*1.5)*dt; s += jepit(beda*min(1, dt*7), -laju, laju); if (abs(sT - s) < .0008) s = sT;
  const k = min(floor(s), 6), m = s - k, k2 = min(k+1, 6), e = halus(m), kini = Math.round(s);
  if (kini !== dekatK) { dekatK = kini; dispatchEvent(new CustomEvent('dunia:pindah', { detail: kini })); }

  kamera.aspek = lebar/tinggi;
  const d1 = DUNIA[k], d2 = DUNIA[k2], c1 = pas(d1), c2 = pas(d2);
  kamera.jarak = lerp(c1.jarak, c2.jarak, e); kamera.sx = lerp(c1.sx, c2.sx, e); kamera.sy = lerp(c1.sy, c2.sy, e); kamera.cy = lerp(d1.cy, d2.cy, e);
  const ev = lerp(d1.e, d2.e, e), mata = [tunjuk.x*.5, kamera.cy + ev + tunjuk.y*.25, kamera.jarak];
  const f0 = 1/FOV, n0 = 1, f1 = 90, PR = [f0/kamera.aspek,0,0,0, 0,f0,0,0, -kamera.sx,-kamera.sy,(f1+n0)/(n0-f1),-1, 0,0,2*f1*n0/(n0-f1),0];
  const VP = kamera.VP = kali(PR, lihat(mata, [0, kamera.cy, 0]));

  bentuk(k, A, dt, m < .5);
  if (m > 0) {
    bentuk(k2, B, dt, m >= .5);
    const tn = BENTUK[k2].tunda;
    for (let i = 0; i < N; i++) {
      const a = i*L, w = tn ? tn(i) : (i*37 % 101)/101, p = halus(jepit(m*1.75 - w*.75)), u = sin(p*PI), r = i*3;
      for (let j = 0; j < 6; j++) akhir[a+j] = lerp(A[a+j], B[a+j], p);
      akhir[a] += sebar[r]*u*1.9; akhir[a+1] += sebar[r+1]*u*1.9; akhir[a+2] += (sebar[r+2] + .6)*u*2.2;
      if (u > .01) for (let j = 3; j < 6; j++) akhir[a+j] = max(akhir[a+j], u*.1);
      const g = A[a+6]*B[a+6]+A[a+7]*B[a+7]+A[a+8]*B[a+8]+A[a+9]*B[a+9] < 0 ? -1 : 1;
      let x = lerp(A[a+6], B[a+6]*g, p) + sebar[r]*u*.8, y = lerp(A[a+7], B[a+7]*g, p) + sebar[r+1]*u*.8, z = lerp(A[a+8], B[a+8]*g, p) + sebar[r+2]*u*.8, q = lerp(A[a+9], B[a+9]*g, p); const h = hypot(x, y, z, q) || 1;
      akhir[a+6] = x/h; akhir[a+7] = y/h; akhir[a+8] = z/h; akhir[a+9] = q/h;
      for (let j = 10; j < 14; j++) akhir[a+j] = lerp(A[a+j], B[a+j], p);
    }
  } else akhir.set(A);

  // serpihan dan awan
  for (let i = 0; i < NP; i++) {
    const p = serpih[i], a = (N+i)*L; if (p.u <= 0) { akhir[a+3] = akhir[a+4] = akhir[a+5] = 0; continue; }
    p.u -= dt; p.vy -= p.g*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;
    const z = p.s*jepit(p.u/p.m*2.2), h = p.lj > 1 ? 0 : p.u*5;
    akhir.set([p.x, p.y, p.z, z, z, z*p.lj, sin(h)*.6, sin(h)*.5, sin(h)*.62, cos(h), p.c[0], p.c[1], p.c[2], p.c[3]], a);
  }
  const ca = [0,1,2].map(j => lerp(d1.a[j], d2.a[j], e)), cb = [0,1,2].map(j => lerp(d1.b[j], d2.b[j], e));
  awan.forEach((w, n) => {
    w.x += w.v*dt; if (w.x > 24) w.x = -24;
    [[0,0,3.2,.7,1.4],[-1.1,.45,1.5,.6,1.1],[.7,.55,1.9,.75,1.2],[1.7,-.1,1.4,.5,1]].forEach(([x, y, a1, b1, c], j) => {
      const a = (N + NP + n*4 + j)*L, q = w.s;
      akhir.set([w.x + x*q, w.y + y*q + kamera.cy, w.z, a1*q, b1*q, c*q, 0, 0, 0, 1, cb[0]*.45 + .5*(cb[0]+.12), cb[1]*.45 + .5*(cb[1]+.12), cb[2]*.45 + .5*(cb[2]+.12), .35], a);
    });
  });

  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, penyangga); gl.bufferSubData(gl.ARRAY_BUFFER, 0, akhir);
  const cy = kamera.cy, R = 8.2, LV = kali([1/R,0,0,0, 0,1/R,0,0, 0,0,-2/39,0, 0,0,-41/39,1], lihat([MT[0]*18, MT[1]*18+cy, MT[2]*18], [0, cy, 0]));
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, UB, UB); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pS.p); gl.uniformMatrix4fv(pS.u.uVP, false, LV); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N + NP); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, kanvas.width, kanvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(kosong); gl.useProgram(pL.p); gl.uniform3fv(pL.u.uA, ca); gl.uniform3fv(pL.u.uD, cb); gl.uniform2f(pL.u.uR, kanvas.width, kanvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(vao); gl.useProgram(pB.p);
  gl.uniformMatrix4fv(pB.u.uVP, false, VP); gl.uniformMatrix4fv(pB.u.uL, false, LV); gl.uniform3fv(pB.u.uK, mata); gl.uniform3fv(pB.u.uM, MT); gl.uniform3fv(pB.u.uA, ca); gl.uniform3fv(pB.u.uD, cb); gl.uniform2f(pB.u.uF, kamera.jarak + 5, kamera.jarak + 30);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, SEMUA);
  const lt = lerp(d1.l, d2.l, e);
  if (lt > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.bindVertexArray(kosong); gl.useProgram(pF.p); gl.uniformMatrix4fv(pF.u.uVP, false, VP); gl.uniformMatrix4fv(pF.u.uL, false, LV); gl.uniform1f(pF.u.uI, lt); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  for (const q in demo) { const D = demo[q], c = [D.p.toFixed(2), D.teks, D.bahaya, D.selesai].join(); if (c !== D.kirim && (D.kirim || D.teks)) dispatchEvent(new CustomEvent('dunia:demo', { detail: { k: +q, p: D.p, teks: D.teks, bahaya: D.bahaya, selesai: D.selesai } })); D.kirim = c; }
}

addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; tunjuk.x = e.clientX/innerWidth*2 - 1; tunjuk.y = 1 - e.clientY/innerHeight*2; tunjuk.ada = !e.target.closest?.('.panel,.tombol,.hotbar'); });
document.documentElement.addEventListener('pointerleave', () => { tunjuk.ada = false; });
addEventListener('resize', ukurUlang);
addEventListener('load', () => { ukurUlang(); bacaGulir(); s = sT; });
new ResizeObserver(ukurUlang).observe(document.getElementById('halaman'));
const ulang = k => { const D = demo[k]; for (const n in D) delete D[n]; Object.assign(D, { p: 0, tahan: false, selesai: false, teks: '' }); if (k === 2) kotor.fill(1); };
window.DUNIA = { tahan: (k, v) => { demo[k].tahan = v; }, ulang, demo, jumlah: () => BENTUK.map((b, i) => b.isi(new Float32Array(N*L), 0, false)) };
ukurUlang(); bacaGulir(); s = sT;
requestAnimationFrame(gambar);
})();
