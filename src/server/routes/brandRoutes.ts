import { Router } from 'express';
import { BrandController } from '../controllers/brandController';
import { requireAuth, requireAdmin } from '../middleware/auth';

const router = Router();

router.get('/', BrandController.getBrands);
router.post('/', requireAuth, requireAdmin, BrandController.createBrand);
router.delete('/:id', requireAuth, requireAdmin, BrandController.deleteBrand);

export default router;
