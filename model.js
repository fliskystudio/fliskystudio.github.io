/* Pemuat model 3D asli dari tiap game Flisky Studio.
   Data di folder model/ disalin langsung dari file game (alat-website/model.py), jadi bentuk dan warnanya sama persis:
   bata  = bata bersudut bebas (Don't Scare the Animal!, Raja Laut), peta = banyak benda bata sesuai letaknya di map,
   mesh  = segitiga biasa (mobil Wash a Wreck, tunggangan Steal & Glide). */
window.PEMUAT_MODEL = (gl, program, BAYANG, ringan) => {
'use strict';
const { sin, cos, min, max, floor, hypot, sqrt, abs } = Math, LANGKAH = 28;
const jepit = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

/* ---------- bingkai ala Roblox: x y z lalu matriks 3x3 per baris ---------- */
const cf = (x = 0, y = 0, z = 0) => [x, y, z, 1, 0, 0, 0, 1, 0, 0, 0, 1];
const ang = (x, y, z) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [0, 0, 0, c*e, -c*f, d, a*f + b*d*e, a*e - b*d*f, -b*c, b*f - a*d*e, b*e + a*d*f, a*c]; };
const kali = (a, b) => { const o = Array(12); for (let r = 0; r < 3; r++) { const p = a[3+r*3], q = a[4+r*3], s = a[5+r*3]; o[r] = a[r] + p*b[0] + q*b[1] + s*b[2]; for (let c = 0; c < 3; c++) o[3+r*3+c] = p*b[3+c] + q*b[6+c] + s*b[9+c]; } return o; };

