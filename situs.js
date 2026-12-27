/* Menyusun halaman dari isi.js: bagian game, slot media, hotbar, dan formulir pesan. */
(() => {
'use strict';
const { game, kontak } = window.ISI;
// Petunjuk "taruh file di sini" hanya tampil saat dibuka di komputer sendiri, tidak di situs publik.
const lokal = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
const $ = (s, a = document) => a.querySelector(s);
const aman = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- bagian game ---------- */
$('#game').outerHTML = game.map((g, i) => {
  const n = i + 1;
  return `
  <section class="adegan" id="g${n}" data-dunia="${n + 1}">
    <div class="isi ${n % 2 ? 'kanan' : 'kiri'}">
      <h2 class="judul">${aman(g.nama)}</h2>
      <div class="panggung">
        <p class="kabar terang" data-kabar="${n + 1}" role="status">${aman(g.ajakan)}</p>
        <button class="tombol tahan" type="button" data-tahan="${n + 1}"><i></i><span>${aman(g.tombol)}</span></button>
      </div>
      <div class="panel">
        <p class="inti">${aman(g.inti)}</p>
        <div class="layar" data-layar="${i}"></div>
        <div class="deret" data-deret="${i}"></div>
        <dl class="fakta">${g.fakta.map(([a, b]) => `<div><dt>${aman(a)}</dt><dd>${aman(b)}</dd></div>`).join('')}</dl>
        ${g.link ? `<a class="tombol" href="${aman(g.link)}" target="_blank" rel="noopener">Main di Roblox</a>` : ''}
      </div>
    </div>
  </section>`;
}).join('');

/* ---------- slot media ---------- */
const videoKah = f => /\.(mp4|webm|mov|m4v)$/i.test(f);
// Trailer YouTube: gambar sampul dulu, pemutarnya baru dimuat saat ditekan supaya halaman tetap ringan.
const ytKah = f => f && f.startsWith('yt:');
function sampulYt(id, nama) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'putar'; b.setAttribute('aria-label', `Putar trailer ${nama}`);
  b.innerHTML = `<img src="https://i.ytimg.com/vi/${encodeURIComponent(id)}/maxresdefault.jpg" alt=""><span class="tombol">Putar trailer</span>`;
  b.onclick = () => {
    if (location.protocol === 'file:') return void open(`https://youtu.be/${id}`, '_blank', 'noopener'); // YouTube menolak diputar dari file lokal
    const f = document.createElement('iframe');
    f.title = `Trailer ${nama}`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1`;
    b.replaceWith(f);
  };
  return b;
}
function muat(berkas, nama) {
  return new Promise((ya, tidak) => {
    if (!berkas) return tidak();
    if (videoKah(berkas)) {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'metadata' });
      v.setAttribute('aria-label', nama);
      v.onloadeddata = () => ya(v);
      v.onerror = tidak;
      v.src = berkas;
    } else {
      const g = new Image();
      g.alt = nama;
      g.onload = () => ya(g);
      g.onerror = tidak;
      g.src = berkas;
    }
  });
}
const tampak = new IntersectionObserver(d => d.forEach(e => {
  const v = $('video', e.target);
  if (v) e.isIntersecting ? v.play().catch(() => {}) : v.pause();
  if (!e.isIntersecting && !document.fullscreenElement && $('iframe', e.target)) e.target.henti(); // trailer tidak terus bersuara setelah ditinggal
}), { threshold: .35 });

function siapkan(i) {
  const g = game[i], layar = $(`[data-layar="${i}"]`), deret = $(`[data-deret="${i}"]`);
  const daftar = [g.youtube ? `yt:${g.youtube}` : g.utama, ...g.galeri].map(f => f && (ytKah(f) ? f : `media/${g.folder}/${f}`));
  const kosong = f => {
    layar.innerHTML = lokal
      ? `<div class="slot"><b>Slot ${videoKah(f) ? 'video' : 'gambar'}</b>taruh file di sini<code>website/${aman(f)}</code></div>`
      : '<div class="slot"><b>Cuplikan segera hadir</b></div>';
  };
  let giliran = 0;
  layar.henti = () => pilih(0);
  const pilih = async k => {
    const ini = ++giliran;
    [...deret.children].forEach((b, j) => b.setAttribute('aria-pressed', j === k));
    if (ytKah(daftar[k])) { layar.classList.remove('vertikal'); return layar.replaceChildren(sampulYt(daftar[k].slice(3), g.nama)); }
    try {
      const m = await muat(daftar[k], `${g.nama}, cuplikan ${k + 1}`);
      if (ini !== giliran) return;
      layar.replaceChildren(m);
      layar.classList.toggle('vertikal', (m.videoHeight || m.naturalHeight) > (m.videoWidth || m.naturalWidth));
      if (m.play) {
        m.play().catch(() => {});
        m.onclick = () => { m.controls = true; m.muted = false; m.onclick = null; };
      }
    } catch { if (ini === giliran) kosong(daftar[k]); }
  };
  const cek = daftar.map((f, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = k ? `Gambar ${k}` : 'Video';
    b.setAttribute('aria-label', `${g.nama}, cuplikan ${k + 1}`);
    b.onclick = () => pilih(k);
    deret.append(b);
    return muat(ytKah(f) ? `https://i.ytimg.com/vi/${f.slice(3)}/mqdefault.jpg` : f, '').then(m => { b.replaceChildren(m); if (m.pause) m.pause(); b.dataset.ada = 1; },
      () => { if (!lokal) b.hidden = true; });
  });
  if (!lokal) { deret.hidden = true; Promise.all(cek).then(() => { deret.hidden = deret.querySelectorAll('[data-ada]').length < 2; }); }
  pilih(0);
  tampak.observe(layar);
}
// Media baru dimuat saat bagiannya hampir terlihat, supaya halaman ringan.
const dekat = new IntersectionObserver(d => d.forEach(e => {
  if (!e.isIntersecting) return;
  dekat.unobserve(e.target);
  siapkan(+e.target.dataset.layar);
}), { rootMargin: '900px 0px' });
document.querySelectorAll('[data-layar]').forEach(l => dekat.observe(l));

