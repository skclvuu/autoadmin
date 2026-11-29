// middleware/seguridad.js
// npm i helmet express-rate-limit jsonwebtoken
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

// ---------- CORS: solo tus dominios (separados por coma en .env) ----------
// CORS_ORIGINS=http://localhost:5173,https://tu-dominio.cl
const origenesPermitidos = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

// Permite: peticiones sin Origin (Postman/curl), el mismo origen (tu frontend servido por
// este mismo Express: el navegador envía Origin en POST/PUT/DELETE) y los dominios de CORS_ORIGINS.
// Un origen no permitido simplemente no recibe cabeceras CORS (el navegador lo bloquea).
const corsConfig = cors((req, cb) => {
  const origin = req.headers.origin;
  let mismoOrigen = false;
  try {
    mismoOrigen = !!origin && new URL(origin).host === req.headers.host;
  } catch {
    mismoOrigen = false;
  }
  cb(null, { origin: !origin || mismoOrigen || origenesPermitidos.includes(origin) });
});

// ---------- Límites de peticiones ----------
const crearLimite = (minutos, limit, mensaje) =>
  rateLimit({
    windowMs: minutos * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: mensaje }
  });

const limiteGeneral = crearLimite(15, 300, 'Demasiadas peticiones, intenta más tarde');
const limiteLogin = crearLimite(15, 10, 'Demasiados intentos de login, intenta en 15 minutos');
const limiteCorreos = crearLimite(60, 10, 'Límite de envío de correos alcanzado');
const limiteChatbot = crearLimite(15, 60, 'Demasiadas consultas al chatbot');

// Límite por USUARIO (no por IP: en un taller todos comparten la misma IP).
// Cada llamada a la IA tiene costo. Debe usarse después de verificarToken.
const limiteIA = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  keyGenerator: (req) => String(req.usuario?.id_usuario ?? 'sin-usuario'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiadas consultas a la IA, intenta más tarde' }
});

// ---------- Autenticación: exige "Authorization: Bearer <token>" ----------
function verificarToken(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Se requiere iniciar sesión' });
  }
  try {
    // El payload lo arma tu login: { id_usuario, id_rol, rol }
    req.usuario = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = req.usuario; // compatibilidad con authMiddleware.js y chatbotRoutes.js
    next();
  } catch (err) {
    const expirado = err.name === 'TokenExpiredError';
    res.status(401).json({ error: expirado ? 'Sesión expirada' : 'Token inválido' });
  }
}

// ---------- Autorización por rol ----------
// uso: app.delete('/api/clientes/:id', soloRoles('Administrador'), handler)
const soloRoles = (...roles) => (req, res, next) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) {
    return res.status(403).json({ error: 'No tienes permisos para esta acción' });
  }
  next();
};

module.exports = {
  helmet,
  corsConfig,
  limiteGeneral,
  limiteLogin,
  limiteCorreos,
  limiteChatbot,
  limiteIA,
  verificarToken,
  soloRoles
};
