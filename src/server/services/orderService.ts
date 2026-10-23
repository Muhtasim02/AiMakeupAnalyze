import { pool } from '../config/db';

export interface CreateOrderInput {
  userId?: number | null;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  productId: number;
  variantId?: number | null;
  productName: string;
  shadeName?: string | null;
  quantity?: number;
  totalPrice: number;
  currency?: string;
  paymentMethod?: string;
}

export class OrderService {
  /**
   * Place a new customer order and persist into PostgreSQL/SQLite orders table
   */
  static async createOrder(data: CreateOrderInput) {
    const {
      userId = null,
      customerName,
      customerPhone,
      deliveryAddress,
      productId,
      variantId = null,
      productName,
      shadeName = null,
      quantity = 1,
      totalPrice,
      currency = '৳',
      paymentMethod = 'Cash on Delivery',
    } = data;

    if (!customerName || !customerPhone || !deliveryAddress || !productId) {
      throw new Error('Customer name, phone, delivery address, and product are required.');
    }

    const [res]: any = await pool.query(
      `INSERT INTO orders (
        user_id, customer_name, customer_phone, delivery_address, product_id,
        variant_id, product_name, shade_name, quantity, total_price, currency,
        payment_method, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')`,
      [
        userId,
        customerName.trim(),
        customerPhone.trim(),
        deliveryAddress.trim(),
        productId,
        variantId,
        productName.trim(),
        shadeName,
        quantity,
        totalPrice,
        currency,
        paymentMethod,
      ]
    );

    const orderId = res.insertId;

    return {
      orderId,
      productId,
      productName,
      shadeName,
      quantity,
      totalPrice,
      currency,
      customerName,
      customerPhone,
      deliveryAddress,
      paymentMethod,
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Retrieve orders (optionally filtered by user)
   */
  static async getOrders(userId?: number | null) {
    let sql = 'SELECT * FROM orders';
    const params: any[] = [];

    if (userId) {
      sql += ' WHERE user_id = ?';
      params.push(userId);
    }

    sql += ' ORDER BY order_id DESC';

    const [rows]: any = await pool.query(sql, params);
    return (rows || []).map((r: any) => ({
      orderId: r.order_id,
      userId: r.user_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      deliveryAddress: r.delivery_address,
      productId: r.product_id,
      variantId: r.variant_id,
      productName: r.product_name,
      shadeName: r.shade_name,
      quantity: r.quantity,
      totalPrice: Number(r.total_price),
      currency: r.currency,
      paymentMethod: r.payment_method,
      status: r.status,
      createdAt: r.created_at,
    }));
  }

  /**
   * Delete an order by order_id from database
   */
  static async deleteOrder(orderId: number) {
    // Delete directly by order_id
    const [res]: any = await pool.query('DELETE FROM orders WHERE order_id = ?', [orderId]);
    return {
      success: true,
      orderId,
      affectedRows: res?.affectedRows ?? 1,
      message: `Order #${orderId} was successfully deleted from database.`,
    };
  }
}
