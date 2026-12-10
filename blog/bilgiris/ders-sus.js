/* bilgiris — görsel katman: kahraman başlık, bölüm numaraları, ilerleme, belirme, kopyala */
(function () {
  var TOPLAM_HAFTA = 16;

  function kahraman() {
    var baslik = document.querySelector('.post-header');
    var h2 = baslik && baslik.querySelector('.post-title');
    if (!h2) return;
    var m = h2.textContent.match(/^\s*(\d+)\.\s*Hafta/);
    var kurs = document.createElement('div');
    kurs.className = 'bg-kurs';
    kurs.textContent = 'Bilgisayar Mühendisliğine Giriş';
    baslik.insertBefore(kurs, h2);
    if (!m) return;
    var no = +m[1];
    h2.innerHTML = h2.innerHTML.replace(/^\s*\d+\.\s*Hafta\s*(&mdash;|—)\s*/, '');

    var rozet = document.createElement('div');
    rozet.className = 'bg-hafta-no';
    rozet.innerHTML = '<b>' + no + '</b><small>Hafta</small>';
    baslik.insertBefore(rozet, baslik.firstChild);

    var serit = document.createElement('div');
    serit.className = 'bg-donem';
    for (var i = 1; i <= TOPLAM_HAFTA; i++) {
      var a = document.createElement('a');
      a.href = '../data' + i + '/';
      a.title = i + '. Hafta';
      a.setAttribute('aria-label', i + '. Hafta');
      if (i < no) a.className = 'gecti';
      if (i === no) a.className = 'simdi';
      serit.appendChild(a);
    }
    baslik.appendChild(serit);
    var et = document.createElement('div');
    et.className = 'bg-donem-et';
    et.textContent = 'Dönem ilerlemesi: ' + no + ' / ' + TOPLAM_HAFTA + ' hafta';
    baslik.appendChild(et);
  }

  function bolumler() {
    var kap = document.querySelector('.post-content > .container');
    if (!kap) return;
    kap.querySelectorAll('h3:not(.quiz-title)').forEach(function (h) {
      var nm = h.innerHTML.match(/^\s*(\d+(?:\.\d+)*)\.\s+/);
      if (nm) h.innerHTML = '<span class="bg-no">' + nm[1] + '</span><span>' + h.innerHTML.slice(nm[0].length) + '</span>';
    });
  }

  function kopyala() {
    document.querySelectorAll('.post-content pre').forEach(function (pre) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'bg-kopyala'; b.textContent = 'Kopyala';
      b.addEventListener('click', function () {
        var metin = Array.prototype.filter.call(pre.childNodes, function (n) { return n !== b; })
          .map(function (n) { return n.textContent; }).join('');
        var bitti = function () { b.textContent = 'Kopyalandı ✓'; setTimeout(function () { b.textContent = 'Kopyala'; }, 1500); };
        if (navigator.clipboard) navigator.clipboard.writeText(metin).then(bitti, function () {});
      });
      pre.appendChild(b);
    });
  }

  function belirme() {
    if (!('IntersectionObserver' in window)) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var sec = '.viz-card, .tanim, .teorem, .hesap, .sezgi, .ozet-kutu, .under-hood, .anti-pattern, .compare-grid, .quiz-box, .post-content table';
    var io = new IntersectionObserver(function (girdiler) {
      girdiler.forEach(function (g) {
        if (g.isIntersecting) { g.target.classList.add('bg-gorundu'); io.unobserve(g.target); }
      });
    }, { rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll(sec).forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) return; // ilk ekrandakiler hemen görünsün
      el.classList.add('bg-belir'); io.observe(el);
    });
  }

  function kaydirma() {
    var cubuk = document.createElement('div'); cubuk.id = 'bg-ilerleme';
    document.body.appendChild(cubuk);
    var yukari = document.createElement('button');
    yukari.id = 'bg-yukari'; yukari.type = 'button'; yukari.title = 'Başa dön'; yukari.textContent = '↑';
    yukari.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(yukari);

    var bekliyor = false;
    function guncelle() {
      bekliyor = false;
      var d = document.documentElement;
      var max = d.scrollHeight - window.innerHeight;
      cubuk.style.width = (max > 0 ? Math.min(100, 100 * window.scrollY / max) : 0) + '%';
      yukari.classList.toggle('goster', window.scrollY > 600);
    }
    window.addEventListener('scroll', function () {
      if (!bekliyor) { bekliyor = true; requestAnimationFrame(guncelle); }
    }, { passive: true });
    guncelle();
  }

  document.addEventListener('DOMContentLoaded', function () {
    kahraman();
    bolumler();
    kopyala();
    kaydirma();
    belirme();
  });
})();
