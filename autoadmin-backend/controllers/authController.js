const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');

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

module.exports = { login, registroTaller };