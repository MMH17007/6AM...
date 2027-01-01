/* 6AM… — portada, textos y modo autor. Sin dependencias.
   Los textos viven en posts.json. El modo autor guarda en GitHub con un token cifrado con tu contraseña.
   Borradores: se guardan solos y se sincronizan cifrados entre dispositivos hasta que pulsas Publicar. */
(function () {
'use strict';

const $ = s => document.querySelector(s), view = $('#view'), curtain = $('#curtain'), bar = $('#progress'), toastEl = $('#toast'), root = document.documentElement;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
const words = t => (String(t || '').match(/\S+/g) || []).length;
const mins = p => Math.max(1, Math.round(words(p.body.join(' ')) / 200)) + ' min de lectura';
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'texto';
const paras = t => String(t || '').split(/\n\s*\n/).map(s => s.replace(/\s+$/g, '').replace(/^\s*\n/, '')).filter(s => s.trim());
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DEFAULT = { brand: '6AM...', h1: '', h2: '', sub: '', cats: [], about: [], posts: [] };
const baseTitle = document.title;
let query = '', DB = JSON.parse(JSON.stringify(DEFAULT)), filter = 'Todo', shown = null, busy = false;
$('#yr').textContent = new Date().getFullYear();

/* Texto de un párrafo: **negrita**, *cursiva*, saltos de línea y el separador * * * */
function rich(t) {
  if (/^\s*(\*\s*){3}$/.test(t)) return '<p class="sep" aria-hidden="true">* * *</p>';
  return '<p>' + esc(t).replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\n]+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>') + '</p>';
}

/* Iconos (trazos tipo Material) */
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  undo: svg('M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z'),
  redo: svg('M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z'),
  bold: svg('M15.6 10.79c.97-.67 1.65-1.77 1.65-2.79 0-2.26-1.75-4-4-4H7v14h7.04c2.09 0 3.71-1.7 3.71-3.79 0-1.52-.86-2.82-2.15-3.42zM10 6.5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3v-3zm3.5 9H10v-3h3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5z'),
  italic: svg('M10 4v3h2.21l-3.42 8H6v3h8v-3h-2.21l3.42-8H18V4z'),
  sep: svg('M4 11h4v2H4zm6 0h4v2h-4zm6 0h4v2h-4z'),
  lock: svg('M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zM9 8V6c0-1.66 1.34-3 3-3s3 1.34 3 3v2H9z'),
  cloud: svg('M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM10 17l-3.5-3.5 1.41-1.41L10 14.17 15.18 9l1.41 1.41L10 17z'),
  device: svg('M4 6h18V4H4c-1.1 0-2 .9-2 2v11H0v3h14v-3H4V6zm19 2h-6c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h6c.55 0 1-.45 1-1V9c0-.55-.45-1-1-1zm-1 9h-4v-7h4v7z'),
  sync: svg('M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z'),
  eye: svg('M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z'),
  eyeOff: svg('M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z')
};
const LOGO = '<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#0E1013"/><clipPath id="gdh"><rect width="100" height="63"/></clipPath><circle cx="27" cy="52" r="11" fill="#EEE7DB"/><circle cx="54" cy="52" r="11" fill="#EEE7DB"/><circle cx="78" cy="63" r="13" fill="#E9906B" clip-path="url(#gdh)"/><line x1="12" y1="63.5" x2="90" y2="63.5" stroke="#EEE7DB" stroke-opacity=".45" stroke-width="2.5"/></svg>';

/* Marca: los puntos suspensivos sobre el horizonte; el tercero es el sol que sale */
let mk = 0;
function mark() { const id = 'hz' + (++mk); return `<svg class="dots" viewBox="0 0 118 30" aria-hidden="true"><clipPath id="${id}"><rect x="0" y="0" width="118" height="28.5"/></clipPath><circle cx="11" cy="19" r="9" fill="currentColor"/><circle cx="49" cy="19" r="9" fill="currentColor"/><g clip-path="url(#${id})"><circle class="sun" cx="88" cy="28.5" r="12"/></g><line class="hz" x1="0" y1="28.5" x2="118" y2="28.5" stroke-width="1.5"/></svg>`; }
function wordmark(n) { const b = n.replace(/\s*(\.{3}|…)\s*$/, ''); return b !== n ? esc(b) + mark() : esc(n); }
function applyBrand() { const b = $('.brand'); b.innerHTML = wordmark(DB.brand); b.setAttribute('aria-label', DB.brand + ', inicio'); curtain.firstElementChild.innerHTML = wordmark(DB.brand); $('#bn').textContent = DB.brand; }
const staticURL = id => location.origin + location.pathname.replace(/[^/]*$/, '') + 'p/' + encodeURIComponent(id) + '/';

