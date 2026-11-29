const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');

// Hash falso: se compara igual cuando el correo no existe, para que el tiempo
// de respuesta no revele qué correos están registrados.
const HASH_FALSO = bcrypt.hashSync('contrasena-inexistente', 10);

const login = async (req, res) => {
  const { email, password } = req.body || {};

  try {
    // Deben ser texto (evita que manden objetos/arreglos y rompan el servidor)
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
        r.nombre AS rol
      FROM usuario u
      LEFT JOIN rol r ON u.id_rol = r.id_rol
      WHERE LOWER(u.email) = LOWER($1)
    `;

    const result = await pool.query(query, [email.trim()]);
    const user = result.rows[0];

    // Siempre se ejecuta bcrypt.compare, exista o no el usuario
    const validPassword = await bcrypt.compare(password, user?.password_hash || HASH_FALSO);

    if (!user || !user.password_hash || !validPassword) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Sin clave de respaldo: si falta JWT_SECRET, es mejor fallar que firmar con una conocida
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET no está configurado');
    }

    const token = jwt.sign(
      {
        id_usuario: user.id_usuario,
        id_rol: user.id_rol,
        rol: user.rol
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
        rol: user.rol
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

module.exports = { login };
