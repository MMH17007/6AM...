/* 6AM… — HTTPS obligatorio y tema claro/oscuro. Se carga en <head>, antes de pintar. */
(function () {
  var r = document.documentElement;
  if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    location.replace('https://' + location.host + location.pathname + location.search + location.hash);
    return;
  }
  try { var t = localStorage.getItem('theme'); if (t) r.dataset.theme = t; } catch (e) {}
  /* La portada es siempre de noche: sin botón de tema. app.js lo mantiene al cambiar de página. */
  if (r.dataset.sky === 'full' && (location.hash === '' || location.hash === '#/')) { r.dataset.home = ''; r.dataset.theme = 'dark'; }
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('theme');
    if (!b) return;
    b.addEventListener('click', function () {
      var dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
      r.dataset.theme = dark ? 'light' : 'dark';
      try { localStorage.setItem('theme', r.dataset.theme); } catch (e) {}
    });
  });
})();
