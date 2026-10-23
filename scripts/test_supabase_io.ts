import pg from 'pg';

const { Client } = pg;

async function testSupabase() {
  console.log('Testing Supabase PostgreSQL Connection and Operations...');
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

  // 1. List Public Tables and Views
  const tablesRes = await client.query(`
    SELECT table_name, table_type 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    ORDER BY table_name;
  `);
  console.log('Public Schema Entities:');
  for (const row of tablesRes.rows) {
    console.log(` - ${row.table_name} (${row.table_type})`);
  }

  // 2. Count Records
  const brandCount = await client.query('SELECT count(*) FROM public.brands;');
  const catCount = await client.query('SELECT count(*) FROM public.categories;');
  const prodCount = await client.query('SELECT count(*) FROM public.products;');
  const varCount = await client.query('SELECT count(*) FROM public.product_variants;');
  const shadesCount = await client.query('SELECT count(*) FROM public.product_shades;');
  const usersCount = await client.query('SELECT count(*) FROM public.users;');

  console.log('\nRecord Counts:');
  console.log(` - Brands: ${brandCount.rows[0].count}`);
  console.log(` - Categories: ${catCount.rows[0].count}`);
  console.log(` - Products: ${prodCount.rows[0].count}`);
  console.log(` - Product Variants: ${varCount.rows[0].count}`);
  console.log(` - Product Shades View: ${shadesCount.rows[0].count}`);
  console.log(` - Users: ${usersCount.rows[0].count}`);

  // 3. Test Read Operation
  const sampleProducts = await client.query(`
    SELECT p.product_id, p.product_name, b.brand_name, c.category_name, p.price, p.skin_tone, p.undertone
    FROM public.products p
    LEFT JOIN public.brands b ON p.brand_id = b.brand_id
    LEFT JOIN public.categories c ON p.category_id = c.category_id
    LIMIT 3;
  `);
  console.log('\nSample Product Query Result:');
  console.table(sampleProducts.rows);

  // 4. Test Write Operation (Insert into skin_analysis, then Read back, then Delete)
  console.log('\nTesting Write (INSERT into public.skin_analysis)...');
  const insertAnalysis = await client.query(`
    INSERT INTO public.skin_analysis (skin_tone, undertone, confidence_score, explanation)
    VALUES ($1, $2, $3, $4)
    RETURNING analysis_id, skin_tone, undertone, confidence_score, analyzed_at;
  `, ['Medium', 'Warm', 94.5, 'Supabase automated end-to-end integration test']);

  const testAnalysisId = insertAnalysis.rows[0].analysis_id;
  console.log(`Successfully wrote test record with ID: ${testAnalysisId}`);

  // Test Read of Written Record
  const readBack = await client.query('SELECT * FROM public.skin_analysis WHERE analysis_id = $1;', [testAnalysisId]);
  if (readBack.rows.length === 1) {
    console.log('Successfully read back inserted record!');
  } else {
    throw new Error('Failed to read back inserted record');
  }

  // Cleanup Test Record
  await client.query('DELETE FROM public.skin_analysis WHERE analysis_id = $1;', [testAnalysisId]);
  console.log('Cleaned up test record cleanly.');

  // 5. Test Row Level Security Status
  const rlsRes = await client.query(`
    SELECT tablename, rowsecurity 
    FROM pg_tables 
    WHERE schemaname = 'public';
  `);
  console.log('\nRow Level Security Status on Public Tables:');
  for (const r of rlsRes.rows) {
    console.log(` - ${r.tablename}: RLS ${r.rowsecurity ? 'ENABLED (Protected)' : 'DISABLED'}`);
  }

  await client.end();
  console.log('\nALL SUPABASE READ/WRITE TESTS PASSED SUCCESSFULLY!');
}

testSupabase().catch((err) => {
  console.error('Supabase test failed:', err);
  process.exit(1);
});
