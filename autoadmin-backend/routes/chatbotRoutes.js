const express = require('express');

const router = express.Router();

// ==========================================
// ANÁLISIS VEHICULAR CON CACHÉ
// ==========================================

router.use(
  '/',
  require('./analisisVehiculoRoutes')
);

// ==========================================
// RUTAS EXISTENTES DEL CHATBOT
// ==========================================

router.use(
  '/',
  require('./chatbotRoutesBase')
);

module.exports = router;