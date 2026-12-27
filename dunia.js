/* Mesin bata Flisky Studio. WebGL2 murni, tanpa pustaka luar.
   Tiap bagian halaman menampilkan model asli dari gamenya (model.js). Saat digulir, modelnya terurai jadi bata
   lalu tersusun lagi jadi model berikutnya:
   0 Shogun Dragon + FLISKY, 1 Kampung Nelayan, 2 Hachi 86, 3 Aurora Dragon, 4 Arwana Naga, 5 Bumper, 6 angka 5. */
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
/* ---------- model asli ---------- */
let M3; // diisi setelah GL siap
const MODEL = [['shogun'], ['kampung'], ['hachi'], ['aurora', 'arena'], ['arwana', 'bulan'], ['bumper'], []];
function pasang(nama, F, pose, o = {}) { const m = M3.semua[nama]; if (!m || !m.siap) return; pose && pose(m); M3.terap(m, F); m.o = o; return m; }
const qYX = (y, x, z = 0) => qMul(qMul(qY(y), qX(x)), qZ(z));

// Naga Shogun: 24 ruas kaku menyusuri lintasan, sama dengan Hewan:liuk di Don't Scare the Animal!
const SN = .31;
function poseShogun(m, P) {
  const { ang, anak } = M3, len = 46/24*SN; let v = 0, a = P(0), at = [0, 1, 0], n = 0;
  for (let i = 0; i < 24; i++) {
    let d = .14, q; for (let k = 0; k < 4; k++) { q = P(v + d); d *= len/hypot(q[0]-a[0], q[1]-a[1], q[2]-a[2]); }
    v += d; q = P(v); let z = q.map((c, k) => c - a[k]); n = hypot(...z); z = z.map(c => c/n);
    for (let k = 0; k < 2; k++) { const w = at[0]*z[0] + at[1]*z[1] + at[2]*z[2]; at = at.map((c, j) => c - z[j]*w); n = hypot(...at); at = at.map(c => c/n); if (!k) at = at.map((c, j) => c + ((j === 1) - z[j]*z[1])*.22); }
    const x = [at[1]*z[2]-at[2]*z[1], at[2]*z[0]-at[0]*z[2], at[0]*z[1]-at[1]*z[0]];
    m.G[i ? m.no['ruas' + i] : m.no.badan] = [a[0]/SN, a[1]/SN, a[2]/SN, x[0], at[0], z[0], x[1], at[1], z[1], x[2], at[2], z[2]];
    a = a.map((c, k) => c + z[k]*len);
  }
  anak(m, 'kepala', ang(.12 + sin(t*1.3)*.05, sin(t*.8)*.12, sin(t*.7)*.05)); anak(m, 'rahang', ang(-.22 - .2*max(0, sin(t*1.1)), 0, 0));
  for (const [s, x] of [['P', 1], ['N', -1]]) for (const b of ['D', 'B']) {
    const o = (b === 'D' ? 0 : 1.6) + x*.9; anak(m, 'k' + b + s, ang(-.15 + sin(t*1.7 + o)*.28, 0, x*.1*sin(t*1.3 + o))); anak(m, 'k' + b + s + '2', ang(-.12 + sin(t*1.7 + o - .8)*.22, 0, 0));
  }
}
const F0 = bingkai(0, 0, 0);
const awal = { isi(o) {
  let i = 0; pakai(F0);
  const [mx, my] = duniaTunjuk();
  for (const b of kata.a) {
    const d = (b.x-mx)**2 + (b.y-my)**2, k = tunjuk.ada ? Math.exp(-d*1.7) : 0;
    taruh(o, i++, b.x, b.y + sin(t*1.4 + b.x*.55)*.05, b.z + k*.75, b.q, b.w, b.h, b.l, b.c);
  }
  const lx = kamera.aspek < .9 ? 5 : 6.2, P = v => { const u = t*.42 + 4.05 - v, c = cos(u); return [lx*sin(u), (c > 0 ? -2.3 : -1.5)*c + .3*sin(3*u + .5), 2.6*c]; };
  pasang('shogun', bingkai(0, 0, 0, Q0, SN), m => poseShogun(m, P));
  return i;
} };