/* ---------- membangun bata, sama dengan MeshHewan.luau di dalam game ---------- */
class Gudang {
  constructor(n) { this.b = new ArrayBuffer(n*4*LANGKAH); this.f = new Float32Array(this.b); this.i8 = new Int8Array(this.b); this.u8 = new Uint8Array(this.b); this.u16 = new Uint16Array(this.b); this.n = 0; }
  titik(x, y, z, nx, ny, nz, tulang, r, g, b, e, s) {
    const i = this.n++, k = i*LANGKAH; this.f[i*7] = x; this.f[i*7+1] = y; this.f[i*7+2] = z;
    this.i8[k+12] = nx*127; this.i8[k+13] = ny*127; this.i8[k+14] = nz*127; this.u8[k+15] = tulang; this.u8[k+16] = r; this.u8[k+17] = g; this.u8[k+18] = b; this.u8[k+19] = e;
    this.u16.set(s, k/2 + 10);
  }
}
function baca(buf) {
  const v = new DataView(buf.buffer, buf.byteOffset), dek = new TextDecoder(); let p = 0;
  const teks = () => { const n = buf[p]; p += n + 1; return dek.decode(buf.subarray(p - n, p)); };
  const f3 = () => { p += 12; return [v.getFloat32(p-12, true), v.getFloat32(p-8, true), v.getFloat32(p-4, true)]; };
  const nb = buf[p++], bones = []; for (let i = 0; i < nb; i++) bones.push([teks(), teks(), ...f3()]);
  const ng = v.getUint16(p, true); p += 2; const lo = f3(), hi = f3(), grup = [];
  for (let g = 0; g < ng; g++) {
    const tulang = buf[p], n = v.getUint16(p+2, true); p += 4; const mn = f3(), sz = f3(), a = p; p += n*48; const c = p; p += n*3; const x = p; p += n*4;
    grup.push({ tulang, n, mn, sz, a, c, x });
  }
  return { v, buf, bones, lo, hi, grup, jumlah: grup.reduce((j, g) => j + g.n, 0), habis: p };
}
const h = Array.from({ length: 8 }, () => [0, 0, 0]), URUT = [0, 2, 6, 4, 1, 3, 7, 5];
const antara = (a, b, t) => [a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t, a[2] + (b[2]-a[2])*t], jarak = (a, b) => hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
function susun(D, G, lo, hi, rata, letak, benih) {
  const { v, buf } = D, kx = 65535/(hi[0]-lo[0]), ky = 65535/(hi[1]-lo[1]), kz = 65535/(hi[2]-lo[2]);
  for (const g of D.grup) for (let i = 0; i < g.n; i++) {
    let px = 0, py = 0, pz = 0;
    for (let c = 0; c < 8; c++) {
      const o = g.a + c*g.n*6 + i*2; let x = g.mn[0] + v.getUint16(o, true)*g.sz[0]/65535, y = g.mn[1] + v.getUint16(o + g.n*2, true)*g.sz[1]/65535, z = g.mn[2] + v.getUint16(o + g.n*4, true)*g.sz[2]/65535;
      if (letak) { x *= letak[4]; y *= letak[5]; z *= letak[6]; const a = cos(letak[3]), b = sin(letak[3]), t = x; x = letak[0] + a*t + b*z; z = letak[2] - b*t + a*z; y += letak[1]; }
      h[c][0] = x; h[c][1] = y; h[c][2] = z; px += x/8; py += y/8; pz += z/8;
    }
    let R = buf[g.c+i]/255, Gr = buf[g.c+g.n+i]/255, B = buf[g.c+g.n*2+i]/255;
    const e = buf[g.x+i]/100, t = buf[g.x+g.n+i], bev = buf[g.x+g.n*2+i]/400, hl = buf[g.x+g.n*3+i]/200, neon = e >= .75 ? 255 : 0;
    if (!neon && e > .05) { const q = 1 + e*.55; R = min(1, R*q); Gr = min(1, Gr*q); B = min(1, B*q); }
    const terang = c => min(1, c*(1-hl) + min(1, c*1.25 + .2745*hl)*hl)*255, ka = [R*255, Gr*255, B*255], kh = [terang(R), terang(Gr), terang(B)];
    const s = [jepit((px-lo[0])*kx, 0, 65535), jepit((py-lo[1])*ky, 0, 65535), jepit((pz-lo[2])*kz, 0, 65535), benih(py)*65535];
    const sisi = (a, b, c, d, w) => {
      const x1 = c[0]-a[0], y1 = c[1]-a[1], z1 = c[2]-a[2], x2 = d[0]-b[0], y2 = d[1]-b[1], z2 = d[2]-b[2]; let nx = y1*z2-z1*y2, ny = z1*x2-x1*z2, nz = x1*y2-y1*x2; const m = hypot(nx, ny, nz); if (m < 1e-7) return;
      nx /= m; ny /= m; nz /= m; for (const q of [a, b, c, d]) G.titik(q[0], q[1], q[2], nx, ny, nz, g.tulang, w[0], w[1], w[2], neon, s);
    };
    const [i1, i2, i3, i4, o1, o2, o3, o4] = URUT.map(c => h[c]);
    if ((t === 0 || t === 4) && bev > 0 && !rata) {
      const la = jarak(o4, o1), lb = jarak(o2, o1), fa = min(bev*2.2/max(la, 1e-4), .3), fb = min(bev*2.2/max(lb, 1e-4), .3);
      const P = (u, w) => antara(antara(o1, o2, w), antara(o4, o3, w), u), L = (x, y) => antara(x, y, min(.35, bev*1.6/max(jarak(x, y), 1e-4)));
      const q1 = P(fa, fb), q2 = P(fa, 1-fb), q3 = P(1-fa, 1-fb), q4 = P(1-fa, fb), l1 = L(o1, i1), l2 = L(o2, i2), l3 = L(o3, i3), l4 = L(o4, i4);
      sisi(q4, q3, q2, q1, ka);
      sisi(l1, q1, q2, l2, kh); sisi(l2, q2, q3, l3, kh); sisi(l3, q3, q4, l4, kh); sisi(l4, q4, q1, l1, kh);
      sisi(i1, l1, l2, i2, ka); sisi(i2, l2, l3, i3, ka); sisi(i3, l3, l4, i4, ka); sisi(i4, l4, l1, i1, ka);
      if (t === 4) sisi(i1, i2, i3, i4, ka);
    } else {
      if (t !== 2) sisi(o4, o3, o2, o1, ka);
      if (t !== 1) { const w = t === 0 || t === 4 ? kh : ka; sisi(i1, o1, o2, i2, w); sisi(i2, o2, o3, i3, w); sisi(i3, o3, o4, i4, w); sisi(i4, o4, o1, i1, w); }
      if (t >= 3) sisi(i1, i2, i3, i4, ka);
    }
  }
}
const acak = () => Math.random();
function dariBata(buf) {
  const D = baca(buf), rata = ringan, G = new Gudang(D.jumlah*(rata ? 6 : 10));
  susun(D, G, D.lo, D.hi, rata, null, acak);
  return { bones: D.bones, lo: D.lo, hi: D.hi, G, segi4: true };
}
function dariPeta(buf, daftar) {
  const lo = [-150, -9, -150], hi = [150, 60, 150], isi = daftar.filter(k => !ringan || !/^Thias|^Tsemak/.test(k[0])).map(([, mulai, letak]) => [baca(buf.subarray(mulai)), letak]);
  const G = new Gudang(isi.reduce((j, [D, l]) => j + D.jumlah*l.length*6, 0) + 200), naik = y => jepit((y + 8)/52*.8 + acak()*.2); // dibangun dari bawah ke atas
  for (const [D, l] of isi) for (const p of l) susun(D, G, lo, hi, true, p, naik);
  for (const [r, a, b, w] of [[93.4, -8.05, 3.95, [0x54, 0x80, 0x3e]], [103, -7.1, .9, [0xf0, 0xd8, 0xa4]], [118, -8.6, -2.6, [0xd6, 0xbe, 0x8c]]]) for (let i = 0; i < 48; i++) { // tanah dan pasir
    const u = i/48*2*Math.PI, v = (i+1)/48*2*Math.PI, s = [32768, 20000, 32768, 0], T = (x, y, z, n) => G.titik(x, y, z, ...n, 0, ...w, 0, s), c = [cos(u)*r, sin(u)*r, cos(v)*r, sin(v)*r], n = [cos(u), 0, sin(u)];
    T(0, b, 0, [0,1,0]); T(c[2], b, c[3], [0,1,0]); T(c[0], b, c[1], [0,1,0]); T(0, b, 0, [0,1,0]);
    T(c[0], a, c[1], n); T(c[0], b, c[1], n); T(c[2], b, c[3], n); T(c[2], a, c[3], n);
  }
  return { bones: [['badan', '', 0, 0, 0]], lo, hi, G, segi4: true };
}
function dariMesh(b, K) {
  const { nv, ni, np, lo, hi } = K, v = new DataView(b.buffer, b.byteOffset), G = new Gudang(Math.ceil(nv/4)), ix = new Uint32Array(ni), c = new Float32Array(np*4), P = Array(nv);
  const kn = nv*6, kc = nv*9, kp = nv*14, ki = nv*16, sk = [0,1,2].map(i => (hi[i]-lo[i])/65535);
  for (let i = 0; i < nv; i++) { const p = P[i] = [0,1,2].map(a => v.getUint16((a*nv + i)*2, true)), q = v.getUint16(kp + i*2, true)*4; c[q] += p[0]; c[q+1] += p[1]; c[q+2] += p[2]; c[q+3]++; }
  const benih = Float32Array.from({ length: np }, () => acak()*65535);
  for (let i = 0; i < nv; i++) {
    const p = P[i], q = v.getUint16(kp + i*2, true), w = c[q*4+3], n = [0,1,2].map(a => v.getInt8(kn + a*nv + i)/127);
    G.titik(lo[0] + p[0]*sk[0], lo[1] + p[1]*sk[1], lo[2] + p[2]*sk[2], ...n, b[kc + nv*4 + i], b[kc + i], b[kc + nv + i], b[kc + nv*2 + i], b[kc + nv*3 + i], [c[q*4]/w, c[q*4+1]/w, c[q*4+2]/w, benih[q]]);
  }
  for (let i = 0, j = 0; i < ni; i++) ix[i] = j += v.getInt16(ki + i*2, true);
  return { bones: K.bones, lo, hi, G, ix };
}

