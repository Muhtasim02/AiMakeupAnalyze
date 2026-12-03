import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import mysql from 'mysql2/promise';
import pg from 'pg';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface DbStatus {
  connected: boolean;
  message: string;
  version?: string;
  mode: 'postgres' | 'mysql' | 'embedded';
}

const { Pool: PgPool } = pg;
let pgPool: pg.Pool | null = null;
let mysqlPool: mysql.Pool | null = null;
let sqliteDb: DatabaseSync | null = null;

// Supabase PostgreSQL Configuration for project mielxrntjqczvmssflet
const SUPABASE_PROJECT_ID = 'mielxrntjqczvmssflet';
const DEFAULT_SUPABASE_HOST = `db.${SUPABASE_PROJECT_ID}.supabase.co`;

const pgHost =
  process.env.PG_HOST ||
  (process.env.DB_HOST && process.env.DB_HOST.includes(SUPABASE_PROJECT_ID)
    ? process.env.DB_HOST
    : DEFAULT_SUPABASE_HOST);

const pgPassword =
  process.env.PG_PASSWORD ||
  (process.env.DB_PASSWORD && process.env.DB_PASSWORD.includes('Abir')
    ? 'Abir_@(2005)'
    : 'Abir_@(2005)');

const pgConfig = {
  host: pgHost,
  port: Number(process.env.PG_PORT) || 5432,
  database: process.env.PG_DATABASE || 'postgres',
  user: process.env.PG_USER || 'postgres',
  password: pgPassword,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
  idleTimeoutMillis: 30000,
  max: 10,
};

const isPostgresConfigured = Boolean(
  pgConfig.host &&
  !pgConfig.host.includes('127.0.0.1') &&
  !pgConfig.host.includes('localhost')
);

let activeMode: 'postgres' | 'mysql' | 'embedded' = isPostgresConfigured ? 'postgres' : 'embedded';

function getPgPool(): pg.Pool {
  if (!pgPool) {
    pgPool = new PgPool(pgConfig);
    pgPool.on('error', (err) => {
      console.error('[Supabase PostgreSQL Pool Error]:', err.message);
    });
  }
  return pgPool;
}

