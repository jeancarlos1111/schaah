import { Router } from 'express';
import { authController } from './controllers/AuthController';
import { crearRateLimiter } from '../../core/security/rateLimiter';

const router = Router();

const limiteLogin = Number(process.env.LOGIN_RATE_LIMIT_MAX) || (process.env.NODE_ENV === 'production' ? 10 : 50);

const loginRateLimiter = crearRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: limiteLogin,
  mensaje: 'Demasiados intentos de inicio de sesión. Espere unos minutos antes de reintentar.',
  onLimitReached: (req, res) => {
    res.status(429).render('pages/auth/login', {
      title: 'Iniciar Sesión',
      error: 'Demasiados intentos de inicio de sesión. Espere unos minutos antes de reintentar.',
      email: typeof req.body?.email === 'string' ? req.body.email : '',
      layout: false,
    });
  },
});

router.get('/login', (req, res) => authController.showLogin(req, res));
router.post('/login', loginRateLimiter, (req, res) => authController.login(req, res));
router.post('/logout', (req, res) => authController.logout(req, res));

export default router;