/* ---------- 1: Kampung Nelayan dari Raja Laut ---------- */
const wLaut = [W(0x3cc0e6, .1), W(0x35b6de, .1), W(0x47c8ec, .1), W(0xe8fbff, .1), W(0x1b86ad, .05)];
function laut(o, i, rx, rz, u, y, F, buih) { // permukaan laut dari bata
  pakai(F);
  for (let a = -Math.ceil(rx/u); a <= rx/u; a++) for (let b = -Math.ceil(rz/u); b <= rz/u; b++) {
    const x = a*u, z = b*u; if (hypot(x/rx, z/rz) > 1) continue;
    taruh(o, i++, x, y - .22 + sin(x*1.3 + t*1.8)*.035 + cos(z*1.7 - t*1.4)*.035, z, Q0, u*.985, .44, u*.985, buih && buih(x, z) && (a + b) % 2 ? wLaut[3] : wLaut[(a*7 + b*3 & 3) % 3]);
  }
  return i;
}
const pulau = { isi(o) {
  const q = qMul(qX(.03), qY(-2.5 + sin(t*.2)*.4 + tunjuk.x*.16)), y = sin(t*.8)*.05;
  pasang('kampung', bingkai(-.1, y, 0, q, .0475), null, { jatuh: .5, sebar: 2.4 });
  return laut(o, 0, 6.2, 6.2, .56, .06, bingkai(-.1, y, 0, q));
} };

/* ---------- 2: Hachi 86 dari Wash a Wreck ---------- */
const SH = 1.42, RODA = ['RimFrontR', 'RimFrontL', 'RimRearR', 'RimRearL'];
const mobil = { isi(o, dt, aktif) {
  const D = demo[2]; D.jalan = (D.jalan || 0) + dt*(D.selesai ? 9 : 0);
  const kedip = s => { const f = (t*.33 + (s > 0 ? 0 : .5)) % 1; return (D.selesai || s > 0) && f < .14 ? sin(f/.14*PI) : 0; };
  const m = pasang('hachi', bingkai(0, abs(sin(t*9))*(D.selesai ? .01 : 0), 0, qY(2.2 + (tenang ? 0 : sin(t*.3)*.5) + tunjuk.x*.12), SH), m => {
    const { ang, anak } = M3; m.G[0] = M3.cf(); anak(m, 'mataP', ang(0, 0, .95*kedip(1))); anak(m, 'mataN', ang(0, 0, .95*kedip(-1)));
    for (const r of RODA) anak(m, r, ang(0, 0, D.jalan));
  }, { kilap: .55, lumpur: 1, lampu: D.selesai ? 1 : .35 });
  if (!aktif || !m) return 0;
  if (!M3.lumpur.sel) M3.lumpur.siap(m);
  D.sapu ??= -2.3;
  if (D.tahan && !D.selesai) {
    D.sapu += dt*1.55; if (D.sapu > 2.4) D.sapu = -2.3;
    const z = m.T[2] > 0 ? 1 : -1, y = .55 + .4*sin(t*11), a = M3.keDunia(m, [D.sapu, y, z*.8], 0), b = [a[0]*.3 + 1.9, 2.9, 4.6], v = a.map((c, k) => (c - b[k])/.2);
    for (let n = 0; n < 2; n++) pancar(b[0], b[1], b[2], v[0] + acak() - .5, v[1] + acak() - .5, v[2], acak() < .3 ? 0xffffff : 0x4fd2ff, .05, .2, 0, 7);
    pancar(a[0], a[1], a[2] + .1, (acak()-.5)*3, 1 + acak()*2.4, 1 + acak()*2, acak() < .4 ? 0x92664a : acak() < .5 ? 0xffffff : 0x8fe4ff, .09, .7, 7);
  }
  if (!D.selesai && (D.tahan || tunjuk.ada)) {
    const VP = kamera.VP, [sisa] = M3.lumpur.cuci(p => {
      let c = D.tahan ? jepit(1 - abs(p[0] - D.sapu)/.55)*dt*5 : 0;
      if (tunjuk.ada && VP) { const [x, y, z] = M3.keDunia(m, p, 0), w = VP[3]*x+VP[7]*y+VP[11]*z+VP[15], a = ((VP[0]*x+VP[4]*y+VP[8]*z+VP[12])/w - tunjuk.x)*kamera.aspek, b = (VP[1]*x+VP[5]*y+VP[9]*z+VP[13])/w - tunjuk.y; c += jepit(1 - hypot(a, b)/.15)*dt*7; }
      return c;
    });
    D.p = max(D.p, jepit((1 - sisa)*1.05));
    D.teks = D.p < .02 ? '' : D.p < .55 ? 'Lumpurnya mulai luntur.' : 'Sedikit lagi.';
    if (D.p > .97) { tamat(2, 'Kinclong. Ini inti Wash a Wreck.'); M3.lumpur.ulang(0); }
  }
  return 0;
} };

