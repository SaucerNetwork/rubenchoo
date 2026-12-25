'use strict';
const $ = id => document.getElementById(id);
const crear = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
const colorSeguro = (c, def = '#1d2130') => /^#[0-9a-f]{6}$/i.test(c) ? c : def;
let datos, vista = 'todo', lista = [], actual = 0;

const ICONOS = {
  whatsapp: 'M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zM8.500 8.500c0 4 3 7 7 7l1-1.800-2.300-1-1 1c-1.400-.600-2.300-1.500-2.900-2.900l1-1-1-2.300z',
  discord: 'M8 6c-2.500 1-4 6-4 11 1.500 1 3 1.500 4 1.500l1-2c2 .700 4 .700 6 0l1 2c1 0 2.500-.500 4-1.500 0-5-1.500-10-4-11l-1.500 1a12 12 0 0 0-5 0zM9.500 12v.500M14.500 12v.500',
  instagram: 'M7.500 3h9A4.500 4.500 0 0 1 21 7.500v9a4.500 4.500 0 0 1-4.500 4.500h-9A4.500 4.500 0 0 1 3 16.500v-9A4.500 4.500 0 0 1 7.500 3zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM17 7v.100',
  tiktok: 'M14 4v11a4 4 0 1 1-4-4M14 4c.500 3 2.500 4.500 5 4.500',
  youtube: 'M3 8c0-1.500 1-2.500 2.500-2.700 4-.400 9-.400 13 0C20 5.500 21 6.500 21 8v8c0 1.500-1 2.500-2.500 2.700-4 .400-9 .400-13 0C4 18.500 3 17.500 3 16zM10 9l5 3-5 3z',
  twitch: 'M5 3h15v11l-4 4h-4l-3 3v-3H4V6zM11 8v4M16 8v4',
  email: 'M3 6h18v12H3zM3 7l9 7 9-7'
};
const NOMBRES = { whatsapp: 'WhatsApp', discord: 'Discord', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', twitch: 'Twitch', email: 'Correo' };
const BASES = { instagram: 'https://instagram.com/', tiktok: 'https://tiktok.com/@', youtube: 'https://youtube.com/@', twitch: 'https://twitch.tv/' };
const contactos = () => Object.keys(NOMBRES).map(k => [k, (datos.perfil.enlaces || {})[k]]).filter(([, v]) => v);
const direccion = (k, v) => k === 'whatsapp' ? 'https://wa.me/' + v.replace(/\D/g, '') : k === 'email' ? 'mailto:' + v
  : k === 'discord' ? '' : /^https:\/\//i.test(v) ? v : BASES[k] + encodeURIComponent(v.replace(/^@/, ''));
function icono(k) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', ICONOS[k]); s.append(p);
  return s;
}
/* Discord no tiene enlace por usuario: se copia */
function contacto(k, v, ...hijos) {
  const url = direccion(k, v);
  const e = url ? crear('a', { href: url, target: '_blank', rel: 'noopener' }, ...hijos) : crear('button', { type: 'button' }, ...hijos);
  if (!url) e.onclick = () => navigator.clipboard.writeText(v).then(() => { e.title = 'Usuario copiado'; if (e.firstChild.nodeType === 3) e.textContent = 'Usuario de Discord copiado'; });
  e.title = NOMBRES[k]; e.setAttribute('aria-label', NOMBRES[k]);
  return e;
}

function obraBoton(o) {
  const b = crear('button', { className: ['obra', o.llenar && 'llenar', o.ancho && 'ancho'].filter(Boolean).join(' '), type: 'button', title: o.titulo },
    crear('img', { src: o.min, alt: o.titulo, loading: 'lazy', className: o.pixel ? 'pixel' : '' }));
  b.style.setProperty('--c', colorSeguro(o.color));
  b.onclick = () => abrir(o.id);
  return b;
}

