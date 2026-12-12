const express = require('express');
const db = require('../db');

const LIMITES = { nombre: 80, rut: 12, telefono: 30, email: 120, direccion: 150, comuna: 80 };
const MAX_LOGO = 500 * 1024;

// Acepta solo PNG o JPG reales (revisa los primeros bytes, no solo el nombre)
function logoValido(logo) {
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(logo);
  if (!m) return false;
  const b = Buffer.from(m[2], 'base64');
  const firma = m[1] === 'png' ? '89504e47' : 'ffd8ff';
  return b.length <= MAX_LOGO && b.toString('hex', 0, firma.length / 2) === firma;
}

module.exports = (soloAdmin, normalizarRut) => {
  const router = express.Router();

  // Lectura para todo el personal del taller (se usa al imprimir cotizaciones)
  router.get('/', async (req, res) => {
    try {
      const r = await db.query('SELECT * FROM taller_config WHERE id_taller = $1', [req.idTaller]);
      res.json(r.rows[0] || {});
    } catch (error) {
      console.error('Error leyendo datos del taller:', error);
      res.status(500).json({ error: 'No se pudieron cargar los datos del taller' });
    }
  });

  router.put('/', soloAdmin, async (req, res) => {
    try {
      const d = {};
      for (const [campo, max] of Object.entries(LIMITES)) {
        d[campo] = String(req.body[campo] ?? '').trim();
        if (d[campo].length > max) {
          return res.status(400).json({ error: `El campo ${campo} admite hasta ${max} caracteres` });
        }
      }
      if (!d.nombre) return res.status(400).json({ error: 'Ingresa el nombre del taller' });
      if (d.rut) {
        d.rut = normalizarRut(d.rut);
        if (!d.rut) return res.status(400).json({ error: 'El RUT del taller no es válido' });
      }
      const logo = req.body.logo || null;
      if (logo && !logoValido(logo)) {
        return res.status(400).json({ error: 'El logo debe ser PNG o JPG de hasta 500 KB' });
      }

      const r = await db.query(
        `INSERT INTO taller_config (id_taller, nombre, rut, telefono, email, direccion, comuna, logo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id_taller) DO UPDATE SET
           nombre = $2, rut = $3, telefono = $4, email = $5, direccion = $6, comuna = $7, logo = $8
         RETURNING *`,
        [req.idTaller, d.nombre, d.rut || null, d.telefono || null, d.email || null,
          d.direccion || null, d.comuna || null, logo]
      );
      res.json(r.rows[0]);
    } catch (error) {
      console.error('Error guardando datos del taller:', error);
      res.status(500).json({ error: 'No se pudieron guardar los datos del taller' });
    }
  });

  return router;
};
