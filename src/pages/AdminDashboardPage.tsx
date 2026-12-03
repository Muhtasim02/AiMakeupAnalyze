import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  Plus,
  Edit2,
  Trash2,
  Search,
  AlertCircle,
  Package,
  Layers,
  CheckCircle2,
  Users,
  Globe,
  RefreshCw,
  ExternalLink,
  Check,
  X,
  Link as LinkIcon,
  DollarSign,
  Sparkles,
  Lock,
  ArrowRight,
  DownloadCloud,
  Upload,
  Camera,
  Palette,
  EyeOff,
  ArrowUpDown,
  CheckSquare,
  Square,
  CreditCard,
} from 'lucide-react';
import { Product, UserProfile } from '../types';
import { ProductShadesManager } from '../components/ProductShadesManager';
import { AdminTransactionsTab } from '../components/AdminTransactionsTab';
import {
  importProductFromUrl,
  fetchAdminUsersOverview,
  AdminUserOverviewItem,
  fetchAdminStats,
  AdminStats,
  login as apiLogin,
  createProduct,
  updateProduct,
  deleteProduct,
  batchDeleteProducts,
  deactivateProduct,
  updateProductAvailability,
  createBrand,
  deleteBrandApi,
  createCategory,
  deleteCategoryApi,
  fetchBrands,
  fetchCategories,
  purgeAllProductsApi,
} from '../services/api';

const STANDARD_BEAUTY_CATEGORIES = [
  { categoryId: 1, categoryName: 'Foundation', description: 'Liquid, cream, powder, and serum foundations', productCount: 0 },
  { categoryId: 2, categoryName: 'Concealer', description: 'Liquid, pot, and wand complexion concealers', productCount: 0 },
  { categoryId: 3, categoryName: 'Setting Powder', description: 'Loose and translucent setting powders', productCount: 0 },
  { categoryId: 4, categoryName: 'Compact Powder', description: 'Pressed and compact powders', productCount: 0 },
  { categoryId: 5, categoryName: 'BB Cream', description: 'Blemish and beauty balm creams', productCount: 0 },
  { categoryId: 6, categoryName: 'CC Cream', description: 'Color correcting complexion creams', productCount: 0 },
  { categoryId: 7, categoryName: 'Tinted Moisturizer', description: 'Lightweight hydrating skin tints', productCount: 0 },
  { categoryId: 8, categoryName: 'Primer', description: 'Complexion perfecting primers', productCount: 0 },
  { categoryId: 9, categoryName: 'Bronzer', description: 'Powder and cream bronzers', productCount: 0 },
  { categoryId: 10, categoryName: 'Highlighter', description: 'Liquid and powder illuminating highlighters', productCount: 0 },
  { categoryId: 11, categoryName: 'Blush', description: 'Powder, cream, and liquid blushes', productCount: 0 },
  { categoryId: 12, categoryName: 'Lipstick', description: 'Matte, satin, and cream lipsticks', productCount: 0 },
  { categoryId: 13, categoryName: 'Lip Gloss', description: 'Shine and plumping lip glosses', productCount: 0 },
  { categoryId: 14, categoryName: 'Mascara', description: 'Volumizing and lengthening mascaras', productCount: 0 },
  { categoryId: 15, categoryName: 'Eyeliner', description: 'Liquid, gel, and pencil eyeliners', productCount: 0 },
  { categoryId: 16, categoryName: 'Eyeshadow', description: 'Eyeshadow palettes and pigments', productCount: 0 },
  { categoryId: 17, categoryName: 'Body Cream', description: 'Complexion body lotions and butter', productCount: 0 },
];

interface AdminDashboardPageProps {
  products: Product[];
  currentUser?: UserProfile;
  onNavigateHome: () => void;
  onRefreshProducts?: () => void;
  onAdminAuthenticated?: (user: UserProfile) => void;
}