function pintar() {
  if (vista === 'sobre') {
    $('contenido').replaceChildren(crear('section', { className: 'hoja' },
      crear('h2', { textContent: 'Sobre mí' }), crear('p', { textContent: datos.perfil.sobre || '' })));
  } else if (vista === 'contacto') {
    $('contenido').replaceChildren(crear('section', { className: 'hoja' },
      crear('h2', { textContent: 'Contacto' }), crear('p', { textContent: 'Escríbeme y cuéntame qué necesitas.' }),
      crear('ul', {}, ...contactos().map(([k, v]) => crear('li', {}, contacto(k, v, `${NOMBRES[k]}: ${v}`))))));
  } else {
    lista = datos.obras.filter(o => vista === 'todo' || o.categoria === vista);
    $('contenido').replaceChildren(lista.length ? crear('div', { className: 'rejilla' }, ...lista.map(obraBoton))
      : crear('p', { className: 'vacio', textContent: 'Pronto habrá trabajos aquí.' }));
  }
  const opciones = [['todo', 'Portafolio general'],
    ...datos.categorias.filter(c => datos.obras.some(o => o.categoria === c.id)).map((c, i) => [c.id, c.nombre, i === 0]),
    ...(datos.perfil.sobre ? [['sobre', 'Sobre mí', true]] : []),
    ...(contactos().length ? [['contacto', 'Contacto', !datos.perfil.sobre]] : [])];
  $('menu').replaceChildren(...opciones.map(([id, nombre, aparte]) => {
    const b = crear('button', { type: 'button', textContent: nombre, className: aparte ? 'aparte' : '' });
    b.setAttribute('aria-current', id === vista);
    b.onclick = () => { vista = id; history.replaceState(null, '', id === 'todo' ? location.pathname : '#c=' + id); pintar(); scrollTo({ top: 0 }); };
    return b;
  }));
}

function perfil() {
  const p = datos.perfil;
  document.documentElement.style.setProperty('--marca', colorSeguro(p.color, '#009bc2'));
  $('nombre').textContent = p.nombre;
  if (p.logo) $('marca').replaceChildren(crear('img', { src: p.logo, alt: p.nombre }));
  $('oficio').textContent = p.oficio || '';
  if (p.avatar) {
    $('avatar').src = $('aguaIzq').src = $('aguaDer').src = p.avatar;
    $('avatar').alt = p.nombre; $('avatar').hidden = false;
  }
  $('redes').replaceChildren(...contactos().map(([k, v]) => contacto(k, v, icono(k))));
}

/* Visor */
const visor = $('visor');
function mostrar(i) {
  actual = (i + lista.length) % lista.length;
  const o = lista[actual], img = $('vImg');
  $('vEscena').classList.remove('lupa');
  img.src = o.img; img.alt = o.titulo; img.className = o.pixel ? 'pixel' : '';
  $('vTitulo').textContent = o.titulo;
  $('vDesc').textContent = o.desc || '';
  $('vCuenta').textContent = `${actual + 1} / ${lista.length}`;
  $('vEnlace').textContent = 'Copiar enlace';
  history.replaceState(null, '', '#obra=' + o.id);
}
function abrir(id) {
  if (!visor.open) visor.showModal();
  mostrar(lista.findIndex(o => o.id === id));
}
visor.onclose = () => history.replaceState(null, '', vista === 'todo' ? location.pathname : '#c=' + vista);
$('vCerrar').onclick = () => visor.close();
$('vAnt').onclick = () => mostrar(actual - 1);
$('vSig').onclick = () => mostrar(actual + 1);
$('vImg').onclick = () => $('vEscena').classList.toggle('lupa');
$('vEnlace').onclick = () => navigator.clipboard.writeText(location.href).then(() => { $('vEnlace').textContent = 'Enlace copiado'; });
visor.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') mostrar(actual - 1);
  if (e.key === 'ArrowRight') mostrar(actual + 1);
});
let tx = null;
$('vEscena').addEventListener('touchstart', e => { tx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
$('vEscena').addEventListener('touchend', e => {
  if (tx === null || $('vEscena').classList.contains('lupa')) return;
  const d = e.changedTouches[0].clientX - tx;
  if (Math.abs(d) > 50) mostrar(actual + (d < 0 ? 1 : -1));
});

fetch('data/obras.json', { cache: 'no-cache' }).then(r => r.json()).then(d => {
  datos = d;
  const [k, v] = location.hash.slice(1).split('=');
  if (k === 'c' && (v === 'sobre' || v === 'contacto' || d.categorias.some(c => c.id === v))) vista = v;
  perfil(); pintar();
  if (k === 'obra' && lista.some(o => o.id === v)) abrir(v);
}).catch(() => { $('contenido').textContent = 'No se pudo cargar el portafolio. Recarga la página.'; });
