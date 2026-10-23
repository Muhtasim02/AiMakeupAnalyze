import { Router, Request, Response } from 'express';
import { OrderService } from '../services/orderService';
import { optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// POST /api/orders - Place a new product order
router.post('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const {
      customerName,
      customerPhone,
      deliveryAddress,
      productId,
      variantId,
      productName,
      shadeName,
      quantity,
      totalPrice,
      currency,
      paymentMethod,
    } = req.body;

    const userId = req.user?.userId || null;

    if (!customerName || !customerPhone || !deliveryAddress || !productId) {
      return res.status(400).json({
        success: false,
        error: 'Please provide recipient name, phone, delivery address, and product details.',
      });
    }

    const numericProductId = typeof productId === 'string'
      ? Number(productId.replace('prod_', ''))
      : Number(productId);

    const order = await OrderService.createOrder({
      userId,
      customerName,
      customerPhone,
      deliveryAddress,
      productId: numericProductId,
      variantId: variantId ? Number(variantId) : null,
      productName: productName || 'Cosmetic Product',
      shadeName,
      quantity: Number(quantity) || 1,
      totalPrice: Number(totalPrice),
      currency: currency || '৳',
      paymentMethod: paymentMethod || 'Cash on Delivery',
    });

    return res.status(201).json({
      success: true,
      message: 'Your order has been placed successfully and confirmed in the database!',
      data: order,
    });
  } catch (err: any) {
    console.error('Error placing order:', err);
    return res.status(500).json({
      success: false,
      error: `Failed to place order: ${err.message}`,
    });
  }
});

// GET /api/orders - Get orders
router.get('/', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId || null;
    const orders = await OrderService.getOrders(userId);
    return res.json({
      success: true,
      data: orders,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: `Failed to fetch orders: ${err.message}`,
    });
  }
});

// DELETE /api/orders/:id - Delete / Cancel placed order from database
router.delete('/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!orderId || isNaN(orderId)) {
      return res.status(400).json({
        success: false,
        error: 'A valid numeric order ID is required.',
      });
    }

    const result = await OrderService.deleteOrder(orderId);
    return res.json({
      success: true,
      data: result,
      message: result.message,
    });
  } catch (err: any) {
    console.error('Error deleting order:', err);
    return res.status(500).json({
      success: false,
      error: `Failed to delete order: ${err.message}`,
    });
  }
});

export default router;
