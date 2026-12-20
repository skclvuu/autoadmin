const express = require('express');
const router = express.Router();
const { login, registroTaller, olvidePassword, restablecerPassword } = require('../controllers/authController');

router.post('/login', login);
router.post('/registro-taller', registroTaller);
router.post('/olvide-password', olvidePassword);
router.post('/restablecer-password', restablecerPassword);

module.exports = router;