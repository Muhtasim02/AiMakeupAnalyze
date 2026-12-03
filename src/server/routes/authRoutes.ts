import { Router } from 'express';
import { AuthController } from '../controllers/authController';

const router = Router();

router.post('/check-email', AuthController.checkEmail);
router.post('/register', AuthController.register);
router.post('/login', AuthController.login);
router.post('/verify-2fa', AuthController.verify2FA);
router.post('/send-email-verification', AuthController.sendEmailVerification);
router.post('/verify-email', AuthController.verifyEmail);
router.post('/toggle-2fa', AuthController.toggle2FA);
router.get('/security-status', AuthController.getSecurityStatus);

// Google OAuth popup flow endpoints
router.get('/google/config', AuthController.getGoogleConfig);
router.get('/google/url', AuthController.getGoogleAuthUrl);
router.post('/google/exchange', AuthController.exchangeGoogleSession);

export default router;