/* ---------- gambar ---------- */
const TULANG = 48, KEPALA = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aB;layout(location=3)in vec4 aC;layout(location=4)in vec4 aS;
uniform mat4 uVP;uniform vec4 uT[${TULANG*3}];uniform vec3 uLo,uHi;uniform vec4 uJ;
vec3 acak(float s){return fract(sin(vec3(s*91.7,s*47.3+1.,s*73.1+2.))*vec3(4375.5,2258.1,9631.7))*2.-1.;}
vec3 letak(out mat3 R,out vec3 l){vec3 c=uLo+aS.xyz*(uHi-uLo);float k=clamp(uJ.x*1.7-aS.w*.7,0.,1.);k=k*k*(3.-2.*k);l=aP;vec3 p=c+(aP-c)*k;int b=int(aB+.5)*3;
R=mat3(uT[b].xyz,uT[b+1].xyz,uT[b+2].xyz);return p*R+vec3(uT[b].w,uT[b+1].w,uT[b+2].w)+(acak(aS.w)+vec3(0.,uJ.y,.4))*(1.-k)*uJ.z;}`;
const pM = program(KEPALA + 'out vec3 vW,vN,vP;out vec4 vC;flat out float fB;void main(){mat3 R;vW=letak(R,vP);vN=aN*R;vC=aC;fB=aB;gl_Position=uVP*vec4(vW,1.);}',
  `in vec3 vW,vN,vP;in vec4 vC;flat in float fB;uniform vec3 uK,uM,uA,uD,uLo,uHi;uniform vec2 uF;uniform vec4 uS;uniform highp sampler3D uG;out vec4 o;${BAYANG}
  void main(){
    vec3 g=normalize(vN),n=g,v=normalize(uK-vW),w=pow(vC.rgb,vec3(2.2));float e=vC.a,kilap=uS.x,busa=0.;
    if(e>.5&&fB>.5&&fB<2.5&&uS.y>0.)w=mix(w*.55,vec3(1.,.8,.36),uS.z);
    if(uS.y>0.){ // lumpur Wash a Wreck: warna dan pola bintiknya sama dengan di game
      vec3 q=vP*3.2;float mata=fB>.5&&fB<2.5?1.:0.,gelap=1.-smoothstep(.0,.03,dot(w,vec3(.333)));
      float k=texture(uG,(vP-uLo)/(uHi-uLo)).r,z=sin(q.x*2.7+q.z*4.+q.y)*.5+sin(q.y*6.3-q.z*2.+q.x*1.7)*.4+cos(q.x*7.2+q.y*4.-q.z*8.)*.3+sin(q.x*19.+q.z*23.)*sin(q.y*21.+q.x*7.)*.22;
      float t=k-mata*.42-gelap*.12*k+z*.17-smoothstep(.75,1.3,vP.y)*.06,m=smoothstep(.62,.66,t);
      busa=smoothstep(.42,.47,t)*(1.-m)*step(.02,k)*step(k,.93);
      float s=z*.5+.5;vec3 l=mix(mix(vec3(.13,.036,.012),vec3(.36,.115,.036),smoothstep(-.1,.5,s)),vec3(.53,.2,.075),smoothstep(.6,1.05,s));
      w=mix(w,l,m*(1.-gelap*.22));w=mix(w,mix(vec3(.5,.8,.92),vec3(.97,1.,1.),smoothstep(-.3,.5,z)),busa);n=normalize(n+m*.16*cos(q.yzx*vec3(7.,9.,8.)+z*5.));e*=1.-max(m,busa);kilap*=1.-max(m,busa)*.8;
    }
    float s=bayang(vW+g*.05,.0011),nl=max(dot(n,uM),0.)*s,f=pow(1.-max(dot(n,v),0.),4.);
    vec3 am=mix(uD*.62+.1,uA*.4+.42,n.y*.5+.5),c=w*(am+vec3(1.12,1.04,.92)*nl);
    c+=pow(max(dot(n,normalize(v+uM)),0.),mix(38.,120.,kilap))*mix(.16,.9,kilap)*s;
    vec3 r=reflect(-v,n);c=mix(c,mix(uD*1.05,uA,smoothstep(-.1,.7,r.y))*(.55+.45*step(-.05,r.y)),kilap*(.1+.8*f));
    c+=f*.16*(uD+.15);
    c=mix(c,w*1.45+.04,e*uS.w);
    c=mix(c,uD,smoothstep(uF.x,uF.y,distance(uK,vW))*.9);
    o=vec4(pow(c,vec3(1./2.2)),1.);}`);
const pH = program(KEPALA + 'void main(){mat3 R;vec3 l;gl_Position=uVP*vec4(letak(R,l),1.);}', 'void main(){}');

/* ---------- lumpur: kisi 3D kecil, dihapus sedikit demi sedikit ---------- */
const LX = 52, LY = 18, LZ = 26, isiL = new Uint8Array(LX*LY*LZ).fill(255), texL = gl.createTexture();
gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, texL); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, LX, LY, LZ, 0, gl.RED, gl.UNSIGNED_BYTE, isiL);
for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, a, b);
gl.activeTexture(gl.TEXTURE0);
const lumpur = {
  sel: null, isi: isiL,
  siap(m) { // hanya sel yang menyentuh badan mobil yang dihitung
    const s = new Map(), f = m.contoh; for (let i = 0; i < f.length; i += 3) { const a = [0,1,2].map(k => jepit((f[i+k]-m.lo[k])/(m.hi[k]-m.lo[k]), 0, .9999)), n = floor(a[0]*LX) + LX*(floor(a[1]*LY) + LY*floor(a[2]*LZ)); if (!s.has(n)) s.set(n, [f[i], f[i+1], f[i+2]]); }
    this.sel = [...s].map(([n, p]) => ({ n, p })); this.ulang();
  },
  ulang(v = 255) { isiL.fill(v); this.berubah = true; },
  // kurang(p) -> seberapa banyak lumpur di titik p luntur pada bingkai ini
  cuci(kurang) {
    let j = 0; const kena = [];
    for (const c of this.sel) { const k = kurang(c.p); if (k > 0 && isiL[c.n]) { kena.push(c); const X = c.n % LX, Y = floor(c.n/LX) % LY, Z = floor(c.n/LX/LY);
      for (let z = max(0, Z-1); z <= min(LZ-1, Z+1); z++) for (let y = max(0, Y-1); y <= min(LY-1, Y+1); y++) for (let x = max(0, X-1); x <= min(LX-1, X+1); x++) { const n = x + LX*(y + LY*z); isiL[n] = max(0, isiL[n] - k*255/6); } this.berubah = true; } }
    for (const c of this.sel) j += isiL[c.n];
    return [j/255/this.sel.length, kena];
  },
};

const semua = {}, buka = async t => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const pasangSkrip = n => new Promise((ya, tidak) => { const s = document.createElement('script'); s.src = `model/${n}.js`; s.onload = ya; s.onerror = tidak; document.head.append(s); });
async function ambil(nama, jumlahTitik) {
  if (semua[nama]) return semua[nama].janji;
  const m = semua[nama] = { nama, siap: false, tumbuh: 0 };
  return m.janji = (async () => {
    if (!window.MODEL_ISI?.[nama]) await pasangSkrip(nama);
    const K = window.MODEL_ISI[nama], b = await buka(K.d); delete window.MODEL_ISI[nama];
    const { bones, lo, hi, G, ix, segi4 } = K.jenis === 'mesh' ? dariMesh(b, K) : K.jenis === 'peta' ? dariPeta(b, K.potong) : dariBata(b);
    let urut = ix; if (segi4) { const n = G.n/4; urut = new Uint32Array(n*6); for (let i = 0, a = 0, k = 0; i < n; i++, a += 4) { urut[k++] = a; urut[k++] = a+1; urut[k++] = a+2; urut[k++] = a; urut[k++] = a+2; urut[k++] = a+3; } }
    m.lo = lo; m.hi = hi; m.nama = nama; m.no = {}; bones.forEach((t, i) => m.no[t[0]] = i); m.induk = bones.map(t => m.no[t[1]] ?? -1); m.piv = bones.map(t => t.slice(2, 5));
    m.G = m.piv.map(p => cf(...p)); m.T = new Float32Array(TULANG*12); m.ni = urut.length;
    // titik contoh untuk bata terbang antar bagian halaman
    const T = m.titik = new Float32Array(jumlahTitik*7), lin = c => Math.pow(c/255, 2.2);
    for (let i = 0; i < jumlahTitik; i++) { const j = floor(acak()*G.n), k = j*LANGKAH; T.set([G.f[j*7], G.f[j*7+1], G.f[j*7+2], G.u8[k+15], lin(G.u8[k+16]), lin(G.u8[k+17]), lin(G.u8[k+18])], i*7); }
    if (nama === 'hachi') { m.contoh = new Float32Array(G.n*3); for (let i = 0; i < G.n; i++) m.contoh.set([G.f[i*7], G.f[i*7+1], G.f[i*7+2]], i*3); }
    m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(G.b, 0, G.n*LANGKAH), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, urut, gl.STATIC_DRAW);
    [[0,3,gl.FLOAT,false,0],[1,3,gl.BYTE,true,12],[2,1,gl.UNSIGNED_BYTE,false,15],[3,4,gl.UNSIGNED_BYTE,true,16],[4,4,gl.UNSIGNED_SHORT,true,20]].forEach(([l, n, j, r, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, j, r, LANGKAH, o); });
    gl.bindVertexArray(null); m.siap = true; m.segitiga = urut.length/3;
    return m;
  })().catch(e => { console.warn('model', nama, e); });
}
// tulang anak mengikuti ayahnya, sama dengan B:anak di game
const anak = (m, b, r) => { const i = m.no[b]; if (i === undefined) return; const j = m.induk[i], p = m.piv[i], q = m.piv[j]; let g = kali(m.G[j], cf(p[0]-q[0], p[1]-q[1], p[2]-q[2])); if (r) g = kali(g, r); return m.G[i] = g; };
function terap(m, F) { // F: letak, putaran (quaternion), dan skala di halaman
  const [a, b, c, d] = F.q, W = [F.x, F.y, F.z, 1-2*(b*b+c*c), 2*(a*b-c*d), 2*(a*c+b*d), 2*(a*b+c*d), 1-2*(a*a+c*c), 2*(b*c-a*d), 2*(a*c-b*d), 2*(b*c+a*d), 1-2*(a*a+b*b)], s = F.s;
  m.G.forEach((g, i) => { const p = m.piv[i], o = i*12; for (let r = 0; r < 3; r++) { const x = W[3+r*3]*s, y = W[4+r*3]*s, z = W[5+r*3]*s, t = o + r*4;
    m.T[t] = x*g[3] + y*g[6] + z*g[9]; m.T[t+1] = x*g[4] + y*g[7] + z*g[10]; m.T[t+2] = x*g[5] + y*g[8] + z*g[11]; m.T[t+3] = W[r] + x*g[0] + y*g[1] + z*g[2] - m.T[t]*p[0] - m.T[t+1]*p[1] - m.T[t+2]*p[2]; } });
}
const keDunia = (m, p, i) => { const o = i*12, T = m.T; return [0,4,8].map(k => T[o+k]*p[0] + T[o+k+1]*p[1] + T[o+k+2]*p[2] + T[o+k+3]); };
function gambar(daftar, bayangan, U) { // daftar: [model, J, pilihan]
  if (!daftar.length) return; const P = bayangan ? pH : pM, u = P.u; gl.useProgram(P.p); gl.uniformMatrix4fv(u.uVP, false, U.VP);
  if (!bayangan) {
    gl.uniformMatrix4fv(u.uL, false, U.L); gl.uniform3fv(u.uK, U.K); gl.uniform3fv(u.uM, U.M); gl.uniform3fv(u.uA, U.A); gl.uniform3fv(u.uD, U.D); gl.uniform2fv(u.uF, U.F); gl.uniform1i(u.uG, 1);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, texL); if (lumpur.berubah) { gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, LX, LY, LZ, gl.RED, gl.UNSIGNED_BYTE, isiL); lumpur.berubah = false; } gl.activeTexture(gl.TEXTURE0);
  }
  for (const [m, J, o] of daftar) {
    if (bayangan && o.tanpaBayang) continue;
    gl.uniform4fv(u['uT[0]'], m.T); gl.uniform3fv(u.uLo, m.lo); gl.uniform3fv(u.uHi, m.hi); gl.uniform4f(u.uJ, J, o.jatuh || 0, o.sebar ?? 1.9, 0);
    if (!bayangan) gl.uniform4f(u.uS, o.kilap || 0, o.lumpur || 0, o.lampu || 0, o.nyala ?? 1);
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.ni, gl.UNSIGNED_INT, 0);
  }
}
return { ambil, semua, anak, terap, keDunia, gambar, lumpur, cf, ang, kali };
};
