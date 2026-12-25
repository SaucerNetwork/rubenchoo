'use strict';
const REPO = 'SaucerNetwork/rubenchoo';
const COLORES = ['#019ffd', '#02a544', '#fe8106', '#702cc0', '#ee1f56', '#fec001', '#009bc2', '#eceef4', '#1d2130'];
const $ = id => document.getElementById(id);
const crear = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
let git, datos, sha, cola = [], llave = '', ocupado = false;

async function llamar(ruta, metodo, cuerpo) {
  const r = await fetch('https://api.github.com' + ruta, {
    method: metodo, cache: 'no-store',
    headers: { Authorization: 'Bearer ' + llave, Accept: 'application/vnd.github+json' },
    body: cuerpo && JSON.stringify(cuerpo)
  });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).message || r.statusText), { status: r.status });
  return r.json();
}

let reloj;
function aviso(texto, error) {
  clearTimeout(reloj);
  const e = $('estado');
  e.textContent = texto; e.hidden = !texto; e.classList.toggle('error', !!error);
  if (texto && !error) reloj = setTimeout(() => { e.hidden = true; }, 7000);
}
const explicar = e => e.status === 401 ? 'La llave no es válida o caducó. Pulsa Salir y crea otra.'
  : e.status === 403 || e.status === 404 ? 'La llave no tiene permiso para guardar en el portafolio. Revisa que tenga Contents: Read and write sobre el repositorio rubenchoo.'
  : 'No se pudo guardar: ' + e.message;

async function guardar(mensaje, cambiar, archivos, listo) {
  if (ocupado) return false;
  ocupado = true; document.body.style.cursor = 'wait';
  $('publicar').disabled = true;
  aviso('Guardando…');
  try {
    ({ datos, sha } = await git.guardar(mensaje, cambiar, archivos));
    aviso(listo || 'Guardado. La web pública se actualiza en 1 o 2 minutos.');
    pintar();
    return true;
  } catch (e) { aviso(explicar(e), true); return false; }
  finally { ocupado = false; document.body.style.cursor = ''; $('publicar').disabled = false; }
}

/* ---------- Entrar ---------- */
async function entrar(t, recordar) {
  llave = t;
  git = crearGit(llamar, REPO);
  aviso('Entrando…');
  try { ({ datos, sha } = await git.cargar()); }
  catch (e) { aviso(explicar(e), true); return; }
  (recordar ? localStorage : sessionStorage).setItem('llave', t);
  aviso('');
  $('entrar').hidden = true; $('panel').hidden = false; $('salir').hidden = false;
  llenarPerfil(); pintar();
}
$('formEntrar').onsubmit = e => { e.preventDefault(); entrar($('llave').value.trim(), $('recordar').checked); $('llave').value = ''; };
$('salir').onclick = () => { localStorage.removeItem('llave'); sessionStorage.removeItem('llave'); location.reload(); };

$('pestanas').onclick = e => {
  const v = e.target.dataset.v;
  if (!v) return;
  for (const b of $('pestanas').children) b.setAttribute('aria-current', b.dataset.v === v);
  for (const n of ['subir', 'trabajos', 'perfil']) $('v-' + n).hidden = n !== v;
};

