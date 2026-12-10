/* bilgiris — Bit Laboratuvarı (Hafta 2)
   data-bl="tipler"     : veri tiplerinin bit haritası
   data-bl="tamsayi"    : tamsayı bit görüntüleyici (ikiye tümleyen, taşma)
   data-bl="kayan"      : IEEE 754 gezgini (float32 / float64)
   data-bl="dogru"      : oyuncak 6 bitlik kayan noktanın sayı doğrusu        */
(function () {
  'use strict';

  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin != null) e.textContent = metin;
    return e;
  }
  function gruplu(s) { // 1234567 → 1 234 567
    var neg = s.charAt(0) === '-'; if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (neg ? '−' : '') + s;
  }
  function virgul(s) { return String(s).replace('.', ',').replace(/^-/, '−'); }
  function dar() { return window.innerWidth < 640; }

  /* ================= 1. VERİ TİPLERİ BİT HARİTASI ================= */
  var TIPLER = [
    { ad: 'bool / char', dil: 'C: char · uint8_t', n: 8, alan: [['deger', 8, '8 bit değer']], aralik: '0 … 255 (ya da bir ASCII karakteri)' },
    { ad: 'int8', dil: 'C: int8_t · Java: byte', n: 8, alan: [['isaret', 1, 'i'], ['deger', 7, '7 bit']], aralik: '−128 … 127' },
    { ad: 'int16', dil: 'C: short · Java: short', n: 16, alan: [['isaret', 1, 'i'], ['deger', 15, '15 bit']], aralik: '−32 768 … 32 767' },
    { ad: 'int32', dil: 'C: int · Java: int', n: 32, alan: [['isaret', 1, 'i'], ['deger', 31, '31 bit']], aralik: '≈ ±2,1 × 10⁹' },
    { ad: 'int64', dil: 'C: long long · Java: long', n: 64, alan: [['isaret', 1, 'i'], ['deger', 63, '63 bit']], aralik: '≈ ±9,2 × 10¹⁸' },
    { ad: 'float16', dil: 'half · GPU, yapay zekâ', n: 16, alan: [['isaret', 1, 'i'], ['us', 5, 'üs 5'], ['kesir', 10, 'kesir 10']], aralik: '±65 504 · ≈ 3 basamak' },
    { ad: 'bfloat16', dil: 'Google TPU · derin öğrenme', n: 16, alan: [['isaret', 1, 'i'], ['us', 8, 'üs 8'], ['kesir', 7, 'kesir 7']], aralik: '±3,4 × 10³⁸ · ≈ 2–3 basamak' },
    { ad: 'float32', dil: 'C: float · Java: float', n: 32, alan: [['isaret', 1, 'i'], ['us', 8, 'üs 8'], ['kesir', 23, 'kesir 23']], aralik: '±3,4 × 10³⁸ · ≈ 7 basamak' },
    { ad: 'float64', dil: 'C: double · Python: float · JS: Number', n: 64, alan: [['isaret', 1, 'i'], ['us', 11, 'üs 11'], ['kesir', 52, 'kesir 52']], aralik: '±1,8 × 10³⁰⁸ · ≈ 16 basamak' }
  ];

  function tipler(kok) {
    var tablo = el('div', 'bl-tipler');
    TIPLER.forEach(function (t) {
      var satir = el('div', 'bl-satir');
      var ad = el('div', 'bl-ad');
      ad.innerHTML = '<b>' + t.ad + '</b> <span class="bl-boyut">' + t.n + ' bit · ' + (t.n / 8) + ' bayt</span>' +
        '<small>' + t.dil + '</small><small class="bl-aralik">' + t.aralik + '</small>';
      var sag = el('div', 'bl-sag');
      var serit = el('div', 'bl-serit');
      serit.style.width = (100 * t.n / 64) + '%';
      var alanlar = el('div', 'bl-alanlar');
      alanlar.style.width = serit.style.width;
      var say = 0;
      t.alan.forEach(function (a) {
        for (var i = 0; i < a[1]; i++) {
          var b = el('span', 'bl-bit k-' + a[0]);
          say++;
          if (say % 8 === 0 && say < t.n) b.className += ' bayt-sonu';
          serit.appendChild(b);
        }
        var seg = el('span', 'bl-seg k-' + a[0], a[2]);
        seg.style.flexGrow = a[1];
        alanlar.appendChild(seg);
      });
      sag.appendChild(serit); sag.appendChild(alanlar);
      satir.appendChild(ad); satir.appendChild(sag);
      tablo.appendChild(satir);
    });
    var cetvel = el('div', 'bl-satir bl-cetvel');
    cetvel.innerHTML = '<div></div><div class="bl-sag"><div class="bl-olcek"><span>0</span><span>16</span><span>32</span><span>48</span><span>64 bit</span></div></div>';
    tablo.appendChild(cetvel);
    kok.appendChild(tablo);
  }

  /* ================= ortak: tıklanabilir bit ızgarası ================= */
  function bitIzgarasi(kap, n, sinifFn, tikla) {
    kap.innerHTML = '';
    var sutun = Math.min(n, dar() ? 16 : 32);
    kap.style.gridTemplateColumns = 'repeat(' + sutun + ', 1fr)';
    var hucreler = [];
    for (var j = 0; j < n; j++) {
      var i = n - 1 - j; // soldan: en anlamlı bit
      var h = el('button', 'bl-hucre ' + sinifFn(i));
      h.type = 'button';
      h.dataset.i = i;
      h.innerHTML = '<span class="bl-01">0</span><span class="bl-ix">' + i + '</span>';
      h.addEventListener('click', function () { tikla(+this.dataset.i); });
      kap.appendChild(h);
      hucreler[i] = h;
    }
    return hucreler;
  }
  function bitleriBoya(hucreler, desen /* BigInt */) {
    for (var i = 0; i < hucreler.length; i++) {
      var bir = ((desen >> BigInt(i)) & 1n) === 1n;
      hucreler[i].classList.toggle('bir', bir);
      hucreler[i].firstChild.textContent = bir ? '1' : '0';
    }
  }
  function hex(desen, n) {
    var s = desen.toString(16).toUpperCase();
    while (s.length < n / 4) s = '0' + s;
    return '0x' + s.replace(/(.{4})(?=.)/g, '$1 ');
  }

  /* ================= 2. TAMSAYI LABORATUVARI ================= */
  var TAM = {
    int8: [8, true], uint8: [8, false], int16: [16, true], uint16: [16, false],
    int32: [32, true], uint32: [32, false], int64: [64, true], uint64: [64, false]
  };

  function tamsayi(kok) {
    kok.innerHTML =
      '<div class="bl-kontrol">' +
      '<label>Sayı <input type="text" class="bl-girdi" value="-63" inputmode="text" spellcheck="false"></label>' +
      '<label>Tip <select class="bl-tip">' + Object.keys(TAM).map(function (k) {
        return '<option' + (k === 'int8' ? ' selected' : '') + '>' + k + '</option>';
      }).join('') + '</select></label>' +
      '<span class="bl-ipucu">Ondalık, <code>0x…</code> ya da <code>0b…</code> yazın · bitlere tıklayıp çevirin</span>' +
      '</div>' +
      '<div class="bl-hazir"></div>' +
      '<div class="bl-bitler"></div>' +
      '<div class="bl-cozum"></div>';
    var girdi = kok.querySelector('.bl-girdi'), tipSec = kok.querySelector('.bl-tip');
    var izgara = kok.querySelector('.bl-bitler'), cozum = kok.querySelector('.bl-cozum');
    var hazir = kok.querySelector('.bl-hazir');
    [['-1', 'int8'], ['127', 'int8'], ['128', 'int8'], ['-128', 'int8'], ['300', 'uint8'], ['65', 'uint8'],
     ['2147483648', 'int32'], ['-1', 'uint32']].forEach(function (p) {
      var b = el('button', 'bl-cip', p[0] + ' → ' + p[1]); b.type = 'button';
      b.addEventListener('click', function () { girdi.value = p[0]; tipSec.value = p[1]; ciz(true); });
      hazir.appendChild(b);
    });
    var hucreler = [], sonN = 0, desen = 0n;

    function oku(s) {
      s = s.trim().replace(/[\s_ ]/g, '');
      var neg = false;
      if (s.charAt(0) === '-' || s.charAt(0) === '−') { neg = true; s = s.slice(1); }
      else if (s.charAt(0) === '+') s = s.slice(1);
      if (!/^(0x[0-9a-f]+|0b[01]+|\d+)$/i.test(s)) return null;
      var v = BigInt(s.toLowerCase());
      return neg ? -v : v;
    }

    function ciz(yeniIzgara) {
      var t = TAM[tipSec.value], n = t[0], isaretli = t[1];
      var M = 1n << BigInt(n);
      var x = oku(girdi.value);
      girdi.classList.toggle('hatali', x === null);
      if (x === null) return;
      desen = ((x % M) + M) % M;
      if (yeniIzgara || n !== sonN) {
        sonN = n;
        hucreler = bitIzgarasi(izgara, n, function (i) {
          return (isaretli && i === n - 1) ? 'k-isaret' : 'k-deger';
        }, function (i) {
          desen ^= (1n << BigInt(i));
          var yor = (isaretli && desen >= M / 2n) ? desen - M : desen;
          girdi.value = yor.toString();
          ciz(false);
        });
      }
      bitleriBoya(hucreler, desen);
      var yorum = (isaretli && desen >= M / 2n) ? desen - M : desen;
      var enk = isaretli ? -(M / 2n) : 0n, enb = isaretli ? M / 2n - 1n : M - 1n;

      var terimler = [];
      for (var i = n - 1; i >= 0; i--) {
        if (((desen >> BigInt(i)) & 1n) === 0n) continue;
        var w = 1n << BigInt(i);
        terimler.push((isaretli && i === n - 1) ? '−' + gruplu(w.toString()) : gruplu(w.toString()));
      }
      var toplam = terimler.length === 0 ? '0' :
        (terimler.length > 6 ? terimler.slice(0, 5).join(' + ') + ' + … (' + (terimler.length - 5) + ' terim daha)' : terimler.join(' + '));
      toplam = toplam.replace(/\+ −/g, '− ');

      var satirlar = [
        ['Bit deseni', '<span class="bl-mono">' + desen.toString(2).padStart(n, '0').replace(/(.{8})(?=.)/g, '$1 ') + '</span>'],
        ['Onaltılık', '<span class="bl-mono">' + hex(desen, n) + '</span>'],
        ['Ağırlıklar', '<span class="bl-mono">' + toplam + '</span>'],
        ['Değer (' + tipSec.value + ')', '<b class="bl-buyuk">' + gruplu(yorum.toString()) + '</b>'],
        ['Aralık', gruplu(enk.toString()) + ' … ' + gruplu(enb.toString())]
      ];
      if (isaretli) satirlar.push(['Aynı desen işaretsiz', gruplu(desen.toString())]);
      var uyari = '';
      if (yorum !== x) {
        uyari = '<div class="bl-uyari">⚠ <b>Taşma!</b> ' + gruplu(x.toString()) + ' bu tipe sığmıyor. ' +
          'Donanım yalnızca alttaki ' + n + ' biti tutar (mod 2<sup>' + n + '</sup>): saat kadranı gibi sarılır ve ' +
          '<b>' + gruplu(yorum.toString()) + '</b> olarak okunur. C bunu hata vermeden yapar.</div>';
      } else if (isaretli && yorum < 0n) {
        uyari = '<div class="bl-bilgi">💡 En soldaki bitin ağırlığı <b>−2<sup>' + (n - 1) + '</sup></b>’dir; negatif sayıyı o yapar. ' +
          'Kontrol: bitleri çevirip 1 ekleyin → ' + gruplu((-yorum).toString()) + '.</div>';
      }
      cozum.innerHTML = '<dl>' + satirlar.map(function (s) { return '<dt>' + s[0] + '</dt><dd>' + s[1] + '</dd>'; }).join('') + '</dl>' + uyari;
    }
    girdi.addEventListener('input', function () { ciz(false); });
    tipSec.addEventListener('change', function () { ciz(true); });
    var sonDar = dar();
    window.addEventListener('resize', function () { if (dar() !== sonDar) { sonDar = dar(); ciz(true); } });
    ciz(true);
  }

  /* ================= 3. IEEE 754 GEZGİNİ ================= */
  var BICIM = {
    float32: { n: 32, us: 8, kesir: 23, bias: 127 },
    float64: { n: 64, us: 11, kesir: 52, bias: 1023 }
  };
  var tampon = new DataView(new ArrayBuffer(8));

  function sayidanDesen(x, b) {
    if (b.n === 32) { tampon.setFloat32(0, x); return BigInt(tampon.getUint32(0)); }
    tampon.setFloat64(0, x); return tampon.getBigUint64(0);
  }
  function desendenSayi(d, b) {
    if (b.n === 32) { tampon.setUint32(0, Number(d)); return tampon.getFloat32(0); }
    tampon.setBigUint64(0, d); return tampon.getFloat64(0);
  }
  // M × 2^k değerinin TAM ondalık açılımı
  function tamOndalik(M, k) {
    if (M === 0n) return '0';
    if (k >= 0) return (M << BigInt(k)).toString();
    var p = BigInt(-k);
    var s = (M * (5n ** p)).toString();
    var ks = Number(p);
    while (s.length <= ks) s = '0' + s;
    var tam = s.slice(0, s.length - ks), kes = s.slice(s.length - ks).replace(/0+$/, '');
    return kes ? tam + '.' + kes : tam;
  }
  function kisalt(s, max) {
    if (s.length <= max) return s;
    return s.slice(0, max) + '…<small> (' + (s.length - max) + ' basamak daha)</small>';
  }
  function normOndalik(s) { // girilen ondalığı karşılaştırılabilir hâle getir
    s = s.replace(/^[+]/, '');
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    var p = s.split('.');
    var tam = p[0].replace(/^0+(?=\d)/, ''), kes = (p[1] || '').replace(/0+$/, '');
    return kes ? tam + '.' + kes : tam;
  }

  function kayan(kok) {
    kok.innerHTML =
      '<div class="bl-kontrol">' +
      '<label>Sayı <input type="text" class="bl-girdi" value="0,1" spellcheck="false"></label>' +
      '<label>Biçim <select class="bl-tip"><option selected>float32</option><option>float64</option></select></label>' +
      '<span class="bl-ipucu"><code>1e-3</code>, <code>inf</code>, <code>nan</code> da olur · bitlere tıklayıp çevirin</span>' +
      '</div>' +
      '<div class="bl-hazir"></div>' +
      '<div class="bl-lejant"><span class="k-isaret">işaret s</span><span class="k-us">üs E (kaydırmalı)</span><span class="k-kesir">kesir F (mantis)</span></div>' +
      '<div class="bl-bitler"></div>' +
      '<div class="bl-formul"></div>' +
      '<div class="bl-cozum"></div>';
    var girdi = kok.querySelector('.bl-girdi'), bicimSec = kok.querySelector('.bl-tip');
    var izgara = kok.querySelector('.bl-bitler'), cozum = kok.querySelector('.bl-cozum');
    var formul = kok.querySelector('.bl-formul'), hazir = kok.querySelector('.bl-hazir');
    [['0,1', '0,1'], ['−6,25', '-6.25'], ['11', '11'], ['1', '1'], ['16 777 217', '16777217'],
     ['en büyük', 'max'], ['en küçük denormal', 'dmin'], ['−0', '-0'], ['∞', 'inf'], ['NaN', 'nan']].forEach(function (p) {
      var b = el('button', 'bl-cip', p[0]); b.type = 'button';
      b.addEventListener('click', function () {
        var v = p[1], f = BICIM[bicimSec.value];
        if (v === 'max') v = f.n === 32 ? '3.4028234663852886e38' : '1.7976931348623157e308';
        if (v === 'dmin') v = f.n === 32 ? '1.401298464324817e-45' : '5e-324';
        girdi.value = v.replace('.', ',');
        ciz(false);
      });
      hazir.appendChild(b);
    });
    var hucreler = [], sonN = 0, desen = 0n, elleGirilen = true;

    function oku(s) {
      s = s.trim().replace(/[\s ]/g, '').replace('−', '-').replace(',', '.').toLowerCase();
      if (/^[+-]?(inf|infinity|∞)$/.test(s)) return s.charAt(0) === '-' ? -Infinity : Infinity;
      if (s === 'nan') return NaN;
      if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(s)) return null;
      return Number(s);
    }

    function ciz(yeniIzgara) {
      var b = BICIM[bicimSec.value];
      var hamGirdi = girdi.value.trim().replace(/[\s ]/g, '').replace('−', '-').replace(',', '.');
      if (elleGirilen) {
        var x = oku(girdi.value);
        girdi.classList.toggle('hatali', x === null);
        if (x === null) return;
        desen = sayidanDesen(x, b);
      }
      if (yeniIzgara || b.n !== sonN) {
        sonN = b.n;
        hucreler = bitIzgarasi(izgara, b.n, function (i) {
          return i === b.n - 1 ? 'k-isaret' : (i >= b.kesir ? 'k-us' : 'k-kesir');
        }, function (i) {
          desen ^= (1n << BigInt(i));
          var v = desendenSayi(desen, b);
          girdi.value = isNaN(v) ? 'nan' : virgul(String(v)).replace('−', '-');
          elleGirilen = false; ciz(false); elleGirilen = true;
        });
      }
      bitleriBoya(hucreler, desen);

      var s = Number(desen >> BigInt(b.n - 1));
      var E = Number((desen >> BigInt(b.kesir)) & ((1n << BigInt(b.us)) - 1n));
      var F = desen & ((1n << BigInt(b.kesir)) - 1n);
      var Emax = (1 << b.us) - 1;
      var sinif, sinifRenk, form, tam = null, ulp = null;
      var Es = E.toString(2).padStart(b.us, '0'), Fs = F.toString(2).padStart(b.kesir, '0');

      if (E === Emax) {
        sinif = F === 0n ? (s ? '−∞ (sonsuz)' : '+∞ (sonsuz)') : 'NaN (sayı değil)';
        sinifRenk = 'ozel';
        form = F === 0n ? 'Üs alanı tamamen 1, kesir 0 → sonsuz' : 'Üs alanı tamamen 1, kesir ≠ 0 → NaN';
      } else {
        var denormal = E === 0;
        var gercekUs = denormal ? 1 - b.bias : E - b.bias;
        var M = denormal ? F : ((1n << BigInt(b.kesir)) | F);  // gizli bit dahil tam sayı mantis
        var k = gercekUs - b.kesir;
        tam = tamOndalik(M, k);
        if (s) tam = '-' + tam;
        ulp = tamOndalik(1n, k);
        if (E === 0 && F === 0n) { sinif = s ? '−0 (negatif sıfır)' : '+0 (sıfır)'; sinifRenk = 'sifir'; }
        else if (denormal) { sinif = 'denormal (alt normal)'; sinifRenk = 'denormal'; }
        else { sinif = 'normalleştirilmiş'; sinifRenk = 'normal'; }
        var gizli = denormal ? '0' : '1';
        var mantisOnd = tamOndalik(M, -b.kesir);
        form = '(−1)<sup class="k-isaret-y">' + s + '</sup> × <span class="k-kesir-y">' + gizli + ',' +
          (Fs.replace(/0+$/, '') || '0') + '<sub>2</sub></span> × 2<sup class="k-us-y">' +
          (denormal ? '1 − ' + b.bias : E + ' − ' + b.bias) + '</sup>' +
          ' = ' + (s ? '−' : '') + virgul(mantisOnd.length > 20 ? mantisOnd.slice(0, 20) + '…' : mantisOnd) +
          ' × 2<sup>' + virgul(gercekUs) + '</sup>';
      }
      formul.innerHTML = form;

      var satirlar = [
        ['Sınıf', '<span class="bl-rozet r-' + sinifRenk + '">' + sinif + '</span>'],
        ['<span class="k-isaret-y">İşaret s</span>', s + (s ? ' → negatif' : ' → pozitif')],
        ['<span class="k-us-y">Üs alanı E</span>', '<span class="bl-mono">' + Es + '<sub>2</sub></span> = ' + E +
          (E === 0 ? ' → özel: sıfır/denormal, üs = 1 − ' + b.bias + ' = ' + virgul(1 - b.bias) + ', gizli bit 0'
            : E === Emax ? ' → özel: ∞ / NaN' : ' → gerçek üs = ' + E + ' − ' + b.bias + ' = <b>' + virgul(E - b.bias) + '</b>')],
        ['<span class="k-kesir-y">Kesir F</span>', '<span class="bl-mono">' + (Fs.length > 23 ? Fs.slice(0, 23) + '…' : Fs) + '</span>'],
        ['Onaltılık', '<span class="bl-mono">' + hex(desen, b.n) + '</span>']
      ];
      if (tam !== null) {
        satirlar.push(['Belleğe <b>tam olarak</b> yazılan', '<span class="bl-mono bl-tam">' + kisalt(virgul(tam), 60) + '</span>']);
        satirlar.push(['Komşu sayıya adım (ULP)', '<span class="bl-mono">' + kisalt(virgul(ulp), 40) + '</span>' +
          (ulp.indexOf('.') < 0 ? '' : ' ≈ ' + virgul(Number(ulp).toExponential(2)))]);
      }
      var not = '';
      var ng = normOndalik(hamGirdi.replace(/^-/, ''));
      if (tam !== null && ng !== null && elleGirilen) {
        if (normOndalik(tam.replace(/^-/, '')) === ng) {
          not = '<div class="bl-bilgi">✓ Bu sayı ' + bicimSec.value + ' ile <b>tam olarak</b> temsil ediliyor. Paydası 2’nin kuvveti olan kesirlerde ve yeterince küçük tam sayılarda böyle olur.</div>';
        } else {
          not = '<div class="bl-uyari">≈ Girdiğiniz sayı <b>tam temsil edilemedi</b>; en yakın komşuya yuvarlandı. Hata, adımın (ULP) yarısından küçüktür. ' +
            (b.n === 32 ? 'float64’e geçip farkın nasıl küçüldüğüne bakın.' : '') + '</div>';
        }
      }
      if (sinifRenk === 'denormal') not += '<div class="bl-bilgi">💡 Denormal sayılarda gizli bit 0’dır. Böylece sıfıra doğru boşluk kalmaz ve “kademeli alt taşma” sağlanır; karşılığında duyarlık azalır.</div>';
      if (sinifRenk === 'ozel' && F !== 0n) not += '<div class="bl-bilgi">💡 NaN, kendisine bile eşit değildir: <code>NaN == NaN</code> → false.</div>';
      cozum.innerHTML = '<dl>' + satirlar.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>' + not;
    }
    girdi.addEventListener('input', function () { ciz(false); });
    bicimSec.addEventListener('change', function () { ciz(true); });
    var sonDar = dar();
    window.addEventListener('resize', function () { if (dar() !== sonDar) { sonDar = dar(); ciz(true); } });
    ciz(true);
  }

  /* ================= 4. SAYI DOĞRUSU (6 bit: 1|3|2, bias 3) ================= */
  function dogru(kok) {
    var BIAS = 3, degerler = [];
    for (var E = 0; E < 7; E++) for (var F = 0; F < 4; F++) {
      var v = E === 0 ? (F / 4) * Math.pow(2, 1 - BIAS) : (1 + F / 4) * Math.pow(2, E - BIAS);
      degerler.push({ E: E, F: F, v: v });
    }
    kok.innerHTML =
      '<div class="bl-kontrol"><span class="bl-anahtar">' +
      '<button type="button" data-m="lin" class="secili">Doğrusal eksen</button>' +
      '<button type="button" data-m="log">Logaritmik eksen</button></span>' +
      '<span class="bl-ipucu">Bir çizginin üzerine gelin ya da dokunun</span></div>' +
      '<div class="bl-svgkap"></div><div class="bl-okuma">6 bitlik oyuncak biçim: 1 bit işaret · 3 bit üs (bias = 3) · 2 bit kesir. Pozitif yarının tüm değerleri çizildi.</div>';
    var kap = kok.querySelector('.bl-svgkap'), okuma = kok.querySelector('.bl-okuma');
    var mod = 'lin';
    var RENK = ['#90A4AE', '#7E57C2', '#1E88E5', '#00897B', '#43A047', '#FB8C00', '#E53935'];
    var W = 640, H = 170, L = 30, R = 20, X0 = L, X1 = W - R, Y = 96;

    function xKonum(v) {
      if (mod === 'lin') return X0 + (X1 - X0) * v / 15;
      if (v === 0) return X0;
      var a = Math.log2(1 / 16) - 0.35, b = Math.log2(15);
      return X0 + 18 + (X1 - X0 - 18) * (Math.log2(v) - a) / (b - a);
    }
    function ciz() {
      var s = '<svg class="viz-svg" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" font-family="Roboto, sans-serif">';
      // bant (binade) gölgeleri
      for (var E = 0; E < 7; E++) {
        var lo = E === 0 ? 0 : Math.pow(2, E - BIAS), hi = E === 0 ? 0.25 : Math.pow(2, E - BIAS + 1);
        var xa = xKonum(lo), xb = xKonum(Math.min(hi, 15));
        if (mod === 'log' && E === 0) xa = X0 + 18;
        s += '<rect x="' + xa + '" y="' + (Y - 44) + '" width="' + Math.max(0, xb - xa) + '" height="58" fill="' + RENK[E] + '" fill-opacity="0.09"/>';
        if (xb - xa > 34) {
          var adim = E === 0 ? '1/16' : (Math.pow(2, E - BIAS - 2) >= 1 ? String(Math.pow(2, E - BIAS - 2)) : '1/' + (1 / Math.pow(2, E - BIAS - 2)));
          s += '<text x="' + (xa + xb) / 2 + '" y="' + (Y - 48) + '" font-size="9.5" fill="' + RENK[E] + '" text-anchor="middle" font-weight="700">' +
            (E === 0 ? 'denormal' : 'E=' + E) + '</text>' +
            '<text x="' + (xa + xb) / 2 + '" y="' + (Y - 34) + '" font-size="8.5" fill="#546E7A" text-anchor="middle">adım ' + adim + '</text>';
        }
      }
      s += '<line x1="' + X0 + '" y1="' + Y + '" x2="' + X1 + '" y2="' + Y + '" stroke="#37474F" stroke-width="1.4"/>';
      if (mod === 'log') s += '<text x="' + (X0 + 9) + '" y="' + (Y + 4) + '" font-size="12" fill="#37474F" text-anchor="middle">≈</text>';
      // eksen etiketleri
      var etiket = mod === 'lin' ? [0, 1, 2, 4, 6, 8, 10, 12, 14] : [0, 0.0625, 0.25, 0.5, 1, 2, 4, 8, 14];
      etiket.forEach(function (v) {
        var x = xKonum(v);
        s += '<text x="' + x + '" y="' + (Y + 30) + '" font-size="9.5" fill="#455A64" text-anchor="middle">' + virgul(String(v)) + '</text>';
      });
      degerler.forEach(function (d, i) {
        var x = xKonum(d.v);
        s += '<g class="bl-cubuk" data-i="' + i + '"><rect x="' + (x - 5) + '" y="' + (Y - 30) + '" width="10" height="46" fill="transparent"/>' +
          '<line x1="' + x + '" y1="' + (Y - 14) + '" x2="' + x + '" y2="' + (Y + 12) + '" stroke="' + RENK[d.E] + '" stroke-width="2"/>' +
          '<circle cx="' + x + '" cy="' + Y + '" r="2.6" fill="' + RENK[d.E] + '"/></g>';
      });
      s += '<text x="' + W / 2 + '" y="' + (H - 12) + '" font-size="10" fill="#00695C" text-anchor="middle" font-weight="700">' +
        (mod === 'lin' ? 'Doğrusal eksende sayılar sıfır yakınında sıkışır, büyüdükçe seyrelir.' :
          'Logaritmik eksende her bantta aynı sayıda (4) değer var: bağıl duyarlık sabit.') + '</text>';
      s += '</svg>';
      kap.innerHTML = s;
    }
    function goster(i) {
      var d = degerler[i];
      var bits = '0 <b style="color:#1565C0">' + d.E.toString(2).padStart(3, '0') + '</b> <b style="color:#2E7D32">' + d.F.toString(2).padStart(2, '0') + '</b>';
      var aciklama = d.E === 0
        ? 'denormal: 0,' + d.F.toString(2).padStart(2, '0') + '₂ × 2<sup>1−3</sup>'
        : '1,' + d.F.toString(2).padStart(2, '0') + '₂ × 2<sup>' + d.E + '−3</sup>';
      okuma.innerHTML = '<span class="bl-mono">' + bits + '</span> → ' + aciklama + ' = <b>' + virgul(String(d.v)) + '</b>';
      kap.querySelectorAll('.bl-cubuk').forEach(function (g) { g.classList.toggle('aktif', +g.dataset.i === i); });
    }
    kap.addEventListener('mouseover', function (e) { var g = e.target.closest('.bl-cubuk'); if (g) goster(+g.dataset.i); });
    kap.addEventListener('click', function (e) { var g = e.target.closest('.bl-cubuk'); if (g) goster(+g.dataset.i); });
    kok.querySelectorAll('.bl-anahtar button').forEach(function (b) {
      b.addEventListener('click', function () {
        mod = b.dataset.m;
        kok.querySelectorAll('.bl-anahtar button').forEach(function (x) { x.classList.toggle('secili', x === b); });
        ciz();
      });
    });
    ciz();
  }

  var KUR = { tipler: tipler, tamsayi: tamsayi, kayan: kayan, dogru: dogru };
  document.addEventListener('DOMContentLoaded', function () {
    if (typeof BigInt === 'undefined') return;
    document.querySelectorAll('[data-bl]').forEach(function (k) {
      var f = KUR[k.dataset.bl];
      if (f) { k.innerHTML = ''; f(k); }
    });
  });
})();