/* ---------- 3: Aurora Dragon, gerakannya dari Hewan:update ---------- */
const seru = (() => new Susun().b(0, .62, 0, .34, .8, .34, [0xff3030, 1]).b(0, 0, 0, .34, .3, .34, [0xff3030, 1]).jadi())(), SA = .345;
const naga = { isi(o, dt, aktif) {
  const D = demo[3];
  D.jeda ??= 1.5; D.tatap ??= 0; D.takut ??= 0; D.lihat ??= 0; D.d ??= 0; D.fase ??= 0; D.sayap ??= .5; D.kepak ??= 0; D.rahang ??= .3;
  if (aktif) {
    D.takut = max(0, D.takut - dt*.8);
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
  const dekati = (n, v, k) => D[n] = lerp(D[n], v, min(1, dt*k)), jalan = D.tahan && !D.tatap && !D.selesai && D.p < 1 ? 1 : 0;
  dekati('lihat', D.tatap > 0 ? 1 : 0, 12); dekati('d', D.p, 3); dekati('sayap', D.takut || D.selesai || D.tatap ? 1 : jalan ? .35 : .72, 5); dekati('rahang', D.tatap || D.selesai ? 1 : .35 + .2*sin(t*.9), 6); D.langkah = lerp(D.langkah || 0, jalan, min(1, dt*6));
  D.fase += dt*D.langkah*5.6; D.kepak += dt*(D.takut ? 13 : D.selesai ? 5 : 2.4);
  const w = D.sayap, J = D.langkah, ph = D.fase, terbang = sin(jepit(D.takut)*PI);
  const F = bingkai(.1, terbang*1.5, lerp(-1.9, .35, D.d) - terbang*1.4, qY(PI - .5 + sin(t*.4)*.1 + D.lihat*.32), SA);
  pasang('arena', bingkai(.1, 0, -.6, qY(.35), .4), null, { jatuh: -.6 });
  pasang('aurora', F, m => {
    const { ang, anak } = M3, yaw = D.lihat ? 0 : sin(t*.43)*.35 + jepit(tunjuk.x, -1, 1)*.3, pit = -.1 - .12*D.lihat + sin(t*.31)*.05, L = D.lihat*.35;
    m.G[0] = M3.kali(M3.cf(m.piv[0][0], m.piv[0][1] + abs(sin(ph))*.16*J + sin(t*2)*.05, m.piv[0][2]), ang(0, 0, sin(ph)*.045*J));
    for (const b of ['leher', 'leher2']) anak(m, b, ang(-L*.55 + pit*.35 + sin(t*1.1)*.03, yaw*.35 + sin(t*.7)*.03, 0));
    anak(m, 'kepala', ang(L*.6 + pit*.6 + sin(t*1.3)*.02, yaw*.62, D.lihat*.12)); anak(m, 'rahang', ang(-D.rahang*.55, 0, 0));
    for (let i = 1; i < 4; i++) anak(m, 'ekor' + i, ang(sin(t*1.2 - i)*.03, sin(t*2.6 - i*.7)*.12, 0));
    for (const [s, x] of [['P', 1], ['N', -1]]) {
      anak(m, 'say' + s, ang(0, -x*.95*(1-w), x*(sin(D.kepak)*.3*w - .32*(1-w)))); anak(m, 'say' + s + '2', ang(0, -x*.5*(1-w), x*sin(D.kepak - .8)*.22*w));
      for (const b of ['D', 'B']) { const q = (b === 'D') === (x > 0) ? 0 : PI; anak(m, 'k' + b + s, ang(sin(ph + q)*.42*J, 0, 0)); anak(m, 'k' + b + s + '2', ang((b === 'D' ? -1 : 1)*max(0, cos(ph + q))*.6*J, 0, 0)); }
    }
  });
  return D.lihat > .02 ? salin(o, 0, seru, 0, bingkai(F.x - 1.9, 4.2 + sin(t*18)*.04, F.z + .6), D.lihat) : 0;
} };

/* ---------- 4: Arwana Naga, pose dari Naga.luau ---------- */
const ikan = { isi(o, dt, aktif) {
  const D = demo[4]; D.tegang ??= 0; D.putus ??= 0; D.naik ??= 0;
  if (aktif && !D.selesai) {
    D.putus = max(0, D.putus - dt);
    if (D.tahan && !D.putus) {
      D.p = min(1, D.p + dt*.26); D.tegang += dt*.52;
      D.teks = D.tegang > .62 ? 'Tegang! Lepas sebentar.' : 'Tarik terus...';
      if (D.p >= 1) tamat(4, 'Dapat Arwana Naga! Ini inti Raja Laut.');
      else if (D.tegang > 1) { D.p = max(0, D.p-.4); D.putus = 1.1; D.teks = 'Hampir putus. Lepas, lalu tarik lagi.'; }
    } else { D.tegang = max(0, D.tegang - dt*1.1); D.p = max(0, D.p - dt*.03); if (D.p > .02 && !D.tahan && D.tegang < .3) D.teks = 'Sekarang tarik lagi.'; }
    D.bahaya = D.tegang > .62;
  } else D.bahaya = false;
  if (aktif && D.p < .98 && acak() < (D.tahan ? .8 : .25)) pancar(-1.6 + acak()*3, -2.1, (acak()-.5)*1.6, (acak()-.5)*2, 2.5 + acak()*3.5, (acak()-.5)*2, 0xdff7ff, .12, .9, 8);
  D.naik = lerp(D.naik, D.p, min(1, dt*2.6)); D.fase = (D.fase || 0) + dt*(D.tahan && !D.selesai ? 5.5 : 2.6);
  const n = halus(D.naik), w = D.fase, S = lerp(.118, .134, n), F = bingkai(.55 - n*.15, lerp(kamera.aspek < .9 ? -1.8 : -2.3, -.7, n) + sin(t*1.3)*.09, .5, qY(-2.2 + sin(t*.35)*.16), S);
  pasang('arwana', F, m => {
    const { cf, ang, anak, kali } = M3, dek = Math.PI, a0 = lerp(.62, -.1, n) + sin(t*.9)*.05, lk = lerp(.052, .1, n);
    let p = [0, 0, 0]; const letak = z => { const a = a0 - lk*z*(1 - z*.004), y = .1*sin(w*.8 - z*.16)*min(1, z/9); return ang(-a, 0, 0).map((v, i) => i < 3 ? p[i] : v) && kali(cf(...p), kali(ang(a, 0, 0), ang(0, y, 0))); };
    const dasar = letak(0); m.G[m.no.kepala] = kali(kali(dasar, cf(0, .2, 0)), ang(.1 + .06*sin(t*1.4), .22 + sin(t*.7)*.1, 0));
    for (let i = 0; i < 12; i++) {
      const z = 34*i/12, G = letak(z), b = 'r' + String(i).padStart(2, '0'), j = m.no[b]; m.G[j] = kali(G, cf(0, m.piv[j][1], 0));
      const H = letak(z + 17/12); p = [p[0] + H[5]*34/12, p[1] + H[8]*34/12, p[2] + H[11]*34/12];
    }
    anak(m, 'rahang', ang(-(.34 + .16*sin(t*1.2)), 0, 0)); anak(m, 'sungutP'); anak(m, 'sungutN');
    for (const [s, x] of [['P', 1], ['N', -1]]) {
      anak(m, 'mata' + s); anak(m, 'pupil' + s); const R = mataR(x), Ri = [0, 0, 0, R[3], R[6], R[9], R[4], R[7], R[10], R[5], R[8], R[11]], k = max(0, sin(t*.8) - .985)*66;
      anak(m, 'kelopak' + s, kali(kali(R, ang(lerp(-1.12, .12, min(1, k)), 0, 0)), Ri)); anak(m, 'bawah' + s, kali(kali(R, ang(lerp(.8, 0, min(1, k)), 0, 0)), Ri));
      anak(m, 'dada' + s, ang(.1*sin(w), 0, x*(.12 + .32*sin(w)))); anak(m, 'dada2' + s, ang(0, 0, x*.42*sin(w - .9)));
    }
    anak(m, 'ekor', ang(0, .12*sin(w*.8 - .6), 0));
    for (let i = 0; i < 5; i++) { anak(m, 'e' + i + 'a', ang(-(i-2)*.05, .16*sin(w*.9 - 1.1 - i*.55), 0)); anak(m, 'e' + i + 'b', ang(.06*sin(w + i), .42*sin(w*.9 - 2 - i*.55), 0)); }
  }, { jatuh: -.5 });
  pasang('bulan', bingkai(-.5, .75, -3.6, Q0, .33), null, { tanpaBayang: true });
  return laut(o, 0, 6.6, 3, .55, -2.05, F0, (x, z) => abs(x + .2) < 2.3 && abs(z - .4) < 1);
} };
const mataR = x => { const m = hypot(.68, .1, .73), v = [x*.68/m, .1/m, -.73/m]; let u = [-v[0]*v[1], 1 - v[1]*v[1], -v[2]*v[1]]; const n = hypot(...u); u = u.map(c => c/n); const r = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]]; return [0, 0, 0, r[0], u[0], v[0], r[1], u[1], v[1], r[2], u[2], v[2]]; };

