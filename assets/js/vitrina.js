/* Hero: joyería recorrible. La imagen está siempre; el 3D entra después de cargar la página y solo si el equipo puede. */
import { byHandle, money, pctOff } from './store.js';
import { esc } from './ui.js';

const base = new URL('../vitrina/', import.meta.url).href;
const E = base + 'escena/', P = base + 'productos/', R = base + 'respaldo/';
const SALAS = {
  exclusivas: ['Exclusividades', 'Una selección corta, en pedestal propio.', 'exclusividades-pulsman'],
  ice: ['Ice Deluxe', 'Circones encastrados bajo luz directa.', 'ice-deluxe'],
  cadenas: ['Cadenas', 'De la más fina a la que se ve desde la puerta.', 'cadenas'],
  pulseras: ['Pulseras', 'Escalonadas para comparar tejidos.', 'pulseras'],
  girls: ['Pulsman Girls', 'Elige tu cadena y el dije va de regalo. Hoy con 35% OFF.', 'pulsman-girls'],
  regalos: ['Regalos', 'Listas para entregar en su caja.', ''],
  ofertas: ['% Ofertas', 'Piezas con precio rebajado.', 'ofertas'],
};
const ORDEN = Object.keys(SALAS);
const $ = (id) => document.getElementById('vt-' + id);
const url = (p) => 'producto.html?p=' + p.handle;

