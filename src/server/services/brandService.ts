import { pool } from '../config/db';

export class BrandService {
  static async getAllBrands() {
    const query = `
      SELECT 
        b.brand_id,
        b.brand_name,
        b.country_origin,
        b.website,
        (SELECT COUNT(*) FROM products p WHERE p.brand_id = b.brand_id AND p.is_active IS NOT FALSE) as product_count
      FROM brands b
      ORDER BY b.brand_name ASC
    `;
    const [rows]: any = await pool.query(query);
    return rows.map((r: any) => ({
      brandId: r.brand_id,
      brandName: r.brand_name,
      countryOrigin: r.country_origin,
      website: r.website,
      productCount: Number(r.product_count || 0),
    }));
  }

  static async createBrand(data: { brandName: string; countryOrigin?: string; website?: string }) {
    const { brandName, countryOrigin = 'International', website = '' } = data;
    const [res]: any = await pool.query(
      `INSERT INTO brands (brand_name, country_origin, website) VALUES (?, ?, ?)`,
      [brandName, countryOrigin, website]
    );
    return {
      brandId: res.insertId,
      brandName,
      countryOrigin,
      website,
      productCount: 0,
    };
  }

  static async deleteBrand(id: number | string) {
    try {
      const [otherBrands]: any = await pool.query(
        'SELECT brand_id FROM brands WHERE brand_id != ? ORDER BY brand_id ASC LIMIT 1',
        [id]
      );
      if (otherBrands && otherBrands.length > 0) {
        const fallbackId = otherBrands[0].brand_id;
        await pool.query('UPDATE products SET brand_id = ? WHERE brand_id = ?', [fallbackId, id]);
      } else {
        const [fallback]: any = await pool.query(
          "INSERT INTO brands (brand_name, country_origin, website) VALUES ('General Cosmetic', 'International', '')"
        );
        const fallbackId = fallback.insertId;
        await pool.query('UPDATE products SET brand_id = ? WHERE brand_id = ?', [fallbackId, id]);
      }
    } catch (e: any) {
      console.warn('Could not reassign products before deleting brand:', e.message);
    }
    const [res]: any = await pool.query('DELETE FROM brands WHERE brand_id = ?', [id]);
    return { success: true, message: `Brand ${id} deleted.` };
  }
}
