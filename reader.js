/* 6AM… — ayudas de lectura: tamaño de letra y seguir donde lo dejaste. Lo usan la web y las páginas de cada texto. */
(function () {
  'use strict';
  var root = document.documentElement, SIZES = [0.85, 1, 1.15, 1.3, 1.5];
  function get(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var size = get('6am-letra', 1);
  function apply() { root.style.setProperty('--fs', size); }
  function article() { return document.querySelector('article.post[data-id]'); }
  function max() { return root.scrollHeight - innerHeight; }
  apply();
  try { history.scrollRestoration = 'manual'; } catch (e) {}

  /* Devuelve true si ha vuelto al punto donde se quedó */
  function init() {
    var a = article(); if (!a) return false;
    if (!a.querySelector('.fs')) {
      var box = document.createElement('div'); box.className = 'fs';
      box.innerHTML = '<button type="button" data-fs="-1" aria-label="Letra más pequeña">A−</button><button type="button" data-fs="1" aria-label="Letra más grande">A+</button>';
      a.insertBefore(box, a.querySelector('.body'));
    }
    var f = get('6am-pos', {})[a.dataset.id];
    if (!f || max() < innerHeight / 2) return false;
    scrollTo(0, f * max()); return true;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-fs]'); if (!b) return;
    var i = Math.max(0, SIZES.indexOf(size));
    size = SIZES[Math.max(0, Math.min(SIZES.length - 1, i + +b.dataset.fs))];
    apply(); set('6am-letra', size);
  });
  addEventListener('scroll', function () {
    var a = article(); if (!a || max() <= 0) return;
    var pos = get('6am-pos', {}), f = scrollY / max();
    if (scrollY < 200 || f > 0.92) delete pos[a.dataset.id]; else pos[a.dataset.id] = +f.toFixed(4);
    set('6am-pos', pos);
  }, { passive: true });
  window.Reader = { init: init };
})();