/* ───────── Modo autor ───────── */
const ADMIN = '#/escritorio', LOCK_MS = 20 * 60e3, SYNC_MS = 8000, DK = '6am-borradores';
const host = location.hostname, seg = decodeURIComponent(location.pathname.split('/')[1] || '');
const autoRepo = host.endsWith('.github.io') && seg ? host.split('.')[0] + '/' + seg : '';
let cfg = { repo: autoRepo, token: '' };
try { localStorage.removeItem('adm'); } catch (e) {}
const te = new TextEncoder(), b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))), unb = x => Uint8Array.from(atob(x), c => c.charCodeAt(0));
async function dkey(pw, salt) { const k = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
async function seal(pw, tok) { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); return { salt: b64(salt), iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await dkey(pw, salt), te.encode(tok))) }; }
async function unseal(pw, v) { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb(v.iv) }, await dkey(pw, unb(v.salt)), unb(v.ct))); }
const vault = () => { try { return JSON.parse(localStorage.getItem('vault') || 'null'); } catch (e) { return null; } };
const isAdmin = () => !!cfg.token;
const api = (m, b, f) => fetch('https://api.github.com/repos/' + cfg.repo + '/contents/' + (f || 'posts.json'), { method: m, cache: 'no-store', headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' }, body: b ? JSON.stringify(b) : undefined });

/* Textos ocultos: viven cifrados en ocultos.json (no se publica). Solo se leen con la contraseña del modo autor. */
const HF = 'ocultos.json';
let VPW = '', HID = null;
async function hidGet() {
  const r = await api('GET', null, HF);
  if (r.status === 404) return { sha: null, list: [] };
  if (!r.ok) throw new Error('No se pudieron leer los textos ocultos (error ' + r.status + ')');
  const j = await r.json(), o = JSON.parse(dec64(j.content));
  let list = [];
  try { list = JSON.parse(await unseal(VPW, o)); } catch (e) { throw new Error('No se pudieron descifrar los textos ocultos. Revisa la contraseña.'); }
  return { sha: j.sha, list };
}
/* Aplica fn sobre la lista más reciente y la vuelve a cifrar. Nunca escribe si no pudo leer y descifrar antes. */
async function hidSave(fn, msg) {
  for (let i = 0; i < 2; i++) {
    const cur = await hidGet();
    const out = fn(cur.list);
    const sl = await seal(VPW, JSON.stringify(cur.list));
    const r = await api('PUT', Object.assign({ message: msg, content: enc64(JSON.stringify(Object.assign({ v: 1 }, sl), null, 1)) }, cur.sha ? { sha: cur.sha } : {}), HF);
    if (r.ok) { HID = cur.list; return out; }
    if (r.status !== 409 && r.status !== 422) throw new Error('No se pudo guardar (error ' + r.status + ')');
  }
  throw new Error('Otro cambio llegó a la vez. Vuelve a intentarlo.');
}
const enc64 = s => btoa(unescape(encodeURIComponent(s))), dec64 = s => decodeURIComponent(escape(atob(s.replace(/\s/g, ''))));

/* Guarda aplicando el cambio sobre la versión más reciente de GitHub, para no pisar lo publicado desde otro dispositivo. */
async function save(fn, msg) {
  for (let i = 0; i < 2; i++) {
    let r = await api('GET');
    if (r.status === 401 || r.status === 403) throw new Error('El token no es válido o no tiene permiso de escritura');
    let sha = null;
    if (r.ok) { const j = await r.json(); sha = j.sha; try { DB = Object.assign({}, DEFAULT, JSON.parse(dec64(j.content))); } catch (e) {} }
    const out = fn();
    r = await api('PUT', Object.assign({ message: msg, content: enc64(JSON.stringify(DB, null, 1)) }, sha ? { sha } : {}));
    if (r.ok) return out;
    if (r.status !== 409 && r.status !== 422) throw new Error('No se pudo guardar (error ' + r.status + ')');
  }
  throw new Error('Otro cambio llegó a la vez. Vuelve a intentarlo.');
}
async function commit(fn, msg, to) {
  const snap = JSON.stringify(DB);
  try { const out = await save(fn, msg); toast('Guardado. Se verá en la web en 1 o 2 minutos.'); if (to) nav(to); return out; }
  catch (err) { DB = JSON.parse(snap); toast(err.message); throw err; }
}

/* Cierre automático tras 20 minutos sin actividad */
let lastAct = Date.now();
['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true, capture: true }));
setInterval(() => { if (isAdmin() && Date.now() - lastAct > LOCK_MS) logout('Sesión cerrada por inactividad'); }, 20000);
async function logout(msg) {
  if (ED) { clearTimeout(localT); saveLocal(); }
  const e = ED; ED = null;
  if (e && e.remoteDirty) { try { await flush(e); } catch (x) {} }
  await syncDrafts();
  cfg.token = ''; VPW = ''; HID = null; clearTimeout(draftT);
  toast(msg || 'Sesión cerrada');
  nav('#/');
}

/* Borradores en este dispositivo: n:<clave> textos nuevos, p:<id> cambios aún no subidos de un texto publicado */
const getDrafts = () => { try { return JSON.parse(localStorage.getItem(DK) || '{}'); } catch (e) { return {}; } };
const setDrafts = d => { try { localStorage.setItem(DK, JSON.stringify(d)); } catch (e) { toast('No hay espacio para guardar el borrador en este dispositivo'); } };
const putDraft = (k, v) => { const d = getDrafts(); d[k] = v; setDrafts(d); };
const delDraft = k => { const d = getDrafts(); d[k] = { deleted: true, updated: Date.now(), base: d[k] && d[k].base }; setDrafts(d); queueDrafts(1000); };
const newDrafts = () => Object.entries(getDrafts()).filter(([k, v]) => k.startsWith('n:') && !v.deleted).sort((a, b) => b[1].updated - a[1].updated);

/* Los borradores nuevos se comparten entre dispositivos en borradores.json, cifrados con la contraseña (como los ocultos).
   "base" es la versión que este dispositivo vio sincronizada: sirve para saber quién ha cambiado qué. */
const BF = 'borradores.json', FIELDS = ['title', 'cat', 'date', 'excerpt', 'text'];
const sameDraft = (a, b) => !!a.deleted === !!b.deleted && FIELDS.every(f => (a[f] || '') === (b[f] || ''));
const blank = d => !d.deleted && !String(d.title || '').trim() && !String(d.text || '').trim() && !String(d.excerpt || '').trim();
let draftT = 0, draftJob = null, draftAgain = false;
function queueDrafts(ms) { clearTimeout(draftT); draftT = setTimeout(syncDrafts, ms == null ? SYNC_MS : ms); }
function syncDrafts() {
  clearTimeout(draftT);
  if (!isAdmin() || !VPW) return Promise.resolve();
  if (draftJob) { draftAgain = true; return draftJob; }
  return (draftJob = doSync().finally(() => { draftJob = null; if (draftAgain) { draftAgain = false; queueDrafts(1000); } }));
}
function mergeDrafts(remote) {
  const local = getDrafts(), out = Object.assign({}, remote);
  Object.keys(local).filter(k => /^[np]:/.test(k)).forEach(k => {
    const l = local[k], r = remote[k], { base, ...mine } = l;
    if (blank(l) && !r) return;
    if (!r) { out[k] = mine; return; }
    if (r.updated === l.updated) return;
    const localChanged = l.updated !== base, remoteChanged = r.updated !== base;
    const winner = localChanged && (!remoteChanged || l.updated > r.updated) ? mine : r;
    const loser = winner === mine ? r : mine;
    out[k] = winner;
    /* Se escribió en dos sitios a la vez: no se pierde ninguna versión */
    if (localChanged && remoteChanged && !loser.deleted && !blank(loser) && !sameDraft(winner, loser))
      out['n:' + Math.random().toString(36).slice(2, 10)] = Object.assign({}, loser, { title: (loser.title || 'Sin título') + ' (otra versión)' });
  });
  return out;
}
async function doSync() {
  const pw = VPW;
  try {
    for (let i = 0; i < 3; i++) {
      const res = await api('GET', null, BF);
      let sha = null, remote = {};
      if (res.ok) {
        const j = await res.json(); sha = j.sha;
        try { remote = JSON.parse(await unseal(pw, JSON.parse(dec64(j.content)))); }
        catch (x) { throw new Error('No se pudieron abrir los borradores: usa la misma contraseña en todos tus dispositivos'); }
      } else if (res.status !== 404) throw new Error('No se pudieron sincronizar los borradores (error ' + res.status + ')');
      if (!isAdmin()) return;
      if (ED) { clearTimeout(localT); saveLocal(); }
      const merged = mergeDrafts(remote);
      const changed = Object.keys(merged).some(k => !remote[k] || remote[k].updated !== merged[k].updated);
      if (changed) {
        const sl = await seal(pw, JSON.stringify(merged));
        /* [skip ci]: guardar un borrador no vuelve a publicar la web */
        const put = await api('PUT', Object.assign({ message: 'Borradores [skip ci]', content: enc64(JSON.stringify(Object.assign({ v: 1 }, sl))) }, sha ? { sha } : {}), BF);
        if (put.status === 409 || put.status === 422) continue;
        if (!put.ok) throw new Error('No se pudieron sincronizar los borradores (error ' + put.status + ')');
      }
      /* Si otro dispositivo publicó un texto, se trae la versión nueva */
      const now = getDrafts();
      if (Object.keys(merged).some(k => k.startsWith('p:') && merged[k].deleted && (!now[k] || now[k].updated !== merged[k].updated))) await fresh();
      applyDrafts(merged);
      return;
    }
    throw new Error('No se pudieron sincronizar los borradores. Se reintentará.');
  } catch (err) {
    if (ED) status('error');
    toast(err.message); queueDrafts(60000);
  }
}
function applyDrafts(merged) {
  if (ED) { clearTimeout(localT); saveLocal(); }
  const local = getDrafts(); let pending = false, moved = false, mine = false;
  const edKey = ED && (ED.kind === 'draft' ? 'n:' : 'p:') + ED.key;
  Object.entries(merged).forEach(([k, m]) => {
    const l = local[k];
    if (l && l.updated !== m.updated && l.updated !== l.base && l.updated > m.updated) { pending = true; return; } /* escrito mientras se subía */
    if (!l || l.updated !== m.updated) { moved = true; if (k === edKey) mine = true; }
    local[k] = Object.assign({}, m, { base: m.updated });
  });
  setDrafts(local);
  if (pending) queueDrafts();
  if (ED) {
    if (mine) { ED = null; render(); } else if (ED.kind === 'draft' && !pending) status('done');
  } else if (moved && !ED && (shown === ADMIN || shown === '#/')) render();
}

let tt; function toast(m) { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 4500); }
const nav = h => { if ((location.hash || '#/') === h) render(); else location.hash = h; };
async function load() {
  try { const r = await fetch('posts.json?' + Date.now(), { cache: 'no-store' }); if (r.ok) DB = Object.assign({}, DEFAULT, await r.json()); } catch (e) {}
}

/* ───────── Vistas públicas ───────── */
function tools() {
  if (!isAdmin()) return '';
  const n = newDrafts().length;
  return `<div class="tools"><a class="btn" href="#/nuevo">Nuevo texto</a><a class="btn ghost" href="${ADMIN}">Borradores${n ? ' (' + n + ')' : ''}</a><a class="btn ghost" href="#/ajustes">Pestañas y textos</a><button class="btn ghost" type="button" data-act="backup">Copia de seguridad</button><button class="btn ghost" data-out>Cerrar sesión</button></div>`;
}
const editLink = (id, oculto) => isAdmin() ? `<div class="adm">${eyeBtn(id, oculto)}<a class="edit" href="#/${oculto ? 'oculto' : 'editar'}/${encodeURIComponent(id)}">Editar</a></div>` : '';
/* El administrador ve también los ocultos, mezclados por fecha. */
const allPosts = () => isAdmin() && HID ? [...DB.posts.filter(p => !HID.some(h => h.id === p.id)), ...HID].sort((a, b) => b.date.localeCompare(a.date)) : DB.posts;
function row(p) { const o = isAdmin() && (HID || []).some(x => x.id === p.id); return `<li${o ? ' class="off"' : ''}><a class="row" href="#/${o ? 'oculto' : 'post'}/${encodeURIComponent(p.id)}"><div class="meta"><b>${esc(p.cat)}</b><span>${fmt(p.date)}</span>${o ? '<span>Oculto</span>' : ''}</div><div><h2>${esc(p.title)}</h2><p>${esc(p.excerpt)}</p></div></a>${editLink(p.id, o)}</li>`; }
const plainText = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f*]/g, '');
const matches = p => plainText([p.title, p.excerpt, ...p.body].join(' ')).includes(plainText(query.trim()));
function listHTML() { return allPosts().filter(p => (filter === 'Todo' || p.cat === filter) && matches(p)).map(row).join('') || `<li class="row"><p>${query.trim() ? 'No hay textos con esas palabras.' : 'Todavía no hay textos en esta pestaña.'}</p></li>`; }
function home() {
  const cats = ['Todo', ...DB.cats]; if (!cats.includes(filter)) filter = 'Todo';
  return `${tools()}<section class="hero"><h1><span class="rv" style="--n:0"><span>${esc(DB.h1)}</span></span><span class="rv" style="--n:1"><span><em>${esc(DB.h2)}</em></span></span></h1><p>${esc(DB.sub)}</p><div class="intro-rule"></div></section>
  <section aria-label="Textos"><div class="filters" role="group" aria-label="Filtrar por tipo">${cats.map(c => `<button data-f="${esc(c)}" aria-pressed="${c === filter}">${esc(c)}</button>`).join('')}</div><input type="search" class="search" id="q" value="${esc(query)}" placeholder="Buscar un texto o una palabra" aria-label="Buscar"><ul class="list" id="list">${listHTML()}</ul></section>`;
}
function postView(id) {
  const i = DB.posts.findIndex(p => p.id === id); if (i < 0) return null;
  const p = DB.posts[i], older = DB.posts[i + 1], newer = DB.posts[i - 1];
  const link = (x, l) => x ? `<div><small>${l}</small><a href="#/post/${encodeURIComponent(x.id)}">${esc(x.title)}</a></div>` : '';
  return `<article class="post" data-id="${esc(p.id)}"><a class="back" href="#/">Volver a todos los textos</a><button class="back share lnk" type="button" data-share="${esc(p.id)}">Compartir</button> ${isAdmin() ? `<a class="back share" href="#/editar/${encodeURIComponent(p.id)}">Editar este texto</a> ${eyeBtn(p.id, false, 'vis back share')}` : ''}<div class="meta"><b>${esc(p.cat)}</b><span>${fmt(p.date)}</span><span>${mins(p)}</span></div><h1>${esc(p.title)}</h1><div class="body">${p.body.map(rich).join('')}</div>${DB.posts.length > 1 ? `<div class="next">${link(newer, 'Texto anterior')}${link(older, 'Siguiente texto')}</div>` : ''}</article>`;
}
const about = () => `<section class="about"><h1>Sobre este cuaderno</h1><div>${DB.about.map(t => `<p>${esc(t)}</p>`).join('')}</div></section>`;