/* ---------- Imágenes ---------- */
const aBase64 = blob => new Promise((ok, mal) => {
  const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = mal; r.readAsDataURL(blob);
});
const cargarImagen = url => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
async function reducir(img, max) {
  const w = img.naturalWidth || 1000, h = img.naturalHeight || 1000, k = Math.min(1, max / Math.max(w, h));
  const c = crear('canvas', { width: Math.round(w * k), height: Math.round(h * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', .9));
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png' };
}
/* GIF y SVG se suben tal cual (para no perder animación ni nitidez); el resto se optimiza */
async function preparar(archivo, id, carpeta = 'img') {
  const url = URL.createObjectURL(archivo);
  const img = await cargarImagen(url);
  const original = { 'image/gif': 'gif', 'image/svg+xml': 'svg' }[archivo.type];
  if (original) {
    const ruta = `${carpeta}/obras/${id}.${original}`;
    return { img: ruta, min: ruta, archivos: [{ ruta, base64: await aBase64(archivo) }] };
  }
  const grande = await reducir(img, 2400), chica = await reducir(img, 640);
  const rg = `${carpeta}/obras/${id}.${grande.ext}`, rc = `${carpeta}/min/${id}.${chica.ext}`;
  return { img: rg, min: rc, archivos: [{ ruta: rg, base64: await aBase64(grande.blob) }, { ruta: rc, base64: await aBase64(chica.blob) }] };
}
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- Formulario de un trabajo (subir y editar) ---------- */
function campos(o, alCambiar = () => {}) {
  const entrada = (texto, control, clave) => {
    control.value = o[clave] || '';
    control.oninput = () => { o[clave] = control.value; alCambiar(); };
    return crear('label', {}, texto, control);
  };
  const sel = crear('select', {}, ...datos.categorias.map(c => crear('option', { value: c.id, textContent: c.nombre })));
  const colores = crear('div', { className: 'colores' }, ...COLORES.map(c => {
    const b = crear('button', { type: 'button', title: c });
    b.setAttribute('aria-label', 'Color de fondo ' + c);
    b.setAttribute('aria-pressed', c === o.color);
    b.style.setProperty('--c', c);
    b.onclick = () => { o.color = c; [...colores.children].forEach(x => x.setAttribute('aria-pressed', x === b)); alCambiar(); };
    return b;
  }));
  const marca = (texto, clave) => {
    const c = crear('input', { type: 'checkbox', checked: !!o[clave] });
    c.onchange = () => { o[clave] = c.checked; alCambiar(); };
    return crear('label', { className: 'linea' }, c, texto);
  };
  return [entrada('Título', crear('input', { required: true }), 'titulo'), entrada('Categoría', sel, 'categoria'),
    entrada('Descripción (opcional)', crear('textarea', { rows: 2 }), 'desc'),
    crear('label', {}, 'Color de fondo'), colores,
    marca('La imagen llena todo el cuadro (se recorta en la cuadrícula)', 'llenar'),
    marca('Es pixel art (bordes nítidos)', 'pixel'), marca('Cuadro ancho, ocupa dos columnas (para banners)', 'ancho')];
}
function vista(o, src) {
  const b = crear('div', { className: 'obra' }, crear('img', { src, alt: '' }));
  const actualizar = () => {
    b.style.setProperty('--c', o.color);
    b.classList.toggle('llenar', !!o.llenar);
    b.firstChild.classList.toggle('pixel', !!o.pixel);
  };
  actualizar();
  return { b, actualizar };
}

/* ---------- Subir ---------- */
function agregar(archivos) {
  for (const f of archivos) {
    if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(f.type)) { aviso(`«${f.name}» no es una imagen compatible. Expórtalo como PNG.`, true); continue; }
    if (f.size > 25e6) { aviso(`«${f.name}» pesa más de 25 MB. Redúcelo antes de subirlo.`, true); continue; }
    cola.push({ archivo: f, url: URL.createObjectURL(f), o: {
      id: nuevoId(), titulo: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
      categoria: datos.categorias[0].id, desc: '', color: COLORES[cola.length % 6], llenar: false, pixel: false, ancho: false } });
  }
  pintarCola();
}
function pintarCola() {
  $('cola').replaceChildren(...cola.map(item => {
    const v = vista(item.o, item.url);
    const quitar = crear('button', { type: 'button', className: 'secundario', textContent: 'Quitar' });
    quitar.onclick = () => { cola = cola.filter(x => x !== item); pintarCola(); };
    return crear('div', { className: 'ficha' }, v.b, crear('div', {}, ...campos(item.o, v.actualizar), quitar));
  }));
  $('publicar').hidden = !cola.length;
  $('publicar').textContent = cola.length === 1 ? 'Publicar 1 trabajo' : `Publicar ${cola.length} trabajos`;
}
$('archivos').onchange = e => { agregar(e.target.files); e.target.value = ''; };
const zona = $('zona');
zona.ondragover = e => { e.preventDefault(); zona.classList.add('encima'); };
zona.ondragleave = () => zona.classList.remove('encima');
zona.ondrop = e => { e.preventDefault(); zona.classList.remove('encima'); agregar(e.dataTransfer.files); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => e.preventDefault());
addEventListener('beforeunload', e => { if (cola.length || ocupado) e.preventDefault(); });

$('publicar').onclick = async () => {
  if (cola.some(x => !x.o.titulo.trim())) return aviso('Ponle título a todos los trabajos.', true);
  const nuevos = [], archivos = [], enviados = [...cola];
  $('publicar').disabled = true;
  aviso('Preparando imágenes…');
  try {
    for (const { archivo, o } of enviados) {
      const p = await preparar(archivo, o.id);
      nuevos.push({ ...o, img: p.img, min: p.min });
      archivos.push(...p.archivos);
    }
  } catch { $('publicar').disabled = false; return aviso('Una de las imágenes está dañada y no se pudo leer.', true); }
  const ok = await guardar(`Publicar ${nuevos.length} trabajo(s)`, d => { d.obras.unshift(...nuevos); }, archivos,
    'Publicado. Aparecerá en la web en 1 o 2 minutos.');
  if (ok) { cola = cola.filter(x => !enviados.includes(x)); pintarCola(); }
};

/* ---------- Mis trabajos ---------- */
const crudo = ruta => `https://raw.githubusercontent.com/${REPO}/${sha}/${ruta}`;
function mover(id, paso) {
  return guardar('Reordenar trabajos', d => {
    const i = d.obras.findIndex(o => o.id === id);
    if (i < 0) return;
    let j = i + paso;
    while (d.obras[j] && d.obras[j].categoria !== d.obras[i].categoria) j += paso;
    if (d.obras[j]) [d.obras[i], d.obras[j]] = [d.obras[j], d.obras[i]];
  });
}
function pintar() {
  const orden = datos.categorias.flatMap(c => datos.obras.filter(o => o.categoria === c.id));
  $('lista').replaceChildren(...(orden.length ? orden.map(o => {
    const boton = (texto, fn, titulo) => { const b = crear('button', { type: 'button', textContent: texto, title: titulo || texto }); b.onclick = () => fn(b); return b; };
    const borrar = boton('Borrar', b => {
      if (!b.classList.contains('peligro')) {
        b.classList.add('peligro'); b.textContent = '¿Seguro? Borrar';
        setTimeout(() => { b.classList.remove('peligro'); b.textContent = 'Borrar'; }, 4000);
        return;
      }
      guardar('Borrar: ' + o.titulo, d => {
        d.obras = d.obras.filter(x => x.id !== o.id);
        return [...new Set([o.img, o.min])];
      });
    });
    return crear('div', { className: 'item' }, vista(o, crudo(o.min)).b,
      crear('p', { textContent: o.titulo }),
      crear('small', { textContent: datos.categorias.find(c => c.id === o.categoria).nombre }),
      crear('div', { className: 'fila' }, boton('←', () => mover(o.id, -1), 'Mover antes'), boton('→', () => mover(o.id, 1), 'Mover después'),
        boton('Editar', () => editar(o)), borrar));
  }) : [crear('p', { textContent: 'Todavía no hay trabajos. Súbelos en la pestaña Subir.' })]));

  $('categorias').replaceChildren(...datos.categorias.map((c, i) => {
    const n = datos.obras.filter(o => o.categoria === c.id).length;
    const nombre = crear('input', { value: c.nombre });
    nombre.setAttribute('aria-label', 'Nombre de la categoría');
    nombre.onchange = () => nombre.value.trim() && guardar('Renombrar categoría', d => { d.categorias.find(x => x.id === c.id).nombre = nombre.value.trim(); });
    const quitar = crear('button', { type: 'button', className: 'secundario', textContent: n ? `${n} trabajos` : 'Quitar', disabled: !!n || datos.categorias.length === 1 });
    quitar.onclick = () => guardar('Quitar categoría', d => { if (!d.obras.some(o => o.categoria === c.id)) d.categorias = d.categorias.filter(x => x.id !== c.id); });
    const subir = crear('button', { type: 'button', className: 'secundario', textContent: '↑', title: 'Subir categoría', disabled: !i });
    subir.onclick = () => guardar('Reordenar categorías', d => {
      const k = d.categorias.findIndex(x => x.id === c.id);
      if (k > 0) [d.categorias[k - 1], d.categorias[k]] = [d.categorias[k], d.categorias[k - 1]];
    });
    return crear('div', { className: 'fila' }, crear('div', {}, nombre), subir, quitar);
  }));
}
$('formCategoria').onsubmit = async e => {
  e.preventDefault();
  const nombre = $('nuevaCategoria').value.trim(), id = 'c' + nuevoId();
  if (nombre && await guardar('Añadir categoría', d => { d.categorias.push({ id, nombre }); })) $('nuevaCategoria').value = '';
};

let enEdicion;
function editar(o) {
  enEdicion = { ...o };
  $('camposEditor').replaceChildren(...campos(enEdicion));
  $('editor').showModal();
}
$('cancelarEditor').onclick = () => $('editor').close();
$('formEditor').onsubmit = async e => {
  e.preventDefault();
  const c = enEdicion;
  $('editor').close();
  await guardar('Editar: ' + c.titulo, d => {
    const i = d.obras.findIndex(o => o.id === c.id);
    if (i >= 0) d.obras[i] = c;
  });
};

/* ---------- Perfil ---------- */
const REDES = ['whatsapp', 'discord', 'instagram', 'tiktok', 'youtube', 'twitch', 'email'];
function llenarPerfil() {
  const f = $('formPerfil').elements, p = datos.perfil;
  for (const k of ['nombre', 'oficio', 'sobre']) f[k].value = p[k] || '';
  f.color.value = p.color || '#009bc2';
  f.quitarLogo.checked = false;
  for (const k of REDES) f[k].value = (p.enlaces || {})[k] || '';
}
$('formPerfil').onsubmit = async e => {
  e.preventDefault();
  const f = e.target.elements;
  const nuevo = { nombre: f.nombre.value.trim(), oficio: f.oficio.value.trim(), sobre: f.sobre.value.trim(), color: f.color.value,
    enlaces: Object.fromEntries(REDES.map(k => [k, f[k].value.trim()])) };
  const archivos = [];
  if (f.quitarLogo.checked) nuevo.logo = '';
  for (const [campo, max] of [['avatar', 700], ['logo', 700]]) {
    if (!f[campo].files[0]) continue;
    try {
      const img = await cargarImagen(URL.createObjectURL(f[campo].files[0]));
      const r = await reducir(img, max);
      nuevo[campo] = `img/${campo}-${nuevoId()}.${r.ext}`;
      archivos.push({ ruta: nuevo[campo], base64: await aBase64(r.blob) });
    } catch { return aviso('No se pudo leer la imagen.', true); }
  }
  if (await guardar('Actualizar perfil', d => {
    const viejas = ['avatar', 'logo'].filter(k => nuevo[k] !== undefined && d.perfil[k]).map(k => d.perfil[k]);
    d.perfil = { ...d.perfil, ...nuevo };
    return viejas;
  }, archivos)) { f.avatar.value = ''; f.logo.value = ''; f.quitarLogo.checked = false; }
};

const guardada = localStorage.getItem('llave') || sessionStorage.getItem('llave');
if (guardada) entrar(guardada, !!localStorage.getItem('llave'));