type AdminTab = 'products' | 'brands_categories' | 'import' | 'users' | 'transactions';

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  products,
  currentUser,
  onNavigateHome,
  onRefreshProducts,
  onAdminAuthenticated,
}) => {
  // Server-Side Authorization Check: Role must be 'admin' or email admin@gmail.com
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return currentUser?.role === 'admin' || currentUser?.email?.toLowerCase() === 'admin@gmail.com';
  });

  const [adminEmailInput, setAdminEmailInput] = useState<string>('');
  const [adminPasswordInput, setAdminPasswordInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Live Statistics
  const [stats, setStats] = useState<AdminStats>({
    totalProducts: products.length,
    activeProducts: products.length,
    totalBrands: 0,
    totalCategories: 0,
    totalUsers: 0,
  });

  // User Accounts
  const [usersList, setUsersList] = useState<AdminUserOverviewItem[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [isLoadingUsers, setIsLoadingUsers] = useState<boolean>(false);

  // Live Brands & Categories (Instant cache initialization so categories are available with 0 delay)
  const [brands, setBrands] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('admin_cached_brands');
      return cached ? JSON.parse(cached) : [];
    } catch {
      return [];
    }
  });

  const [categories, setCategories] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem('admin_cached_categories');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return STANDARD_BEAUTY_CATEGORIES;
  });

  // Local reactive copy of products for immediate feedback
  const [localProducts, setLocalProducts] = useState<Product[]>(products);

  useEffect(() => {
    setLocalProducts(products);
  }, [products]);

  // Modals & Action Dialogs
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [isAvailabilityModalOpen, setIsAvailabilityModalOpen] = useState(false);
  const [isAddBrandOpen, setIsAddBrandOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);

  // In-UI Confirmation Dialogs (no window.confirm, safe for iframes)
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<Product | null>(null);
  const [deactivateConfirmProduct, setDeactivateConfirmProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isDeactivating, setIsDeactivating] = useState<boolean>(false);
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState<boolean>(false);
  const [isPurgingProducts, setIsPurgingProducts] = useState<boolean>(false);

  // Multi-Product Selection for Bulk Deletion
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState<boolean>(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);

  // Sorting: Latest Added Product (default) vs Oldest Added Product vs Name vs Price
  const [adminSortOrder, setAdminSortOrder] = useState<
    'latest' | 'oldest' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc'
  >('latest');

  // Target product for edit or availability update
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  // Form States: New / Edit Product
  const [formName, setFormName] = useState('');
  const [formBrandId, setFormBrandId] = useState<number>(1);
  const [formCategoryId, setFormCategoryId] = useState<number>(1);
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState<number>(1500);
  const [formCurrency, setFormCurrency] = useState('৳');
  const [formImageUrl, setFormImageUrl] = useState('/src/assets/images/product_foundation_bottle_1791104563365.jpg');
  const [formSkinTone, setFormSkinTone] = useState('Medium');
  const [formUndertone, setFormUndertone] = useState('Warm');
  const [formShadeName, setFormShadeName] = useState('Natural Beige');
  const [formCountry, setFormCountry] = useState('Bangladesh');
  const [formIsAvailable, setFormIsAvailable] = useState(true);
  const [formPurchaseLink, setFormPurchaseLink] = useState('https://shajgoj.com');

  // Multi-Shade Support in Product Creation and Editing
  interface AdminFormShade {
    variantId?: number;
    shadeName: string;
    shadeNumber?: string;
    swatchHex?: string;
    swatchImageUrl?: string;
    skinTone?: string | null;
    undertone?: string | null;
    imageUrl?: string;
    purchaseLink?: string;
    isVerified: boolean;
  }

  const [formShades, setFormShades] = useState<AdminFormShade[]>([
    {
      shadeName: 'Natural Beige',
      shadeNumber: '220',
      swatchHex: '#D4A373',
      swatchImageUrl: '',
      skinTone: 'Medium',
      undertone: 'Warm',
      imageUrl: '',
      purchaseLink: '',
      isVerified: true,
    },
  ]);

  // Form States: Availability & Price
  const [availCountry, setAvailCountry] = useState('Bangladesh');
  const [availIsAvailable, setAvailIsAvailable] = useState(true);
  const [availPrice, setAvailPrice] = useState<number>(1500);
  const [availPurchaseLink, setAvailPurchaseLink] = useState('https://shajgoj.com');

  // Form States: Brand
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandOrigin, setNewBrandOrigin] = useState('Bangladesh');
  const [newBrandWebsite, setNewBrandWebsite] = useState('https://');

  // Form States: Category
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDescription, setNewCategoryDescription] = useState('');

  // Search Filter for Product list
  const [adminSearch, setAdminSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Unified Product Importer State
  const [importUrlInput, setImportUrlInput] = useState<string>('');
  const [isImportingUrl, setIsImportingUrl] = useState<boolean>(false);
  const [importPreview, setImportPreview] = useState<any | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [isSavingImport, setIsSavingImport] = useState<boolean>(false);
  const [isCustomCategoryMode, setIsCustomCategoryMode] = useState<boolean>(false);
  const [customCategoryInput, setCustomCategoryInput] = useState<string>('');
  const [isCustomBrandMode, setIsCustomBrandMode] = useState<boolean>(false);
  const [customBrandInput, setCustomBrandInput] = useState<string>('');

  // Category & Brand Deletion & Dynamic Refresh State
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: number | string; name: string } | null>(null);
  const [isDeletingCategory, setIsDeletingCategory] = useState<boolean>(false);
  const [brandToDelete, setBrandToDelete] = useState<{ id: number | string; name: string } | null>(null);
  const [isDeletingBrand, setIsDeletingBrand] = useState<boolean>(false);
  const [isRefreshingMeta, setIsRefreshingMeta] = useState<boolean>(false);

  // Update authentication status when currentUser changes
  useEffect(() => {
    if (currentUser?.role === 'admin' || currentUser?.email?.toLowerCase() === 'admin@gmail.com') {
      setIsAdminAuthenticated(true);
    }
  }, [currentUser]);

  // Load registered users from database
  const loadUsers = async () => {
    setIsLoadingUsers(true);
    try {
      const userAccounts = await fetchAdminUsersOverview();
      if (Array.isArray(userAccounts)) {
        setUsersList(userAccounts);
        setStats((prev) => ({
          ...prev,
          totalUsers: userAccounts.length,
        }));
      }
    } catch (err: any) {
      console.warn('Failed to load user accounts:', err.message);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const isMetaLoadingRef = useRef(false);

  // Load Metadata when authenticated (cached + background revalidation)
  const loadMeta = async () => {
    if (!isAdminAuthenticated || isMetaLoadingRef.current) return;
    isMetaLoadingRef.current = true;
    setIsRefreshingMeta(true);
    try {
      const [brs, cats, statData] = await Promise.all([
        fetchBrands().catch(() => []),
        fetchCategories().catch(() => []),
        fetchAdminStats().catch(() => null),
      ]);
      if (Array.isArray(brs) && brs.length > 0) {
        setBrands(brs);
        try { localStorage.setItem('admin_cached_brands', JSON.stringify(brs)); } catch {}
        if (!formBrandId || formBrandId === 1) {
          setFormBrandId(Number(brs[0].brandId || brs[0].brand_id));
        }
      }
      if (Array.isArray(cats) && cats.length > 0) {
        setCategories(cats);
        try { localStorage.setItem('admin_cached_categories', JSON.stringify(cats)); } catch {}
        const catIds = cats.map((c) => Number(c.categoryId || c.category_id));
        if (!catIds.includes(formCategoryId)) {
          setFormCategoryId(catIds[0]);
        }
      }
      if (statData) setStats(statData);
    } catch (err: any) {
      console.warn('Metadata load notice:', err.message);
    } finally {
      setIsRefreshingMeta(false);
      isMetaLoadingRef.current = false;
    }
  };

  useEffect(() => {
    if (isAdminAuthenticated) {
      loadMeta();
      loadUsers();
    }
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (isAdminAuthenticated && activeTab === 'users' && usersList.length === 0) {
      loadUsers();
    }
  }, [activeTab, isAdminAuthenticated]);

  // Handle Admin Login submission
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmailInput.trim() || !adminPasswordInput.trim()) {
      setAuthError('Please enter both email and password.');
      return;
    }

    setIsAuthenticating(true);
    setAuthError(null);

    try {
      const result = await apiLogin(adminEmailInput.trim(), adminPasswordInput.trim());
      if (result?.user?.role === 'admin') {
        setIsAdminAuthenticated(true);
        if (onAdminAuthenticated) {
          onAdminAuthenticated({
            id: String(result.user.userId),
            name: result.user.name,
            email: result.user.email,
            role: 'admin',
            country: result.user.country || 'Bangladesh',
            budget: result.user.budget || 3000,
            currency: '৳',
            skinTone: result.user.skinTone || 'Medium',
            undertone: result.user.undertone || 'Warm',
            savedFavoriteIds: [],
            compareListIds: [],
          });
        }
        setNotification({ type: 'success', message: 'Administrator authorized successfully.' });
      } else {
        setAuthError('Access denied: Your account does not have administrative privileges.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Device Photo Upload Handler
  const handleDevicePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setNotification({ type: 'error', message: 'Please select an image file (JPG, PNG, WebP).' });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setNotification({ type: 'error', message: 'Image size should be under 15MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setFormImageUrl(base64);
      setFormShades((prev) =>
        prev.map((s) => ({
          ...s,
          imageUrl: (!s.imageUrl || s.imageUrl.includes('product_foundation_bottle')) ? base64 : s.imageUrl,
        }))
      );
      setNotification({ type: 'success', message: 'Photo loaded from device ready for catalog.' });
    };
    reader.readAsDataURL(file);
  };

  // Add Product Submit (Optimistic & fast)
  const handleCreateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setNotification({ type: 'error', message: 'Product name is required.' });
      return;
    }

    const payload = {
      name: formName.trim(),
      brandId: Number(formBrandId),
      categoryId: Number(formCategoryId),
      description: formDescription,
      price: Number(formPrice),
      currency: formCurrency,
      imageUrl: formImageUrl,
      skinTone: formShades[0]?.skinTone || formSkinTone,
      undertone: formShades[0]?.undertone || formUndertone,
      shadeName: formShades[0]?.shadeName || formShadeName,
      country: formCountry,
      isAvailable: formIsAvailable,
      purchaseLink: formPurchaseLink.trim() || undefined,
      sourceUrl: formPurchaseLink.trim() || undefined,
      variants: formShades,
    };

    // Close modal and reset form immediately for instant response
    setIsAddProductOpen(false);
    resetProductForm();
    setNotification({
      type: 'success',
      message: `Product "${payload.name}" saving to catalog...`,
    });

    try {
      const created = await createProduct(payload);
      if (created) {
        setLocalProducts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      }
      setNotification({
        type: 'success',
        message: `Product "${payload.name}" with ${payload.variants.length} shades added to database successfully.`,
      });
      if (onRefreshProducts) onRefreshProducts();
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to create product: ${err.message}` });
    }
  };

  // Edit Product Submit (Optimistic & fast)
  const handleUpdateProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    try {
      const prodId = Number(selectedProduct.productId || String(selectedProduct.id || '').replace('prod_', ''));
      if (!prodId || isNaN(prodId)) {
        throw new Error('Invalid product identification number.');
      }

      // Propagate the updated formImageUrl to all shades unless they have an individual swatch
      const resolvedShades = formShades.map((s) => ({
        ...s,
        imageUrl: formImageUrl || s.imageUrl,
      }));

      const matchedBrand = brands.find((b) => Number(b.brandId || b.brand_id) === Number(formBrandId));
      const matchedCategory = categories.find((c) => Number(c.categoryId || c.category_id) === Number(formCategoryId));

      // Optimistically update localProducts immediately (0ms lag)
      setLocalProducts((prev) =>
        prev.map((p) => {
          const currentId = Number(p.productId || String(p.id || '').replace('prod_', ''));
          if (currentId === prodId) {
            return {
              ...p,
              name: formName.trim(),
              brand: matchedBrand?.brandName || matchedBrand?.brand_name || p.brand,
              brandId: Number(formBrandId),
              category: matchedCategory?.categoryName || matchedCategory?.category_name || p.category,
              categoryId: Number(formCategoryId),
              description: formDescription,
              price: Number(formPrice),
              currency: formCurrency,
              imageUrl: formImageUrl,
              image: formImageUrl,
              shade: resolvedShades[0]?.shadeName || formShadeName,
              shadeName: resolvedShades[0]?.shadeName || formShadeName,
              skinTone: resolvedShades[0]?.skinTone || formSkinTone,
              undertone: resolvedShades[0]?.undertone || formUndertone,
              purchaseLink: formPurchaseLink.trim() || p.purchaseLink,
              sourceUrl: formPurchaseLink.trim() || p.sourceUrl,
              variants: resolvedShades.map((v, i) => ({
                variantId: v.variantId || prodId + i,
                productId: prodId,
                shadeName: v.shadeName,
                shadeNumber: v.shadeNumber,
                swatchHex: v.swatchHex,
                swatchImageUrl: v.swatchImageUrl,
                skinTone: v.skinTone,
                undertone: v.undertone,
                imageUrl: v.imageUrl || formImageUrl,
                purchaseLink: v.purchaseLink || formPurchaseLink,
                isVerified: v.isVerified,
                isActive: true,
              })),
              variantCount: resolvedShades.length,
              hasVariants: resolvedShades.length > 1,
            };
          }
          return p;
        })
      );

      setIsEditProductOpen(false);
      setSelectedProduct(null);
      setNotification({
        type: 'success',
        message: `Product "${formName}" and ${resolvedShades.length} shade(s) updated successfully in the database and website.`,
      });

      // Background persist
      await updateProduct(prodId, {
        name: formName.trim(),
        brandId: Number(formBrandId),
        categoryId: Number(formCategoryId),
        description: formDescription,
        price: Number(formPrice),
        currency: formCurrency,
        imageUrl: formImageUrl,
        skinTone: resolvedShades[0]?.skinTone || formSkinTone,
        undertone: resolvedShades[0]?.undertone || formUndertone,
        shadeName: resolvedShades[0]?.shadeName || formShadeName,
        purchaseLink: formPurchaseLink.trim() || undefined,
        sourceUrl: formPurchaseLink.trim() || undefined,
        officialUrl: formPurchaseLink.trim() || undefined,
        variants: resolvedShades,
      });

      if (onRefreshProducts) onRefreshProducts();
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to update product: ${err.message}` });
    }
  };

  // Open In-UI Permanent Delete Dialog
  const handleDeleteProduct = (product: Product) => {
    setDeleteConfirmProduct(product);
  };

  // Confirm Permanent Delete Action (Optimistic & fast)
  const handleConfirmDeleteProduct = async () => {
    if (!deleteConfirmProduct) return;
    const product = deleteConfirmProduct;
    const prodId = Number(product.productId || String(product.id || '').replace('prod_', ''));
    if (!prodId || isNaN(prodId)) {
      setNotification({ type: 'error', message: 'Invalid product identification number.' });
      setDeleteConfirmProduct(null);
      return;
    }

    // Immediately remove from UI and close modal
    setDeleteConfirmProduct(null);
    setLocalProducts((prev) =>
      prev.filter((p) => {
        const currentId = Number(p.productId || String(p.id || '').replace('prod_', ''));
        return currentId !== prodId && p.id !== product.id && p.id !== `prod_${prodId}`;
      })
    );
    setNotification({
      type: 'success',
      message: `Product "${product.name}" was permanently removed from database, admin console, and storefront catalog.`,
    });

    setIsDeleting(true);
    try {
      await deleteProduct(prodId);
      if (onRefreshProducts) onRefreshProducts();
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to delete product: ${err.message}` });
      setLocalProducts((prev) => [product, ...prev]);
    } finally {
      setIsDeleting(false);
    }
  };

  // Open In-UI Deactivate Dialog
  const handleDeactivate = (product: Product) => {
    setDeactivateConfirmProduct(product);
  };

  // Confirm Deactivate Action
  const handleConfirmDeactivateProduct = async () => {
    if (!deactivateConfirmProduct) return;
    const product = deactivateConfirmProduct;
    const prodId = Number(product.productId || String(product.id || '').replace('prod_', ''));
    if (!prodId || isNaN(prodId)) {
      setNotification({ type: 'error', message: 'Invalid product identification number.' });
      setDeactivateConfirmProduct(null);
      return;
    }

    setIsDeactivating(true);
    try {
      await deactivateProduct(prodId);
      setLocalProducts((prev) =>
        prev.filter((p) => {
          const currentId = Number(p.productId || String(p.id || '').replace('prod_', ''));
          return currentId !== prodId && p.id !== product.id;
        })
      );
      setNotification({
        type: 'success',
        message: `Product "${product.name}" deactivated and safely hidden from storefront catalog.`,
      });
      setDeactivateConfirmProduct(null);
      if (onRefreshProducts) await onRefreshProducts();
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to deactivate: ${err.message}` });
    } finally {
      setIsDeactivating(false);
    }
  };

  // Confirm Purge All Products Action
  const handlePurgeAllProducts = async () => {
    setIsPurgingProducts(true);
    try {
      const res = await purgeAllProductsApi();
      setLocalProducts([]);
      setStats((prev) => ({
        ...prev,
        totalProducts: 0,
        activeProducts: 0,
      }));
      setNotification({
        type: 'success',
        message: res.message || 'All products have been purged from the catalog. Real accounts, brands, and categories are preserved.',
      });
      setIsPurgeModalOpen(false);
      if (onRefreshProducts) await onRefreshProducts();
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to purge products: ${err.message}` });
    } finally {
      setIsPurgingProducts(false);
    }
  };

  // Update Availability Submit
  const handleUpdateAvailabilitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    try {
      const prodId = selectedProduct.productId || Number(selectedProduct.id?.replace('prod_', ''));
      await updateProductAvailability(prodId, {
        country: availCountry,
        isAvailable: availIsAvailable,
        localPrice: Number(availPrice),
        currency: formCurrency,
        purchaseLink: availPurchaseLink,
      });

      setNotification({ type: 'success', message: `Availability updated for ${availCountry}.` });
      setIsAvailabilityModalOpen(false);
      setSelectedProduct(null);
      if (onRefreshProducts) onRefreshProducts();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to update availability: ${err.message}` });
    }
  };

  // Create Brand Submit
  const handleCreateBrandSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBrandName.trim()) return;

    try {
      await createBrand({
        brandName: newBrandName.trim(),
        countryOrigin: newBrandOrigin.trim(),
        website: newBrandWebsite.trim(),
      });
      setNotification({ type: 'success', message: `Brand "${newBrandName}" added.` });
      setIsAddBrandOpen(false);
      setNewBrandName('');
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to add brand: ${err.message}` });
    }
  };

  // Create Category Submit
  const handleCreateCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;

    try {
      await createCategory({
        categoryName: newCategoryName.trim(),
        description: newCategoryDescription.trim(),
      });
      setNotification({ type: 'success', message: `Category "${newCategoryName}" added.` });
      setIsAddCategoryOpen(false);
      setNewCategoryName('');
      setNewCategoryDescription('');
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to add category: ${err.message}` });
    }
  };

  // Confirm Delete Category Action
  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    setIsDeletingCategory(true);
    try {
      await deleteCategoryApi(categoryToDelete.id);
      setCategories((prev) => prev.filter((c) => (c.categoryId || c.category_id) !== categoryToDelete.id));
      setNotification({
        type: 'success',
        message: `Category "${categoryToDelete.name}" deleted successfully from database.`,
      });
      setCategoryToDelete(null);
      await loadMeta();
      if (onRefreshProducts) await onRefreshProducts();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to delete category: ${err.message}` });
    } finally {
      setIsDeletingCategory(false);
    }
  };

  const handleConfirmDeleteBrand = async () => {
    if (!brandToDelete) return;
    setIsDeletingBrand(true);
    try {
      await deleteBrandApi(brandToDelete.id);
      setBrands((prev) => prev.filter((b) => (b.brandId || b.brand_id) !== brandToDelete.id));
      setNotification({
        type: 'success',
        message: `Brand "${brandToDelete.name}" deleted successfully from database.`,
      });
      setBrandToDelete(null);
      await loadMeta();
      if (onRefreshProducts) await onRefreshProducts();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to delete brand: ${err.message}` });
    } finally {
      setIsDeletingBrand(false);
    }
  };

  // Unified Product Importer: Step 1 - Fetch Preview
  const handleFetchPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrlInput.trim() || !importUrlInput.startsWith('http')) {
      setImportError('Please provide a valid HTTP/HTTPS product URL.');
      return;
    }

    setIsImportingUrl(true);
    setImportError(null);
    setImportPreview(null);

    try {
      const res = await importProductFromUrl({
        url: importUrlInput.trim(),
        autoSave: false,
      });

      if (res?.data) {
        const item = res.data;

        // Check if fetched brand matches an existing brand in database
        const matchingBrand = brands.find(
          (b) => (b.brandName || b.brand_name)?.toLowerCase() === item.brandName?.toLowerCase()
        );
        if (matchingBrand) {
          item.brandName = matchingBrand.brandName || matchingBrand.brand_name;
          setIsCustomBrandMode(false);
          setCustomBrandInput('');
        } else if (item.brandName && item.brandName.trim()) {
          setIsCustomBrandMode(true);
          setCustomBrandInput(item.brandName.trim());
        } else if (brands.length > 0) {
          item.brandName = brands[0].brandName || brands[0].brand_name;
          setIsCustomBrandMode(false);
          setCustomBrandInput('');
        } else {
          setIsCustomBrandMode(true);
          setCustomBrandInput('Maybelline');
        }

        // Check if fetched category matches an existing category in database
        const matchingCat = categories.find(
          (c) => (c.categoryName || c.category_name)?.toLowerCase() === item.categoryName?.toLowerCase()
        );
        if (matchingCat) {
          item.categoryName = matchingCat.categoryName || matchingCat.category_name;
          setIsCustomCategoryMode(false);
          setCustomCategoryInput('');
        } else {
          // If not in database, prepare custom category mode (only created in DB upon saving)
          setIsCustomCategoryMode(true);
          setCustomCategoryInput(item.categoryName || 'Foundation');
        }
        setImportPreview(item);
      } else {
        setImportError('No structured product information could be extracted from this URL.');
      }
    } catch (err: any) {
      setImportError(err.message || 'Failed to extract product preview.');
    } finally {
      setIsImportingUrl(false);
    }
  };

  // Unified Product Importer: Step 2 - Confirm & Save
  const handleConfirmSaveImport = async () => {
    if (!importPreview) return;

    setIsSavingImport(true);
    try {
      const sanitizedImageUrl = importPreview.imageUrl?.trim() || null;
      // Sync shades so they receive the genuine image URL instead of stale placeholders
      const syncedShades = (importPreview.shades || []).map((s: any) => ({
        ...s,
        imageUrl: (!s.imageUrl || s.imageUrl.includes('product_foundation_bottle') || s.imageUrl.trim() === '')
          ? sanitizedImageUrl || undefined
          : s.imageUrl,
      }));

      const finalBrandName = isCustomBrandMode
        ? (customBrandInput.trim() || importPreview.brandName || 'Maybelline')
        : (importPreview.brandName || (brands[0]?.brandName || brands[0]?.brand_name) || 'Maybelline');

      const finalCategoryName = isCustomCategoryMode
        ? (customCategoryInput.trim() || importPreview.categoryName || 'Foundation')
        : (importPreview.categoryName || (categories[0]?.categoryName || categories[0]?.category_name) || 'Foundation');

      const payload = {
        ...importPreview,
        brandName: finalBrandName,
        categoryName: finalCategoryName,
        imageUrl: sanitizedImageUrl,
        shades: syncedShades,
      };

      const res = await importProductFromUrl({
        url: importPreview.sourceUrl || importUrlInput,
        autoSave: true,
        customData: payload,
      });

      setNotification({
        type: 'success',
        message: `Successfully imported "${importPreview.productName}" into product catalog (ID #${res?.productId}).`,
      });
      setImportPreview(null);
      if (onRefreshProducts) {
        try {
          await onRefreshProducts();
        } catch (rfErr) {
          console.warn('Silent refresh products notice:', rfErr);
        }
      }
      loadMeta();
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to save product: ${err.message}` });
    } finally {
      setIsSavingImport(false);
    }
  };

  const resetProductForm = () => {
    setFormName('');
    setFormDescription('');
    setFormPrice(1500);
    setFormShadeName('Natural Beige');
    setFormSkinTone('Medium');
    setFormUndertone('Warm');
    setFormImageUrl('/src/assets/images/product_foundation_bottle_1791104563365.jpg');
    setFormPurchaseLink('https://shajgoj.com');
    if (brands.length > 0) {
      setFormBrandId(Number(brands[0].brandId || brands[0].brand_id || 1));
    }
    if (categories.length > 0) {
      setFormCategoryId(Number(categories[0].categoryId || categories[0].category_id || 21));
    }
    setFormShades([
      {
        shadeName: 'Natural Beige',
        shadeNumber: '220',
        swatchHex: '#D4A373',
        swatchImageUrl: '',
        skinTone: 'Medium',
        undertone: 'Warm',
        imageUrl: '',
        purchaseLink: '',
        isVerified: true,
      },
    ]);
  };

  const openEditModal = (p: Product) => {
    setSelectedProduct(p);
    setFormName(p.name);
    setFormDescription(p.description || '');
    setFormPrice(p.price || 1500);
    setFormCurrency(p.currency || '৳');
    setFormImageUrl(p.imageUrl || p.image || '');
    setFormSkinTone(p.skinTone || 'Medium');
    setFormUndertone(p.undertone || 'Warm');
    setFormShadeName(p.shade || p.shadeName || '');

    const resolvedBrandId = p.brandId
      ? Number(p.brandId)
      : (brands.find((b) => (b.brandName || b.brand_name)?.toLowerCase() === p.brand?.toLowerCase())?.brandId
         || brands.find((b) => (b.brandName || b.brand_name)?.toLowerCase() === p.brand?.toLowerCase())?.brand_id
         || brands[0]?.brandId || brands[0]?.brand_id || 1);

    const resolvedCategoryId = p.categoryId
      ? Number(p.categoryId)
      : (categories.find((c) => (c.categoryName || c.category_name)?.toLowerCase() === p.category?.toLowerCase())?.categoryId
         || categories.find((c) => (c.categoryName || c.category_name)?.toLowerCase() === p.category?.toLowerCase())?.category_id
         || categories[0]?.categoryId || categories[0]?.category_id || 21);

    setFormBrandId(Number(resolvedBrandId));
    setFormCategoryId(Number(resolvedCategoryId));
    setFormPurchaseLink(p.purchaseLink || p.sourceUrl || p.officialUrl || '');

    // Map existing variants if present, otherwise populate from parent product
    if (p.variants && p.variants.length > 0) {
      setFormShades(
        p.variants.map((v) => ({
          variantId: v.variantId,
          shadeName: v.shadeName,
          shadeNumber: v.shadeNumber || '',
          swatchHex: v.swatchHex || '',
          swatchImageUrl: v.swatchImageUrl || '',
          skinTone: (v.skinTone as string) || p.skinTone || 'Medium',
          undertone: (v.undertone as string) || p.undertone || 'Warm',
          imageUrl: v.imageUrl || '',
          purchaseLink: v.purchaseLink || '',
          isVerified: v.isVerified ?? true,
        }))
      );
    } else {
      setFormShades([
        {
          shadeName: p.shade || p.shadeName || 'Default Shade',
          shadeNumber: '',
          swatchHex: p.shadeHex || '',
          swatchImageUrl: '',
          skinTone: p.skinTone || 'Medium',
          undertone: p.undertone || 'Warm',
          imageUrl: p.imageUrl || p.image || '',
          purchaseLink: p.purchaseLink || '',
          isVerified: p.isVerified ?? true,
        },
      ]);
    }

    setIsEditProductOpen(true);
  };

  const openAvailabilityModal = (p: Product) => {
    setSelectedProduct(p);
    setAvailPrice(p.price || 1500);
    setAvailCountry(p.country || 'Bangladesh');
    setAvailIsAvailable(p.isAvailableInCountry ?? true);
    setAvailPurchaseLink(p.sourceUrl || 'https://shajgoj.com');
    setIsAvailabilityModalOpen(true);
  };

  const filteredProducts = useMemo(() => {
    const list = localProducts.filter((p) => {
      const matchesSearch =
        !adminSearch.trim() ||
        p.name.toLowerCase().includes(adminSearch.toLowerCase()) ||
        p.brand.toLowerCase().includes(adminSearch.toLowerCase()) ||
        (p.shade && p.shade.toLowerCase().includes(adminSearch.toLowerCase()));

      const matchesCategory =
        categoryFilter === 'All' ||
        p.category.toLowerCase() === categoryFilter.toLowerCase();

      return matchesSearch && matchesCategory;
    });

    const getNumericId = (p: Product) => {
      if (typeof p.productId === 'number') return p.productId;
      const num = parseInt(String(p.id).replace('prod_', ''), 10);
      return isNaN(num) ? 0 : num;
    };

    return [...list].sort((a, b) => {
      if (adminSortOrder === 'latest') {
        return getNumericId(b) - getNumericId(a);
      }
      if (adminSortOrder === 'oldest') {
        return getNumericId(a) - getNumericId(b);
      }
      if (adminSortOrder === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (adminSortOrder === 'name-desc') {
        return b.name.localeCompare(a.name);
      }
      if (adminSortOrder === 'price-asc') {
        return (a.price || 0) - (b.price || 0);
      }
      if (adminSortOrder === 'price-desc') {
        return (b.price || 0) - (a.price || 0);
      }
      return 0;
    });
  }, [localProducts, adminSearch, categoryFilter, adminSortOrder]);

  // Bulk Selection Handlers
  const handleToggleSelectAll = () => {
    if (selectedProductIds.length === filteredProducts.length && filteredProducts.length > 0) {
      setSelectedProductIds([]);
    } else {
      setSelectedProductIds(filteredProducts.map((p) => p.id));
    }
  };

  const handleToggleSelectProduct = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleClearSelection = () => {
    setSelectedProductIds([]);
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedProductIds.length === 0) return;
    setIsBulkDeleting(true);
    try {
      await batchDeleteProducts(selectedProductIds);
      setLocalProducts((prev) => prev.filter((p) => !selectedProductIds.includes(p.id)));
      setNotification({
        type: 'success',
        message: `Successfully deleted ${selectedProductIds.length} products and their variants from database.`,
      });
      setSelectedProductIds([]);
      setIsBulkDeleteModalOpen(false);
      if (onRefreshProducts) {
        try {
          await onRefreshProducts();
        } catch (rfErr) {
          console.warn('Silent refresh products notice:', rfErr);
        }
      }
      loadMeta();
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: `Failed to delete selected products: ${err.message}`,
      });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // ----------------------------------------------------
  // Unauthenticated / Permission Gate
  // ----------------------------------------------------
  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 sm:p-10 border border-stone-200/90 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-amber-50 text-amber-800 rounded-2xl flex items-center justify-center mx-auto border border-amber-200/70">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-serif-display font-bold text-stone-950">
              Administrator Access
            </h1>
            <p className="text-xs text-stone-600 max-w-xs mx-auto leading-relaxed">
              Administrative credentials are required to manage product catalogs, brand metadata, and application users.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700">Admin Email</label>
              <input
                type="email"
                required
                value={adminEmailInput}
                onChange={(e) => setAdminEmailInput(e.target.value)}
                placeholder="Enter admin email address"
                className="w-full text-xs bg-white border border-stone-300 rounded-xl px-3 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-700">Admin Password</label>
              <input
                type="password"
                required
                value={adminPasswordInput}
                onChange={(e) => setAdminPasswordInput(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full text-xs bg-white border border-stone-300 rounded-xl px-3 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
              />
            </div>

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full py-3 px-4 bg-stone-950 hover:bg-stone-800 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            >
              {isAuthenticating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>Authenticate Admin</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-stone-100 text-center">
            <button
              onClick={onNavigateHome}
              className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
            >
              Return to Public Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // Authorized Admin View
  // ----------------------------------------------------
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-stone-200">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1 rounded-full mb-2 border border-amber-200">
            <Shield className="w-3.5 h-3.5 text-amber-700" />
            <span>Admin Management Console</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-stone-950">
            Application Administration
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Maintain catalog products, manage brands & categories, import items, and review users.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (onRefreshProducts) onRefreshProducts();
              loadMeta();
              setNotification({ type: 'success', message: 'Data refreshed.' });
            }}
            className="px-3.5 py-2 text-xs font-medium text-stone-700 bg-white border border-stone-200 rounded-xl hover:bg-stone-50 flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            onClick={onNavigateHome}
            className="px-3.5 py-2 text-xs font-medium text-stone-700 bg-stone-100 rounded-xl hover:bg-stone-200 cursor-pointer"
          >
            View Store
          </button>
        </div>
      </div>

      {/* Notification Toast */}
      {notification && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-stone-400 hover:text-stone-600 cursor-pointer ml-4"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Core Application Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium">Catalog Products</span>
            <Package className="w-4 h-4 text-amber-700" />
          </div>
          <div className="text-2xl font-bold text-stone-900">
            {stats.totalProducts !== undefined ? stats.totalProducts : localProducts.length}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">Active & verified entries</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium">Brands</span>
            <Globe className="w-4 h-4 text-stone-600" />
          </div>
          <div className="text-2xl font-bold text-stone-900">
            {brands.length || stats.totalBrands || 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">Verified beauty brands</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium">Categories</span>
            <Layers className="w-4 h-4 text-stone-600" />
          </div>
          <div className="text-2xl font-bold text-stone-900">
            {categories.length || stats.totalCategories || 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">Cosmetic categories</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium">Registered Users</span>
            <Users className="w-4 h-4 text-stone-600" />
          </div>
          <div className="text-2xl font-bold text-stone-900">
            {usersList.length || stats.totalUsers || 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">User accounts</div>
        </div>
      </div>

      {/* Admin Tab Navigation */}
      <div className="flex border-b border-stone-200 gap-2 sm:gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('products')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'products'
              ? 'border-stone-950 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Product Catalog</span>
        </button>

        <button
          onClick={() => setActiveTab('brands_categories')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'brands_categories'
              ? 'border-stone-950 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Brands & Categories</span>
        </button>

        <button
          onClick={() => setActiveTab('import')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'import'
              ? 'border-stone-950 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <DownloadCloud className="w-4 h-4" />
          <span>Product Importer</span>
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'users'
              ? 'border-stone-950 text-stone-950'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Registered Users</span>
        </button>

        <button
          onClick={() => setActiveTab('transactions')}
          className={`pb-3 text-xs sm:text-sm font-semibold transition-colors border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'transactions'
              ? 'border-[#E2136E] text-[#E2136E]'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Transactions</span>
        </button>
      </div>

      {/* ---------------------------------------------------- */}
      {/* TAB 1: PRODUCT CATALOG */}
      {/* ---------------------------------------------------- */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <input
                  type="text"
                  placeholder="Search products by title, brand, or shade..."
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  className="w-full text-xs bg-white border border-stone-200 rounded-xl pl-9 pr-3 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs bg-white border border-stone-200 rounded-xl px-3 py-2.5 text-stone-800 focus:outline-none cursor-pointer"
              >
                <option value="All">All Categories</option>
                {Array.from(
                  new Set([
                    ...categories.map((c) => c.categoryName || c.category_name),
                    ...localProducts.map((p) => p.category).filter(Boolean),
                  ])
                )
                  .filter(Boolean)
                  .sort()
                  .map((catName) => (
                    <option key={catName} value={catName}>
                      {catName}
                    </option>
                  ))}
              </select>

              {/* Sort by Dropdown: Latest Added Product vs Oldest Added Product */}
              <div className="flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 shadow-2xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <select
                  value={adminSortOrder}
                  onChange={(e) => setAdminSortOrder(e.target.value as any)}
                  className="text-xs bg-transparent text-stone-800 font-medium focus:outline-none cursor-pointer border-none pr-1"
                  title="Sort products"
                >
                  <option value="latest">Latest Added Product</option>
                  <option value="oldest">Oldest Added Product</option>
                  <option value="name-asc">Name: A to Z</option>
                  <option value="name-desc">Name: Z to A</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPurgeModalOpen(true)}
                className="px-3.5 py-2.5 bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs whitespace-nowrap"
                title="Purge all fake products to start with clean catalog"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Purge All</span>
              </button>

              <button
                onClick={() => {
                  resetProductForm();
                  setIsAddProductOpen(true);
                }}
                className="px-4 py-2.5 bg-stone-950 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Product</span>
              </button>
            </div>
          </div>

          {/* BULK ACTION BAR (Visible when 1 or more products are selected) */}
          {selectedProductIds.length > 0 && (
            <div className="bg-stone-950 text-white px-5 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-lg border border-stone-800 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-lg bg-amber-400 text-stone-950 flex items-center justify-center text-xs font-bold font-mono">
                  {selectedProductIds.length}
                </div>
                <div className="text-xs font-semibold text-white">
                  <span>{selectedProductIds.length === 1 ? '1 product selected' : `${selectedProductIds.length} products selected`}</span>
                  <span className="text-stone-400 font-normal ml-1.5 hidden sm:inline">(ready for bulk actions)</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Deselect All
                </button>
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteModalOpen(true)}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedProductIds.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* Product Table */}
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-stone-700">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-medium">
                  <tr>
                    <th className="py-3 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedProductIds.length === filteredProducts.length && filteredProducts.length > 0}
                        onChange={handleToggleSelectAll}
                        title="Select or deselect all visible products"
                        className="w-4 h-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900 cursor-pointer accent-stone-900"
                      />
                    </th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Brand</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Shades & Swatches</th>
                    <th className="py-3 px-4">Tone / Undertone</th>
                    <th className="py-3 px-4">Price</th>
                    <th className="py-3 px-4">Availability</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-14 text-center">
                        <div className="max-w-md mx-auto space-y-3">
                          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
                            <Package className="w-6 h-6" />
                          </div>
                          <div>
                            <h4 className="font-bold text-stone-900 text-sm">Product Catalog is Clean & Ready</h4>
                            <p className="text-stone-500 text-xs mt-1 leading-relaxed">
                              All fake products have been removed. Use the Product Importer to import authentic products, extract shade hex colors, and configure skin tone compatibilities.
                            </p>
                          </div>
                          <div className="flex items-center justify-center gap-2 pt-2">
                            <button
                              onClick={() => setActiveTab('import')}
                              className="px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <DownloadCloud className="w-3.5 h-3.5" />
                              <span>Go to Product Importer</span>
                            </button>
                            <button
                              onClick={() => {
                                resetProductForm();
                                setIsAddProductOpen(true);
                              }}
                              className="px-4 py-2 bg-white border border-stone-200 text-stone-700 rounded-xl text-xs font-semibold hover:bg-stone-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add Product Manually</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.slice(0, 50).map((p) => {
                      const isSelected = selectedProductIds.includes(p.id);
                      return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-amber-50/80 hover:bg-amber-100/60' : 'hover:bg-stone-50/70'
                        }`}
                      >
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleSelectProduct(p.id)}
                            title={`Select ${p.name}`}
                            className="w-4 h-4 rounded border-stone-300 text-stone-900 focus:ring-stone-900 cursor-pointer accent-stone-900"
                          />
                        </td>
                        <td className="py-3 px-4 flex items-center gap-3">
                          <img
                            src={p.imageUrl || p.image || '/images/product_foundation_bottle_1791104563365.jpg'}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 object-cover rounded-lg border border-stone-200 shrink-0 bg-stone-50"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80';
                            }}
                          />
                          <div className="font-semibold text-stone-900 max-w-[200px] truncate" title={p.name}>
                            {p.name}
                          </div>
                        </td>
                        <td className="py-3 px-4">{p.brand}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[11px] text-stone-700">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="space-y-1">
                            <div className="font-medium text-stone-900 text-[11px] flex items-center gap-1.5">
                              <span>{p.variants && p.variants.length > 0 ? `${p.variants.length} Shade${p.variants.length > 1 ? 's' : ''}` : (p.shade || p.shadeName || '1 Shade')}</span>
                            </div>
                            {p.variants && p.variants.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap max-w-[150px]">
                                {p.variants.slice(0, 5).map((v: any, vi: number) => (
                                  <span
                                    key={vi}
                                    title={`${v.shadeName}${v.swatchHex ? ` (${v.swatchHex})` : ''} - ${v.skinTone || 'Unassigned'} / ${v.undertone || 'Unassigned'}`}
                                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0 inline-block"
                                    style={{ backgroundColor: v.swatchHex || '#D4A373' }}
                                  />
                                ))}
                                {p.variants.length > 5 && (
                                  <span className="text-[10px] text-stone-400 font-mono">+{p.variants.length - 5}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[11px]">
                          {p.skinTone && p.undertone ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-medium">
                              {p.skinTone} / {p.undertone}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 font-medium border border-amber-200">
                              Admin Setup Needed
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold text-stone-900">
                          {p.currency || '৳'} {p.price?.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => openAvailabilityModal(p)}
                            className="text-[11px] text-stone-600 hover:text-stone-900 hover:underline cursor-pointer flex items-center gap-1"
                          >
                            <span>{p.isAvailableInCountry ? 'Available' : 'Unavailable'}</span>
                            <Edit2 className="w-3 h-3 text-stone-400" />
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditModal(p)}
                              className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg cursor-pointer"
                              title="Edit product & shades"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeactivate(p)}
                              className="p-1.5 text-stone-400 hover:text-amber-800 hover:bg-amber-50 rounded-lg cursor-pointer"
                              title="Deactivate / Hide from store"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              className="p-1.5 text-stone-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              title="Delete product permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {filteredProducts.length > 50 && (
              <div className="p-3 bg-stone-50 border-t border-stone-200 text-center text-[11px] text-stone-500">
                Showing first 50 of {filteredProducts.length} items. Use search to locate specific records.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* TAB 2: BRANDS & CATEGORIES */}
      {/* ---------------------------------------------------- */}
      {activeTab === 'brands_categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Brands Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-950 flex items-center gap-2">
                  <span>Beauty Brands ({brands.length})</span>
                  {isRefreshingMeta && <RefreshCw className="w-3.5 h-3.5 animate-spin text-stone-500" />}
                </h2>
                <p className="text-xs text-stone-500">Verified manufacturer catalogs</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadMeta}
                  disabled={isRefreshingMeta}
                  className="px-2.5 py-1.5 border border-stone-200 text-stone-700 bg-white rounded-xl text-xs font-semibold hover:bg-stone-50 cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                  title="Refresh brands from database"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingMeta ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={() => setIsAddBrandOpen(true)}
                  className="px-3 py-1.5 bg-stone-950 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Brand</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 max-h-[500px] overflow-y-auto shadow-xs">
              {brands.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  No brands found. Click "Add Brand" or import products to populate brands.
                </div>
              ) : (
                brands.map((b) => {
                  const bId = b.brandId || b.brand_id;
                  const bName = b.brandName || b.brand_name;
                  const count = b.productCount || b.product_count || 0;
                  return (
                    <div key={bId} className="p-3.5 text-xs flex items-center justify-between gap-3 hover:bg-stone-50/60 transition-colors">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-900">{bName}</span>
                          <span className="px-2 py-0.5 bg-stone-100 text-stone-600 rounded-full text-[10px] font-medium border border-stone-200">
                            {count} products
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                          Origin: {b.countryOrigin || b.country_origin || 'International'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {b.website && (
                          <a
                            href={b.website}
                            target="_blank"
                            rel="noreferrer"
                            className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 transition-colors"
                            title={`Visit ${bName} website`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setBrandToDelete({ id: bId, name: bName })}
                          className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title={`Delete ${bName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Categories Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-950 flex items-center gap-2">
                  <span>Cosmetic Categories ({categories.length})</span>
                  {isRefreshingMeta && <RefreshCw className="w-3.5 h-3.5 animate-spin text-stone-500" />}
                </h2>
                <p className="text-xs text-stone-500">Classification taxonomy synced with product catalog</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadMeta}
                  disabled={isRefreshingMeta}
                  className="px-2.5 py-1.5 border border-stone-200 text-stone-700 bg-white rounded-xl text-xs font-semibold hover:bg-stone-50 cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                  title="Refresh categories from database"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingMeta ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={() => setIsAddCategoryOpen(true)}
                  className="px-3 py-1.5 bg-stone-950 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Category</span>
                </button>
              </div>
            </div>

            <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 max-h-[500px] overflow-y-auto shadow-xs">
              {categories.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  No categories found. Click "Add Category" or import products to populate categories.
                </div>
              ) : (
                categories.map((c) => {
                  const catId = c.categoryId || c.category_id;
                  const catName = c.categoryName || c.category_name;
                  const count = c.productCount || c.product_count || 0;
                  return (
                    <div key={catId} className="p-3.5 text-xs flex items-center justify-between gap-3 hover:bg-stone-50/60 transition-colors">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-900">{catName}</span>
                          <span className="px-2 py-0.5 bg-stone-100 text-stone-600 rounded-full text-[10px] font-medium border border-stone-200">
                            {count} products
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                          {c.description || 'Standard cosmetic makeup category'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCategoryToDelete({ id: catId, name: catName })}
                        className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                        title={`Delete ${catName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* TAB 3: UNIFIED PRODUCT IMPORTER */}
      {/* ---------------------------------------------------- */}
      {activeTab === 'import' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-semibold text-stone-950 flex items-center gap-2">
                <DownloadCloud className="w-5 h-5 text-amber-800" />
                <span>Unified Product Importer</span>
              </h2>
              <p className="text-xs text-stone-600 mt-1">
                Import and verify cosmetic products from Daraz, Sephora, Amazon, Shajgoj, or brand websites using structured metadata extraction.
              </p>
            </div>

            {/* Step 1: Input URL */}
            <form onSubmit={handleFetchPreview} className="space-y-3">
              <label className="text-xs font-semibold text-stone-700">Product Page Source URL</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={importUrlInput}
                  onChange={(e) => setImportUrlInput(e.target.value)}
                  placeholder="https://www.daraz.com.bd/products/maybelline-fit-me-..."
                  className="flex-1 text-xs bg-white border border-stone-300 rounded-xl px-3 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
                <button
                  type="submit"
                  disabled={isImportingUrl}
                  className="px-4 py-2.5 bg-stone-950 text-white rounded-xl text-xs font-semibold hover:bg-stone-800 cursor-pointer disabled:opacity-50 flex items-center gap-2 whitespace-nowrap shadow-xs"
                >
                  {isImportingUrl ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Extracting...</span>
                    </>
                  ) : (
                    <>
                      <span>Preview Product</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {importError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            {/* Step 2 & 3: Preview, Validation & Confirmation */}
            {importPreview && (
              <div className="pt-4 border-t border-stone-200 space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                    Extracted Product Preview
                  </span>
                  <span className="text-[11px] px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full font-medium">
                    Verified Source
                  </span>
                </div>

                {/* Duplicate Product Alert */}
                {importPreview.isDuplicate && (
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>Existing Product Detected:</strong> A product matching this formula already exists in your catalog (ID #{importPreview.duplicateProductId}). Confirming will update existing shades and add any newly extracted variants without creating duplicates.
                    </div>
                  </div>
                )}

                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200/80">
                    <span className="font-bold text-xs text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                      <span>Product Attributes (Editable Before Import)</span>
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Configure price & category prior to database commit
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Product Name */}
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                        Product Title / Formulation Name
                      </label>
                      <input
                        type="text"
                        value={importPreview.productName || ''}
                        onChange={(e) => setImportPreview({ ...importPreview, productName: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-medium text-stone-900"
                        placeholder="Product Name"
                      />
                    </div>

                    {/* Brand Selection & Custom Brand Creation */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-semibold text-stone-700">
                          Brand Selection
                        </label>
                        {isCustomBrandMode ? (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomBrandMode(false);
                              if (brands.length > 0) {
                                const defaultBrand = brands[0].brandName || brands[0].brand_name;
                                setImportPreview({ ...importPreview, brandName: defaultBrand });
                              }
                            }}
                            className="text-[10px] text-amber-800 hover:underline font-semibold cursor-pointer"
                          >
                            ← Choose existing brand ({brands.length})
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomBrandMode(true);
                              setCustomBrandInput(importPreview.brandName || '');
                            }}
                            className="text-[10px] text-amber-800 hover:underline font-semibold cursor-pointer"
                          >
                            + New Brand
                          </button>
                        )}
                      </div>

                      {isCustomBrandMode ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={customBrandInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomBrandInput(val);
                              setImportPreview({ ...importPreview, brandName: val });
                            }}
                            className="w-full px-3 py-2 text-xs bg-amber-50/60 border border-amber-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-semibold text-amber-950"
                            placeholder="Type brand name (e.g. Fenty Beauty, MAC, L'Oréal)"
                          />
                        </div>
                      ) : (
                        <select
                          value={importPreview.brandName || ''}
                          onChange={(e) => {
                            if (e.target.value === '__NEW__') {
                              setIsCustomBrandMode(true);
                              setCustomBrandInput('');
                            } else {
                              setImportPreview({ ...importPreview, brandName: e.target.value });
                            }
                          }}
                          className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-semibold text-stone-900 cursor-pointer"
                        >
                          {brands.map((b) => {
                            const name = b.brandName || b.brand_name;
                            return (
                              <option key={b.brandId || b.brand_id || name} value={name}>
                                {name} ({b.country || 'Global'})
                              </option>
                            );
                          })}
                          <option value="__NEW__">+ Add Custom / New Brand...</option>
                        </select>
                      )}
                    </div>

                    {/* Price & Currency */}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-700 mb-1 flex items-center justify-between">
                        <span>Price & Currency (Editable)</span>
                        <span className="text-amber-800 text-[10px] font-bold">Live Calibrated</span>
                      </label>
                      <div className="flex gap-2">
                        <select
                          value={importPreview.currency || '৳'}
                          onChange={(e) => setImportPreview({ ...importPreview, currency: e.target.value })}
                          className="px-2.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-bold text-stone-900 shrink-0 cursor-pointer"
                        >
                          <option value="৳">৳ BDT</option>
                          <option value="$">$ USD</option>
                          <option value="£">£ GBP</option>
                          <option value="€">€ EUR</option>
                          <option value="₹">₹ INR</option>
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={importPreview.price !== null && importPreview.price !== undefined ? importPreview.price : ''}
                          onChange={(e) =>
                            setImportPreview({
                              ...importPreview,
                              price: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-bold text-stone-900"
                          placeholder="e.g. 1850"
                        />
                      </div>
                    </div>

                    {/* Category Selection & New Category Creation */}
                    <div className="sm:col-span-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-[11px] font-semibold text-stone-700">
                          Category Selection
                        </label>
                        {isCustomCategoryMode ? (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomCategoryMode(false);
                              if (categories.length > 0) {
                                const defaultName = categories[0].categoryName || categories[0].category_name;
                                setImportPreview({ ...importPreview, categoryName: defaultName });
                              }
                            }}
                            className="text-[11px] text-amber-800 hover:underline font-semibold cursor-pointer"
                          >
                            ← Choose from {categories.length} existing categories
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomCategoryMode(true);
                              setCustomCategoryInput(importPreview.categoryName || '');
                            }}
                            className="text-[11px] text-amber-800 hover:underline font-semibold cursor-pointer"
                          >
                            + Enter New Category
                          </button>
                        )}
                      </div>

                      {isCustomCategoryMode ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={customCategoryInput}
                            onChange={(e) => {
                              const val = e.target.value;
                              setCustomCategoryInput(val);
                              setImportPreview({ ...importPreview, categoryName: val });
                            }}
                            className="w-full px-3 py-2 text-xs bg-amber-50/60 border border-amber-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-semibold text-amber-950"
                            placeholder="Type new category name (e.g. Lip Gloss, Setting Spray, Serum Foundation)"
                          />
                          <p className="text-[11px] text-amber-800">
                            ✨ <strong>New Category Note:</strong> This category is not in the database yet. It will only be created in the catalog when you confirm and save this product.
                          </p>
                        </div>
                      ) : (
                        <select
                          value={importPreview.categoryName || ''}
                          onChange={(e) => {
                            if (e.target.value === '__NEW__') {
                              setIsCustomCategoryMode(true);
                              setCustomCategoryInput('');
                            } else {
                              setImportPreview({ ...importPreview, categoryName: e.target.value });
                            }
                          }}
                          className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 font-semibold text-stone-900 cursor-pointer"
                        >
                          {categories.map((c) => {
                            const name = c.categoryName || c.category_name;
                            return (
                              <option key={c.categoryId || c.category_id || name} value={name}>
                                {name} ({c.productCount || c.product_count || 0} products)
                              </option>
                            );
                          })}
                          <option value="__NEW__">+ Add Custom / New Category...</option>
                        </select>
                      )}
                    </div>

                    {/* Image URL with Thumbnail Preview */}
                    <div className="sm:col-span-2 flex items-center gap-3">
                      {importPreview.imageUrl ? (
                        <img
                          src={importPreview.imageUrl}
                          alt={importPreview.productName}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 object-cover rounded-xl border border-stone-200 shrink-0 bg-white shadow-2xs"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80';
                          }}
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl border border-dashed border-stone-300 bg-stone-100 flex items-center justify-center text-stone-400 text-[10px] shrink-0">
                          No Img
                        </div>
                      )}
                      <div className="flex-1">
                        <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                          Product Image URL
                        </label>
                        <input
                          type="url"
                          value={importPreview.imageUrl || ''}
                          onChange={(e) => {
                            const newImg = e.target.value;
                            setImportPreview({
                              ...importPreview,
                              imageUrl: newImg,
                              shades: (importPreview.shades || []).map((s: any) => ({
                                ...s,
                                imageUrl: (!s.imageUrl || s.imageUrl.includes('product_foundation_bottle') || s.imageUrl === importPreview.imageUrl)
                                  ? newImg
                                  : s.imageUrl,
                              })),
                            });
                          }}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-amber-700 text-stone-700"
                          placeholder="https://..."
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Interactive Multi-Shade Editor & Preview before saving */}
                <ProductShadesManager
                  shades={importPreview.shades || []}
                  onChange={(updatedShades) => {
                    setImportPreview({
                      ...importPreview,
                      shades: updatedShades,
                    });
                  }}
                  defaultSkinTone={importPreview.skinTone || 'Medium'}
                  defaultUndertone={importPreview.undertone || 'Warm'}
                  defaultImageUrl={importPreview.imageUrl}
                />

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setImportPreview(null)}
                    className="px-4 py-2 border border-stone-200 text-stone-600 text-xs font-medium rounded-xl hover:bg-stone-50 cursor-pointer"
                  >
                    Discard Preview
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSaveImport}
                    disabled={isSavingImport}
                    className="px-5 py-2 bg-stone-950 text-white text-xs font-semibold rounded-xl hover:bg-stone-800 cursor-pointer flex items-center gap-2 shadow-xs disabled:opacity-50"
                  >
                    {isSavingImport ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving to Database...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Confirm & Add to Catalog</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* TAB 4: REGISTERED USERS */}
      {/* ---------------------------------------------------- */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-stone-950">Database Registered Accounts</h2>
                <span className="px-2 py-0.5 bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold rounded-full">
                  {usersList.length} Total
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Live database user records with calibrated complexions and roles.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadUsers}
                disabled={isLoadingUsers}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-xl text-xs font-medium transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                title="Reload users from database"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingUsers ? 'animate-spin text-[#A33E5D]' : 'text-stone-500'}`} />
                <span>{isLoadingUsers ? 'Refreshing...' : 'Refresh Users'}</span>
              </button>
            </div>
          </div>

          {/* User Metrics & Quick Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200 shadow-2xs">
            <div className="relative flex-1">
              <input
                type="text"
                value={userSearchQuery}
                onChange={(e) => setUserSearchQuery(e.target.value)}
                placeholder="Search accounts by name, email, country, or role..."
                className="w-full text-xs bg-stone-50 border border-stone-200 rounded-xl pl-9 pr-3 py-2 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400"
              />
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
            </div>

            <div className="flex items-center gap-3 text-xs text-stone-600 px-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Admins: <strong>{usersList.filter((u) => u.role === 'admin').length}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span>Users: <strong>{usersList.filter((u) => u.role !== 'admin').length}</strong></span>
              </div>
            </div>
          </div>

          {/* User Table */}
          <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-stone-700">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-medium">
                  <tr>
                    <th className="py-3 px-4">User ID</th>
                    <th className="py-3 px-4">Account Member</th>
                    <th className="py-3 px-4">System Role</th>
                    <th className="py-3 px-4">Complexion Profile</th>
                    <th className="py-3 px-4">Country & Budget</th>
                    <th className="py-3 px-4">Joined Date</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {usersList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-stone-500 text-xs">
                        {isLoadingUsers ? (
                          <div className="flex flex-col items-center justify-center gap-2">
                            <RefreshCw className="w-5 h-5 animate-spin text-stone-400" />
                            <span>Loading registered users from database...</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <p className="font-semibold text-stone-700">No user accounts found in database.</p>
                            <p className="text-[11px] text-stone-400">New signups will immediately appear here.</p>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    usersList
                      .filter((u) => {
                        if (!userSearchQuery.trim()) return true;
                        const q = userSearchQuery.toLowerCase();
                        return (
                          u.name?.toLowerCase().includes(q) ||
                          u.email?.toLowerCase().includes(q) ||
                          u.country?.toLowerCase().includes(q) ||
                          u.role?.toLowerCase().includes(q) ||
                          String(u.userId).includes(q)
                        );
                      })
                      .map((u) => (
                        <tr key={u.userId} className="hover:bg-stone-50/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-[11px] text-stone-500 font-medium">
                            #{u.userId}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-full bg-stone-900 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                                {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                              </div>
                              <div>
                                <div className="font-semibold text-stone-900">{u.name}</div>
                                <div className="text-[11px] text-stone-500 font-mono">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                                u.role === 'admin'
                                  ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                  : 'bg-stone-100 text-stone-700 border border-stone-200'
                              }`}
                            >
                              {u.role || 'user'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <span className="font-medium text-stone-800">{u.skinTone || 'Medium'}</span>
                              <span className="text-stone-300">•</span>
                              <span className="text-stone-600">{u.undertone || 'Warm'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-[11px]">
                              <div className="text-stone-800 font-medium">{u.country || 'Bangladesh'}</div>
                              {u.budget && <div className="text-stone-400">Budget: ৳{u.budget.toLocaleString()}</div>}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-stone-500 text-[11px]">
                            {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'Recent'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                              Active
                            </span>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* TAB 5: bKASH TRANSACTIONS & PLAN VERIFICATION */}
      {/* ---------------------------------------------------- */}
      {activeTab === 'transactions' && (
        <AdminTransactionsTab
          onNotify={(type, message) => setNotification({ type, message })}
        />
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: ADD PRODUCT */}
      {/* ---------------------------------------------------- */}
      {isAddProductOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-950">Add Product to Catalog</h3>
              <button
                onClick={() => setIsAddProductOpen(false)}
                className="text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProductSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Fit Me Matte + Poreless Foundation"
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Brand *</label>
                  <select
                    value={formBrandId}
                    onChange={(e) => setFormBrandId(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    {brands.map((b) => (
                      <option key={b.brandId || b.brand_id} value={b.brandId || b.brand_id}>
                        {b.brandName || b.brand_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700">Category *</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.categoryId || c.category_id} value={c.categoryId || c.category_id}>
                        {c.categoryName || c.category_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Price (BDT / Currency) *</label>
                  <input
                    type="number"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700">Shade Name</label>
                  <input
                    type="text"
                    value={formShadeName}
                    onChange={(e) => setFormShadeName(e.target.value)}
                    placeholder="e.g. 220 Natural Beige"
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Skin Tone Suitability</label>
                  <select
                    value={formSkinTone}
                    onChange={(e) => setFormSkinTone(e.target.value)}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    <option value="Very Fair">Very Fair</option>
                    <option value="Fair">Fair</option>
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Tan">Tan</option>
                    <option value="Deep">Deep</option>
                    <option value="Universal">Universal / All</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-stone-700">Undertone</label>
                  <select
                    value={formUndertone}
                    onChange={(e) => setFormUndertone(e.target.value)}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    <option value="Warm">Warm</option>
                    <option value="Cool">Cool</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Olive">Olive</option>
                    <option value="Universal">Universal</option>
                  </select>
                </div>
              </div>

              {/* Device Photo Upload & Image Selection */}
              <div className="space-y-1.5">
                <label className="font-semibold text-stone-700 block">Product Photo *</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start p-3 bg-stone-50 rounded-2xl border border-stone-200">
                  <div className="w-20 h-20 rounded-xl border border-stone-200 bg-white flex items-center justify-center overflow-hidden shrink-0 relative group shadow-2xs">
                    {formImageUrl ? (
                      <>
                        <img
                          src={formImageUrl}
                          alt="Preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setFormImageUrl('')}
                          className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                          title="Remove photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <Camera className="w-6 h-6 text-stone-300" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2 w-full text-xs">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 bg-stone-900 text-white hover:bg-stone-800 rounded-xl text-xs font-semibold transition-colors shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>Upload Photo from Device</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleDevicePhotoChange}
                      />
                    </label>
                    <div className="text-[11px] text-stone-500">
                      Upload high-res photo from your phone/computer, or paste URL below.
                    </div>
                    <input
                      type="text"
                      value={formImageUrl.startsWith('data:') ? 'Photo loaded from your device (Base64 ready)' : formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="Or enter image URL (https://...)"
                      className="w-full border border-stone-300 bg-white rounded-xl px-3 py-1.5 text-xs text-stone-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Product Source Link (Where product is coming from) */}
              <div>
                <label className="font-semibold text-stone-700 block">
                  Product Source Link / Store URL (Where product is coming from)
                </label>
                <div className="relative mt-1">
                  <LinkIcon className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="url"
                    value={formPurchaseLink}
                    onChange={(e) => setFormPurchaseLink(e.target.value)}
                    placeholder="https://www.sephora.com/product/... or https://daraz.com.bd/..."
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 rounded-xl text-stone-900 text-xs focus:outline-none focus:ring-1 focus:ring-stone-900"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Shoppers clicking "Details" on the product card will be taken directly to this store link.
                </p>
              </div>

              {/* Multi-Shade Manager */}
              <ProductShadesManager
                shades={formShades}
                onChange={setFormShades}
                defaultSkinTone={formSkinTone}
                defaultUndertone={formUndertone}
                defaultImageUrl={formImageUrl}
              />

              <div>
                <label className="font-semibold text-stone-700">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAddProductOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-stone-950 text-white rounded-xl font-semibold hover:bg-stone-800 cursor-pointer"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: EDIT PRODUCT */}
      {/* ---------------------------------------------------- */}
      {isEditProductOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-5 border border-stone-200 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-950">Edit Product Information</h3>
              <button
                onClick={() => {
                  setIsEditProductOpen(false);
                  setSelectedProduct(null);
                }}
                className="text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateProductSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Product Name *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Brand *</label>
                  <select
                    value={formBrandId}
                    onChange={(e) => setFormBrandId(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    {brands.map((b) => {
                      const bId = Number(b.brandId || b.brand_id);
                      return (
                        <option key={bId} value={bId}>
                          {b.brandName || b.brand_name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-stone-700">Category *</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    {categories.map((c) => {
                      const cId = Number(c.categoryId || c.category_id);
                      return (
                        <option key={cId} value={cId}>
                          {c.categoryName || c.category_name}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Price *</label>
                  <input
                    type="number"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700">Shade Name</label>
                  <input
                    type="text"
                    value={formShadeName}
                    onChange={(e) => setFormShadeName(e.target.value)}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700">Skin Tone</label>
                  <select
                    value={formSkinTone}
                    onChange={(e) => setFormSkinTone(e.target.value)}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    <option value="Very Fair">Very Fair</option>
                    <option value="Fair">Fair</option>
                    <option value="Light">Light</option>
                    <option value="Medium">Medium</option>
                    <option value="Tan">Tan</option>
                    <option value="Deep">Deep</option>
                    <option value="Universal">Universal</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-stone-700">Undertone</label>
                  <select
                    value={formUndertone}
                    onChange={(e) => setFormUndertone(e.target.value)}
                    className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                  >
                    <option value="Warm">Warm</option>
                    <option value="Cool">Cool</option>
                    <option value="Neutral">Neutral</option>
                    <option value="Olive">Olive</option>
                    <option value="Universal">Universal</option>
                  </select>
                </div>
              </div>

              {/* Device Photo Upload & Image Selection */}
              <div className="space-y-1.5">
                <label className="font-semibold text-stone-700 block">Product Photo *</label>
                <div className="flex flex-col sm:flex-row gap-3 items-start p-3 bg-stone-50 rounded-2xl border border-stone-200">
                  <div className="w-20 h-20 rounded-xl border border-stone-200 bg-white flex items-center justify-center overflow-hidden shrink-0 relative group shadow-2xs">
                    {formImageUrl ? (
                      <>
                        <img
                          src={formImageUrl}
                          alt="Preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=400&auto=format&fit=crop&q=80';
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setFormImageUrl('')}
                          className="absolute inset-0 bg-black/60 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                          title="Remove photo"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <Camera className="w-6 h-6 text-stone-300" />
                    )}
                  </div>

                  <div className="flex-1 space-y-2 w-full text-xs">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 bg-stone-900 text-white hover:bg-stone-800 rounded-xl text-xs font-semibold transition-colors shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      <span>Upload New Photo from Device</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleDevicePhotoChange}
                      />
                    </label>
                    <div className="text-[11px] text-stone-500">
                      Upload high-res photo from your phone/computer, or paste URL below.
                    </div>
                    <input
                      type="text"
                      value={formImageUrl.startsWith('data:') ? 'Photo loaded from your device (Base64 ready)' : formImageUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormImageUrl(val);
                        setFormShades((prev) =>
                          prev.map((s) => ({
                            ...s,
                            imageUrl: (!s.imageUrl || s.imageUrl.includes('product_foundation_bottle') || s.imageUrl === formImageUrl)
                              ? val
                              : s.imageUrl,
                          }))
                        );
                      }}
                      placeholder="Or enter image URL (https://...)"
                      className="w-full border border-stone-300 bg-white rounded-xl px-3 py-1.5 text-xs text-stone-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Product Source Link (Where product is coming from) */}
              <div>
                <label className="font-semibold text-stone-700 block">
                  Product Source Link / Store URL (Where product is coming from)
                </label>
                <div className="relative mt-1">
                  <LinkIcon className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="url"
                    value={formPurchaseLink}
                    onChange={(e) => setFormPurchaseLink(e.target.value)}
                    placeholder="https://www.sephora.com/product/... or https://daraz.com.bd/..."
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 rounded-xl text-stone-900 text-xs focus:outline-none focus:ring-1 focus:ring-stone-900"
                  />
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Shoppers clicking "Details" on the product card will be taken directly to this store link.
                </p>
              </div>

              {/* Multi-Shade Manager */}
              <ProductShadesManager
                shades={formShades}
                onChange={setFormShades}
                defaultSkinTone={formSkinTone}
                defaultUndertone={formUndertone}
                defaultImageUrl={formImageUrl}
              />

              <div>
                <label className="font-semibold text-stone-700">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    if (selectedProduct) {
                      setIsEditProductOpen(false);
                      handleDeleteProduct(selectedProduct);
                    }
                  }}
                  className="px-3.5 py-2 text-red-600 hover:text-white hover:bg-red-600 border border-red-200 hover:border-red-600 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Product</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditProductOpen(false)}
                    className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl hover:bg-stone-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-stone-950 text-white rounded-xl font-semibold hover:bg-stone-800 cursor-pointer"
                  >
                    Update Product
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: AVAILABILITY & COUNTRY PRICE */}
      {/* ---------------------------------------------------- */}
      {isAvailabilityModalOpen && selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 border border-stone-200 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="text-base font-bold text-stone-950">Country Availability & Price</h3>
                <p className="text-xs text-stone-500 truncate max-w-xs">{selectedProduct.name}</p>
              </div>
              <button
                onClick={() => setIsAvailabilityModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateAvailabilitySubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Country *</label>
                <select
                  value={availCountry}
                  onChange={(e) => setAvailCountry(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                >
                  <option value="Bangladesh">Bangladesh</option>
                  <option value="United States">United States</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Canada">Canada</option>
                  <option value="Australia">Australia</option>
                  <option value="India">India</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-stone-700">Local Country Price *</label>
                <input
                  type="number"
                  required
                  value={availPrice}
                  onChange={(e) => setAvailPrice(Number(e.target.value))}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="availCheck"
                  checked={availIsAvailable}
                  onChange={(e) => setAvailIsAvailable(e.target.checked)}
                  className="rounded text-stone-900 focus:ring-stone-900"
                />
                <label htmlFor="availCheck" className="font-medium text-stone-800 cursor-pointer">
                  In Stock & Available in this Country
                </label>
              </div>

              <div>
                <label className="font-semibold text-stone-700">Direct Purchase Link</label>
                <input
                  type="url"
                  value={availPurchaseLink}
                  onChange={(e) => setAvailPurchaseLink(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAvailabilityModalOpen(false)}
                  className="px-4 py-2 border border-stone-200 text-stone-600 rounded-xl hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-stone-950 text-white rounded-xl font-semibold hover:bg-stone-800 cursor-pointer"
                >
                  Save Availability
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: ADD BRAND */}
      {/* ---------------------------------------------------- */}
      {isAddBrandOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 border border-stone-200 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-950">Add Brand</h3>
              <button onClick={() => setIsAddBrandOpen(false)} className="text-stone-400 hover:text-stone-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateBrandSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Brand Name *</label>
                <input
                  type="text"
                  required
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="e.g. Fenty Beauty"
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Country Origin</label>
                <input
                  type="text"
                  value={newBrandOrigin}
                  onChange={(e) => setNewBrandOrigin(e.target.value)}
                  placeholder="e.g. United States"
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Official Website</label>
                <input
                  type="url"
                  value={newBrandWebsite}
                  onChange={(e) => setNewBrandWebsite(e.target.value)}
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAddBrandOpen(false)}
                  className="px-3 py-1.5 border border-stone-200 text-stone-600 rounded-xl"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-stone-950 text-white rounded-xl font-semibold">
                  Save Brand
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: ADD CATEGORY */}
      {/* ---------------------------------------------------- */}
      {isAddCategoryOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 border border-stone-200 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-950">Add Category</h3>
              <button onClick={() => setIsAddCategoryOpen(false)} className="text-stone-400 hover:text-stone-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCategorySubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Category Name *</label>
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g. Setting Spray"
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Description</label>
                <textarea
                  rows={2}
                  value={newCategoryDescription}
                  onChange={(e) => setNewCategoryDescription(e.target.value)}
                  placeholder="Category purpose..."
                  className="w-full mt-1 border border-stone-300 rounded-xl px-3 py-2 text-stone-900 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAddCategoryOpen(false)}
                  className="px-3 py-1.5 border border-stone-200 text-stone-600 rounded-xl"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 bg-stone-950 text-white rounded-xl font-semibold">
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM CATEGORY DELETION */}
      {/* ---------------------------------------------------- */}
      {categoryToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl animate-fadeIn">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-200">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Delete Category from Database?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Are you sure you want to remove <span className="font-semibold text-stone-900">"{categoryToDelete.name}"</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-600 space-y-1">
              <div>Category: <strong className="text-stone-900">{categoryToDelete.name}</strong></div>
              <div className="text-[11px] text-stone-500">
                Any existing products assigned to this category will remain intact in the database catalog.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isDeletingCategory}
                onClick={() => setCategoryToDelete(null)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingCategory}
                onClick={handleConfirmDeleteCategory}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isDeletingCategory ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting Category...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Category</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM BRAND DELETION */}
      {/* ---------------------------------------------------- */}
      {brandToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl animate-fadeIn">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-200">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Delete Brand from Database?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Are you sure you want to remove <span className="font-semibold text-stone-900">"{brandToDelete.name}"</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-600 space-y-1">
              <div>Brand: <strong className="text-stone-900">{brandToDelete.name}</strong></div>
              <div className="text-[11px] text-stone-500">
                Any existing products assigned to this brand will remain intact in the database catalog.
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isDeletingBrand}
                onClick={() => setBrandToDelete(null)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingBrand}
                onClick={handleConfirmDeleteBrand}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isDeletingBrand ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting Brand...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Brand</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM PERMANENT DELETE */}
      {/* ---------------------------------------------------- */}
      {deleteConfirmProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-200">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Delete Product Permanently?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Are you sure you want to delete <span className="font-semibold text-stone-900">"{deleteConfirmProduct.name}"</span>?
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 flex items-center gap-3">
              <img
                src={deleteConfirmProduct.imageUrl || deleteConfirmProduct.image || '/src/assets/images/product_foundation_bottle_1791104563365.jpg'}
                alt={deleteConfirmProduct.name}
                className="w-12 h-12 object-cover rounded-xl border border-stone-200 shrink-0"
              />
              <div className="text-xs space-y-0.5 min-w-0 flex-1">
                <div className="font-semibold text-stone-900 truncate">{deleteConfirmProduct.name}</div>
                <div className="text-[11px] text-stone-500">{deleteConfirmProduct.brand} · {deleteConfirmProduct.category}</div>
                <div className="text-[11px] text-stone-700 font-mono">
                  {deleteConfirmProduct.variants?.length || deleteConfirmProduct.variantCount || 1} shade variant(s) · {deleteConfirmProduct.currency || '৳'}{deleteConfirmProduct.price}
                </div>
              </div>
            </div>

            <div className="p-3 bg-red-50/70 border border-red-200/80 rounded-xl text-[11px] text-red-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                <strong>Database Cascade:</strong> This product and all its linked shade variants will be removed from the database. It will immediately disappear from the admin console and storefront pages.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirmProduct(null)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteProduct}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting Product...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Permanently Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM DEACTIVATE */}
      {/* ---------------------------------------------------- */}
      {deactivateConfirmProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
                <EyeOff className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Deactivate Product?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Deactivating <span className="font-semibold text-stone-900">"{deactivateConfirmProduct.name}"</span> will safely hide it from storefront catalog and recommendations while preserving database history.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isDeactivating}
                onClick={() => setDeactivateConfirmProduct(null)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeactivating}
                onClick={handleConfirmDeactivateProduct}
                className="px-4 py-2 bg-stone-950 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isDeactivating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deactivating...</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Deactivate & Hide</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM PURGE ALL PRODUCTS */}
      {/* ---------------------------------------------------- */}
      {isPurgeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Purge All Fake Products?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  This will clean the entire product catalog, shade variants, and availability records so you can start with a fresh, authentic inventory.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50/80 border border-amber-200/90 rounded-2xl text-[11px] text-amber-900 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-amber-950">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Protected Data (Will NOT be deleted):</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-stone-600">
                <li>All user & administrator accounts and passwords</li>
                <li>All beauty brands and categories</li>
                <li>Customer skin analysis profiles and subscription records</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isPurgingProducts}
                onClick={() => setIsPurgeModalOpen(false)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPurgingProducts}
                onClick={handlePurgeAllProducts}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isPurgingProducts ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Purging Catalog...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Purge Products</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------- */}
      {/* MODAL: CONFIRM BULK DELETE PRODUCTS */}
      {/* ---------------------------------------------------- */}
      {isBulkDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 border border-stone-200 shadow-2xl animate-fadeIn">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0 border border-rose-200">
                <Trash2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-stone-950 font-serif-display">
                  Delete {selectedProductIds.length} Selected {selectedProductIds.length === 1 ? 'Product' : 'Products'}?
                </h3>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Are you sure you want to permanently delete {selectedProductIds.length} selected products? This will remove all their shade variants, HEX swatches, and availability records from the database.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-[11px] text-stone-700 space-y-1">
              <div className="font-semibold text-stone-900">This bulk operation will:</div>
              <ul className="list-disc pl-5 space-y-0.5 text-stone-600">
                <li>Delete {selectedProductIds.length} product entries from database</li>
                <li>Cascade deletion of all associated `product_variants` & `product_availability`</li>
                <li>Remove references from customer favorites and recommendations</li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={() => setIsBulkDeleteModalOpen(false)}
                className="px-4 py-2 border border-stone-300 text-stone-700 hover:bg-stone-50 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isBulkDeleting}
                onClick={handleConfirmBulkDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                {isBulkDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting {selectedProductIds.length} Products...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Selected ({selectedProductIds.length})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
