import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

const { Client } = pg;

async function sync() {
  console.log('Connecting to SQLite and Supabase PostgreSQL...');
  const sqlite = new DatabaseSync('./ai_makeupmatch.sqlite');
  const brands = sqlite.prepare('SELECT * FROM brands').all() as any[];
  const categories = sqlite.prepare('SELECT * FROM categories').all() as any[];
  const products = sqlite.prepare('SELECT * FROM products').all() as any[];
  const variants = sqlite.prepare('SELECT * FROM product_variants').all() as any[];
  const availability = sqlite.prepare('SELECT * FROM product_availability').all() as any[];

  console.log(`Found ${brands.length} brands, ${categories.length} categories, ${products.length} products, ${variants.length} variants in SQLite.`);

  const client = new Client({
    host: 'db.mielxrntjqczvmssflet.supabase.co',
    port: 5432,
    database: 'postgres',
    user: 'postgres',
    password: 'Abir_@(2005)',
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });

  await client.connect();
  console.log('Connected to Supabase PostgreSQL!');

  // Sync Brands
  for (const b of brands) {
    await client.query(
      `INSERT INTO public.brands (brand_id, brand_name, country_origin, website)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (brand_name) DO NOTHING;`,
      [b.brand_id, b.brand_name, b.country_origin || 'Global', b.website || '']
    );
  }

  // Sync Categories
  for (const c of categories) {
    await client.query(
      `INSERT INTO public.categories (category_id, category_name, description)
       VALUES ($1, $2, $3)
       ON CONFLICT (category_name) DO NOTHING;`,
      [c.category_id, c.category_name, c.description || '']
    );
  }

  for (const p of products) {
    await client.query(
      `INSERT INTO public.products (
        product_id, brand_id, category_id, product_name, description, price, currency,
        image_url, skin_tone, undertone, shade_name, source_url, source_name,
        has_variants, is_verified, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      ON CONFLICT (product_id) DO UPDATE SET
        product_name = EXCLUDED.product_name,
        price = EXCLUDED.price,
        skin_tone = EXCLUDED.skin_tone,
        undertone = EXCLUDED.undertone,
        shade_name = EXCLUDED.shade_name;`,
      [
        p.product_id,
        p.brand_id || 1,
        p.category_id || 1,
        p.product_name,
        p.description || '',
        p.price || 0,
        p.currency || '৳',
        p.image_url || '',
        p.skin_tone || 'Medium',
        p.undertone || 'Warm',
        p.shade_name || 'Default Shade',
        p.source_url || '#',
        p.source_name || '',
        Boolean(p.has_variants),
        Boolean(p.is_verified),
        Boolean(p.is_active),
      ]
    );
  }

  for (const v of variants) {
    await client.query(
      `INSERT INTO public.product_variants (
        variant_id, product_id, shade_name, shade_number, color_family,
        swatch_hex, swatch_image_url, skin_tone, undertone, image_url,
        purchase_link, is_verified, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (variant_id) DO UPDATE SET
        shade_name = EXCLUDED.shade_name,
        swatch_hex = EXCLUDED.swatch_hex,
        skin_tone = EXCLUDED.skin_tone,
        undertone = EXCLUDED.undertone;`,
      [
        v.variant_id,
        v.product_id,
        v.shade_name,
        v.shade_number || null,
        v.color_family || null,
        v.swatch_hex || null,
        v.swatch_image_url || null,
        v.skin_tone || null,
        v.undertone || null,
        v.image_url || null,
        v.purchase_link || null,
        Boolean(v.is_verified),
        Boolean(v.is_active),
      ]
    );
  }

  for (const a of availability) {
    await client.query(
      `INSERT INTO public.product_availability (
        availability_id, product_id, country, is_available, purchase_link, local_price, currency
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (availability_id) DO NOTHING;`,
      [
        a.availability_id,
        a.product_id,
        a.country || 'Bangladesh',
        Boolean(a.is_available),
        a.purchase_link || '#',
        a.local_price || 0,
        a.currency || '৳',
      ]
    );
  }

  // Update sequences
  await client.query(`
    SELECT setval(pg_get_serial_sequence('public.products', 'product_id'), COALESCE((SELECT MAX(product_id) FROM public.products), 1));
    SELECT setval(pg_get_serial_sequence('public.product_variants', 'variant_id'), COALESCE((SELECT MAX(variant_id) FROM public.product_variants), 1));
  `);

  const prodCount = await client.query('SELECT count(*) FROM public.products;');
  const varCount = await client.query('SELECT count(*) FROM public.product_variants;');
  const shadesViewCount = await client.query('SELECT count(*) FROM public.product_shades;');

  console.log('SYNC SUCCESSFUL!');
  console.log(`Supabase Database now has ${prodCount.rows[0].count} products, ${varCount.rows[0].count} variants, ${shadesViewCount.rows[0].count} shades in public.product_shades view.`);

  await client.end();
}

sync().catch((err) => {
  console.error('SYNC ERROR:', err);
  process.exit(1);
});
