const fs = require('node:fs');
const path = require('node:path');

const PORTAL = 'https://www.sernac.cl/portal/619/w3-article-22031.html';
const ORIENTACION = 'https://www.conaset.cl/area-vehiculos/alertas-de-seguridad-recalls/index.html';
const LIMITACION = 'Catálogo local parcial, no consulta en tiempo real ni certifica que un vehículo esté libre de defectos. El año registrado puede diferir del periodo de venta o fabricación informado. Verifique versión, VIN/chasis y estado de reparación en la publicación o con la marca.';
const clave = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const anioValido = (v) => /^\d{4}$/.test(String(v ?? '')) && Number(v) >= 1886 && Number(v) <= 2100;

function validarCatalogo(c) {
  if (!c || !/^\d{4}-\d{2}-\d{2}$/.test(c.revision) || !Array.isArray(c.campanas) || !c.campanas.length) throw Error('Catálogo inválido');
  const ids = new Set();
  for (const x of c.campanas) {
    if (!x.id || ids.has(x.id) || !clave(x.marca) || !clave(x.modeloBase) || !Array.isArray(x.modelos) || !x.modelos.length ||
      !x.modelos.every(m => clave(m)) || !anioValido(x.desde) || !anioValido(x.hasta) || x.desde > x.hasta ||
      !/^\d{4}-\d{2}-\d{2}$/.test(x.fecha) || !x.alcance || !x.defecto ||
      !/^https:\/\/(www\.)?sernac\.cl\/portal\/\d+\/w3-article-\d+\.html$/.test(x.url)) throw Error('Registro de campaña inválido');
    ids.add(x.id);
  }
  return c;
}

function consultarCampanas(vehiculo, cargar = () => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/campanasChile.json'), 'utf8'))) {
  const base = { fuente: 'SERNAC — Chile', portal: PORTAL, orientacion: ORIENTACION, limitacion: LIMITACION, revision: null, total_catalogo: 0, campanas: [] };
  try {
    const catalogo = validarCatalogo(cargar());
    const marca = clave(vehiculo?.marca);
    const modelo = clave(vehiculo?.modelo);
    const anio = anioValido(vehiculo?.anio) ? Number(vehiculo.anio) : null;
    const info = { ...base, revision: catalogo.revision, total_catalogo: catalogo.campanas.length };
    if (!marca || !modelo || !anio) return { ...info, estado: 'datos_insuficientes' };
    const campanas = catalogo.campanas.filter(x => {
      // Igualdad normalizada; no búsqueda por substring ni equivalencias entre marcas/modelos.
      const modelos = [x.modeloBase, ...x.modelos].map(clave);
      // Se admite el modelo base, pero se exige comprobar la variante original.
      return clave(x.marca) === marca && modelos.includes(modelo) && anio >= x.desde && anio <= x.hasta;
    }).map(x => ({
      id: x.id, marca: x.marca, modelo: x.modelos[0], fecha: x.fecha,
      desde: x.desde, hasta: x.hasta, alcance: x.alcance, defecto: x.defecto, url: x.url,
      estado: 'posible_coincidencia', vin_verificado: false
    })).sort((a, b) => b.fecha.localeCompare(a.fecha));
    return { ...info, estado: campanas.length ? 'coincidencias_posibles' : 'sin_coincidencias', campanas };
  } catch {
    return { ...base, estado: 'no_disponible' };
  }
}

module.exports = { consultarCampanas, validarCatalogo };
