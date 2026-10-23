import { pool } from '../config/db';

export interface CreateReviewInput {
  productId: number;
  userId?: number | null;
  userName: string;
  rating: number;
  title?: string;
  comment: string;
  skinTone?: string | null;
  undertone?: string | null;
  isVerified?: boolean;
}

export class ReviewService {
  /**
   * Submit and persist a customer review for a product
   */
  static async createReview(data: CreateReviewInput) {
    const {
      productId,
      userId = null,
      userName,
      rating,
      title = '',
      comment,
      skinTone = null,
      undertone = null,
      isVerified = true,
    } = data;

    if (!productId || !userName || !comment || !rating) {
      throw new Error('Product ID, user name, rating, and review text are required.');
    }

    const cleanRating = Math.max(1, Math.min(5, Math.round(Number(rating))));

    const [res]: any = await pool.query(
      `INSERT INTO reviews (
        product_id, user_id, user_name, rating, title, comment, skin_tone, undertone, is_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        userId,
        userName.trim(),
        cleanRating,
        title.trim(),
        comment.trim(),
        skinTone,
        undertone,
        Boolean(isVerified),
      ]
    );

    const reviewId = res.insertId;

    return {
      reviewId,
      productId,
      userId,
      userName,
      rating: cleanRating,
      title,
      comment,
      skinTone,
      undertone,
      isVerified: Boolean(isVerified),
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Fetch all reviews for a specific product, including summary stats
   */
  static async getProductReviews(productId: number) {
    const [rows]: any = await pool.query(
      'SELECT * FROM reviews WHERE product_id = ? ORDER BY review_id DESC',
      [productId]
    );

    const reviews = (rows || []).map((r: any) => ({
      reviewId: r.review_id,
      productId: r.product_id,
      userId: r.user_id,
      userName: r.user_name,
      rating: Number(r.rating),
      title: r.title || '',
      comment: r.comment,
      skinTone: r.skin_tone,
      undertone: r.undertone,
      isVerified: Boolean(r.is_verified),
      createdAt: r.created_at,
    }));

    const totalReviews = reviews.length;
    const averageRating = totalReviews > 0
      ? Number((reviews.reduce((acc: number, r: any) => acc + r.rating, 0) / totalReviews).toFixed(1))
      : 5.0;

    return {
      productId,
      totalReviews,
      averageRating,
      reviews,
    };
  }
}