/* ---------- 5: Bumper dari Steal & Glide, pose dari MidwayPose.lua ---------- */
const terbang = { isi(o, dt, aktif) {
  const D = demo[5]; D.y ??= 0; D.kepak ??= 0;
  if (aktif && !D.selesai && D.tahan) {
    D.p = min(1, D.p + dt*.27); D.teks = D.p < .5 ? 'Guardian masih mengejar!' : 'Rumah sudah kelihatan.';
    if (D.p >= 1) tamat(5, 'Sampai rumah. Ini inti Steal & Glide.');
  }
  if (aktif && acak() < (D.tahan ? .9 : .2)) pancar(-6 + acak()*2, (acak()-.5)*6, (acak()-.5)*6 - 1, 15 + acak()*9, 0, -5, 0xffffff, .045, .7, 0, 15);
  D.y = lerp(D.y, D.tahan ? 1 : 0, min(1, dt*2.4)); D.kepak += dt*(2.4 + D.y*4.5);
  const b = D.kepak, v = .35 + D.y*.65, lift = D.y*.7, bank = sin(t*.7)*.25 - tunjuk.x*.3, wv = cos(b);
  pasang('bumper', bingkai(0, D.y*.45 + sin(t*1.1)*.16 + 1.2, 0, qYX(-2.35 + sin(t*.4)*.3 + tunjuk.x*.2, .1 + D.y*.16, -bank*.35), SB), m => {
    const { ang, anak } = M3; m.G[0] = M3.cf();
    for (const n of m.urut ||= Object.keys(m.no).slice(1).sort((a, b) => (m.induk[m.no[a]] > 0) - (m.induk[m.no[b]] > 0))) {
      const s = /-/.test(n) ? -1 : 1, j = +(n.match(/\d$/)?.[0] || 0);
      anak(m, n, n === 'Head' ? ang(.073*sin(b) + .09*lift, .12*bank + .064*sin(.52*b), -.09*bank) : n === 'Flag' ? ang(-.14 - .33*v, .18*sin(2*b), .1*sin(b))
        : /^Wing/.test(n) ? ang(-lift*.15, s*.1*wv, s*.51*sin(2.87*b) - .12*bank) : /^Foot/.test(n) ? ang(.28*sin(b + s*.74 + j*PI) - .26*v, 0, s*.052*wv) : null);
    }
  }, { kilap: .06 });
  return 0;
} };
const SB = .76;