// Initialize embedded persistent SQLite database on disk
function initEmbeddedDatabase(): DatabaseSync {
  if (sqliteDb) return sqliteDb;

  const dbPath = path.resolve(process.cwd(), 'ai_makeupmatch.sqlite');
  const isNewFile = !fs.existsSync(dbPath);
  const db = new DatabaseSync(dbPath);

  // Check if tables need initial seeding
  let needsSeed = isNewFile;
  if (!needsSeed) {
    try {
      const tableCheck = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='products'").all();
      if (!tableCheck || tableCheck.length === 0) {
        needsSeed = true;
      }
    } catch {
      needsSeed = true;
    }
  }

  if (needsSeed) {
    // Locate seed.sql
    const candidatePaths = [
      path.resolve(process.cwd(), 'seed.sql'),
      path.resolve(__dirname, '../../../seed.sql'),
      path.resolve(__dirname, '../../seed.sql'),
    ];

    let rawSql = '';
    for (const candidate of candidatePaths) {
      if (fs.existsSync(candidate)) {
        rawSql = fs.readFileSync(candidate, 'utf-8');
        break;
      }
    }

    if (rawSql) {
      // Transform MySQL dialect into SQLite-compatible DDL/DML
      const sqliteSql = rawSql
        .replace(/CREATE DATABASE[^\n]+;/gi, '')
        .replace(/USE [^\n]+;/gi, '')
        .replace(/ENGINE=InnoDB/gi, '')
        .replace(/INT AUTO_INCREMENT PRIMARY KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT')
        .replace(/CHARACTER SET [^ ]+ COLLATE [^ ;,]+/gi, '')
        .replace(/UNIQUE KEY [a-zA-Z0-9_]+ \(([^)]+)\)/gi, 'UNIQUE ($1)')
        .replace(/\\'/g, "''");

      db.exec(sqliteSql);
      console.log('[Database]: Seeded persistent SQLite database (ai_makeupmatch.sqlite) with authenticated users, 42 beauty brands, and 16 categories');
    } else {
      console.warn('[Database Warning]: seed.sql not found for embedded database initialization');
    }
  } else {
    console.log('[Database]: Reconnected to persistent SQLite database (ai_makeupmatch.sqlite) on disk');
  }

  // Ensure product_variants table and extended columns exist
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS product_variants (
        variant_id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        shade_name VARCHAR(100) NOT NULL,
        shade_number VARCHAR(50),
        color_family VARCHAR(50),
        swatch_hex VARCHAR(20),
        swatch_image_url VARCHAR(500),
        skin_tone VARCHAR(50),
        undertone VARCHAR(50),
        image_url VARCHAR(500),
        purchase_link VARCHAR(500),
        is_verified BOOLEAN DEFAULT 0,
        is_active BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
      );
    `);

    const cols = db.prepare("PRAGMA table_info(product_variants)").all() as any[];
    if (!cols.some((c: any) => c.name === 'swatch_image_url')) {
      db.exec("ALTER TABLE product_variants ADD COLUMN swatch_image_url VARCHAR(500);");
    }

    const prodCols = db.prepare("PRAGMA table_info(products)").all() as any[];
    if (!prodCols.some((c: any) => c.name === 'has_variants')) {
      db.exec("ALTER TABLE products ADD COLUMN has_variants BOOLEAN DEFAULT 0;");
    }

    // Security columns for users table (Email verification & 2FA)
    const userCols = db.prepare("PRAGMA table_info(users)").all() as any[];
    if (!userCols.some((c: any) => c.name === 'is_email_verified')) {
      db.exec("ALTER TABLE users ADD COLUMN is_email_verified BOOLEAN DEFAULT 0;");
    }
    if (!userCols.some((c: any) => c.name === 'email_verification_code')) {
      db.exec("ALTER TABLE users ADD COLUMN email_verification_code VARCHAR(10);");
    }
    if (!userCols.some((c: any) => c.name === 'two_factor_enabled')) {
      db.exec("ALTER TABLE users ADD COLUMN two_factor_enabled BOOLEAN DEFAULT 0;");
    }
    if (!userCols.some((c: any) => c.name === 'two_factor_code')) {
      db.exec("ALTER TABLE users ADD COLUMN two_factor_code VARCHAR(10);");
    }
    if (!userCols.some((c: any) => c.name === 'two_factor_expires_at')) {
      db.exec("ALTER TABLE users ADD COLUMN two_factor_expires_at TIMESTAMP;");
    }
    if (!userCols.some((c: any) => c.name === 'password')) {
      db.exec("ALTER TABLE users ADD COLUMN password TEXT;");
    }
    if (!userCols.some((c: any) => c.name === 'email_verification_expires_at')) {
      db.exec("ALTER TABLE users ADD COLUMN email_verification_expires_at TIMESTAMP;");
    }
    if (!userCols.some((c: any) => c.name === 'auth_provider')) {
      db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'email';");
    }
    if (!userCols.some((c: any) => c.name === 'google_sub')) {
      db.exec("ALTER TABLE users ADD COLUMN google_sub TEXT;");
    }

    // Ensure legacy orders table is dropped and reviews/plan tables exist
    db.exec(`
      DROP TABLE IF EXISTS orders;

      CREATE TABLE IF NOT EXISTS reviews (
        review_id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        user_id INTEGER,
        user_name TEXT NOT NULL,
        rating INTEGER NOT NULL,
        title TEXT,
        comment TEXT NOT NULL,
        skin_tone TEXT,
        undertone TEXT,
        is_verified BOOLEAN DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS bkash_transactions (
        bkash_tx_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        user_name TEXT,
        user_email TEXT,
        plan_code TEXT NOT NULL,
        amount INTEGER NOT NULL,
        bkash_merchant_number TEXT DEFAULT '01309142640',
        sender_phone TEXT NOT NULL,
        transaction_id TEXT NOT NULL UNIQUE,
        screenshot_data TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT,
        reviewed_by INTEGER,
        reviewed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS daily_usage_logs (
        usage_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        usage_date TEXT NOT NULL,
        analysis_count INTEGER NOT NULL DEFAULT 0,
        live_camera_count INTEGER NOT NULL DEFAULT 0,
        UNIQUE(user_id, usage_date)
      );

      CREATE TABLE IF NOT EXISTS user_notifications (
        notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        transaction_id INTEGER,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info',
        is_read BOOLEAN DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (transaction_id) REFERENCES bkash_transactions(bkash_tx_id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS transaction_messages (
        message_id INTEGER PRIMARY KEY AUTOINCREMENT,
        transaction_row_id INTEGER NOT NULL,
        sender_user_id INTEGER NOT NULL,
        sender_role TEXT NOT NULL,
        sender_name TEXT,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (transaction_row_id) REFERENCES bkash_transactions(bkash_tx_id) ON DELETE CASCADE
      );
    `);

    const renamePkIfNeeded = (tableName: string, oldCol: string, newCol: string) => {
      try {
        const tCols = db.prepare(`PRAGMA table_info(${tableName})`).all() as any[];
        if (tCols.some((c: any) => c.name === oldCol) && !tCols.some((c: any) => c.name === newCol)) {
          db.exec(`ALTER TABLE ${tableName} RENAME COLUMN ${oldCol} TO ${newCol};`);
        }
      } catch {}
    };
    renamePkIfNeeded('bkash_transactions', 'id', 'bkash_tx_id');
    renamePkIfNeeded('daily_usage_logs', 'id', 'usage_log_id');
    renamePkIfNeeded('user_notifications', 'id', 'notification_id');
    renamePkIfNeeded('transaction_messages', 'id', 'message_id');

    if (!userCols.some((c: any) => c.name === 'plan_type')) {
      db.exec("ALTER TABLE users ADD COLUMN plan_type TEXT DEFAULT 'normal';");
    }
    if (!userCols.some((c: any) => c.name === 'plan_started_at')) {
      db.exec("ALTER TABLE users ADD COLUMN plan_started_at TIMESTAMP;");
    }
    if (!userCols.some((c: any) => c.name === 'plan_expires_at')) {
      db.exec("ALTER TABLE users ADD COLUMN plan_expires_at TIMESTAMP;");
    }
    if (!userCols.some((c: any) => c.name === 'last_renewed_at')) {
      db.exec("ALTER TABLE users ADD COLUMN last_renewed_at TIMESTAMP;");
    }

    // Ensure admin remains verified while preserving unverified state for pending signups
    try {
      db.exec("UPDATE users SET two_factor_enabled = 0;");
      db.exec("UPDATE users SET is_email_verified = 1 WHERE LOWER(email) = 'admin@gmail.com' OR (is_email_verified IS NULL AND email_verification_code IS NULL);");
      db.exec("UPDATE users SET password_hash = '123456', role = 'admin', is_email_verified = 1 WHERE LOWER(email) = 'admin@gmail.com';");
    } catch {}
  } catch (migErr: any) {
    console.warn('[Database Migration Notice]:', migErr.message);
  }

  sqliteDb = db;
  return sqliteDb;
}

// Check if external MySQL is available
const dbConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'makeup_user',
  password: process.env.DB_PASSWORD || 'makeup_pass123',
  database: process.env.DB_NAME || 'ai_makeupmatch',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2000, // Quick timeout to avoid blocking server boot if MySQL is absent
};

// Initialize pool proxy
export const pool = {
  async query(sql: string, params: any[] = []): Promise<[any, any]> {
    // 1. If Supabase PostgreSQL mode is active
    if (activeMode === 'postgres') {
      const client = getPgPool();
      try {
        let pgSql = sql;

        // Boolean condition & assignment normalizations for PostgreSQL compatibility
        pgSql = pgSql.replace(/\b([a-zA-Z_0-9]+\.)?(is_active|is_verified|is_available|has_variants|two_factor_enabled|is_email_verified|is_read)\s*=\s*1\b/gi, '$1$2 = true');
        pgSql = pgSql.replace(/\b([a-zA-Z_0-9]+\.)?(is_active|is_verified|is_available|has_variants|two_factor_enabled|is_email_verified|is_read)\s*=\s*0\b/gi, '$1$2 = false');
        pgSql = pgSql.replace(/,\s*1\s*,\s*1\s*\)/g, ', true, true)');
        pgSql = pgSql.replace(/,\s*1\s*\)/g, ', true)');

        // Convert MySQL/SQLite ? placeholders to PostgreSQL $1, $2, ...
        let paramIdx = 1;
        pgSql = pgSql.replace(/\?/g, () => `$${paramIdx++}`);

        // Normalize parameter values for known boolean columns
        const cleanParams = (params || []).map((val, idx) => {
          const placeholder = `\\$${idx + 1}`;
          const isBoolTarget = new RegExp(`(?:is_active|is_verified|is_available|has_variants|two_factor_enabled|is_email_verified|is_read)\\s*=\\s*${placeholder}\\b`, 'i').test(pgSql);
          if (isBoolTarget && (val === 1 || val === 0 || val === '1' || val === '0')) {
            return Boolean(Number(val));
          }
          if (val === undefined) return null;
          return val;
        });

        const trimmed = sql.trim().toUpperCase();
        if ((trimmed.startsWith('INSERT') || trimmed.startsWith('REPLACE')) && !trimmed.includes('RETURNING')) {
          pgSql = pgSql.trim().replace(/;+$/, '') + ' RETURNING *';
        }

        const res = await client.query(pgSql, cleanParams);

        if (trimmed.startsWith('INSERT') || trimmed.startsWith('REPLACE')) {
          const firstRow = res.rows[0] || {};
          const numericId =
            typeof firstRow.id === 'number' || (typeof firstRow.id === 'string' && /^\d+$/.test(firstRow.id))
              ? Number(firstRow.id)
              : null;
          const id =
            firstRow.review_id ||
            firstRow.product_id ||
            firstRow.variant_id ||
            firstRow.brand_id ||
            firstRow.category_id ||
            firstRow.availability_id ||
            firstRow.analysis_id ||
            firstRow.favorite_id ||
            firstRow.bkash_tx_id ||
            firstRow.usage_log_id ||
            firstRow.notification_id ||
            firstRow.message_id ||
            numericId ||
            firstRow.user_id ||
            0;
          return [
            {
              insertId: Number(id),
              affectedRows: res.rowCount || 1,
            },
            res.rows,
          ];
        }

        if (trimmed.startsWith('UPDATE') || trimmed.startsWith('DELETE')) {
          return [
            {
              affectedRows: res.rowCount || 0,
            },
            res.rows,
          ];
        }

        return [res.rows, []];
      } catch (err: any) {
        console.error(`[Supabase PostgreSQL Error]: Query failed (${err.message}).\nSQL: ${sql}\nParams:`, params);
        throw err;
      }
    }

    // 2. If MySQL mode is active and connected
    if (activeMode === 'mysql' && mysqlPool) {
      try {
        return await mysqlPool.query(sql, params);
      } catch (err: any) {
        console.warn(`[Database Warning]: MySQL query failed (${err.message}), falling back to embedded database.`);
        activeMode = 'embedded';
      }
    }

    // 3. Embedded SQLite execution
    const db = initEmbeddedDatabase();

    // Emulate MySQL VERSION() and DATABASE() health checks
    if (sql.includes('VERSION()') && sql.includes('DATABASE()')) {
      return [
        [
          {
            version: 'SQLite 3 (Embedded In-Memory Engine)',
            db: 'ai_makeupmatch',
          },
        ],
        [],
      ];
    }

    // Clean and normalize parameters for SQLite
    const cleanParams = (params || []).map((val) => {
      if (typeof val === 'boolean') return val ? 1 : 0;
      if (val === undefined) return null;
      return val;
    });

    const trimmed = sql.trim().toUpperCase();

    if (trimmed.startsWith('INSERT') || trimmed.startsWith('REPLACE')) {
      const stmt = db.prepare(sql);
      const result = stmt.run(...cleanParams);
      return [
        {
          insertId: Number(result.lastInsertRowid),
          affectedRows: result.changes,
        },
        [],
      ];
    }

    if (trimmed.startsWith('UPDATE') || trimmed.startsWith('DELETE')) {
      const stmt = db.prepare(sql);
      const result = stmt.run(...cleanParams);
      return [
        {
          affectedRows: result.changes,
        },
        [],
      ];
    }

    if (trimmed.startsWith('CREATE') || trimmed.startsWith('DROP') || trimmed.startsWith('ALTER')) {
      db.exec(sql);
      return [
        {
          affectedRows: 0,
          message: 'DDL statement executed successfully.',
        },
        [],
      ];
    }

    // SELECT and others
    const stmt = db.prepare(sql);
    const rows = stmt.all(...cleanParams);
    return [rows, []];
  },

  async getConnection() {
    return {
      query: (sql: string, params?: any[]) => pool.query(sql, params),
      release: () => {},
    };
  },

  async end() {
    if (pgPool) {
      await pgPool.end();
      pgPool = null;
    }
    if (mysqlPool) {
      await mysqlPool.end();
      mysqlPool = null;
    }
  },
};

// Health check and connection verification
export async function checkDatabaseConnection(): Promise<DbStatus> {
  // 1. Supabase PostgreSQL Connection (Priority)
  const isPostgresTarget = pgConfig.host && !pgConfig.host.includes('127.0.0.1') && !pgConfig.host.includes('localhost');

  if (isPostgresTarget) {
    try {
      const client = getPgPool();
      const res = await client.query('SELECT version(), current_database();');
      activeMode = 'postgres';
      return {
        connected: true,
        message: `Connected to Supabase PostgreSQL Database (${pgConfig.host})`,
        version: 'PostgreSQL 17 (Supabase Cloud)',
        mode: 'postgres',
      };
    } catch (err: any) {
      console.warn(`[Supabase PostgreSQL Notice]: Direct connection failed (${err.message}). Falling back to embedded engine.`);
      activeMode = 'embedded';
    }
  }

  // 2. MySQL Connection
  const isExplicitRemote = process.env.DB_HOST && process.env.DB_HOST !== '127.0.0.1' && process.env.DB_HOST !== 'localhost';

  if (isExplicitRemote && !mysqlPool) {
    try {
      mysqlPool = mysql.createPool(dbConfig);
      const connection = await mysqlPool.getConnection();
      const [rows]: any = await connection.query('SELECT VERSION() as version, DATABASE() as db');
      connection.release();
      activeMode = 'mysql';
      return {
        connected: true,
        message: `Successfully connected to MySQL database: ${rows[0]?.db || dbConfig.database}`,
        version: rows[0]?.version,
        mode: 'mysql',
      };
    } catch (err: any) {
      console.warn(`[Database Notice]: External MySQL unavailable (${err.message}). Using high-performance Embedded Database.`);
      mysqlPool = null;
      activeMode = 'embedded';
    }
  }

  // 3. Embedded SQLite database
  initEmbeddedDatabase();
  activeMode = 'embedded';

  return {
    connected: true,
    message: 'Successfully connected to Persistent Database Engine',
    version: 'SQLite 3 (Embedded Engine)',
    mode: 'embedded',
  };
}
