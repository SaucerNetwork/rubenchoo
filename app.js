'use strict';
const $ = id => document.getElementById(id);
const crear = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
const colorSeguro = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#23263a';
let datos, categoria = 'todo', lista = [], actual = 0;

function obraBoton(o) {
  const b = crear('button', { className: 'obra' + (o.llenar ? ' llenar' : ''), type: 'button' },
    crear('img', { src: o.min, alt: o.titulo, loading: 'lazy', className: o.pixel ? 'pixel' : '' }),
    crear('span', { textContent: o.titulo }));
  b.style.setProperty('--c', colorSeguro(o.color));
  b.onclick = () => abrir(o.id);
  return b;
}

/* Orden en pantalla: en «Todo» va agrupado por categoría, igual que se recorre en el visor */
const visibles = () => (categoria === 'todo' ? datos.categorias : datos.categorias.filter(c => c.id === categoria))
  .map(c => ({ c, obras: datos.obras.filter(o => o.categoria === c.id) })).filter(g => g.obras.length);

function pintar() {
  const grupos = visibles();
  lista = grupos.flatMap(g => g.obras);
  const cat = datos.categorias.find(c => c.id === categoria);
  $('seccion').textContent = cat ? cat.nombre : 'Portafolio';
  $('contenido').replaceChildren(...(grupos.length ? grupos.map(g => crear('section', { className: 'grupo' },
    ...(cat ? [] : [crear('h3', { textContent: g.c.nombre })]),
    crear('div', { className: 'rejilla' }, ...g.obras.map(obraBoton))))
    : [crear('p', { className: 'vacio', textContent: 'Pronto habrá trabajos aquí.' })]));

  const opciones = [{ id: 'todo', nombre: 'Todo', n: datos.obras.length },
    ...datos.categorias.map(c => ({ ...c, n: datos.obras.filter(o => o.categoria === c.id).length })).filter(c => c.n)];
  $('menu').replaceChildren(...opciones.map(c => {
    const b = crear('button', { type: 'button' }, c.nombre, crear('small', { textContent: c.n }));
    b.setAttribute('aria-current', c.id === categoria);
    b.onclick = () => { categoria = c.id; history.replaceState(null, '', c.id === 'todo' ? location.pathname : '#c=' + c.id); pintar(); scrollTo({ top: 0 }); };
    return b;
  }));
}

function perfil() {
  const p = datos.perfil;
  $('nombre').textContent = p.nombre;
  $('oficio').textContent = p.oficio || '';
  $('sobre').textContent = p.sobre || '';
  if (p.avatar) { $('avatar').src = p.avatar; $('avatar').alt = p.nombre; $('avatar').hidden = false; }
  const l = p.enlaces || {}, items = [];
  const enlace = (texto, href) => items.push(crear('a', { textContent: texto, href, target: '_blank', rel: 'noopener' }));
  const red = (texto, v, base) => v && enlace(texto, /^https:\/\//i.test(v) ? v : base + encodeURIComponent(v.replace(/^@/, '')));
  if (l.whatsapp) enlace('WhatsApp', 'https://wa.me/' + l.whatsapp.replace(/\D/g, ''));
  red('Instagram', l.instagram, 'https://instagram.com/');
  red('TikTok', l.tiktok, 'https://tiktok.com/@');
  red('YouTube', l.youtube, 'https://youtube.com/@');
  red('Twitch', l.twitch, 'https://twitch.tv/');
  if (l.email) enlace('Correo', 'mailto:' + l.email);
  if (l.discord) {
    const b = crear('button', { type: 'button', textContent: 'Discord: ' + l.discord });
    b.onclick = () => navigator.clipboard.writeText(l.discord).then(() => { b.textContent = 'Usuario copiado'; });
    items.push(b);
  }
  $('contacto').replaceChildren(...items);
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
  $('vCuenta').textContent = `${actual + 1} de ${lista.length}`;
  $('vEnlace').textContent = 'Copiar enlace';
  [...$('vTira').children].forEach((b, n) => b.setAttribute('aria-current', n === actual));
  $('vTira').children[actual].scrollIntoView({ block: 'nearest', inline: 'center' });
  history.replaceState(null, '', '#obra=' + o.id);
}
function abrir(id) {
  $('vTira').replaceChildren(...lista.map((o, n) => {
    const b = crear('button', { type: 'button', title: o.titulo }, crear('img', { src: o.min, alt: o.titulo, loading: 'lazy' }));
    b.style.setProperty('--c', colorSeguro(o.color));
    b.onclick = () => mostrar(n);
    return b;
  }));
  if (!visor.open) visor.showModal();
  mostrar(lista.findIndex(o => o.id === id));
}
visor.onclose = () => history.replaceState(null, '', categoria === 'todo' ? location.pathname : '#c=' + categoria);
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
  if (k === 'c' && d.categorias.some(c => c.id === v)) categoria = v;
  perfil(); pintar();
  if (k === 'obra' && lista.some(o => o.id === v)) abrir(v);
}).catch(() => { $('contenido').textContent = 'No se pudo cargar el portafolio. Recarga la página.'; });
