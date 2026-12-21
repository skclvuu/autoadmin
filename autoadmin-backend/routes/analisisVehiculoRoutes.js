const express = require('express');

const { createHash } = require('node:crypto');

const db = require('../db');

const {
  limiteIA
} = require('../middlewares/seguridad');

const {
  rolPermitido,
  limpiarPatenteInterna,
  crearDatosIA,
  crearPrompt,
  extraerDatosTecnicos
} = require('../services/analisisVehiculo');

const router = express.Router();

let clienteGemini;

// ==========================================
// CONEXIÓN CON GEMINI
// ==========================================

async function generarAnalisis(datos) {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }

  const modelo =
    process.env.GEMINI_MODEL ||
    'gemini-2.5-flash';

  const controlador = new AbortController();
  let timer;

  try {
    if (!clienteGemini) {
      const { GoogleGenAI } =
        await import('@google/genai');

      clienteGemini = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY
      });
    }

    const respuesta = await Promise.race([
      clienteGemini.models.generateContent({
        model: modelo,

        contents: crearPrompt(datos),

        config: {
          temperature: 0.2,
          abortSignal: controlador.signal
        }
      }),

      new Promise((_, reject) => {
        timer = setTimeout(
          () => {
            controlador.abort();
            reject(new Error('Tiempo agotado'));
          },
          15000
        );
      })
    ]);

    const analisis = String(respuesta.text || '')
      .replace(/\*\*/g, '')
      .trim();

    // Validar el formato de la respuesta.

    const formatoValido =
      /^posible falla futura\s*:[\s\S]+?se recomienda\s*:[\s\S]+$/i
        .test(analisis);

    if (!formatoValido) {
      console.warn('[IA vehículo] Gemini devolvió un formato inesperado.');
      return null;
    }

    return {
      analisis: analisis.slice(0, 5000),
      modelo
    };

  } catch (error) {
    const estado = Number(error?.status || error?.code);
    console.warn('[IA vehículo] Gemini no disponible.', Number.isInteger(estado) && estado>=400 && estado<=599 ? 'HTTP '+estado : 'Error de conexión, tiempo o respuesta');

    return null;

  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// ANÁLISIS VEHICULAR CON CACHÉ PERSISTENTE
// ==========================================

router.post(
  '/ia/analizar-vehiculo',

  // ========================================
  // VALIDAR AUTENTICACIÓN Y PERMISOS
  // ========================================

  (req, res, next) => {
    res.set('Cache-Control', 'no-store');

    if (!req.usuario) {
      return res.status(401).json({
        error: 'Se requiere iniciar sesión.'
      });
    }

    if (!rolPermitido(req.usuario.rol)) {
      return res.status(403).json({
        error:
          'No tienes permiso para realizar el análisis.'
      });
    }

    next();
  },

  limiteIA,

  async (req, res) => {
    let conexion;
    let transaccion = false;

    try {
      // ====================================
      // IDENTIFICAR TALLER Y VEHÍCULO
      // ====================================

      const idTaller = req.usuario.id_taller;

      if (!idTaller) {
        return res.status(401).json({
          error: 'Token sin taller asociado.'
        });
      }

      const patente = limpiarPatenteInterna(
        req.body?.patente
      );

      if (!patente) {
        return res.status(400).json({
          error: 'Patente inválida.'
        });
      }

      // Comprobar que está instalado el servicio
      // actualizado de minimización de datos.

      if (
        typeof extraerDatosTecnicos !== 'function'
      ) {
        return res.status(503).json({
          error:
            'Actualiza el servicio de minimización de datos antes de utilizar Gemini.'
        });
      }

      // ====================================
      // INICIAR TRANSACCIÓN
      // ====================================

      conexion = await db.connect();

      await conexion.query('BEGIN');

      transaccion = true;

      await conexion.query(
        "SET LOCAL lock_timeout = '25s'"
      );

      // ====================================
      // BUSCAR VEHÍCULO
      // ====================================

      const ficha = await conexion.query(
        `
        SELECT
          v.id_vehiculo,
          v.patente,
          v.marca,
          v.modelo,
          v.anio,

          c.nombre_razon_social
            AS nombre_cliente,

          c.rut,
          c.telefono,
          c.email

        FROM vehiculo v

        LEFT JOIN cliente c
          ON c.id_cliente = v.id_cliente
          AND c.id_taller = v.id_taller

        WHERE
          UPPER(
            REPLACE(
              REPLACE(
                TRIM(v.patente),
                '-',
                ''
              ),
              ' ',
              ''
            )
          ) = $1

          AND v.id_taller = $2

        LIMIT 1
        `,
        [patente, idTaller]
      );

      if (!ficha.rows.length) {
        await conexion.query('ROLLBACK');

        transaccion = false;

        return res.status(404).json({
          error: 'Vehículo no encontrado.'
        });
      }

      const vehiculo = ficha.rows[0];

      const clave = [
        String(idTaller),
        String(vehiculo.id_vehiculo)
      ];

      // ====================================
      // EVITAR ANÁLISIS SIMULTÁNEOS
      // ====================================

      await conexion.query(
        `
        SELECT pg_advisory_xact_lock(
          hashtext($1),
          hashtext($2)
        )
        `,
        clave
      );

      // ====================================
      // RECUPERAR HISTORIAL DE ÓRDENES
      // ====================================

      const historial = await conexion.query(
        `
        WITH historial AS (

          SELECT
            id_ot,
            fecha_ingreso,
            diagnostico AS descripcion_falla,
            estado

          FROM orden_trabajo

          WHERE id_vehiculo = $1
            AND id_taller = $2

        ),

        recientes AS (

          SELECT *
          FROM historial

          ORDER BY
            fecha_ingreso DESC NULLS LAST,
            id_ot DESC

          LIMIT 20

        )

        SELECT

          (
            SELECT md5(
              COALESCE(
                string_agg(
                  id_ot::text,
                  ','
                  ORDER BY id_ot
                ),
                ''
              )
            )
            FROM historial
          ) AS firma_ids,

          COALESCE(
            (
              SELECT jsonb_agg(
                to_jsonb(r)

                ORDER BY
                  r.fecha_ingreso DESC NULLS LAST,
                  r.id_ot DESC
              )
              FROM recientes r
            ),
            '[]'::jsonb
          ) AS ordenes
        `,
        [
          vehiculo.id_vehiculo,
          idTaller
        ]
      );

      // ====================================
      // PREPARAR DATOS PARA GEMINI
      // ====================================

      const fila = historial.rows[0];

      const datos = crearDatosIA(
        vehiculo,
        fila.ordenes
      );

      // ====================================
      // GENERAR HUELLA DEL HISTORIAL
      // ====================================

      const huella = createHash('sha256')
        .update(
          JSON.stringify({
            version: 1,
            firma_ids: fila.firma_ids,
            datos
          })
        )
        .digest('hex');

      // ====================================
      // BUSCAR ANÁLISIS ALMACENADO
      // ====================================

      const guardado = await conexion.query(
        `
        SELECT resultado

        FROM public.cache_analisis_vehiculo

        WHERE id_taller = $1
          AND id_vehiculo = $2
          AND huella = $3
        `,
        [
          ...clave,
          huella
        ]
      );

      // ====================================
      // REUTILIZAR RESPUESTA SIN USAR GEMINI
      // ====================================

      if (guardado.rows.length) {
        await conexion.query('COMMIT');

        transaccion = false;

        console.info(
          '[IA vehículo] Caché reutilizada; Gemini no invocado.'
        );

        return res.json({
          ...guardado.rows[0].resultado,
          desde_cache: true
        });
      }

      // ====================================
      // GENERAR UN NUEVO ANÁLISIS
      // ====================================

      let resultado;

      const fecha_analisis =
        new Date().toISOString();

      const tieneAntecedentes =
        datos.ordenes.some(
          o => o.descripcion.trim()
        );

      // No consumir tokens cuando no existan
      // antecedentes técnicos reconocibles.

      if (!tieneAntecedentes) {
        resultado = {
          estado: 'sin_historial',

          modelo: null,

          ordenes_analizadas: 0,

          fecha_analisis,

          analisis:
            'Posible falla futura: No hay antecedentes técnicos suficientes o reconocibles para inferir una falla.\n' +
            'Se recomienda: Registrar los diagnósticos y solicitar una inspección técnica.'
        };

      } else {
        console.info(
          '[IA vehículo] Historial nuevo; consultando Gemini.'
        );

        const nuevo = await generarAnalisis(
          datos
        );

        // No almacenar respuestas fallidas.

        if (!nuevo) {
          await conexion.query('ROLLBACK');

          transaccion = false;

          return res.json({
            estado: 'no_disponible',

            modelo: null,

            ordenes_analizadas: 0,

            fecha_analisis,

            analisis:
              'Posible falla futura: No fue posible generar un análisis válido.\n' +
              'Se recomienda: Revisar las órdenes y volver a intentar más tarde.',

            desde_cache: false
          });
        }

        resultado = {
          estado: 'gemini',

          ...nuevo,

          ordenes_analizadas:
            datos.ordenes.length,

          fecha_analisis
        };
      }

      // ====================================
      // GUARDAR O ACTUALIZAR EL ANÁLISIS
      // ====================================

      await conexion.query(
        `
        INSERT INTO public.cache_analisis_vehiculo (
          id_taller,
          id_vehiculo,
          huella,
          resultado
        )

        VALUES (
          $1,
          $2,
          $3,
          $4::jsonb
        )

        ON CONFLICT (
          id_taller,
          id_vehiculo
        )

        DO UPDATE SET
          huella = EXCLUDED.huella,
          resultado = EXCLUDED.resultado
        `,
        [
          ...clave,
          huella,
          JSON.stringify(resultado)
        ]
      );

      await conexion.query('COMMIT');

      transaccion = false;

      // ====================================
      // DEVOLVER RESULTADO AL FRONTEND
      // ====================================

      return res.json({
        ...resultado,
        desde_cache: false
      });

    } catch {
      if (conexion && transaccion) {
        try {
          await conexion.query('ROLLBACK');
        } catch {}
      }

      console.warn(
        '[IA vehículo] Error al consultar o guardar el análisis.'
      );

      return res.status(500).json({
        error:
          'No fue posible recuperar o guardar el análisis. Revisa la conexión y la tabla de caché.'
      });

    } finally {
      if (conexion) {
        conexion.release();
      }
    }
  }
);

module.exports = router;