/* ---------- hotbar ---------- */
const hotbar = $('#hotbar');
hotbar.innerHTML = [...game.map((g, i) => [`#g${i + 1}`, g.pendek, g.nama]), ['#kontak', 'Kamu', 'Hubungi saya']]
  .map(([h, p, n], i) => `<a href="${h}" title="${aman(n)}"><b>${i + 1}</b>${aman(p)}</a>`).join('');
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  const a = hotbar.children[+e.key - 1];
  if (a) a.click();
});

// Link langsung ke satu bagian, misalnya .../#g2
addEventListener('load', () => {
  const e = location.hash && document.getElementById(location.hash.slice(1));
  if (e) e.scrollIntoView({ behavior: 'instant' });
});

/* ---------- demo tahan ---------- */
document.querySelectorAll('[data-tahan]').forEach(b => {
  const k = +b.dataset.tahan;
  const tekan = v => {
    if (!window.DUNIA) return;
    if (v && b.classList.contains('selesai')) { DUNIA.ulang(k); b.classList.remove('selesai'); b.style.setProperty('--p', 0); $('span', b).textContent = game[k - 2].tombol; }
    b.classList.toggle('ditekan', v); DUNIA.tahan(k, v);
  };
  b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} tekan(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, () => tekan(false)));
  b.addEventListener('contextmenu', e => e.preventDefault());
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tekan(true); } });
  b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tekan(false); } });
});
const lencana = new Set();
const skor = () => {
  $('#skor').textContent = lencana.size === 4 ? 'Keempat demo selesai. Sekarang giliran game kamu.'
    : lencana.size ? `${lencana.size} dari 4 demo selesai. Tekan 1 sampai 4 untuk sisanya.`
    : 'Demo gamenya belum dicoba? Tekan 1 sampai 4.';
};
skor();
addEventListener('dunia:demo', ({ detail: d }) => {
  const b = $(`[data-tahan="${d.k}"]`), p = $(`[data-kabar="${d.k}"]`);
  b.style.setProperty('--p', d.p.toFixed(3));
  b.classList.toggle('bahaya', !!d.bahaya);
  b.classList.toggle('selesai', !!d.selesai);
  if (d.selesai) $('span', b).textContent = 'Main lagi';
  if (d.teks && p.textContent !== d.teks) p.textContent = d.teks;
  if (d.selesai && !lencana.has(d.k)) { lencana.add(d.k); hotbar.children[d.k - 2].classList.add('dapat'); skor(); }
});
addEventListener('dunia:pindah', ({ detail: k }) => {
  [...hotbar.children].forEach((a, i) => i + 2 === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
});

/* ---------- pesan ---------- */
document.querySelectorAll('[data-pilih]').forEach(a => a.addEventListener('click', () => {
  $(`input[name=butuh][value="${a.dataset.pilih}"]`).checked = true;
}));
const wa = kontak.whatsapp.replace(/\D/g, '');
const kirim = $('#kirim'), hasil = $('#hasil');
kirim.textContent = wa ? 'Kirim lewat WhatsApp' : kontak.email ? 'Kirim lewat email' : 'Salin pesan';
$('#pesanan').addEventListener('submit', async e => {
  e.preventDefault();
  const butuh = $('input[name=butuh]:checked').value, ide = $('#ide').value.trim();
  const pesan = `Halo Flisky Studio, saya butuh: ${butuh}.` + (ide ? `\n\n${ide}` : '');
  if (wa) return void open(`https://wa.me/${wa}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
  if (kontak.email) return void (location.href = `mailto:${kontak.email}?subject=${encodeURIComponent('Pesan ' + butuh + ' Roblox')}&body=${encodeURIComponent(pesan)}`);
  let ok = false;
  try { await navigator.clipboard.writeText(pesan); ok = true; }
  catch { // cara lama untuk browser yang menolak
    const a = document.createElement('textarea'); a.value = pesan; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    ok = document.execCommand('copy'); a.remove();
  }
  hasil.textContent = ok ? 'Pesan tersalin. Tempel di chat ke saya.' : 'Browser menolak menyalin. Blok teksnya lalu salin sendiri.';
});
const lain = [['WhatsApp', wa && `https://wa.me/${wa}`], ['Discord', kontak.discord], ['Threads', kontak.threads], ['Email', kontak.email && `mailto:${kontak.email}`]].filter(k => k[1]);
$('#kontakLain').innerHTML = lain.length
  ? lain.map(([n, h]) => `<a href="${aman(h)}" target="_blank" rel="noopener">${n}</a>`).join('')
  : lokal ? '<p>Slot kontak masih kosong. Isi WhatsApp, Discord, Threads, atau email di <code>website/isi.js</code></p>' : '';
})();
