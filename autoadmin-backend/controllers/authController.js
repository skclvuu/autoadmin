const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const pool = require('../db');
const { enviarCorreo } = require('../services/correo');

const HASH_FALSO = bcrypt.hashSync('contrasena-inexistente', 10);

const login = async (req, res) => {
  const { email, password } = req.body || {};

  try {
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Debe ingresar correo y contraseña' });
    }
    if (email.length > 254 || password.length > 128) {
      return res.status(400).json({ error: 'Datos de acceso inválidos' });
    }

    const query = `
      SELECT
        u.id_usuario,
        u.email,
        u.password_hash,
        u.id_rol,
        u.id_taller,
        r.nombre AS rol,
        t.nombre AS nombre_taller,
        t.estado AS estado_taller
      FROM usuario u
      LEFT JOIN rol r ON u.id_rol = r.id_rol
      LEFT JOIN taller t ON u.id_taller = t.id_taller
      WHERE LOWER(u.email) = LOWER($1)
      LIMIT 1
    `;

    const result = await pool.query(query, [email.trim()]);
    const user = result.rows[0];

    const validPassword = await bcrypt.compare(password, user?.password_hash || HASH_FALSO);

    if (!user || !user.password_hash || !validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    if (user.estado_taller && String(user.estado_taller).toLowerCase() !== 'activo') {
      return res.status(403).json({ error: 'La cuenta del taller no está activa' });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET no está configurado');
    }

    const token = jwt.sign(
      {
        id_usuario: user.id_usuario,
        id_rol: user.id_rol,
        rol: user.rol,
        id_taller: user.id_taller
      },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    res.json({
      token,
      user: {
        id_usuario: user.id_usuario,
        email: user.email,
        id_rol: user.id_rol,
        rol: user.rol,
        id_taller: user.id_taller,
        nombre_taller: user.nombre_taller || null
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

const registroTaller = async (req, res) => {
  const {
    nombre_taller,
    rut_taller,
    telefono_taller,
    correo_taller,
    direccion_taller,
    email,
    password
  } = req.body || {};

  if (
    typeof nombre_taller !== 'string' || !nombre_taller.trim() ||
    typeof email !== 'string' || !email.trim() ||
    typeof password !== 'string' || password.length < 6
  ) {
    return res.status(400).json({
      error: 'Debes ingresar nombre del taller, correo y contraseña (mínimo 6 caracteres)'
    });
  }

  let tallerCreado = null;
  let usuarioCreado = null;

  try {
    const emailNorm = email.trim().toLowerCase();

    const existe = await pool.query(
      'SELECT id_usuario FROM usuario WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [emailNorm]
    );
    if (existe.rows.length > 0) {
      return res.status(400).json({ error: 'Ese correo ya está registrado' });
    }

    const rolAdminRes = await pool.query(
      "SELECT id_rol, nombre FROM rol WHERE LOWER(nombre) IN ('administrador', 'admin') ORDER BY id_rol ASC LIMIT 1"
    );
    if (rolAdminRes.rows.length === 0) {
      return res.status(500).json({ error: 'No existe el rol Administrador en la base de datos' });
    }

    const rolAdmin = rolAdminRes.rows[0];
    const hash = await bcrypt.hash(password, 10);

    const tallerRes = await pool.query(
      `INSERT INTO taller (nombre, rut, telefono, correo, direccion, estado)
       VALUES ($1, $2, $3, $4, $5, 'activo')
       RETURNING id_taller, nombre, estado`,
      [
        nombre_taller.trim(),
        rut_taller ? String(rut_taller).trim() : null,
        telefono_taller ? String(telefono_taller).trim() : null,
        correo_taller ? String(correo_taller).trim().toLowerCase() : emailNorm,
        direccion_taller ? String(direccion_taller).trim() : null
      ]
    );

    tallerCreado = tallerRes.rows[0];

    const userRes = await pool.query(
      `INSERT INTO usuario (email, password_hash, id_rol, id_taller)
       VALUES ($1, $2, $3, $4)
       RETURNING id_usuario, email, id_rol, id_taller`,
      [emailNorm, hash, rolAdmin.id_rol, tallerCreado.id_taller]
    );

    usuarioCreado = userRes.rows[0];

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET no está configurado');
    }

    const token = jwt.sign(
      {
        id_usuario: usuarioCreado.id_usuario,
        id_rol: usuarioCreado.id_rol,
        rol: rolAdmin.nombre,
        id_taller: usuarioCreado.id_taller
      },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    return res.status(201).json({
      mensaje: 'Cuenta de taller creada exitosamente',
      token,
      user: {
        id_usuario: usuarioCreado.id_usuario,
        email: usuarioCreado.email,
        id_rol: usuarioCreado.id_rol,
        rol: rolAdmin.nombre,
        id_taller: usuarioCreado.id_taller,
        nombre_taller: tallerCreado.nombre
      }
    });
  } catch (error) {
    if (tallerCreado?.id_taller && !usuarioCreado) {
      await pool.query('DELETE FROM taller WHERE id_taller = $1', [tallerCreado.id_taller]).catch(() => {});
    }

    console.error('Error en registroTaller:', error);
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Ya existe un registro con ese correo o RUT' });
    }
    return res.status(500).json({ error: 'Error al crear la cuenta del taller' });
  }
};

// ---------- Recuperación de contraseña ----------
const VIGENCIA_RESET_MINUTOS = 60;
const MENSAJE_OLVIDO =
  'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa también la carpeta de spam.';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Siempre responde lo mismo exista o no el correo (no revela qué cuentas existen)
const olvidePassword = async (req, res) => {
  const { email } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || email.length > 254) {
    return res.status(400).json({ error: 'Debes ingresar un correo válido' });
  }

  try {
    const result = await pool.query(
      'SELECT id_usuario, email FROM usuario WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email.trim()]
    );
    const user = result.rows[0];

    if (user) {
      // Freno simple: un solo enlace cada 2 minutos por usuario
      const reciente = await pool.query(
        "SELECT 1 FROM password_resets WHERE id_usuario = $1 AND creado_en > NOW() - INTERVAL '2 minutes' LIMIT 1",
        [user.id_usuario]
      );

      if (reciente.rows.length === 0) {
        const base = (process.env.APP_URL || '').replace(/\/+$/, '');
        if (!base) throw new Error('APP_URL no está configurado');

        const token = crypto.randomBytes(32).toString('hex');

        // Invalida enlaces anteriores y guarda solo el hash del nuevo
        await pool.query(
          'UPDATE password_resets SET usado_en = NOW() WHERE id_usuario = $1 AND usado_en IS NULL',
          [user.id_usuario]
        );
        await pool.query(
          `INSERT INTO password_resets (id_usuario, token_hash, expira_en)
           VALUES ($1, $2, NOW() + INTERVAL '${VIGENCIA_RESET_MINUTOS} minutes')`,
          [user.id_usuario, hashToken(token)]
        );

        const enlace = `${base}/?reset=${token}`;
        await enviarCorreo({
          para: user.email,
          asunto: 'Recupera tu contraseña de AutoAdmin',
          texto:
            `Recibimos una solicitud para restablecer tu contraseña de AutoAdmin.\n\n` +
            `Abre este enlace (vale ${VIGENCIA_RESET_MINUTOS} minutos y se puede usar una sola vez):\n${enlace}\n\n` +
            `Si no fuiste tú, ignora este correo: tu contraseña no cambiará.`,
          html:
            `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#0f172a">` +
            `<h2 style="margin:0 0 12px">Recupera tu contraseña</h2>` +
            `<p>Recibimos una solicitud para restablecer tu contraseña de AutoAdmin.</p>` +
            `<p><a href="${enlace}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">Crear nueva contraseña</a></p>` +
            `<p style="font-size:13px;color:#64748b">El enlace vale ${VIGENCIA_RESET_MINUTOS} minutos y se puede usar una sola vez. ` +
            `Si no fuiste tú, ignora este correo: tu contraseña no cambiará.</p></div>`
        });
      }
    }
  } catch (error) {
    // Se registra el motivo real, pero a la persona se le responde igual
    console.error('Error en olvidePassword:', error);
  }

  return res.json({ mensaje: MENSAJE_OLVIDO });
};

const restablecerPassword = async (req, res) => {
  const { token, password } = req.body || {};

  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ error: 'El enlace no es válido o ya venció. Solicita uno nuevo.' });
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const reset = await client.query(
      `SELECT id_reset, id_usuario FROM password_resets
       WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > NOW()
       FOR UPDATE`,
      [hashToken(token)]
    );

    if (reset.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'El enlace no es válido o ya venció. Solicita uno nuevo.' });
    }

    const { id_usuario } = reset.rows[0];
    const hash = await bcrypt.hash(password, 10);

    await client.query('UPDATE usuario SET password_hash = $1 WHERE id_usuario = $2', [hash, id_usuario]);
    await client.query(
      'UPDATE password_resets SET usado_en = NOW() WHERE id_usuario = $1 AND usado_en IS NULL',
      [id_usuario]
    );

    await client.query('COMMIT');
    return res.json({ mensaje: 'Contraseña actualizada correctamente' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error en restablecerPassword:', error);
    return res.status(500).json({ error: 'No se pudo actualizar la contraseña' });
  } finally {
    client.release();
  }
};

module.exports = { login, registroTaller, olvidePassword, restablecerPassword };