/* ---------- 6: angka 5 di baseplate ---------- */
const lima = (() => {
  const S = new Susun(), u = .42, C = [0x1769ff, 0x1769ff, 0x1769ff, 0xf4691a, 0xf4691a, 0xf4691a, 0xffb52e, 0xffb52e, 0xffb52e, 0xff5c5c, 0xff5c5c];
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

const BENTUK = [awal, pulau, mobil, naga, ikan, terbang, nomor];
const DUNIA = [ // atas/bawah langit; setengah lebar dan tinggi objek; sisi: 1 kanan, -1 kiri
  { a: 0x1583f5, b: 0xb4e8ff, w: 7, h: 3.3, cy: .1, sisi: 0, e: .9, l: 0 },
  { a: 0x2f9fe6, b: 0xffe9b8, w: 5.7, h: 3.6, cy: .55, sisi: 1, e: 7.4, l: 0 },
  { a: 0xffae00, b: 0xffe27a, w: 2.95, h: 2.0, cy: .7, sisi: -1, e: 1.7, l: 1 },
  { a: 0x1b2a78, b: 0x7fc4ff, w: 3.6, h: 3.1, cy: 1.95, sisi: 1, e: 1.3, l: 0 },
  { a: 0x0a1d55, b: 0x2f8fc4, w: 3.8, h: 3.2, cy: -.1, sisi: -1, e: .9, l: 0, hy: .07 },
  { a: 0xee4a50, b: 0xffc48f, w: 3.4, h: 2.7, cy: .2, sisi: 1, e: 1.2, l: 0 },
  { a: 0x1583f5, b: 0xd9f4ff, w: 4.2, h: 3.2, cy: 2.0, sisi: 1, e: 2.2, l: 0 },
].map(d => ({ ...d, a: W(d.a), b: W(d.b) }));

/* ---------- serpihan ---------- */
const serpih = Array.from({ length: NP }, () => ({ u: 0 })); let giliran = 0;
function pancar(x, y, z, vx, vy, vz, c, s, umur, g = 6, lj = 1) { Object.assign(serpih[giliran = (giliran + 1) % NP], { x, y, z, vx, vy, vz, c: W(c, .25), s, u: umur, m: umur, g, lj, q: lj > 1 ? qArah(vx, vy, vz) : null }); }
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

M3 = PEMUAT_MODEL(gl, program, BAYANG, matchMedia('(pointer:coarse)').matches || min(screen.width, screen.height) < 700);
const muatDekat = k => MODEL.forEach((d, i) => { if (abs(i - k) < 2) d.forEach(n => M3.ambil(n, 400)); });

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
function bentuk(k, o, dt, aktif, isiSemua) {
  const n = min(BENTUK[k].isi(o, dt, aktif), N); if (!isiSemua) { for (let i = n; i < N; i++) o[i*L+3] = o[i*L+4] = o[i*L+5] = 0; return n; }
  const ada = MODEL[k].map(m => M3.semua[m]).filter(m => m && m.siap);
  for (let i = n; i < N; i++) { // sisanya bersembunyi di dalam model, siap terbang ke bentuk berikutnya
    const a = i*L; o[a+6] = o[a+7] = o[a+8] = 0; o[a+9] = 1; o[a+13] = 0;
    if (ada.length) { const m = ada[i % 5 ? 0 : ada.length-1], T = m.titik, j = i % (T.length/7) * 7, p = M3.keDunia(m, [T[j], T[j+1], T[j+2]], T[j+3]); o[a] = p[0]; o[a+1] = p[1]; o[a+2] = p[2]; o[a+10] = T[j+4]; o[a+11] = T[j+5]; o[a+12] = T[j+6]; }
    else if (n) { const b = (i*7 % n)*L; for (let j = 0; j < L; j++) o[a+j] = o[b+j]; }
    else { const r = i*3 % (N*3); o[a] = sebar[r]*2; o[a+1] = sebar[r+1]*2 + DUNIA[k].cy; o[a+2] = sebar[r+2]*2; o[a+10] = o[a+11] = o[a+12] = .8; }
    o[a+3] = o[a+4] = o[a+5] = 0;
  }
  return n;
}
const pas = d => { // jarak kamera supaya objek selalu muat di ruang yang tersedia
  const hp = kamera.aspek < .95, rw = hp ? (d.sisi ? .94 : .97) : d.sisi ? .45 : .74, rh = hp ? (d.sisi ? .4 : .42) : d.sisi ? .7 : .5;
  return { jarak: max(d.w/(FOV*kamera.aspek*rw), d.h/(FOV*rh)) + (d.sisi ? 1.5 : 2.6), sx: hp ? 0 : d.sisi > 0 ? .38 : d.sisi*.46, sy: hp ? .3 + (d.hy || 0) : d.sisi ? .03 : .27 };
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
  if (kini !== dekatK) { dekatK = kini; muatDekat(kini); dispatchEvent(new CustomEvent('dunia:pindah', { detail: kini })); }

  kamera.aspek = lebar/tinggi;
  const d1 = DUNIA[k], d2 = DUNIA[k2], c1 = pas(d1), c2 = pas(d2);
  kamera.jarak = lerp(c1.jarak, c2.jarak, e); kamera.sx = lerp(c1.sx, c2.sx, e); kamera.sy = lerp(c1.sy, c2.sy, e); kamera.cy = lerp(d1.cy, d2.cy, e);
  const ev = lerp(d1.e, d2.e, e), mata = [tunjuk.x*.5, kamera.cy + ev + tunjuk.y*.25, kamera.jarak];
  const f0 = 1/FOV, n0 = 1, f1 = 90, PR = [f0/kamera.aspek,0,0,0, 0,f0,0,0, -kamera.sx,-kamera.sy,(f1+n0)/(n0-f1),-1, 0,0,2*f1*n0/(n0-f1),0];
  const VP = kamera.VP = kali(PR, lihat(mata, [0, kamera.cy, 0]));

  bentuk(k, A, dt, m < .5, m > 0);
  if (m > 0) {
    bentuk(k2, B, dt, m >= .5, true);
    for (let i = 0; i < N; i++) {
      const a = i*L, w = (i*37 % 101)/101, p = halus(jepit(m*1.75 - w*.75)), u = sin(p*PI), r = i*3;
      for (let j = 0; j < 6; j++) akhir[a+j] = lerp(A[a+j], B[a+j], p);
      akhir[a] += sebar[r]*u*1.9; akhir[a+1] += sebar[r+1]*u*1.9; akhir[a+2] += (sebar[r+2] + .6)*u*2.2;
      if (u > .01) for (let j = 3; j < 6; j++) akhir[a+j] = max(akhir[a+j], u*(.09 + (i & 3)*.035));
      const g = A[a+6]*B[a+6]+A[a+7]*B[a+7]+A[a+8]*B[a+8]+A[a+9]*B[a+9] < 0 ? -1 : 1;
      let x = lerp(A[a+6], B[a+6]*g, p) + sebar[r]*u*.8, y = lerp(A[a+7], B[a+7]*g, p) + sebar[r+1]*u*.8, z = lerp(A[a+8], B[a+8]*g, p) + sebar[r+2]*u*.8, q = lerp(A[a+9], B[a+9]*g, p); const h = hypot(x, y, z, q) || 1;
      akhir[a+6] = x/h; akhir[a+7] = y/h; akhir[a+8] = z/h; akhir[a+9] = q/h;
      for (let j = 10; j < 14; j++) akhir[a+j] = lerp(A[a+j], B[a+j], p);
    }
  } else akhir.set(A);

  const tampil = []; // model asli terurai lalu tersusun lagi
  for (const [i, J] of m > 0 ? [[k, 1 - halus(jepit(m/.55))], [k2, halus(jepit((m-.4)/.6))]] : [[k, 1]]) for (const n of MODEL[i]) {
    const q = M3.semua[n]; if (!q || !q.siap || !q.o) continue;
    q.tumbuh = min(1, q.tumbuh + dt/1.2); const j = J*halus(q.tumbuh); if (j > .004) tampil.push([q, j, q.o]);
  }

  // serpihan dan awan
  for (let i = 0; i < NP; i++) {
    const p = serpih[i], a = (N+i)*L; if (p.u <= 0) { akhir[a+3] = akhir[a+4] = akhir[a+5] = 0; continue; }
    p.u -= dt; p.vy -= p.g*dt; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt;
    const z = p.s*jepit(p.u/p.m*2.2), h = p.u*5, r = p.q || [sin(h)*.6, sin(h)*.5, sin(h)*.62, cos(h)];
    akhir.set([p.x, p.y, p.z, z, z, z*p.lj, ...r, p.c[0], p.c[1], p.c[2], p.c[3]], a);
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
  gl.useProgram(pS.p); gl.uniformMatrix4fv(pS.u.uVP, false, LV); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N + NP); M3.gambar(tampil, true, { VP: LV }); gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, kanvas.width, kanvas.height); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(kosong); gl.useProgram(pL.p); gl.uniform3fv(pL.u.uA, ca); gl.uniform3fv(pL.u.uD, cb); gl.uniform2f(pL.u.uR, kanvas.width, kanvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(vao); gl.useProgram(pB.p);
  gl.uniformMatrix4fv(pB.u.uVP, false, VP); gl.uniformMatrix4fv(pB.u.uL, false, LV); gl.uniform3fv(pB.u.uK, mata); gl.uniform3fv(pB.u.uM, MT); gl.uniform3fv(pB.u.uA, ca); gl.uniform3fv(pB.u.uD, cb); gl.uniform2f(pB.u.uF, kamera.jarak + 5, kamera.jarak + 30);
  gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, SEMUA);
  M3.gambar(tampil, false, { VP, L: LV, K: mata, M: MT, A: ca, D: cb, F: [kamera.jarak + 5, kamera.jarak + 30] });
  const lt = lerp(d1.l, d2.l, e);
  if (lt > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.bindVertexArray(kosong); gl.useProgram(pF.p); gl.uniformMatrix4fv(pF.u.uVP, false, VP); gl.uniformMatrix4fv(pF.u.uL, false, LV); gl.uniform1f(pF.u.uI, lt); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  for (const q in demo) { const D = demo[q], c = [D.p.toFixed(2), D.teks, D.bahaya, D.selesai].join(); if (c !== D.kirim && (D.kirim || D.teks)) dispatchEvent(new CustomEvent('dunia:demo', { detail: { k: +q, p: D.p, teks: D.teks, bahaya: D.bahaya, selesai: D.selesai } })); D.kirim = c; }
}

addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; tunjuk.x = e.clientX/innerWidth*2 - 1; tunjuk.y = 1 - e.clientY/innerHeight*2; tunjuk.ada = !e.target.closest?.('.panel,.tombol,.hotbar'); });
document.documentElement.addEventListener('pointerleave', () => { tunjuk.ada = false; });
addEventListener('resize', ukurUlang);
addEventListener('load', () => { ukurUlang(); bacaGulir(); s = sT; });
new ResizeObserver(ukurUlang).observe(document.getElementById('halaman'));
const ulang = k => { const D = demo[k]; for (const n in D) delete D[n]; Object.assign(D, { p: 0, tahan: false, selesai: false, teks: '' }); if (k === 2) M3.lumpur.ulang(); };
window.DUNIA = { tahan: (k, v) => { demo[k].tahan = v; }, ulang, demo, model: M3.semua };
ukurUlang(); bacaGulir(); s = sT;
requestAnimationFrame(gambar);
})();
