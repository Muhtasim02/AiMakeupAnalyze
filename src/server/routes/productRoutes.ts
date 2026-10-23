import { Router } from 'express';
import { ProductController } from '../controllers/productController';
import { requireAuth, requireAdmin } from '../middleware/auth';

const router = Router();

router.get('/search', ProductController.search);
router.get('/', ProductController.getProducts);
router.get('/:id', ProductController.getProductById);
router.get('/:id/variants', ProductController.getProductVariants);

// Admin Batch Deletion
router.post('/batch-delete', requireAuth, requireAdmin, ProductController.batchDeleteProducts);

// Admin Product Management (Restricted strictly to admin@gmail.com)
router.post('/', requireAuth, requireAdmin, ProductController.createProduct);
router.put('/:id', requireAuth, requireAdmin, ProductController.updateProduct);
router.delete('/:id', requireAuth, requireAdmin, ProductController.deleteProduct);
router.post('/:id/deactivate', requireAuth, requireAdmin, ProductController.deactivateProduct);
router.put('/:id/availability', requireAuth, requireAdmin, ProductController.updateAvailability);

// Admin Shade Variant Management
router.post('/:id/variants', requireAuth, requireAdmin, ProductController.addVariant);
router.put('/:id/variants/:variantId', requireAuth, requireAdmin, ProductController.updateVariant);
router.delete('/:id/variants/:variantId', requireAuth, requireAdmin, ProductController.deleteVariant);

// Product Customer Reviews & Ratings
import { ReviewService } from '../services/reviewService';
import { optionalAuth, AuthRequest } from '../middleware/auth';

router.get('/:id/reviews', async (req, res) => {
  try {
    const numericId = Number(req.params.id.replace('prod_', ''));
    const reviewsData = await ReviewService.getProductReviews(numericId);
    return res.json({
      success: true,
      data: reviewsData,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: `Failed to fetch reviews: ${err.message}`,
    });
  }
});

router.post('/:id/reviews', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const numericId = Number(req.params.id.replace('prod_', ''));
    const { rating, comment, title, userName, skinTone, undertone } = req.body;
    const authorName = userName || req.user?.name || 'Verified Beauty Enthusiast';

    const review = await ReviewService.createReview({
      productId: numericId,
      userId: req.user?.userId || null,
      userName: authorName,
      rating: Number(rating) || 5,
      title: title || '',
      comment: comment || '',
      skinTone: skinTone || null,
      undertone: undertone || null,
      isVerified: true,
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you! Your product review has been submitted and saved.',
      data: review,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: `Failed to post review: ${err.message}`,
    });
  }
});

export default router;
