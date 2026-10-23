import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pgConfig = {
  host: process.env.PG_HOST || 'db.mielxrntjqczvmssflet.supabase.co',
  port: Number(process.env.PG_PORT) || 5432,
  database: process.env.PG_DATABASE || 'postgres',
  user: process.env.PG_USER || 'postgres',
  password: process.env.PG_PASSWORD || 'Abir_@(2005)',
  ssl: { rejectUnauthorized: false },
};

async function main() {
  const pool = new Pool(pgConfig);
  console.log('[Profiles] Connecting to Supabase...');
  const client = await pool.connect();
  console.log('[Profiles] Connected to Supabase.');

  try {
    // 0. Ensure uuid-ossp or pgcrypto extension for UUIDs
    await client.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);
    await client.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    // 1. Set default for id in profiles so it auto-generates if not provided
    try {
      await client.query(`ALTER TABLE public.profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();`);
    } catch (e: any) {
      console.log('[Profiles] Note on id default:', e.message);
    }

    // 2. Add columns to profiles
    await client.query(`
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS user_id BIGINT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_pic TEXT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number TEXT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS city TEXT;
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS postal_code TEXT;
    `);
    console.log('[Profiles] Added missing columns to profiles table.');

    // 3. Add columns to users
    await client.query(`
      ALTER TABLE public.users ADD COLUMN IF NOT EXISTS profile_pic TEXT;
      ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
      ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone_number TEXT;
      ALTER TABLE public.users ADD COLUMN IF NOT EXISTS address TEXT;
    `);
    console.log('[Profiles] Added missing columns to users table.');

    // 4. Insert user rows into profiles with gen_random_uuid()
    await client.query(`
      INSERT INTO public.profiles (id, user_id, name, email, role, country, skin_tone, undertone, created_at, updated_at)
      SELECT gen_random_uuid(), u.user_id, u.name, u.email, u.role, u.country, u.skin_tone, u.undertone, u.created_at, NOW()
      FROM public.users u
      WHERE NOT EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.user_id = u.user_id OR (u.email IS NOT NULL AND LOWER(p.email) = LOWER(u.email))
      );
    `);
    console.log('[Profiles] Inserted user rows into profiles.');

    const res = await client.query('SELECT count(*) as count FROM public.profiles');
    console.log(`[Profiles] Total rows in public.profiles: ${res.rows[0].count}`);

    const sample = await client.query('SELECT user_id, name, email, skin_tone, undertone, phone_number, address FROM public.profiles LIMIT 5');
    console.log('[Profiles] Sample rows:', sample.rows);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error('[Profiles Error]:', err);
  process.exit(1);
});
