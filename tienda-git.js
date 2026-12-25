/* Guarda en el repositorio: un solo commit por cada cambio, siempre sobre la última versión. */
'use strict';
const JSON_RUTA = 'data/obras.json';

function crearGit(llamar, repo) {
  const api = (ruta, metodo = 'GET', cuerpo) => llamar(`/repos/${repo}${ruta}`, metodo, cuerpo);
  async function ultimo() {
    const ref = await api('/git/ref/heads/main');
    const commit = await api('/git/commits/' + ref.object.sha);
    return { sha: ref.object.sha, arbol: commit.tree.sha };
  }
  async function leer(sha) {
    const f = await api(`/contents/${JSON_RUTA}?ref=${sha}`);
    const bytes = Uint8Array.from(atob(f.content.replace(/\s/g, '')), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  return {
    async cargar() { const u = await ultimo(); return { datos: await leer(u.sha), sha: u.sha }; },
    /* cambiar(datos) modifica el JSON y devuelve las rutas a borrar. archivos: [{ruta, base64}] */
    async guardar(mensaje, cambiar, archivos = []) {
      const blobs = [];
      for (const a of archivos) {
        const b = await api('/git/blobs', 'POST', { content: a.base64, encoding: 'base64' });
        blobs.push({ path: a.ruta, mode: '100644', type: 'blob', sha: b.sha });
      }
      for (let intento = 1; ; intento++) {
        const u = await ultimo();
        const datos = await leer(u.sha);
        const borrar = cambiar(datos) || [];
        const arbol = await api('/git/trees', 'POST', {
          base_tree: u.arbol,
          tree: [...blobs,
            ...borrar.map(path => ({ path, mode: '100644', type: 'blob', sha: null })),
            { path: JSON_RUTA, mode: '100644', type: 'blob', content: JSON.stringify(datos, null, 1) + '\n' }]
        });
        const commit = await api('/git/commits', 'POST', { message: mensaje, tree: arbol.sha, parents: [u.sha] });
        try {
          await api('/git/refs/heads/main', 'PATCH', { sha: commit.sha });
          return { datos, sha: commit.sha };
        } catch (e) {
          if (intento >= 3 || e.status !== 422) throw e;
        }
      }
    }
  };
}
if (typeof module !== 'undefined') module.exports = { crearGit };
