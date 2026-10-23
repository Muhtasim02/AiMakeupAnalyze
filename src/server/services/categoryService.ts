import { pool } from '../config/db';

export class CategoryService {
  static async getAllCategories() {
    const query = `
      SELECT 
        c.category_id,
        c.category_name,
        c.description,
        COUNT(p.product_id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.category_id = p.category_id AND (p.is_active = true OR p.is_active = 1)
      GROUP BY c.category_id, c.category_name, c.description
      ORDER BY c.category_name ASC
    `;
    const [rows]: any = await pool.query(query);
    return rows.map((r: any) => ({
      categoryId: r.category_id,
      categoryName: r.category_name,
      description: r.description,
      productCount: Number(r.product_count || 0),
    }));
  }

  static async createCategory(data: { categoryName: string; description?: string }) {
    const { categoryName, description = '' } = data;
    const [res]: any = await pool.query(
      `INSERT INTO categories (category_name, description) VALUES (?, ?)`,
      [categoryName, description]
    );
    return {
      categoryId: res.insertId,
      categoryName,
      description,
      productCount: 0,
    };
  }

  static async deleteCategory(id: number | string) {
    // If any products are linked, safely reassign to an existing alternate category or handle cascade
    try {
      const [otherCats]: any = await pool.query(
        'SELECT category_id FROM categories WHERE category_id != ? ORDER BY category_id ASC LIMIT 1',
        [id]
      );
      if (otherCats && otherCats.length > 0) {
        const fallbackId = otherCats[0].category_id;
        await pool.query('UPDATE products SET category_id = ? WHERE category_id = ?', [fallbackId, id]);
      }
    } catch (e: any) {
      console.warn('Could not reassign products before deleting category:', e.message);
    }
    const [res]: any = await pool.query('DELETE FROM categories WHERE category_id = ?', [id]);
    return { deleted: (res.affectedRows || 0) > 0 };
  }
}
