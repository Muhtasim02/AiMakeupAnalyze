# Implementation Plan: Admin-Governed Shade Compatibility & Fake Product Removal

Implement strict admin-governed skin tone and undertone compatibility matching, upgrade product ingestion for hex codes and shade swatches without automated guessing, and purge all mock/fake products from the database while preserving user accounts, admin credentials, categories, and brands.

---

## User Review Required

> [!IMPORTANT]
> **Product Removal Confirmation**:
> All existing mock/fake products, variants, and product availability records will be purged from the database as requested. User accounts, admin credentials, categories, brands, and skin quiz preferences will remain intact.
>
> **Matching Rule**:
> AI skin analysis will assess the user's skin tone and undertone, but product recommendations will **strictly** surface only products whose shades the Admin has explicitly marked as compatible with that skin tone and undertone.

---

## Proposed Changes

### 1. Database Product Purge & Clean Slate Setup

#### `src/server/config/db.ts` & SQLite Database
- Purge all rows from `product_variants`, `product_availability`, and `products` tables.
- Update embedded database boot logic so it doesn't automatically re-insert 1,050+ fake products when the table is empty.
- Keep all users, admin credentials, categories, brands, and user profiles completely intact.

---

### 2. Product Importer & Ingestion Service (`src/server/services/ingestionService.ts`)

- **Extract Shade Details & Swatch Hex Codes**:
  - Scrape and extract shade names, hex codes (from CSS styles, background colors, color pickers, data attributes, and canvas elements), and shade images.
- **Admin Exclusive Compatibility**:
  - Stop automated guessing of `skin_tone` and `undertone` on imported products.
  - Set imported shades with `skin_tone: null` and `undertone: null`, designating them for Admin review and assignment.

---

### 3. Admin Dashboard & Shade Management (`src/pages/AdminDashboardPage.tsx`, `src/components/ProductShadesManager.tsx`)

- **Shade Editing & Compatibility Assignment**:
  - Admin can add, edit, and delete shades for any product.
  - Controls for:
    - Shade Name and Shade Number
    - Swatch Hex Code (with color picker and preview)
    - Compatible Skin Tones (Fair, Light, Medium, Tan, Deep, Rich)
    - Compatible Undertones (Warm, Cool, Neutral, Olive, Peach)
    - Swatch image and product link
- **"Needs Admin Review" Filter**:
  - Add a quick filter in the Admin Products table showing newly imported products that need skin tone & undertone compatibility assignment.

---

### 4. Recommendation Engine (`src/server/services/recommendationService.ts` & `src/pages/RecommendationsPage.tsx`)

- **Strict Admin Match Filtering**:
  - Update SQL query and matching logic in `recommendationService.ts`:
    - Only recommend products that have at least one variant/shade where `skin_tone` and `undertone` match the user's detected/selected skin tone and undertone.
    - Exclude products with unassigned or incompatible shades.
- **Recommendations UI Display**:
  - Highlight the exact admin-approved shade name, hex swatch pill, and match reason.
  - Provide a clear, clean empty state when no products have been mapped to a specific skin tone/undertone combination yet, with guidance for the admin.

---

## Verification Plan

### Automated Verification
- Verify app compilation via `compile_applet`.
- Verify database queries and schema integrity.

### Manual Verification
1. **Product Purge Verification**:
   - Open Admin Dashboard -> Products tab -> Verify product count is 0.
   - Verify user accounts, categories, and login functionality are intact.
2. **Product Importer Verification**:
   - Import a test cosmetic product URL.
   - Verify shade names and hex codes are captured.
   - Verify skin tone and undertone remain unassigned until Admin sets them.
3. **Admin Compatibility Configuration**:
   - In Admin Dashboard, edit the imported product's shades.
   - Set shade 1 to "Medium" / "Warm" and shade 2 to "Fair" / "Cool". Save changes.
4. **Recommendation Verification**:
   - Perform skin tone quiz or set profile to "Medium" + "Warm" -> Verify the product appears with shade 1.
   - Switch profile to "Deep" + "Cool" -> Verify the product does not appear, confirming strict admin matching.
