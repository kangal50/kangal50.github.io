/* bilgiris — Depolama Laboratuvarı (Hafta 5)
   data-dl="yolculuk" : read() çağrısının RAM ↔ SSD/HDD yolculuğu, adım adım
   data-dl="hdd"      : sabit disk simülatörü (arama + dönme + aktarım)
   data-dl="ssd"      : SSD flaş çeviri katmanı (FTL) ve çöp toplama simülatörü */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  function svgEl(ad, oz, ebeveyn) {
    var e = document.createElementNS(NS, ad);
    for (var k in oz) e.setAttribute(k, oz[k]);
    if (ebeveyn) ebeveyn.appendChild(e);
    return e;
  }
  function yazi(ebeveyn, x, y, metin, oz) {
    var o = { x: x, y: y };
    for (var k in (oz || {})) o[k] = oz[k];
    var e = svgEl('text', o, ebeveyn);
    e.textContent = metin;
    return e;
  }
  function el(ad, sinif, html) {
    var e = document.createElement(ad);
    if (sinif) e.className = sinif;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function virgul(s) { return String(s).replace('.', ','); }
  function sure(us) {
    if (us < 1) return virgul(Math.round(us * 1000)) + ' ns';
    if (us < 1000) return virgul(us < 10 ? us.toFixed(1) : Math.round(us)) + ' µs';
    if (us < 1e6) return virgul((us / 1000).toFixed(us < 1e4 ? 2 : 1)) + ' ms';
    return virgul((us / 1e6).toFixed(2)) + ' s';
  }
  function hareketAz() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

  /* ===================== 1. VERİ YOLCULUĞU ===================== */
  var DUGUM = {
    app: [20, 18, 170, 52], os: [20, 96, 170, 64], cpu: [20, 186, 170, 52],
    ram: [240, 18, 196, 220],
    buf: [254, 50, 168, 36], pc: [254, 96, 168, 36], sq: [254, 142, 168, 36], cq: [254, 188, 168, 36],
    bus: [466, 18, 34, 220], dev: [520, 18, 126, 100], med: [520, 138, 126, 100]
  };
  var BAG = {
    app_os: 'M105 70 V96', os_cpu: 'M105 160 V186', os_pc: 'M190 114 H254', os_sq: 'M190 146 C222 146 222 160 254 160',
    pc_buf: 'M338 96 V86', cpu_ram: 'M190 200 H230 V68 H254', cpu_bus: 'M105 238 V262 H483 V238',
    bus_sq: 'M466 160 H422', bus_pc: 'M466 114 H422', bus_cq: 'M466 206 H422',
    bus_dev: 'M500 68 H520', dev_med: 'M583 118 V138'
  };
  var SENARYO = {
    nvme: {
      ad: 'NVMe SSD (PCIe)', bus: 'PCIe 4.0 ×4', dev: ['SSD denetleyicisi', 'FTL · ECC · DMA'], med: ['NAND flaş', 'yongalar, 4 kanal'],
      adim: [
        { n: ['app', 'os'], l: ['app_os'], b: 'Sistem çağrısı', t: 0.1, x: 'Uygulama <code>read(dosya, tampon, 4096)</code> çağırır. CPU kullanıcı modundan <b>çekirdek moduna</b> geçer; kontrol artık işletim sistemindedir.' },
        { n: ['os', 'pc'], l: ['os_pc'], b: 'Sayfa önbelleğine bak', t: 0.2, x: 'Çekirdek, dosyanın bu parçası daha önce okunmuş mu diye RAM’deki <b>sayfa önbelleğine</b> bakar. Bulamaz (ıska): diske gitmek zorundayız.' },
        { n: ['os', 'sq'], l: ['os_sq'], b: 'Komutu kuyruğa yaz', t: 0.5, x: 'Dosya sistemi dosyadaki konumu bir <b>mantıksal blok adresine (LBA)</b> çevirir. NVMe sürücüsü RAM’deki <b>gönderim kuyruğuna (SQ)</b> 64 baytlık bir komut yazar: <i>“LBA 81 920’den 8 sektör (4 KiB) oku, sonucu RAM’de şu adrese koy.”</i>' },
        { n: ['os', 'cpu', 'bus', 'dev'], l: ['os_cpu', 'cpu_bus', 'bus_dev'], b: 'Kapı zilini çal', t: 0.3, x: 'Sürücü SSD’nin <b>kapı zili (doorbell)</b> yazmacına tek bir 4 baytlık değer yazar. Bu yazma normal bir bellek yazması gibi görünür (MMIO), ama PCIe üzerinden SSD’ye gider. Anlamı: <i>“kuyrukta yeni iş var.”</i>' },
        { n: ['dev', 'bus', 'sq'], l: ['bus_dev', 'bus_sq'], b: 'SSD komutu kendisi çeker', t: 1, x: 'SSD denetleyicisi komutu RAM’deki kuyruktan <b>kendisi</b> okur (DMA). CPU bu sırada serbesttir; işletim sistemi beklerken başka bir programı çalıştırır.' },
        { n: ['dev', 'med'], l: ['dev_med'], b: 'NAND’dan oku', t: 50, x: '<b>Flaş çeviri katmanı (FTL)</b> LBA’yı fiziksel bir NAND sayfasına çevirir. Sayfa hücrelerden okunur (t<sub>R</sub> ≈ 50 µs), ardından <b>hata düzeltme kodu (ECC)</b> bozuk bitleri onarır. Yolculuğun <b>en uzun adımı</b> budur.' },
        { n: ['dev', 'bus', 'pc'], l: ['bus_dev', 'bus_pc'], b: 'Veriyi DMA ile RAM’e yaz', t: 1.5, x: 'SSD 4 KiB’lık veriyi PCIe üzerinden <b>doğrudan RAM’deki sayfa önbelleğine</b> yazar. CPU veriye hiç dokunmaz. Buna <b>doğrudan bellek erişimi (DMA)</b> denir.' },
        { n: ['dev', 'bus', 'cq', 'cpu'], l: ['bus_dev', 'bus_cq', 'cpu_bus'], b: 'Tamamlandı + kesme', t: 1, x: 'SSD <b>tamamlama kuyruğuna (CQ)</b> bir kayıt yazar ve CPU’ya bir <b>kesme</b> (MSI-X) gönderir: <i>“iş bitti.”</i>' },
        { n: ['os', 'pc', 'buf', 'app'], l: ['pc_buf', 'app_os'], b: 'Uygulamaya teslim', t: 2, x: 'Çekirdek kesmeyi işler, veriyi sayfa önbelleğinden uygulamanın <b>tamponuna</b> kopyalar ve bekleyen uygulamayı uyandırır. Veri artık önbellekte de duruyor; aynı parça yeniden istenirse diske gidilmez.' },
        { n: ['cpu', 'buf'], l: ['cpu_ram'], b: 'CPU veriyi kullanır', t: 0.5, x: 'Uygulama tampondaki baytları okur. Veri <b>RAM → L3 → L2 → L1 → yazmaç</b> yolunu 64 baytlık önbellek satırları hâlinde izler (ilk satır ≈ 80 ns, sonrakiler ön getirme sayesinde daha hızlı).' }
      ]
    },
    hdd: {
      ad: 'HDD (SATA)', bus: 'SATA III', dev: ['SATA denetleyici', 'AHCI · disk elektroniği'], med: ['Manyetik plak', '7200 dev/dk'],
      adim: [
        { n: ['app', 'os'], l: ['app_os'], b: 'Sistem çağrısı', t: 0.1, x: 'Uygulama <code>read()</code> çağırır; CPU çekirdek moduna geçer.' },
        { n: ['os', 'pc'], l: ['os_pc'], b: 'Sayfa önbelleğine bak', t: 0.2, x: 'Sayfa önbelleğinde yok (ıska): diske gitmek gerekiyor.' },
        { n: ['os', 'sq'], l: ['os_sq'], b: 'Komutu listeye yaz', t: 0.5, x: 'AHCI sürücüsü RAM’deki <b>komut listesine</b> bir SATA komutu yazar (<code>READ FPDMA QUEUED</code>, LBA, 8 sektör). AHCI’de tek kuyruk ve en fazla 32 komut vardır.' },
        { n: ['os', 'cpu', 'bus', 'dev'], l: ['os_cpu', 'cpu_bus', 'bus_dev'], b: 'Denetleyiciye haber ver', t: 1, x: 'Sürücü denetleyicinin <code>PxCI</code> yazmacına yazar. Denetleyici komutu RAM’den çeker ve SATA kablosu üzerinden diske gönderir.' },
        { n: ['dev', 'med'], l: ['dev_med'], b: 'Kafa izi arar (seek)', t: 4500, x: 'Kol, okuma kafasını hedef <b>ize</b> taşır. Bu <b>mekanik bir hareket</b>tir: ortalama ≈ 4–9 ms. NVMe SSD bu sürede yaklaşık 90 okuma bitirir.' },
        { n: ['dev', 'med'], l: ['dev_med'], b: 'Dönme gecikmesi', t: 4170, x: 'Kafa doğru izde; şimdi hedef <b>sektörün kafanın altına gelmesi</b> beklenir. 7200 dev/dk’da bir tur 8,33 ms; ortalama bekleme yarım tur = <b>4,17 ms</b>.' },
        { n: ['dev', 'med', 'bus', 'pc'], l: ['dev_med', 'bus_dev', 'bus_pc'], b: 'Oku ve DMA ile RAM’e yaz', t: 25, x: 'Sektörler kafanın altından geçerken okunur (4 KiB ÷ 200 MB/s ≈ 20 µs) ve <b>DMA</b> ile RAM’deki sayfa önbelleğine yazılır.' },
        { n: ['dev', 'bus', 'cq', 'cpu'], l: ['bus_dev', 'bus_cq', 'cpu_bus'], b: 'Tamamlandı + kesme', t: 5, x: 'Denetleyici durum kaydını RAM’e yazar ve CPU’ya <b>kesme</b> gönderir.' },
        { n: ['os', 'pc', 'buf', 'app'], l: ['pc_buf', 'app_os'], b: 'Uygulamaya teslim', t: 2, x: 'Çekirdek veriyi tampona kopyalar ve uygulamayı uyandırır.' },
        { n: ['cpu', 'buf'], l: ['cpu_ram'], b: 'CPU veriyi kullanır', t: 0.5, x: 'Veri RAM’den önbellek satırları hâlinde CPU’ya çıkar.' }
      ]
    },
    isabet: {
      ad: 'Sayfa önbelleği isabeti', bus: 'PCIe', dev: ['SSD denetleyicisi', '(hiç kullanılmadı)'], med: ['NAND flaş', '(hiç kullanılmadı)'],
      adim: [
        { n: ['app', 'os'], l: ['app_os'], b: 'Sistem çağrısı', t: 0.1, x: 'Uygulama aynı dosya parçasını <b>ikinci kez</b> okumak istiyor.' },
        { n: ['os', 'pc'], l: ['os_pc'], b: 'Sayfa önbelleğinde VAR', t: 0.2, x: 'Parça bir önceki okumadan beri RAM’deki sayfa önbelleğinde duruyor: <b>isabet</b>. Diske hiç gidilmez!' },
        { n: ['os', 'pc', 'buf', 'app'], l: ['pc_buf', 'app_os'], b: 'Doğrudan kopyala', t: 1, x: 'Çekirdek 4 KiB’ı sayfa önbelleğinden tampona kopyalar (RAM → RAM, ≈ 1 µs).' },
        { n: ['cpu', 'buf'], l: ['cpu_ram'], b: 'CPU veriyi kullanır', t: 0.5, x: 'Toplam ≈ 2 µs: NVMe’den ≈ 30 kat, HDD’den ≈ 4000 kat hızlı. Boş RAM’i işletim sistemi bu yüzden disk önbelleği olarak kullanır.' }
      ]
    }
  };
  var ADIM_RENK = ['#26A69A', '#42A5F5', '#7E57C2', '#EC407A', '#FFA726', '#EF5350', '#66BB6A', '#8D6E63', '#29B6F6', '#AB47BC'];

  function yolculuk(kok) {
    kok.innerHTML =
      '<div class="dl-sekme"></div>' +
      '<svg class="viz-svg dl-yol-svg" viewBox="0 0 660 272" xmlns="http://www.w3.org/2000/svg" font-family="Roboto, sans-serif"></svg>' +
      '<div class="dl-zaman"><div class="dl-cubuklar"></div><div class="dl-toplam"></div></div>' +
      '<div class="dl-anlat"><div class="dl-adimno"></div><div class="dl-metin"></div></div>' +
      '<div class="dl-dugmeler"><button type="button" data-k="geri">◀ Geri</button>' +
      '<button type="button" data-k="oynat">▶ Oynat</button><button type="button" data-k="ileri">İleri ▶</button></div>';
    var svg = kok.querySelector('svg');
    var sekme = kok.querySelector('.dl-sekme');
    var cubuklar = kok.querySelector('.dl-cubuklar'), toplamEl = kok.querySelector('.dl-toplam');
    var adimNo = kok.querySelector('.dl-adimno'), metin = kok.querySelector('.dl-metin');
    var senaryo = 'nvme', adim = 0, zamanlayici = null;

    // bağlantılar (arkada)
    var bagEl = {};
    Object.keys(BAG).forEach(function (k) {
      bagEl[k] = svgEl('path', { d: BAG[k], class: 'dl-bag', fill: 'none' }, svg);
    });
    // düğümler
    var dugEl = {}, etiket = {};
    var ADLAR = {
      app: ['Uygulama', 'kullanıcı modu'], os: ['İşletim sistemi', 'dosya sistemi · sürücü'], cpu: ['CPU çekirdeği', 'yazmaç · L1 · L2 · L3'],
      ram: ['RAM (DRAM)', ''], buf: ['uygulama tamponu', ''], pc: ['sayfa önbelleği', ''], sq: ['gönderim kuyruğu (SQ)', ''], cq: ['tamamlama kuyruğu (CQ)', '']
    };
    Object.keys(DUGUM).forEach(function (k) {
      var d = DUGUM[k];
      var g = svgEl('g', { class: 'dl-dugum dl-' + k }, svg);
      svgEl('rect', { x: d[0], y: d[1], width: d[2], height: d[3], rx: 8 }, g);
      if (k === 'bus') {
        etiket.bus = yazi(g, d[0] + d[2] / 2 + 4, d[1] + d[3] / 2, '', { 'text-anchor': 'middle', transform: 'rotate(-90 ' + (d[0] + d[2] / 2) + ' ' + (d[1] + d[3] / 2) + ')', class: 'dl-ad' });
      } else if (k === 'ram') {
        yazi(g, d[0] + d[2] / 2, d[1] + 20, 'RAM (DRAM)', { 'text-anchor': 'middle', class: 'dl-ad' });
      } else {
        var kucuk = ['buf', 'pc', 'sq', 'cq'].indexOf(k) > -1;
        var a = yazi(g, d[0] + d[2] / 2, d[1] + (kucuk ? 23 : d[3] / 2 - 2), ADLAR[k] ? ADLAR[k][0] : '', { 'text-anchor': 'middle', class: kucuk ? 'dl-alt-ad' : 'dl-ad' });
        var b = kucuk ? null : yazi(g, d[0] + d[2] / 2, d[1] + d[3] / 2 + 14, ADLAR[k] ? ADLAR[k][1] : '', { 'text-anchor': 'middle', class: 'dl-alt' });
        etiket[k] = [a, b];
      }
      dugEl[k] = g;
    });

    Object.keys(SENARYO).forEach(function (k) {
      var b = el('button', k === senaryo ? 'secili' : '', SENARYO[k].ad);
      b.type = 'button';
      b.addEventListener('click', function () {
        durdur(); senaryo = k; adim = 0;
        sekme.querySelectorAll('button').forEach(function (x) { x.classList.toggle('secili', x === b); });
        kur(); ciz();
      });
      sekme.appendChild(b);
    });

    function kur() {
      var s = SENARYO[senaryo];
      etiket.bus.textContent = s.bus;
      etiket.dev[0].textContent = s.dev[0]; etiket.dev[1].textContent = s.dev[1];
      etiket.med[0].textContent = s.med[0]; etiket.med[1].textContent = s.med[1];
      var toplam = s.adim.reduce(function (a, x) { return a + x.t; }, 0);
      cubuklar.innerHTML = '';
      s.adim.forEach(function (x, i) {
        var c = el('span', 'dl-parca');
        c.style.flexGrow = Math.max(x.t, toplam / 400);
        c.style.background = ADIM_RENK[i % ADIM_RENK.length];
        c.title = (i + 1) + '. ' + x.b + ' — ' + sure(x.t);
        c.addEventListener('click', function () { durdur(); adim = i; ciz(); });
        cubuklar.appendChild(c);
      });
      toplamEl.innerHTML = 'Toplam ≈ <b>' + sure(toplam) + '</b>';
    }

    function ciz() {
      var s = SENARYO[senaryo], x = s.adim[adim];
      Object.keys(dugEl).forEach(function (k) { dugEl[k].classList.toggle('aktif', x.n.indexOf(k) > -1); });
      Object.keys(bagEl).forEach(function (k) { bagEl[k].classList.toggle('aktif', x.l.indexOf(k) > -1); });
      svg.style.setProperty('--dl-renk', ADIM_RENK[adim % ADIM_RENK.length]);
      var gecen = 0;
      for (var i = 0; i <= adim; i++) gecen += s.adim[i].t;
      Array.prototype.forEach.call(cubuklar.children, function (c, i) {
        c.classList.toggle('simdi', i === adim);
        c.classList.toggle('gecti', i < adim);
      });
      adimNo.innerHTML = '<span style="background:' + ADIM_RENK[adim % ADIM_RENK.length] + '">' + (adim + 1) + ' / ' + s.adim.length + '</span> ' +
        '<b>' + x.b + '</b> <em>bu adım ≈ ' + sure(x.t) + ' · geçen ≈ ' + sure(gecen) + '</em>';
      metin.innerHTML = x.x;
    }
    function durdur() {
      if (zamanlayici) { clearInterval(zamanlayici); zamanlayici = null; }
      kok.querySelector('[data-k=oynat]').textContent = '▶ Oynat';
    }
    kok.querySelector('[data-k=ileri]').addEventListener('click', function () { durdur(); adim = Math.min(adim + 1, SENARYO[senaryo].adim.length - 1); ciz(); });
    kok.querySelector('[data-k=geri]').addEventListener('click', function () { durdur(); adim = Math.max(adim - 1, 0); ciz(); });
    kok.querySelector('[data-k=oynat]').addEventListener('click', function () {
      if (zamanlayici) { durdur(); return; }
      if (adim >= SENARYO[senaryo].adim.length - 1) adim = -1;
      this.textContent = '⏸ Durdur';
      var ilerle = function () {
        if (adim >= SENARYO[senaryo].adim.length - 1) { durdur(); return; }
        adim++; ciz();
      };
      ilerle();
      zamanlayici = setInterval(ilerle, 2600);
    });
    kur(); ciz();
  }

  /* ===================== 2. HDD SİMÜLATÖRÜ ===================== */
  function hdd(kok) {
    kok.innerHTML =
      '<div class="dl-hdd-izgara">' +
      '<svg class="viz-svg" viewBox="0 0 430 300" xmlns="http://www.w3.org/2000/svg" font-family="Roboto, sans-serif"></svg>' +
      '<div class="dl-hdd-panel">' +
      '<label>Dönme hızı <select class="dl-rpm"><option value="5400">5400 dev/dk (dizüstü)</option>' +
      '<option value="7200" selected>7200 dev/dk (masaüstü)</option><option value="15000">15 000 dev/dk (sunucu)</option></select></label>' +
      '<div class="dl-dugmeler"><button type="button" data-k="rastgele">🎲 Rastgele sektör oku</button>' +
      '<button type="button" data-k="sirali">➡ Sonraki sektörü oku (sıralı)</button></div>' +
      '<div class="dl-hdd-bar"><span class="s-arama"></span><span class="s-donme"></span><span class="s-aktarim"></span></div>' +
      '<div class="dl-hdd-lejant"><span class="s-arama">arama</span><span class="s-donme">dönme bekleme</span><span class="s-aktarim">aktarım</span></div>' +
      '<dl class="dl-hdd-oku"></dl>' +
      '<div class="dl-not">Animasyon ≈ 120 kat yavaşlatıldı; süreler gerçek disk değerleridir.</div>' +
      '</div></div>';
    var svg = kok.querySelector('svg'), oku = kok.querySelector('.dl-hdd-oku');
    var rpmSec = kok.querySelector('.dl-rpm');
    var C = [165, 150], IZ = [118, 102, 86, 70, 54], P = [395, 262], L = 215, YAVAS = 120;

    var def = svgEl('defs', {}, svg);
    var grad = svgEl('radialGradient', { id: 'dl-plak', cx: '45%', cy: '40%', r: '70%' }, def);
    svgEl('stop', { offset: '0%', 'stop-color': '#ECEFF1' }, grad);
    svgEl('stop', { offset: '100%', 'stop-color': '#90A4AE' }, grad);
    svgEl('circle', { cx: C[0], cy: C[1], r: 132, fill: 'url(#dl-plak)', stroke: '#546E7A', 'stroke-width': 2 }, svg);
    var don = svgEl('g', {}, svg);
    IZ.forEach(function (r) { svgEl('circle', { cx: C[0], cy: C[1], r: r + 8, fill: 'none', stroke: '#78909C', 'stroke-width': 0.6, 'stroke-opacity': 0.7 }, don); });
    for (var a = 0; a < 360; a += 20) {
      var ra = a * Math.PI / 180;
      svgEl('line', { x1: C[0] + 44 * Math.cos(ra), y1: C[1] + 44 * Math.sin(ra), x2: C[0] + 128 * Math.cos(ra), y2: C[1] + 128 * Math.sin(ra), stroke: '#78909C', 'stroke-width': 0.5, 'stroke-opacity': 0.6 }, don);
    }
    svgEl('path', { d: 'M' + C[0] + ' ' + (C[1] - 128) + ' L' + C[0] + ' ' + (C[1] - 44), stroke: '#37474F', 'stroke-width': 2 }, don); // tur işareti
    var hedef = svgEl('path', { fill: '#FF7043', 'fill-opacity': 0.85, stroke: '#BF360C', 'stroke-width': 1 }, don);
    var okunan = svgEl('path', { fill: '#66BB6A', 'fill-opacity': 0, stroke: 'none' }, don);
    svgEl('circle', { cx: C[0], cy: C[1], r: 36, fill: '#CFD8DC', stroke: '#546E7A' }, svg);
    yazi(svg, C[0], C[1] + 4, 'mil', { 'text-anchor': 'middle', 'font-size': 11, fill: '#37474F' });
    yazi(svg, 12, 20, 'plak (üstten görünüm)', { 'font-size': 11, fill: '#546E7A', 'font-weight': 700 });
    var kol = svgEl('line', { stroke: '#455A64', 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    var kafa = svgEl('rect', { width: 16, height: 10, rx: 2, fill: '#FFC107', stroke: '#E65100', 'stroke-width': 1.5 }, svg);
    svgEl('circle', { cx: P[0], cy: P[1], r: 13, fill: '#607D8B', stroke: '#37474F', 'stroke-width': 2 }, svg);
    yazi(svg, P[0] - 6, P[1] + 32, 'kol ekseni (aktüatör)', { 'text-anchor': 'middle', 'font-size': 10, fill: '#546E7A' });
    var durumYazi = yazi(svg, 12, 290, 'Hazır. Bir istek gönderin.', { 'font-size': 11.5, fill: '#00695C', 'font-weight': 700 });

    function kafaKonum(aci) { return [P[0] + L * Math.cos(aci), P[1] + L * Math.sin(aci)]; }
    var a0 = Math.atan2(C[1] - P[1], C[0] - P[0]);
    function kolAcisi(r) { // |kafa − C| = r olacak açıyı ikiye bölmeyle bul
      var lo = a0, hi = a0 + 1.4;
      for (var i = 0; i < 50; i++) {
        var m = (lo + hi) / 2, k = kafaKonum(m);
        if (Math.hypot(k[0] - C[0], k[1] - C[1]) < r) lo = m; else hi = m;
      }
      return (lo + hi) / 2;
    }
    function dilim(r, bas, bit) { // plak çerçevesinde halka dilimi
      var r1 = r + 1, r2 = r + 15;
      var p = function (rr, aa) { return (C[0] + rr * Math.cos(aa)) + ' ' + (C[1] + rr * Math.sin(aa)); };
      return 'M' + p(r1, bas) + ' A' + r1 + ' ' + r1 + ' 0 0 1 ' + p(r1, bit) + ' L' + p(r2, bit) + ' A' + r2 + ' ' + r2 + ' 0 0 0 ' + p(r2, bas) + 'Z';
    }

    var iz = 0, kolA = kolAcisi(IZ[0] + 8), fi = 0, onceki = null;
    var durum = 'bos', istek = null, sonSektor = null;
    var istat = { n: 0, top: 0 };

    function trev() { return 60000 / +rpmSec.value; } // ms
    function kafaAcisiPlakta() {
      var k = kafaKonum(kolA);
      return Math.atan2(k[1] - C[1], k[0] - C[0]);
    }
    function norm(x) { var t = 2 * Math.PI; return ((x % t) + t) % t; }
    var GEN = 18 * Math.PI / 180;

    function baslat(sirali) {
      if (durum !== 'bos') return;
      var hedefIz, sekAci;
      // sıralı okumada bir sonraki sektör, az önce okunanın hemen ardından kafanın altına gelir
      if (sirali && sonSektor) { hedefIz = sonSektor.iz; sekAci = norm(kafaAcisiPlakta() - fi - 0.12); }
      else { hedefIz = Math.floor(Math.random() * IZ.length); sekAci = Math.random() * 2 * Math.PI; }
      var fark = Math.abs(hedefIz - iz);
      var arama = fark === 0 ? 0 : 1.2 + 7.3 * Math.sqrt(fark / (IZ.length - 1));
      istek = { iz: hedefIz, aci: sekAci, arama: arama, basA: kolA, sonA: kolAcisi(IZ[hedefIz] + 8), t0: performance.now(), donme: 0, aktarim: 0 };
      istek.aktarim = 4096 / ((120 + 80 * (IZ[hedefIz] - 54) / 64) * 1e3); // ms; dış iz daha hızlı (≈ 200 MB/s)
      hedef.setAttribute('d', dilim(IZ[hedefIz], sekAci - GEN / 2, sekAci + GEN / 2));
      hedef.setAttribute('fill-opacity', 0.85);
      okunan.setAttribute('fill-opacity', 0);
      durum = 'arama';
      durumYazi.textContent = arama ? 'Arama: kafa ' + (hedefIz + 1) + '. ize gidiyor…' : 'Kafa zaten doğru izde.';
      yaz();
    }
    function yaz() {
      var x = istek, toplam = x ? x.arama + x.donme + x.aktarim : 0;
      var bar = kok.querySelectorAll('.dl-hdd-bar span');
      var olcek = 20; // ms
      if (x) {
        bar[0].style.width = (100 * x.arama / olcek) + '%';
        bar[1].style.width = (100 * x.donme / olcek) + '%';
        bar[2].style.width = Math.max(0.6, 100 * x.aktarim / olcek) + '%';
      }
      var ort = istat.n ? istat.top / istat.n : 0;
      oku.innerHTML =
        '<dt>Bir tur</dt><dd>' + virgul(trev().toFixed(2)) + ' ms</dd>' +
        '<dt>Arama</dt><dd>' + (x ? virgul(x.arama.toFixed(2)) + ' ms' : '–') + '</dd>' +
        '<dt>Dönme bekleme</dt><dd>' + (x && durum !== 'arama' ? virgul(x.donme.toFixed(2)) + ' ms' : '–') + '</dd>' +
        '<dt>Aktarım (4 KiB)</dt><dd>' + (x ? virgul(x.aktarim.toFixed(3)) + ' ms' : '–') + '</dd>' +
        '<dt>Bu istek</dt><dd><b>' + (!x ? '–' : durum === 'bos' ? virgul(toplam.toFixed(2)) + ' ms' : '…') + '</b></dd>' +
        '<dt>Ortalama (' + istat.n + ' istek)</dt><dd>' + (istat.n ? virgul(ort.toFixed(2)) + ' ms → ≈ ' + Math.round(1000 / ort) + ' IOPS' : '–') + '</dd>';
    }

    function kare(simdi) {
      if (onceki == null) onceki = simdi;
      var dt = simdi - onceki; onceki = simdi;
      var omega = 2 * Math.PI / (trev() * YAVAS); // rad / gerçek ms
      fi = norm(fi + omega * dt);
      don.setAttribute('transform', 'rotate(' + (fi * 180 / Math.PI) + ' ' + C[0] + ' ' + C[1] + ')');

      if (durum === 'arama') {
        var s = (simdi - istek.t0) / (istek.arama * YAVAS || 1);
        if (s >= 1 || !istek.arama) {
          kolA = istek.sonA; iz = istek.iz;
          var delta = norm(kafaAcisiPlakta() - istek.aci - fi);
          istek.donme = delta / (2 * Math.PI) * trev();
          istek.tDon = simdi; durum = 'donme';
          durumYazi.textContent = 'Dönme gecikmesi: sektörün kafaya gelmesi bekleniyor…';
          yaz();
        } else {
          var e = s < 0.5 ? 2 * s * s : 1 - Math.pow(-2 * s + 2, 2) / 2;
          kolA = istek.basA + (istek.sonA - istek.basA) * e;
        }
      } else if (durum === 'donme') {
        if (simdi - istek.tDon >= istek.donme * YAVAS) {
          durum = 'aktarim'; istek.tAk = simdi;
          okunan.setAttribute('d', hedef.getAttribute('d'));
          okunan.setAttribute('fill-opacity', 0.95);
          hedef.setAttribute('fill-opacity', 0);
          durumYazi.textContent = 'Aktarım: sektör okunuyor → DMA ile RAM’e.';
        }
      } else if (durum === 'aktarim') {
        if (simdi - istek.tAk >= 350) {
          durum = 'bos';
          istat.n++; istat.top += istek.arama + istek.donme + istek.aktarim;
          sonSektor = { iz: istek.iz, aci: istek.aci };
          durumYazi.textContent = 'Bitti: ' + virgul((istek.arama + istek.donme + istek.aktarim).toFixed(2)) + ' ms. Yeni istek gönderin.';
          yaz();
        }
      }
      var k = kafaKonum(kolA);
      kol.setAttribute('x1', P[0]); kol.setAttribute('y1', P[1]);
      kol.setAttribute('x2', k[0]); kol.setAttribute('y2', k[1]);
      kafa.setAttribute('x', k[0] - 8); kafa.setAttribute('y', k[1] - 5);
      kafa.setAttribute('transform', 'rotate(' + (kolA * 180 / Math.PI) + ' ' + k[0] + ' ' + k[1] + ')');
      if (!hareketAz() || durum !== 'bos') requestAnimationFrame(kare); else { onceki = null; bekleyen = true; }
    }
    var bekleyen = false;
    function uyandir() { if (bekleyen) { bekleyen = false; requestAnimationFrame(kare); } }
    kok.querySelector('[data-k=rastgele]').addEventListener('click', function () { uyandir(); baslat(false); });
    kok.querySelector('[data-k=sirali]').addEventListener('click', function () { uyandir(); baslat(true); });
    rpmSec.addEventListener('change', function () { istat = { n: 0, top: 0 }; yaz(); });
    yaz();
    requestAnimationFrame(kare);
  }

  /* ===================== 3. SSD / FTL SİMÜLATÖRÜ ===================== */
  function ssd(kok) {
    var B = 4, P = 8, LBA = 20;
    kok.innerHTML =
      '<div class="dl-kontrol">' +
      '<label>LBA <select class="dl-lba"></select></label>' +
      '<button type="button" data-k="yaz">✍ Bu LBA’ya yaz</button>' +
      '<button type="button" data-k="rastgele">🎲 Rastgele yaz</button>' +
      '<button type="button" data-k="on">×10 rastgele</button>' +
      '<button type="button" data-k="trim">🗑 Dosya sil (TRIM)</button>' +
      '<button type="button" data-k="sifir">↺ Sıfırla</button>' +
      '</div>' +
      '<div class="dl-ssd-izgara"><div class="dl-bloklar"></div>' +
      '<div class="dl-ssd-yan"><div class="dl-ssd-sayac"></div><div class="dl-harita-bas">Eşleme tablosu (LBA → blok.sayfa)</div><div class="dl-harita"></div></div></div>' +
      '<div class="dl-ssd-lejant"><span class="s-bos">boş (silinmiş)</span><span class="s-gecerli">geçerli veri</span><span class="s-gecersiz">geçersiz (eski kopya)</span></div>' +
      '<div class="dl-gunluk"></div>';
    var sec = kok.querySelector('.dl-lba');
    for (var i = 0; i < LBA; i++) sec.insertAdjacentHTML('beforeend', '<option value="' + i + '">' + i + '</option>');
    var bloklarEl = kok.querySelector('.dl-bloklar'), sayac = kok.querySelector('.dl-ssd-sayac');
    var haritaEl = kok.querySelector('.dl-harita'), gunluk = kok.querySelector('.dl-gunluk');
    var st;

    function sifirla() {
      st = { sayfa: [], harita: {}, silme: [], aktif: 0, sonraki: 0, bos: [], ana: 0, nand: 0, gc: 0, parlak: {}, silinen: -1 };
      for (var b = 0; b < B; b++) {
        st.sayfa.push([]); st.silme.push(0);
        for (var p = 0; p < P; p++) st.sayfa[b].push({ d: 'bos', l: -1 });
        if (b > 0) st.bos.push(b);
      }
      gunluk.innerHTML = '';
      log('SSD boş. 4 blok × 8 sayfa = 32 fiziksel sayfa; kullanıcıya yalnız 20 LBA gösteriliyor (%37,5 yedek alan).');
    }
    function log(m, sinif) {
      var d = el('div', sinif || '', m);
      gunluk.insertBefore(d, gunluk.firstChild);
      while (gunluk.children.length > 6) gunluk.removeChild(gunluk.lastChild);
    }
    function ayir() { // bir sonraki boş fiziksel sayfa
      if (st.sonraki >= P) { st.aktif = st.bos.shift(); st.sonraki = 0; }
      return [st.aktif, st.sonraki++];
    }
    function yerlestir(l) {
      var y = ayir();
      st.sayfa[y[0]][y[1]] = { d: 'gecerli', l: l };
      st.harita[l] = y; st.nand++;
      st.parlak[y[0] + '.' + y[1]] = 1;
      return y;
    }
    function copTopla() {
      var kurban = -1, enCok = 0;
      for (var b = 0; b < B; b++) {
        if (b === st.aktif || st.bos.indexOf(b) > -1) continue;
        var g = st.sayfa[b].filter(function (s) { return s.d === 'gecersiz'; }).length;
        if (g > enCok) { enCok = g; kurban = b; }
      }
      if (kurban < 0) return false;
      var tasinan = 0;
      st.sayfa[kurban].forEach(function (s) {
        if (s.d === 'gecerli') { yerlestir(s.l); tasinan++; }
      });
      for (var p = 0; p < P; p++) st.sayfa[kurban][p] = { d: 'bos', l: -1 };
      st.silme[kurban]++; st.bos.push(kurban); st.gc++; st.silinen = kurban;
      log('♻ <b>Çöp toplama:</b> Blok ' + kurban + ' seçildi (' + enCok + ' geçersiz sayfa). ' + tasinan +
        ' geçerli sayfa başka bloğa <b>kopyalandı</b>, sonra blok bütünüyle <b>silindi</b>. Kopyalar kullanıcı istemediği hâlde NAND’a yazıldı.', 'gc');
      return true;
    }
    function yaz(l) {
      st.silinen = -1; st.parlak = {};
      if (st.sonraki >= P && st.bos.length <= 1) {
        if (!copTopla()) { log('Yer yok!', 'gc'); return; }
      }
      var eski = st.harita[l];
      if (eski) st.sayfa[eski[0]][eski[1]].d = 'gecersiz';
      st.ana++;
      var y = yerlestir(l);
      log('LBA ' + l + ' yazıldı → Blok ' + y[0] + ', sayfa ' + y[1] + '.' +
        (eski ? ' Eski kopya (Blok ' + eski[0] + '.' + eski[1] + ') yerinde <b>üzerine yazılamaz</b>; yalnızca geçersiz işaretlendi.' : ''));
    }
    function trim() {
      var dolu = Object.keys(st.harita);
      if (!dolu.length) { log('Silinecek dosya yok.'); return; }
      var l = +dolu[Math.floor(Math.random() * dolu.length)], y = st.harita[l];
      st.sayfa[y[0]][y[1]].d = 'gecersiz';
      delete st.harita[l];
      st.silinen = -1; st.parlak = {};
      log('🗑 TRIM: işletim sistemi LBA ' + l + '’in artık kullanılmadığını bildirdi. Sayfa geçersiz oldu; çöp toplama onu <b>kopyalamak zorunda kalmayacak</b>.');
    }
    function ciz() {
      bloklarEl.innerHTML = '';
      for (var b = 0; b < B; b++) {
        var k = el('div', 'dl-blok' + (b === st.aktif ? ' aktif' : '') + (b === st.silinen ? ' silindi' : ''));
        k.appendChild(el('div', 'dl-blok-bas', 'Blok ' + b + '<small>silme: ' + st.silme[b] + '</small>'));
        for (var p = 0; p < P; p++) {
          var s = st.sayfa[b][p];
          var c = el('div', 'dl-sayfa s-' + s.d + (st.parlak[b + '.' + p] ? ' yeni' : ''), s.l >= 0 ? 'L' + s.l : '');
          if (s.d === 'gecerli') c.style.setProperty('--h', (s.l * 137) % 360);
          c.title = 'Blok ' + b + ', sayfa ' + p + ': ' + (s.d === 'bos' ? 'boş' : s.d === 'gecerli' ? 'LBA ' + s.l + ' (geçerli)' : 'LBA ' + s.l + ' eski kopyası (geçersiz)');
          k.appendChild(c);
        }
        bloklarEl.appendChild(k);
      }
      var waf = st.ana ? st.nand / st.ana : 1;
      sayac.innerHTML =
        '<div><span>Kullanıcı yazması</span><b>' + st.ana + '</b></div>' +
        '<div><span>NAND yazması</span><b>' + st.nand + '</b></div>' +
        '<div class="waf"><span>Yazma büyütmesi (WAF)</span><b>' + virgul(waf.toFixed(2)) + '</b></div>' +
        '<div><span>Çöp toplama</span><b>' + st.gc + '</b></div>';
      var h = '';
      for (var l = 0; l < LBA; l++) {
        var y = st.harita[l];
        h += '<span class="' + (y ? 'dolu' : '') + '"' + (y ? ' style="--h:' + ((l * 137) % 360) + '"' : '') + '><i>' + l + '</i>' + (y ? y[0] + '.' + y[1] : '–') + '</span>';
      }
      haritaEl.innerHTML = h;
    }
    kok.querySelector('[data-k=yaz]').addEventListener('click', function () { yaz(+sec.value); ciz(); });
    kok.querySelector('[data-k=rastgele]').addEventListener('click', function () { yaz(Math.floor(Math.random() * LBA)); ciz(); });
    kok.querySelector('[data-k=on]').addEventListener('click', function () {
      var parlak = {};
      for (var i = 0; i < 10; i++) { yaz(Math.floor(Math.random() * LBA)); for (var k in st.parlak) parlak[k] = 1; }
      st.parlak = parlak; ciz();
    });
    kok.querySelector('[data-k=trim]').addEventListener('click', function () { trim(); ciz(); });
    kok.querySelector('[data-k=sifir]').addEventListener('click', function () { sifirla(); ciz(); });
    sifirla(); ciz();
  }

  var KUR = { yolculuk: yolculuk, hdd: hdd, ssd: ssd };
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-dl]').forEach(function (k) {
      var f = KUR[k.dataset.dl];
      if (f) { k.innerHTML = ''; f(k); }
    });
  });
})();