/* ───────── Acceso ───────── */
const pwField = (name, label, ac, extra) => `<label>${label}<span class="pw"><input name="${name}" type="password" autocomplete="${ac}" required ${extra || ''}><button type="button" class="eye" data-eye aria-label="Mostrar" aria-pressed="false">${ICON.eye}</button></span></label>`;
function login() {
  const v = vault();
  const help = '<details><summary>¿Cómo consigo el token?</summary><ol><li>En GitHub: tu foto, Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token.</li><li>Pon una fecha de caducidad.</li><li>En Repository access elige Only select repositories y marca el repositorio del blog.</li><li>En Permissions, Repository permissions, pon Contents en Read and write. Nada más.</li><li>Genera el token y cópialo.</li></ol></details>';
  return `<section class="form"><a class="back" href="#/">Volver</a><h1>Acceso</h1>` + (v
    ? `<form id="lf">${pwField('pw', 'Contraseña', 'current-password')}<div class="acts"><button class="btn" type="submit">Entrar</button><button class="btn ghost" type="button" data-forget>Usar otro token en este dispositivo</button></div></form>`
    : `<p class="hint">Primera vez en este dispositivo: pega tu token y elige una contraseña. El token se guarda cifrado con ella; después solo necesitarás la contraseña.</p><form id="lf">${pwField('token', 'Token de GitHub', 'off')}${pwField('pw', 'Contraseña nueva (mínimo 10 caracteres)', 'new-password', 'minlength="10"')}<details${autoRepo ? '' : ' open'}><summary>Opciones avanzadas</summary><label>Repositorio<input name="repo" value="${esc(cfg.repo)}" placeholder="usuario/repositorio" required></label></details><div class="acts"><button class="btn" type="submit">Guardar y entrar</button></div></form>${help}`) + `</section>`;
}
function desk() {
  const ds = newDrafts();
  const when = t => new Date(t).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
  return `<section class="form"><a class="back" href="#/">Volver al blog</a><h1>Escritorio</h1>${tools()}${pendingHTML()}<h2 class="sub">Borradores</h2>` +
    (ds.length ? `<ul class="drafts">${ds.map(([k, d]) => `<li><a href="#/borrador/${encodeURIComponent(k.slice(2))}"><b>${esc(d.title || 'Documento sin título')}</b><span>${words(d.text)} palabras · editado ${when(d.updated)}</span></a><button class="btn ghost" type="button" data-deldraft="${esc(k)}">Descartar</button></li>`).join('')}</ul>`
      : '<p class="hint">No hay borradores. Lo que empieces a escribir se guarda solo y lo verás en todos tus dispositivos hasta que lo publiques.</p>') +
    `<h2 class="sub">Textos ocultos</h2>` +
    (HID && HID.length ? `<ul class="drafts">${HID.map(p => `<li><a href="#/oculto/${encodeURIComponent(p.id)}"><b>${esc(p.title || 'Sin título')}</b><span>${words(p.body.join(' '))} palabras · no aparece en el blog</span></a>${eyeBtn(p.id, true)}</li>`).join('')}</ul>`
      : '<p class="hint">Aquí aparecen los textos que ocultes del blog. Solo los ves tú.</p>') + `</section>`;
}
function pendingHTML() {
  const d = getDrafts(), list = DB.posts.filter(p => d['p:' + p.id] && !d['p:' + p.id].deleted);
  return list.length ? `<h2 class="sub">Cambios sin publicar</h2><ul class="drafts">${list.map(p => `<li><a href="#/editar/${encodeURIComponent(p.id)}"><b>${esc(d['p:' + p.id].title || p.title)}</b><span>Los lectores ven todavía la versión anterior</span></a></li>`).join('')}</ul>` : '';
}
async function backup() {
  try {
    HID = (await hidGet()).list; await fresh();
  } catch (x) { toast('Copia no creada: ' + x.message); return; }
  const one = (p, note) => `## ${p.title}\n\n_${[p.cat, p.date, note].filter(Boolean).join(' · ')}_\n\n${p.excerpt ? '> ' + p.excerpt + '\n\n' : ''}${p.body.join('\n\n')}\n`;
  const out = ['# ' + DB.brand + ' · copia del ' + fmt(today()) + '\n',
    ...DB.posts.map(p => one(p)), ...HID.map(p => one(p, 'Oculto')),
    ...Object.entries(getDrafts()).filter(([, d]) => !d.deleted).map(([k, d]) => one({ title: d.title || 'Sin título', cat: d.cat, date: d.date, excerpt: d.excerpt, body: [d.text] }, k.startsWith('n:') ? 'Borrador' : 'Cambios sin publicar'))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([out.join('\n')], { type: 'text/markdown;charset=utf-8' }));
  a.download = '6AM copia ' + today() + '.md'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/* Vista previa: el texto tal como lo verá el lector */
function preview() {
  if (!ED || $('#pv')) return;
  const p = { body: paras(ED.text) }, d = document.createElement('div');
  d.id = 'pv'; d.className = 'pv';
  d.innerHTML = `<div class="wrap"><article class="post"><button type="button" class="btn pv-x" data-act="closepv">Volver a escribir</button><div class="meta"><b>${esc(ED.cat)}</b><span>${fmt(ED.date)}</span><span>${mins(p)}</span></div><h1>${esc(ED.title || 'Sin título')}</h1><div class="body">${p.body.map(rich).join('')}</div></article></div>`;
  $('#gd').appendChild(d); document.activeElement.blur();
}
const closePreview = () => { const d = $('#pv'); if (d) d.remove(); };
function settings() {
  const f = (n, l, v) => `<label>${l}<input name="${n}" value="${esc(v)}"></label>`;
  return `<section class="form"><a class="back" href="#/">Volver</a><h1>Pestañas y textos</h1><form id="sf">
  ${f('brand', 'Nombre del blog', DB.brand)}${f('h1', 'Portada, primera línea', DB.h1)}${f('h2', 'Portada, segunda línea', DB.h2)}${f('sub', 'Portada, frase de apoyo', DB.sub)}
  <fieldset><legend>Pestañas del índice</legend><div id="cats">${DB.cats.map(c => `<div class="cat"><input value="${esc(c)}" data-o="${esc(c)}" aria-label="Nombre de la pestaña"><button type="button" class="btn ghost" data-rm>Quitar</button></div>`).join('')}</div><button type="button" class="btn ghost" id="addcat" style="margin-bottom:1rem">Añadir pestaña</button></fieldset>
  <label>Página «Sobre mí» (separa los párrafos con una línea en blanco)<textarea name="about" rows="10">${esc(DB.about.join('\n\n'))}</textarea></label>
  <div class="acts"><button class="btn" type="submit">Guardar cambios</button></div></form></section>`;
}

/* ───────── Editor con aspecto de documento ───────── */
let ED = null, syncT = 0, localT = 0, syncing = false, menuBtn = null;
const ZOOMS = [75, 90, 100, 125, 150];
let zoom = +(localStorage.getItem('gd-zoom') || 100); if (!ZOOMS.includes(zoom)) zoom = 100;
const MENUS = {
  archivo: { label: 'Archivo', items: [['Nuevo texto', 'new'], ['Borradores', 'desk'], ['—'], ['Publicar', 'publish'], ['Descartar cambios', 'discard'], ['Ocultar del blog', 'hide'], ['Mostrar en el blog', 'unhide'], ['Eliminar', 'delete'], ['—'], ['Volver al blog', 'home']] },
  editar: { label: 'Editar', items: [['Deshacer', 'undo', 'Ctrl+Z'], ['Rehacer', 'redo', 'Ctrl+Y'], ['—'], ['Seleccionar todo', 'all', 'Ctrl+A']] },
  ver: { label: 'Ver', items: [['Vista previa', 'preview'], ['Modo concentración', 'focus'], ['—'], ['Ampliar', 'zin'], ['Reducir', 'zout'], ['Pantalla completa', 'full']] },
  insertar: { label: 'Insertar', items: [['Fecha de hoy', 'date'], ['Separador * * *', 'sep']] },
  formato: { label: 'Formato', items: [['Negrita', 'bold', 'Ctrl+B'], ['Cursiva', 'italic', 'Ctrl+I'], ['Quitar formato', 'clear']] }
};

function openEditor(kind, key) {
  if (kind === 'draft') {
    const d = getDrafts()['n:' + key]; if (!d || d.deleted) return null;
    return { kind, key, title: d.title || '', cat: d.cat || DB.cats[0] || '', date: d.date || today(), excerpt: d.excerpt || '', text: d.text || '', remoteDirty: false };
  }
  const p = (kind === 'hidden' ? (HID || []) : DB.posts).find(x => x.id === key); if (!p) return null;
  const e = { kind, key, title: p.title, cat: p.cat, date: p.date, excerpt: p.excerpt || '', text: p.body.join('\n\n'), remoteDirty: false };
  e.orig = Object.fromEntries(FIELDS.map(f => [f, e[f]]));
  const loc = getDrafts()['p:' + key];
  if (loc && !loc.deleted && !sameDraft(loc, e)) { Object.assign(e, { title: loc.title, cat: loc.cat, date: loc.date, excerpt: loc.excerpt, text: loc.text }); e.remoteDirty = true; }
  return e;
}
function editorView(e) {
  const pub = e.kind === 'post';
  const cats = DB.cats.includes(e.cat) || !e.cat ? DB.cats : [e.cat, ...DB.cats];
  const ib = (a, ic, l) => `<button type="button" class="gd-ib" data-act="${a}" title="${l}" aria-label="${l}">${ic}</button>`;
  return `<div class="gd" id="gd" style="--z:${zoom / 100}">
<div class="gd-chrome">
 <div class="gd-top">
  <a class="gd-logo" href="${ADMIN}" title="Escritorio" aria-label="Escritorio">${LOGO}</a>
  <div class="gd-head">
   <div class="gd-row"><input class="gd-title" id="ed-title" value="${esc(e.title)}" placeholder="Documento sin título" aria-label="Título del texto" maxlength="160" autocomplete="off"><span class="gd-chip">${e.kind === 'hidden' ? 'Oculto' : pub ? 'Publicado' : 'Borrador'}</span><span class="gd-status" id="ed-status" role="status"></span></div>
   <div class="gd-menu" role="menubar">${Object.keys(MENUS).map(m => `<button type="button" role="menuitem" aria-haspopup="true" aria-expanded="false" data-menu="${m}">${MENUS[m].label}</button>`).join('')}</div>
  </div>
  <div class="gd-right">${pub || e.kind === 'hidden' ? eyeBtn(e.key, e.kind === 'hidden', 'gd-ib') : ''}<button type="button" class="gd-share" data-act="${e.kind === 'hidden' ? 'unhide' : 'publish'}">${ICON.lock}<span>${e.kind === 'hidden' ? 'Mostrar en el blog' : pub ? 'Publicar cambios' : 'Publicar'}</span></button><button type="button" class="gd-avatar" data-out title="Cerrar sesión" aria-label="Cerrar sesión">${esc((DB.brand || '6').charAt(0))}</button></div>
 </div>
 <div class="gd-tools" role="toolbar" aria-label="Herramientas">
  ${ib('undo', ICON.undo, 'Deshacer (Ctrl+Z)')}${ib('redo', ICON.redo, 'Rehacer (Ctrl+Y)')}<span class="gd-sep"></span>
  <select id="ed-zoom" aria-label="Zoom">${ZOOMS.map(z => `<option value="${z}"${z === zoom ? ' selected' : ''}>${z}%</option>`).join('')}</select><span class="gd-sep"></span>
  <select id="ed-cat" aria-label="Pestaña">${cats.map(c => `<option${c === e.cat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
  <input type="date" id="ed-date" value="${esc(e.date)}" aria-label="Fecha"><span class="gd-sep"></span>
  ${ib('bold', ICON.bold, 'Negrita (Ctrl+B)')}${ib('italic', ICON.italic, 'Cursiva (Ctrl+I)')}${ib('sep', ICON.sep, 'Insertar separador')}<span class="gd-sep"></span>
  <button type="button" class="gd-tx" data-act="preview">Vista previa</button><button type="button" class="gd-tx" data-act="focus">Concentración</button>
 </div>
</div>
<div class="gd-canvas"><div class="gd-page">
 <input class="gd-excerpt" id="ed-excerpt" value="${esc(e.excerpt)}" placeholder="Resumen (aparece en el índice)" aria-label="Resumen" autocomplete="off">
 <textarea id="ed-body" aria-label="Texto" placeholder="Escribe aquí. Deja una línea en blanco entre párrafos." spellcheck="true">${esc(e.text)}</textarea>
</div></div>
<div class="gd-foot"><span id="ed-words"></span><span>**negrita** · *cursiva* · * * * separador</span></div>
<button type="button" class="gd-unfocus" data-act="focus">Salir de concentración</button>
<div class="gd-dd" id="gd-dd" role="menu" hidden></div>
</div>`;
}
function status(k) {
  const el = $('#ed-status'); if (!el) return;
  const S = {
    saving: [ICON.sync, 'Guardando…'],
    local: [ICON.device, 'Guardado en este dispositivo'],
    pending: [ICON.device, ED && ED.kind === 'post' ? 'Cambios sin publicar' : 'Guardando…'],
    sync: [ICON.sync, 'Publicando cambios…'],
    done: [ICON.cloud, ED && ED.kind === 'draft' ? 'Guardado en todos tus dispositivos' : 'Todos los cambios están publicados'],
    empty: [ICON.device, 'Guardado en este dispositivo · el texto está vacío, no se publica'],
    error: [ICON.device, 'Sin conexión con GitHub: guardado en este dispositivo']
  }[k];
  el.innerHTML = S[0] + '<span>' + S[1] + '</span>';
  el.title = S[1];
}
/* Para medir, la caja se encoge un instante: se fija la altura de la hoja para que la página no encoja y salte el scroll. */
function autosize() { const t = $('#ed-body'); if (!t) return; const page = t.parentNode; page.style.minHeight = page.offsetHeight + 'px'; t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; page.style.minHeight = ''; }
function counts() { const w = $('#ed-words'); if (w && ED) w.textContent = words(ED.text) + ' palabras'; }
function bindEditor() {
  autosize(); counts();
  const d = ED.kind === 'draft' && getDrafts()['n:' + ED.key];
  status(d ? (d.updated === d.base ? 'done' : 'local') : ED.remoteDirty ? 'pending' : 'done');
  if (ED.remoteDirty) { clearTimeout(syncT); syncT = setTimeout(() => flush(ED), SYNC_MS); }
  const t = $('#ed-body');
  if (ED.kind === 'draft' && !ED.title) $('#ed-title').focus(); else { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
}
function onEdit() {
  if (!ED) return;
  ED.title = $('#ed-title').value; ED.excerpt = $('#ed-excerpt').value; ED.text = $('#ed-body').value;
  ED.cat = $('#ed-cat').value; ED.date = $('#ed-date').value || today();
  status('saving'); clearTimeout(localT); localT = setTimeout(saveLocal, 600);
  if (ED.kind !== 'draft') { ED.remoteDirty = !sameDraft(ED.orig, ED); clearTimeout(syncT); syncT = setTimeout(() => flush(ED), SYNC_MS); }
  autosize(); counts();
  document.title = (ED.title || 'Documento sin título') + ' · Escritorio';
}
function saveLocal() {
  if (!ED) return;
  const draft = ED.kind === 'draft', k = (draft ? 'n:' : 'p:') + ED.key, old = getDrafts()[k];
  const now = { title: ED.title, cat: ED.cat, date: ED.date, excerpt: ED.excerpt, text: ED.text };
  if (draft && (!old || old.deleted || sameDraft(old, now))) return;
  if (!draft && sameDraft(old && !old.deleted ? old : ED.orig, now)) return;
  if (!draft && sameDraft(ED.orig, now)) { ED.remoteDirty = false; if (old) delDraft(k); status('done'); return; }
  putDraft(k, Object.assign(now, { updated: Date.now(), base: old && old.base }));
  queueDrafts();
  status(draft ? 'local' : syncing ? 'sync' : ED.remoteDirty ? 'pending' : 'done');
}
/* Sube los cambios de un texto ya publicado */
async function flush(e, manual) {
  if (!e || e.moving || e.kind === 'draft' || (e.kind === 'post' && !manual) || !e.remoteDirty || !isAdmin()) return;
  if (syncing) { clearTimeout(syncT); syncT = setTimeout(() => flush(e), 1500); return; }
  clearTimeout(syncT);
  const snap = { title: e.title, cat: e.cat, date: e.date, excerpt: e.excerpt, text: e.text };
  if (!paras(snap.text).length) { if (ED === e) status('empty'); return; }
  syncing = true; if (ED === e) status('sync');
  try {
    const apply = p => Object.assign(p, { title: snap.title.trim() || 'Sin título', cat: snap.cat, date: snap.date, excerpt: snap.excerpt.trim(), body: paras(snap.text) });
    const msg = e.kind === 'hidden' ? 'Actualizar datos' : 'Autoguardado: ' + (snap.title.trim() || e.key);
    if (e.kind === 'hidden') await hidSave(l => { const p = l.find(x => x.id === e.key); if (!p) throw new Error('Este texto ya no está en ocultos'); apply(p); }, msg);
    else await save(() => { const p = DB.posts.find(x => x.id === e.key); if (!p) throw new Error('Este texto ya no está publicado (se ocultó o se borró)'); apply(p); }, msg);
    const same = ['title', 'cat', 'date', 'excerpt', 'text'].every(f => e[f] === snap[f]);
    e.orig = snap;
    if (same) { e.remoteDirty = false; delDraft('p:' + e.key); }
    e.fails = 0;
    if (ED === e) status(same ? 'done' : 'pending');
  } catch (err) {
    e.fails = (e.fails || 0) + 1;
    if (ED === e) status('error');
    if (e.fails === 1) toast(err.message);
  } finally {
    syncing = false;
    if (e.remoteDirty && ED === e) { clearTimeout(syncT); syncT = setTimeout(() => flush(e), SYNC_MS * Math.min(32, 2 ** (e.fails || 0))); }
  }
}
async function publish() {
  const e = ED; if (!e) return;
  if (e.kind === 'hidden') return toggleVis(e.key);
  clearTimeout(localT); saveLocal();
  if (e.kind === 'post') { e.remoteDirty = true; await flush(e, true); if (!e.remoteDirty) toast('Publicado. Se verá en la web en 1 o 2 minutos.'); return; }
  if (!e.title.trim()) { toast('Ponle un título antes de publicar'); $('#ed-title').focus(); return; }
  if (!paras(e.text).length) { toast('Escribe algo antes de publicar'); $('#ed-body').focus(); return; }
  const btn = $('.gd-share'); btn.disabled = true; status('sync');
  try {
    const id = await save(() => {
      let id = slug(e.title); if (DB.posts.some(x => x.id === id)) id += '-' + Date.now().toString(36);
      DB.posts.push({ id, title: e.title.trim(), cat: e.cat, date: e.date, excerpt: e.excerpt.trim(), body: paras(e.text) });
      return id;
    }, 'Publicar: ' + e.title.trim());
    delDraft('n:' + e.key);
    toast('Publicado. Se verá en la web en 1 o 2 minutos.');
    history.replaceState(null, '', '#/editar/' + encodeURIComponent(id));
    render();
  } catch (err) { status('local'); toast(err.message); }
  finally { if (btn.isConnected) btn.disabled = false; }
}
async function remove() {
  const e = ED; if (!e) return;
  if (e.kind === 'draft') {
    if (!confirm('¿Descartar este borrador? No se puede deshacer.')) return;
    ED = null; delDraft('n:' + e.key); nav(ADMIN); return;
  }
  if (e.kind === 'hidden') {
    if (!confirm('¿Eliminar «' + (e.title || e.key) + '» para siempre? No se puede deshacer.')) return;
    clearTimeout(syncT); clearTimeout(localT); e.remoteDirty = false;
    try { await hidSave(l => { const i = l.findIndex(x => x.id === e.key); if (i >= 0) l.splice(i, 1); }, 'Actualizar datos'); ED = null; delDraft('p:' + e.key); nav(ADMIN); } catch (x) { toast(x.message); }
    return;
  }
  if (!confirm('¿Eliminar «' + (e.title || e.key) + '» de la web? No se puede deshacer.')) return;
  clearTimeout(syncT); clearTimeout(localT); e.remoteDirty = false;
  try { await commit(() => { DB.posts = DB.posts.filter(x => x.id !== e.key); }, 'Eliminar: ' + (e.title || e.key)); ED = null; delDraft('p:' + e.key); nav('#/'); } catch (x) {}
}
/* Botón del ojo: abierto = visible en el blog; tachado = oculto. */
const eyeBtn = (id, oculto, cls) => { const l = oculto ? 'Oculto. Pulsa para mostrarlo en el blog' : 'Visible. Pulsa para ocultarlo del blog'; return `<button type="button" class="${cls || 'vis'}" data-vis="${esc(id)}" aria-pressed="${oculto}" title="${l}" aria-label="${l}">${oculto ? ICON.eyeOff : ICON.eye}</button>`; };
/* Trae la versión más reciente de GitHub: la web publicada puede ir un par de minutos por detrás. */
async function fresh() {
  const r = await api('GET'); if (!r.ok) throw new Error('No se pudo leer el blog (error ' + r.status + ')');
  DB = Object.assign({}, DEFAULT, JSON.parse(dec64((await r.json()).content)));
  DB.posts.sort((a, b) => b.date.localeCompare(a.date));
}
let moving = false;
async function toggleVis(id) {
  if (moving || !isAdmin()) return;
  moving = true;
  const e = ED && ED.key === id && ED.kind !== 'draft' ? ED : null;
  try {
    if (e && e.kind === 'hidden' && e.remoteDirty) { await flush(e); if (e.remoteDirty) throw new Error('Espera a que se guarden los cambios y vuelve a pulsar'); }
    HID = (await hidGet()).list;
    await fresh();
    const hidden = HID.find(x => x.id === id), pub = DB.posts.find(x => x.id === id), p = pub || hidden;
    if (!p) throw new Error('No encuentro ese texto');
    const copy = JSON.parse(JSON.stringify(p));
    /* Cambios escritos en este dispositivo que aún no se habían subido */
    const loc = getDrafts()['p:' + id];
    if (loc && !loc.deleted) Object.assign(copy, { title: loc.title.trim() || 'Sin título', cat: loc.cat, date: loc.date, excerpt: loc.excerpt.trim() }, paras(loc.text).length ? { body: paras(loc.text) } : {});
    if (pub && !confirm('¿Ocultar «' + copy.title + '» del blog? Dejará de verse en la web y solo lo verás tú.')) return;
    if (e) { clearTimeout(syncT); clearTimeout(localT); e.moving = true; }
    const quitar = () => hidSave(l => { const i = l.findIndex(y => y.id === id); if (i >= 0) l.splice(i, 1); }, 'Actualizar datos');
    if (pub) {
      /* Ocultar: primero la copia cifrada, luego se quita del blog. Si falla lo segundo, se deshace la copia. */
      await hidSave(l => { const i = l.findIndex(y => y.id === id); if (i >= 0) l[i] = copy; else l.push(copy); }, 'Actualizar datos');
      try { await save(() => { DB.posts = DB.posts.filter(x => x.id !== id); }, 'Actualizar textos'); }
      catch (x) { try { await quitar(); } catch (y) {} throw x; }
    } else {
      /* Mostrar: primero vuelve al blog, luego se quita de los ocultos. */
      await save(() => { if (!DB.posts.some(x => x.id === id)) DB.posts.push(copy); }, 'Mostrar en el blog: ' + copy.title);
      try { await quitar(); } catch (x) { toast('Publicado, pero no se pudo quitar de ocultos: ' + x.message); }
    }
    delDraft('p:' + id);
    toast(pub ? 'Oculto. Solo lo verás tú.' : 'Visible en el blog en 1 o 2 minutos.');
    if (e) { e.remoteDirty = false; ED = null; nav((pub ? '#/oculto/' : '#/editar/') + encodeURIComponent(id)); }
    else if (pub && (location.hash || '').startsWith('#/post/')) nav('#/');
    else render();
  } catch (x) { if (e) e.moving = false; toast(x.message); }
  finally { moving = false; }
}
function insert(s) {
  const t = $('#ed-body'); t.focus();
  if (!document.execCommand('insertText', false, s)) { t.setRangeText(s, t.selectionStart, t.selectionEnd, 'end'); onEdit(); }
}
function wrap(m) {
  const t = $('#ed-body'), a = t.selectionStart, b = t.selectionEnd, s = t.value.slice(a, b);
  t.focus();
  if (!s) { insert(m + m); const p = t.selectionStart - m.length; t.setSelectionRange(p, p); return; }
  const out = s.startsWith(m) && s.endsWith(m) && s.length > 2 * m.length ? s.slice(m.length, -m.length) : m + s + m;
  insert(out); t.setSelectionRange(a, a + out.length);
}
function setZoom(z) {
  zoom = ZOOMS.includes(z) ? z : zoom;
  try { localStorage.setItem('gd-zoom', zoom); } catch (e) {}
  const g = $('#gd'); if (g) g.style.setProperty('--z', zoom / 100);
  const s = $('#ed-zoom'); if (s) s.value = zoom;
  autosize();
}
function act(a) {
  const t = $('#ed-body');
  switch (a) {
    case 'undo': t.focus(); document.execCommand('undo'); break;
    case 'redo': t.focus(); document.execCommand('redo'); break;
    case 'all': t.focus(); t.select(); break;
    case 'bold': wrap('**'); break;
    case 'italic': wrap('*'); break;
    case 'clear': { const s = t.value.slice(t.selectionStart, t.selectionEnd); if (s) insert(s.replace(/\*+/g, '')); break; }
    case 'sep': insert('\n\n* * *\n\n'); break;
    case 'date': insert(fmt(today())); break;
    case 'zin': setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)]); break;
    case 'zout': setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)]); break;
    case 'full': (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}); break;
    case 'new': nav('#/nuevo'); break;
    case 'desk': nav(ADMIN); break;
    case 'home': nav('#/'); break;
    case 'publish': publish(); break;
    case 'hide': toggleVis(ED.key); break;
    case 'unhide': toggleVis(ED.key); break;
    case 'save': clearTimeout(localT); saveLocal(); if (ED.kind === 'hidden') flush(ED); syncDrafts(); break;
    case 'preview': preview(); break;
    case 'closepv': closePreview(); break;
    case 'focus': document.body.classList.toggle('focus'); autosize(); t.focus({ preventScroll: true }); break;
    case 'discard':
      if (!confirm('¿Descartar los cambios sin publicar? El texto volverá a como lo ven los lectores.')) return;
      clearTimeout(localT); delDraft('p:' + ED.key); ED = null; render(); break;
    case 'backup': backup(); break;
    case 'delete': remove(); break;
  }
}
function openMenu(btn) {
  const dd = $('#gd-dd'); if (!dd) return;
  if (menuBtn === btn) { closeMenu(); return; }
  closeMenu(); menuBtn = btn; btn.setAttribute('aria-expanded', 'true');
  const kind = ED ? ED.kind : '';
  const aplica = ([, a]) => !(a === 'publish' && kind === 'hidden') && !(a === 'hide' && kind !== 'post') && !(a === 'unhide' && kind !== 'hidden') && !(a === 'discard' && kind !== 'post');
  dd.innerHTML = MENUS[btn.dataset.menu].items.filter(i => i[0] === '—' || aplica(i)).map(([l, a, k]) => l === '—' ? '<hr>' :
    `<button type="button" role="menuitem" data-act="${a}"${a === 'delete' ? ' class="danger"' : ''}><span>${esc(a === 'delete' && kind === 'draft' ? 'Descartar borrador' : a === 'publish' && kind === 'post' ? 'Publicar cambios ahora' : l)}</span>${k ? `<kbd>${k}</kbd>` : ''}</button>`).join('');
  const r = btn.getBoundingClientRect();
  dd.style.left = Math.min(r.left, innerWidth - 250) + 'px'; dd.style.top = (r.bottom + 4) + 'px'; dd.hidden = false;
}
function closeMenu() { const dd = $('#gd-dd'); if (dd) dd.hidden = true; if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false'); menuBtn = null; }

/* ───────── Router ───────── */
function render() {
  let h = location.hash || '#/';
  if (h === '#/admin') { h = ADMIN; history.replaceState(null, '', h); }
  if (h === '#/nuevo' && isAdmin()) {
    const k = Math.random().toString(36).slice(2, 10);
    putDraft('n:' + k, { title: '', cat: DB.cats[0] || '', date: today(), excerpt: '', text: '', updated: Date.now() });
    h = '#/borrador/' + k; history.replaceState(null, '', h);
  }
  shown = h; DB.posts.sort((a, b) => b.date.localeCompare(a.date));
  clearTimeout(syncT); clearTimeout(localT); closeMenu();
  ED = null;
  let v = null, sky = 'stars', title = baseTitle;
  const ed = /^#\/(borrador|editar|oculto)\//.test(h);
  if (h.startsWith('#/post/')) { const id = decodeURIComponent(h.slice(7)); v = postView(id); const p = DB.posts.find(x => x.id === id); if (p) title = p.title + ' · ' + DB.brand; }
  else if (h === '#/sobre') v = about();
  else if (h === ADMIN) v = isAdmin() ? desk() : login();
  else if (h === '#/ajustes' || h === '#/nuevo') v = isAdmin() ? settings() : login();
  else if (ed) {
    if (!isAdmin()) v = login();
    else {
      const kind = h.startsWith('#/borrador/') ? 'draft' : h.startsWith('#/oculto/') ? 'hidden' : 'post';
      ED = openEditor(kind, decodeURIComponent(h.slice(kind === 'draft' ? 11 : 9))); v = ED ? editorView(ED) : desk();
    }
  }
  if (v == null) { v = home(); sky = 'full'; }
  if (ED) { sky = 'off'; title = (ED.title || 'Documento sin título') + ' · Escritorio'; }
  view.innerHTML = v; applyBrand();
  document.body.classList.toggle('docs', !!ED);
  if (!ED) document.body.classList.remove('focus');
  root.dataset.sky = sky;
  if (sky === 'full') { root.dataset.home = ''; root.dataset.theme = 'dark'; }
  else if ('home' in root.dataset) {
    delete root.dataset.home;
    let t = null; try { t = localStorage.getItem('theme'); } catch (e) {}
    if (t) root.dataset.theme = t; else delete root.dataset.theme;
  }
  document.querySelectorAll('[data-nav]').forEach(a => a.removeAttribute('aria-current'));
  const k = h === '#/sobre' ? 'about' : sky === 'full' ? 'home' : '';
  if (k) document.querySelector(`[data-nav="${k}"]`).setAttribute('aria-current', 'page');
  document.title = title;
  bar.style.transform = 'scaleX(0)';
  if (ED) bindEditor();
}
const resume = () => { if (window.Reader && Reader.init()) toast('Sigues donde lo dejaste'); };
function go() {
  if (ED) { clearTimeout(localT); saveLocal(); if (ED.remoteDirty) flush(ED); }
  if (location.hash === ADMIN) syncDrafts();
  if (busy) return;
  const h = location.hash || '#/';
  if (reduce || ED || /^#\/(borrador|editar|oculto|nuevo)/.test(h)) { render(); scrollTo(0, 0); resume(); return; }
  busy = true; curtain.className = 'curtain cover';
  setTimeout(() => {
    render(); scrollTo(0, 0); resume(); curtain.className = 'curtain leave';
    setTimeout(() => { curtain.className = 'curtain'; busy = false; if ((location.hash || '#/') !== shown) go(); }, 760);
  }, 700);
}
addEventListener('hashchange', go);
addEventListener('pagehide', () => { if (ED) { clearTimeout(localT); saveLocal(); } });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && ED) { clearTimeout(localT); saveLocal(); }
  syncDrafts();
});

/* ───────── Acciones ───────── */
view.addEventListener('click', e => {
  const t = e.target;
  const b = t.closest('[data-f]');
  if (b) {
    filter = b.dataset.f;
    view.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const l = $('#list'); l.innerHTML = listHTML(); l.classList.remove('swap'); void l.offsetWidth; l.classList.add('swap'); return;
  }
  const menu = t.closest('[data-menu]'); if (menu) { openMenu(menu); return; }
  const a = t.closest('[data-act]'); if (a) { closeMenu(); act(a.dataset.act); return; }
  const vis = t.closest('[data-vis]'); if (vis) { toggleVis(vis.dataset.vis); return; }
  const eye = t.closest('[data-eye]');
  if (eye) {
    const i = eye.previousElementSibling, show = i.type === 'password';
    const set = on => { i.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? 'Ocultar' : 'Mostrar'); eye.innerHTML = on ? ICON.eyeOff : ICON.eye; };
    set(show); clearTimeout(eye._t);
    if (show) eye._t = setTimeout(() => { if (i.isConnected) set(false); }, 6000);
    return;
  }
  const sh = t.closest('[data-share]');
  if (sh) {
    const p = DB.posts.find(x => x.id === sh.dataset.share), url = staticURL(sh.dataset.share);
    if (navigator.share) navigator.share({ title: p ? p.title : DB.brand, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast('Enlace copiado'), () => toast(url));
    return;
  }
  if (t.closest('[data-out]')) { logout(); return; }
  if (t.closest('[data-forget]')) { try { localStorage.removeItem('vault'); } catch (x) {} render(); return; }
  const dd = t.closest('[data-deldraft]');
  if (dd) { if (confirm('¿Descartar este borrador? No se puede deshacer.')) { delDraft(dd.dataset.deldraft); render(); } return; }
  if (t.closest('[data-rm]')) { t.closest('.cat').remove(); return; }
  if (t.closest('#addcat')) {
    const d = document.createElement('div'); d.className = 'cat';
    d.innerHTML = '<input data-o="" aria-label="Nombre de la pestaña" placeholder="Nueva pestaña"><button type="button" class="btn ghost" data-rm>Quitar</button>';
    $('#cats').appendChild(d); d.firstChild.focus(); return;
  }
});
view.addEventListener('mouseover', e => { const m = e.target.closest('[data-menu]'); if (m && menuBtn && m !== menuBtn) openMenu(m); });
view.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; $('#list').innerHTML = listHTML(); return; } if (ED && e.target.closest('#gd') && e.target.id !== 'ed-zoom') onEdit(); });
view.addEventListener('change', e => {
  if (e.target.id === 'ed-zoom') { setZoom(+e.target.value); return; }
  if (ED && (e.target.id === 'ed-cat' || e.target.id === 'ed-date')) onEdit();
});
document.addEventListener('click', e => { if (menuBtn && !e.target.closest('#gd-dd') && !e.target.closest('[data-menu]')) closeMenu(); });
document.addEventListener('keydown', e => {
  if (!ED) return;
  if (e.key === 'Escape' && $('#pv')) { closePreview(); return; }
  if (e.key === 'Escape' && document.body.classList.contains('focus') && !menuBtn) { act('focus'); return; }
  if (e.key === 'Escape' && menuBtn) { closeMenu(); menuBtn = null; return; }
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key.toLowerCase(), inBody = e.target.id === 'ed-body';
  if (k === 's') { e.preventDefault(); act('save'); toast(ED.kind === 'hidden' ? 'Guardando…' : 'Guardado. Los lectores no ven nada hasta que publiques.'); }
  else if (inBody && (k === 'b' || k === 'i')) { e.preventDefault(); act(k === 'b' ? 'bold' : 'italic'); }
});
addEventListener('resize', () => { if (ED) autosize(); });

view.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, fd = new FormData(f), btn = f.querySelector('[type=submit]'); btn.disabled = true;
  try {
    if (f.id === 'lf') {
      const v = vault(), pw = fd.get('pw');
      if (v) {
        let token; try { token = await unseal(pw, v); } catch (x) { throw new Error('Contraseña incorrecta'); }
        cfg = { repo: v.repo, token };
        VPW = pw;
      } else {
        const repo = String(fd.get('repo') || cfg.repo).trim(), token = String(fd.get('token')).trim();
        if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Revisa el nombre del repositorio en Opciones avanzadas.');
        const r = await fetch('https://api.github.com/repos/' + repo, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token } });
        if (!r.ok) throw new Error('No se pudo verificar. Revisa el token.');
        const j = await r.json();
        if (j.permissions && j.permissions.push === false) throw new Error('Este token no tiene permiso de escritura.');
        const sl = await seal(pw, token);
        try { localStorage.setItem('vault', JSON.stringify(Object.assign({ repo }, sl))); } catch (x) {}
        cfg = { repo, token };
        VPW = pw;
      }
      lastAct = Date.now();
      try { await fresh(); } catch (x) {}
      try { HID = (await hidGet()).list; } catch (x) { HID = []; toast(x.message); }
      toast('Sesión iniciada');
      await syncDrafts();
      if (/^#\/(borrador|editar|oculto|ajustes|nuevo|escritorio)/.test(location.hash)) render(); else nav(ADMIN);
    } else if (f.id === 'sf') {
      const rows = [...f.querySelectorAll('.cat input')].map(i => ({ o: i.dataset.o, n: i.value.trim() })).filter(r => r.n);
      await commit(() => {
        DB.posts.forEach(p => { const r = rows.find(r => r.o === p.cat); p.cat = r ? r.n : (rows[0] ? rows[0].n : ''); });
        DB.cats = rows.map(r => r.n);
        DB.brand = String(fd.get('brand')).trim() || '6AM...'; DB.h1 = String(fd.get('h1')).trim(); DB.h2 = String(fd.get('h2')).trim(); DB.sub = String(fd.get('sub')).trim();
        DB.about = paras(fd.get('about'));
      }, 'Actualizar pestañas y textos', '#/');
    }
  } catch (err) { toast(err.message); }
  finally { if (btn.isConnected) btn.disabled = false; }
});
addEventListener('scroll', () => {
  if (!view.querySelector('.post')) return;
  const h = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
}, { passive: true });

Promise.race([load(), new Promise(r => setTimeout(r, 1500))]).then(() => { render(); resume(); });
})();
