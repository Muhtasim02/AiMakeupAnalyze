import { Router } from 'express';
import { AuthController } from '../controllers/authController';

const router = Router();

router.post('/register', AuthController.register);
router.post('/login', AuthController.login);
router.post('/verify-2fa', AuthController.verify2FA);
router.post('/send-email-verification', AuthController.sendEmailVerification);
router.post('/verify-email', AuthController.verifyEmail);
router.post('/toggle-2fa', AuthController.toggle2FA);
router.get('/security-status', AuthController.getSecurityStatus);

export default router;
