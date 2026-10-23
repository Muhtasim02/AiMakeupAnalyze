-- =======================================================
-- AI MakeupMatch Production Schema & Master Master Seed
-- Preserves Users, Brands, and Categories
-- All fake mock products removed for fresh authenticated ingestion
-- =======================================================

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'user',
  country VARCHAR(100) DEFAULT 'Bangladesh',
  budget DECIMAL(10,2) DEFAULT 3000.00,
  skin_tone VARCHAR(50) DEFAULT 'Medium',
  undertone VARCHAR(50) DEFAULT 'Warm',
  is_email_verified BOOLEAN DEFAULT 0,
  email_verification_code VARCHAR(10) NULL,
  two_factor_enabled BOOLEAN DEFAULT 0,
  two_factor_code VARCHAR(10) NULL,
  two_factor_expires_at TIMESTAMP NULL,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS brands (
  brand_id INT AUTO_INCREMENT PRIMARY KEY,
  brand_name VARCHAR(150) NOT NULL UNIQUE,
  country_origin VARCHAR(100) NULL,
  website VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  product_id INT AUTO_INCREMENT PRIMARY KEY,
  barcode VARCHAR(32) NULL,
  brand_id INT NOT NULL,
  category_id INT NOT NULL,
  product_name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  price DECIMAL(10,2) NULL,
  currency VARCHAR(10) DEFAULT '৳',
  image_url VARCHAR(500) NULL,
  skin_tone VARCHAR(50) NULL,
  undertone VARCHAR(50) NULL,
  shade_name VARCHAR(100) NULL,
  source_url VARCHAR(500) NULL,
  source_name VARCHAR(100) NULL,
  has_variants BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  verified_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (brand_id) REFERENCES brands(brand_id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product_availability (
  availability_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  country VARCHAR(100) NOT NULL,
  is_available BOOLEAN DEFAULT TRUE,
  purchase_link VARCHAR(500) NULL,
  local_price DECIMAL(10,2) NOT NULL,
  currency VARCHAR(10) DEFAULT '৳',
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS product_variants (
  variant_id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  shade_name VARCHAR(100) NOT NULL,
  shade_number VARCHAR(50) NULL,
  color_family VARCHAR(50) NULL,
  swatch_hex VARCHAR(20) NULL,
  swatch_image_url VARCHAR(500) NULL,
  skin_tone VARCHAR(50) NULL,
  undertone VARCHAR(50) NULL,
  image_url VARCHAR(500) NULL,
  purchase_link VARCHAR(500) NULL,
  is_verified BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  order_number VARCHAR(100) NOT NULL UNIQUE,
  total_amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(10) DEFAULT '৳',
  status VARCHAR(50) DEFAULT 'Delivered',
  items_count INT DEFAULT 1,
  items_summary TEXT NULL,
  shipping_address VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favorites (
  favorite_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_product (user_id, product_id),
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS skin_analysis (
  analysis_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  image_path VARCHAR(500) NULL,
  skin_tone VARCHAR(50) NOT NULL,
  undertone VARCHAR(50) NOT NULL,
  confidence_score DECIMAL(5,2) DEFAULT 87.00,
  explanation TEXT NULL,
  analyzed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  job_id INT AUTO_INCREMENT PRIMARY KEY,
  source_type VARCHAR(50) NOT NULL,
  source_url VARCHAR(500) NULL,
  status VARCHAR(50) NOT NULL,
  items_fetched INT DEFAULT 0,
  items_inserted INT DEFAULT 0,
  items_skipped INT DEFAULT 0,
  log_output TEXT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recommendations (
  recommendation_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  analysis_id INT NULL,
  product_id INT NOT NULL,
  score DECIMAL(5,2) NOT NULL,
  reason TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Users (Real Admin & Verified Profiles)
INSERT INTO users (user_id, name, email, password_hash, role, country, budget, skin_tone, undertone) VALUES
(1, 'System Administrator', 'admin@gmail.com', '$2b$10$y9114apJNWqtJevvbli9iutovtn1USxh5DNYSnVgwQmCjyW.s.63G', 'admin', 'Bangladesh', 10000, 'Medium', 'Warm'),
(2, 'Anika Rahman', 'anika.rahman@example.com', '$2b$10$9QTNpGCDYWqR0uzEasoiCOtEUdqcuFt1efmpUGR8oNCe7DgUj2xAG', 'user', 'Bangladesh', 3000, 'Medium', 'Warm'),
(3, 'Sarah Jenkins', 'sarah.j@example.com', '$2b$10$9QTNpGCDYWqR0uzEasoiCOtEUdqcuFt1efmpUGR8oNCe7DgUj2xAG', 'user', 'United States', 5000, 'Fair', 'Neutral'),
(4, 'Priya Sharma', 'priya.sharma@example.com', '$2b$10$9QTNpGCDYWqR0uzEasoiCOtEUdqcuFt1efmpUGR8oNCe7DgUj2xAG', 'user', 'India', 3500, 'Tan', 'Warm'),
(5, 'Fatima Al-Sayed', 'fatima.s@example.com', '$2b$10$9QTNpGCDYWqR0uzEasoiCOtEUdqcuFt1efmpUGR8oNCe7DgUj2xAG', 'user', 'Bangladesh', 4500, 'Deep', 'Warm');

-- Brands (Verified 42 Brands)
INSERT INTO brands (brand_id, brand_name, country_origin, website) VALUES
(1, 'Maybelline New York', 'United States', 'https://www.maybelline.com'),
(2, 'Fenty Beauty', 'United States', 'https://fentybeauty.com'),
(3, 'NARS Cosmetics', 'France', 'https://www.narscosmetics.com'),
(4, 'MAC Cosmetics', 'Canada', 'https://www.maccosmetics.com'),
(5, 'Rare Beauty', 'United States', 'https://www.rarebeauty.com'),
(6, 'L''Oreal Paris', 'France', 'https://www.lorealparisusa.com'),
(7, 'Estee Lauder', 'United States', 'https://www.esteelauder.com'),
(8, 'Charlotte Tilbury', 'United Kingdom', 'https://www.charlottetilbury.com'),
(9, 'Huda Beauty', 'United Arab Emirates', 'https://hudabeauty.com'),
(10, 'Clinique', 'United States', 'https://www.clinique.com'),
(11, 'Anastasia Beverly Hills', 'United States', 'https://www.anastasiabeverlyhills.com'),
(12, 'Dior Beauty', 'France', 'https://www.dior.com'),
(13, 'Bobbi Brown', 'United States', 'https://www.bobbibrowncosmetics.com'),
(14, 'Laura Mercier', 'France', 'https://www.lauramercier.com'),
(15, 'Make Up For Ever', 'France', 'https://www.makeupforever.com'),
(16, 'Too Faced', 'United States', 'https://www.toofaced.com'),
(17, 'Urban Decay', 'United States', 'https://www.urbandecay.com'),
(18, 'Smashbox', 'United States', 'https://www.smashbox.com'),
(19, 'NYX Professional Makeup', 'United States', 'https://www.nyxcosmetics.com'),
(20, 'e.l.f. Cosmetics', 'United States', 'https://www.elfcosmetics.com'),
(21, 'Wet n Wild', 'United States', 'https://www.wetnwildbeauty.com'),
(22, 'Milani', 'United States', 'https://www.milanicosmetics.com'),
(23, 'Revlon', 'United States', 'https://www.revlon.com'),
(24, 'Covergirl', 'United States', 'https://www.covergirl.com'),
(25, 'Benefit Cosmetics', 'United States', 'https://www.benefitcosmetics.com'),
(26, 'Glossier', 'United States', 'https://www.glossier.com'),
(27, 'IT Cosmetics', 'United States', 'https://www.itcosmetics.com'),
(28, 'Hourglass Cosmetics', 'United States', 'https://www.hourglasscosmetics.com'),
(29, 'Morphe', 'United States', 'https://www.morphe.com'),
(30, 'ColourPop', 'United States', 'https://colourpop.com'),
(31, 'Milk Makeup', 'United States', 'https://milkmakeup.com'),
(32, 'Laura Geller', 'United States', 'https://www.laurageller.com'),
(33, 'Tarte Cosmetics', 'United States', 'https://tartecosmetics.com'),
(34, 'Flormar', 'Turkey', 'https://www.flormar.com'),
(35, 'Lafz', 'Bangladesh', 'https://lafz.com'),
(36, 'Amazon Beauty Hub', 'United States', 'https://www.amazon.com/beauty'),
(37, 'Sephora Collection', 'France', 'https://www.sephora.com'),
(38, 'Ulta Beauty Collection', 'United States', 'https://www.ulta.com'),
(39, 'Shajgoj Curated', 'Bangladesh', 'https://shajgoj.com'),
(40, 'Nykaa Cosmetics', 'India', 'https://www.nykaa.com'),
(41, 'Boots No7', 'United Kingdom', 'https://www.boots.com'),
(42, 'KVD Beauty', 'United States', 'https://kvdveganbeauty.com');

-- Categories (Verified 16 Categories)
INSERT INTO categories (category_id, category_name, description) VALUES
(1, 'Foundation', 'Liquid, cream, and stick foundations calibrated for full, medium, or sheer coverage.'),
(2, 'Concealer', 'Brightening, blemish concealing, and color-correcting botanical liquid formulas.'),
(3, 'Setting Powder', 'Translucent and tinted loose powders engineered for 12h shine control.'),
(4, 'Compact Powder', 'Pressed powder foundations providing velvety matte touch-ups.'),
(5, 'BB Cream', 'Blemish balm hybrids combining SPF hydration with lightweight skin tone matching.'),
(6, 'CC Cream', 'Color-correcting tinted moisturizers combating redness and dullness.'),
(7, 'Primer', 'Hydrating, pore-blurring, and mattifying bases to lock in foundation application.'),
(8, 'Tinted Moisturizer', 'Ultra-breathable sheer dewy coverage for effortless daily wear.'),
(9, 'Bronzer', 'Warm and olive sun-kissed powders sculpted for authentic facial warmth.'),
(10, 'Highlighter', 'Luminous skin-enhancing pigments that catch calibrated daylight.'),
(11, 'Blush', 'Mineral and cream cheek color pigments delivering healthy warmth.'),
(12, 'Lipstick', 'Pigmented velvet, satin, and matte lip color formulas.'),
(13, 'Lip Gloss', 'High-shine, plumping, and hydrating glosses with hyaluronic acid.'),
(14, 'Mascara', 'Volumizing, lengthening, and waterproof lash formulations.'),
(15, 'Eyeliner', 'Precision liquid, waterproof gel, and smudge-resistant pencil eyeliners.'),
(16, 'Eyeshadow', 'Velvety matte and shimmering eyeshadow palettes.');
