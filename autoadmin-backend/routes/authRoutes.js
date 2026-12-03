const express = require('express');
const router = express.Router();
const { login, registroTaller } = require('../controllers/authController');

router.post('/login', login);
router.post('/registro-taller', registroTaller);

module.exports = router;