export async function mountVitrina(hero) {
  const q = new URLSearchParams(location.search);
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const tactil = matchMedia('(hover: none)').matches;
  const copia = hero.querySelector('[data-copy]'), ficha = $('ficha'), nav = $('salas');
  let sala = 'home', activo = null, tres = null, puntos = [], turno = 0;

  /* ---------- menú de secciones ---------- */
  nav.innerHTML = ORDEN.map((id) => `<li><button type="button" data-ir="${id}">${esc(SALAS[id][0])}</button></li>`).join('');
  const botones = [...nav.querySelectorAll('button')];
  botones.forEach((b) => { b.onclick = () => ir(b.dataset.ir); });
  const vecina = (n) => ORDEN[sala === 'home' ? (n > 0 ? 4 : 2) : (ORDEN.indexOf(sala) + n + 7) % 7];
  $('antes').onclick = () => ir(vecina(-1));
  $('despues').onclick = () => ir(vecina(1));
  $('volver').onclick = () => { const b = botones[ORDEN.indexOf(sala)]; ir('home'); b?.focus({ preventScroll: true }); };
  // flechas y Escape solo cuando se está usando el hero: el resto de la página tiene sus propios controles
  addEventListener('keydown', (e) => {
    const f = document.activeElement;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !(hero.contains(f) || (f === document.body && scrollY < hero.offsetHeight / 2))) return;
    const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (n) { e.preventDefault(); ir(vecina(n)); } else if (e.key === 'Escape') activo ? muestra(null) : ir('home');
  });

  /* ---------- interruptor Noche · Él / Día · Ella: ahora viaja por la misma vitrina ---------- */
  const sw = hero.querySelector('[data-switch]'), pulgar = sw.querySelector('.switch__thumb'), lados = [...sw.querySelectorAll('button')];
  const ponPulgar = () => {
    const on = lados.find((b) => b.getAttribute('aria-pressed') === 'true');
    pulgar.style.width = on.offsetWidth + 'px'; pulgar.style.transform = `translateX(${on.offsetLeft - 4}px)`;
  };
  ponPulgar(); addEventListener('resize', ponPulgar); document.fonts?.ready.then(ponPulgar);
  lados.forEach((b) => { b.onclick = () => ir(b.dataset.vit === 'dia' ? 'girls' : 'home'); });

  function piel(dia) {
    const v = dia ? 'dia' : 'noche';
    hero.dataset.vitrina = v;
    lados.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.vit === v)));
    ponPulgar();
    if (scrollY > innerHeight * .8) return;
    document.body.dataset.vitrina = v;
    document.querySelector('.header').dataset.vitrina = v;
    document.querySelector('meta[name="theme-color"]').content = dia ? '#f4ede3' : '#0b0907';
  }
  function recuerda(id) {                             // al volver de una ficha se regresa a la misma vitrina
    const u = new URL(location.href);
    id === 'home' ? u.searchParams.delete('vitrina') : u.searchParams.set('vitrina', id);
    history.replaceState(history.state, '', u);
  }
  function mueveSala(id) {
    sala = id; hero.dataset.sala = id;
    copia.inert = id !== 'home';
    botones.forEach((b) => {
      const s = b.dataset.ir === id;
      s ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current');
      if (s) nav.scrollTo({ left: b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2, behavior: calma.matches ? 'auto' : 'smooth' });
    });
  }
  function rotulo() {
    const s = SALAS[sala];
    $('rotulo').hidden = !s;
    if (s) {
      $('titulo').textContent = s[0]; $('texto').textContent = s[1];
      $('coleccion').href = s[2] ? 'coleccion.html?c=' + s[2] : '#regalo';
      $('coleccion').firstElementChild.textContent = s[2] ? 'Ver la colección' : 'Ver cómo llega el regalo';
    }
    puntos.forEach((d) => { d.b.hidden = d.sid !== sala; });
  }

  /* ---------- ficha del producto ---------- */
  function muestra(d) {
    if (d === activo) return;
    activo = d;
    ficha.hidden = !d;
    if (d) {
      const { p } = d, v = p.variants[0], off = pctOff(v.price, v.compare);
      $('f-nombre').textContent = p.name; $('f-precio').textContent = money(v.price);
      $('f-antes').textContent = off ? money(v.compare) : '';
      $('f-dto').textContent = off ? `−${off}%` : '';
      $('f-datos').textContent = [...p.specs.map((s) => s[0] + s.slice(1).toLowerCase()), p.available ? '' : 'Agotada'].filter(Boolean).join(' · ');
      $('f-ir').href = url(p); $('f-ir').hidden = !tactil;
      if (!tres) coloca();
      fichaEn(d);
    }
    tres?.despierta();
  }
  function fichaEn(d) {
    const W = hero.clientWidth, H = hero.clientHeight, w = ficha.offsetWidth, h = ficha.offsetHeight;
    const r = (d.r || W * .08) + 18, x = d.sx + r + w > W - 16 ? d.sx - r - w : d.sx + r;
    ficha.style.transform = `translate(${Math.max(16, x)}px,${Math.min(H - 100 - h, Math.max(88, d.sy - h / 2))}px)`;
  }
  function coloca() {                                 // puntos sobre la imagen recortada con object-fit: cover
    const W = hero.clientWidth, H = hero.clientHeight, k = Math.max(W / 16, H / 9), w = 16 * k, h = 9 * k;
    for (const d of puntos) { d.sx = d.x * w - (w - W) / 2; d.sy = d.y * h - (h - H) / 2; d.b.style.left = d.sx + 'px'; d.b.style.top = d.sy + 'px'; }
  }

  /* ---------- recorrido ---------- */
  async function ir(id) {
    if (id === sala) return;
    const t = ++turno;
    muestra(null); mueveSala(id); hero.classList.add('is-andando');
    puntos.forEach((d) => { d.b.hidden = true; });
    if (id !== 'girls') piel(false);
    await (tres ? tres.camina(id) : foto(id));
    if (t !== turno) return;
    if (!tres) piel(id === 'girls');
    rotulo(); hero.classList.remove('is-andando'); recuerda(id);
  }
  const portada = hero.querySelector('.vt-foto'), relevo = new Image(1920, 1080);   // segunda capa, para fundir una imagen con otra
  relevo.className = 'vt-foto'; relevo.alt = '';
  portada.after(relevo);
  const fotos = [portada, relevo];
  async function foto(id) {
    const sale = fotos.find((f) => f.classList.contains('es-visible')), entra = fotos.find((f) => f !== sale);
    if (sale.src === `${R}${id}.webp`) return;
    entra.src = `${R}${id}.webp`;
    await entra.decode().catch(() => {});
    if (id !== sala) return;
    entra.classList.toggle('vt-foto--home', id === 'home');
    entra.classList.add('es-visible'); sale.classList.remove('es-visible');
  }

  /* ---------- arranque ---------- */
  function nivel() {
    const pide = q.get('modo');
    if (pide) return pide === 'imagen' ? null : pide;
    const c = navigator.connection;
    if (c?.saveData || /2g/.test(c?.effectiveType || '')) return null;
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|basic render/i.test(gpu) || (navigator.deviceMemory || 8) <= 2) return null;
    if (tactil || innerWidth < 900) return 'medio';
    return /intel|uhd|iris/i.test(gpu) ? 'medio' : 'alto';
  }
  const aFoto = () => {
    tres = null; muestra(null);
    hero.classList.remove('is-lista', 'is-andando', 'is-sobre', 'is-arrastra'); hero.classList.add('is-sin3d');
    coloca(); rotulo(); piel(sala === 'girls'); foto(sala);
  };

  let dat;
  try { dat = await fetch(E + 'escena.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); } catch (e) { console.warn('Sin datos de la vitrina:', e); aFoto(); return; }
  puntos = dat.productos.map((d) => {                 // un botón por producto: teclado, lector de pantalla y modo imagen
    const p = byHandle(d.handle), b = document.createElement('button');
    b.type = 'button'; b.hidden = d.sid !== sala;
    b.setAttribute('aria-label', `${p.name}, ${money(p.variants[0].price)}`);
    b.onfocus = b.onmouseenter = () => muestra(d);
    b.onmouseleave = b.onblur = () => { if (!tactil) muestra(null); };
    b.onclick = () => (tactil ? muestra(d) : (location.href = url(p)));
    $('puntos').append(b);
    return Object.assign(d, { b, p, sx: 0, sy: 0 });
  });
  coloca();
  addEventListener('resize', () => { if (!tres) coloca(); });
  const pide = q.get('vitrina');
  if (Object.hasOwn(SALAS, pide || '')) ir(pide);

  const n = nivel();
  if (!n) return aFoto();
  // primero la página, después el 3D
  if (document.readyState !== 'complete') await new Promise((ok) => addEventListener('load', ok, { once: true }));
  await new Promise((ok) => (window.requestIdleCallback || setTimeout)(ok, { timeout: 1500 }));
  hero.classList.add('is-cargando');
  try {
    const { monta } = await import('./escena.js');
    tres = await monta({
      canvas: $('lienzo'), dat, puntos, nivel: n, calma, tactil, E, P, raiz: hero,
      sala: () => sala, activo: () => activo, muestra, fichaEn, ir, dia: piel, rinde: aFoto,
      abre: (d) => { location.href = url(d.p); },
      cruza: (id) => { mueveSala(id); rotulo(); recuerda(id); },
      senala: (id) => botones.forEach((b) => b.classList.toggle('es-cerca', b.dataset.ir === id)),
      avance: (p) => $('carga').style.setProperty('--p', p),
    });
    if (sala !== 'home') tres.salta(sala);
    hero.classList.add('is-lista');
  } catch (e) { console.warn('Sin 3D, se usan las imágenes:', e); aFoto(); }
  hero.classList.remove('is-cargando');
}
