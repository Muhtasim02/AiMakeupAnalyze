import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CompareTray } from './components/CompareTray';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { AnalyzeSelfiePage } from './pages/AnalyzeSelfiePage';
import { AnalysisResultPage } from './pages/AnalysisResultPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { ComparePage } from './pages/ComparePage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';
import { LandingPage } from './pages/LandingPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProfilePage } from './pages/ProfilePage';
import { BrandFlowerIcon } from './components/BrandFlowerIcon';
import {
  initialUserProfile,
  mockProducts,
  defaultAnalysisResult,
  heroImg,
} from './data/mockData';
import { deduplicateAndGroupProducts } from './utils/productUtils';
import {
  Product,
  ProductCategory,
  SkinAnalysisResult,
  SkinTone,
  Undertone,
  UserProfile,
} from './types';
import {
  checkBackendHealth,
  fetchProducts,
  fetchUserProfile,
  fetchFavorites,
  addFavorite as apiAddFavorite,
  removeFavorite as apiRemoveFavorite,
  login as apiLogin,
  register as apiRegister,
  GeminiSkinResponse,
} from './services/api';
import { AlertCircle, RefreshCw } from 'lucide-react';

export const App: React.FC = () => {
  // Authentication Barrier: Starts on First Page (Landing Page), with Login and Sign Up flows
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return sessionStorage.getItem('makeupmatch_is_logged_in') === 'true';
  });
  const [authScreen, setAuthScreen] = useState<'landing' | 'login' | 'signup' | 'products'>('landing');

  const [currentPage, setCurrentPage] = useState<string>('home');
  const [user, setUser] = useState<UserProfile>(initialUserProfile);
  const [products, setProducts] = useState<Product[]>(mockProducts);
  const [recentAnalysis, setRecentAnalysis] = useState<SkinAnalysisResult>(defaultAnalysisResult);
  const [analyzedImageSrc, setAnalyzedImageSrc] = useState<string | undefined>(undefined);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialUserProfile.savedFavoriteIds);
  const [compareIds, setCompareIds] = useState<string[]>(initialUserProfile.compareListIds);
  const [selectedProductId, setSelectedProductId] = useState<string>('prod_1');
  const [productFilterParams, setProductFilterParams] = useState<{ category?: ProductCategory; brand?: string }>({});

  // Database status
  const [dbStatus, setDbStatus] = useState<{ connected: boolean; message: string; version?: string } | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  // Load initial backend data
  const loadInitialBackendData = useCallback(async () => {
    setIsInitializing(true);
    setDbError(null);
    try {
      // 1. Health check
      const health = await checkBackendHealth();
      const isConnected = health?.database === 'connected';
      setDbStatus({
        connected: isConnected,
        message: health?.message || 'Database status unknown',
        version: health?.version,
      });

      // 2. Fetch Catalog Products
      try {
        const dbProducts = await fetchProducts();
        if (Array.isArray(dbProducts)) {
          setProducts(deduplicateAndGroupProducts(dbProducts));
        } else {
          setProducts([]);
        }
      } catch (prodErr: any) {
        console.warn('Could not load initial catalog products:', prodErr?.message);
        setProducts([]);
      }

      // 3. Fetch User Profile
      try {
        const userProf = await fetchUserProfile();
        if (userProf) {
          setUser((prev) => ({
            ...prev,
            id: userProf.id,
            name: userProf.name,
            email: userProf.email,
            country: userProf.country,
            budget: userProf.budget,
            skinTone: userProf.skinTone,
            undertone: userProf.undertone,
            avatarUrl: userProf.avatarUrl || userProf.profilePic,
            profilePic: userProf.profilePic || userProf.avatarUrl,
            phoneNumber: userProf.phoneNumber,
            address: userProf.address,
            lastAnalysisDate: userProf.lastAnalysisDate,
          }));
        }
      } catch (userErr) {
        console.warn('Could not load user profile from MySQL, using baseline user:', userErr);
      }

      // 4. Fetch Favorites
      try {
        const apiFavorites = await fetchFavorites();
        if (apiFavorites && apiFavorites.length > 0) {
          const ids = apiFavorites.map((f: any) => f.id || `prod_${f.productId}`);
          setFavoriteIds(ids);
        }
      } catch (favErr) {
        console.warn('Could not load favorites from MySQL:', favErr);
      }

    } catch (err: any) {
      console.error('Failed to connect to backend database:', err);
    } finally {
      setIsInitializing(false);
    }
  }, []);

  // Quick refresh without full-page reinitialization
  const refreshCatalogProducts = useCallback(async () => {
    try {
      const dbProducts = await fetchProducts();
      if (Array.isArray(dbProducts)) {
        setProducts(deduplicateAndGroupProducts(dbProducts, user.skinTone, user.undertone));
      }
    } catch (err: any) {
      console.warn('Catalog refresh notice:', err?.message || err);
    }
  }, [user.skinTone, user.undertone]);

  useEffect(() => {
    loadInitialBackendData();
  }, [loadInitialBackendData]);

  // Scroll to top on page navigation
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, selectedProductId, isAuthenticated]);

  const handleNavigate = (page: string, params?: Record<string, string>) => {
    // Role protection: Only admin users can navigate to admin console
    if (page === 'admin' && user.role !== 'admin' && user.email.toLowerCase() !== 'admin@gmail.com') {
      console.warn('Access denied: User is not an administrator.');
      return;
    }
    if (page === 'products' && params) {
      setProductFilterParams({
        category: (params.category as ProductCategory) || 'All',
        brand: params.brand || 'All',
      });
    }
    setCurrentPage(page);
  };

  const handleSelectProduct = (productId: string) => {
    setSelectedProductId(productId);
    setCurrentPage('product-details');
  };

  const handleToggleFavorite = async (productId: string) => {
    const isCurrentlyFav = favoriteIds.includes(productId);
    setFavoriteIds((prev) =>
      isCurrentlyFav ? prev.filter((id) => id !== productId) : [...prev, productId]
    );

    try {
      if (isCurrentlyFav) {
        await apiRemoveFavorite(productId);
      } else {
        await apiAddFavorite(productId);
      }
    } catch (err: any) {
      console.error('Error synchronizing favorite with database:', err);
    }
  };

  const handleToggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
  };

  const handleRemoveFromCompare = (productId: string) => {
    setCompareIds((prev) => prev.filter((id) => id !== productId));
  };

  const handleAddCompareId = (productId: string) => {
    if (!compareIds.includes(productId) && compareIds.length < 3) {
      setCompareIds((prev) => [...prev, productId]);
    }
  };

  const handleClearCompare = () => {
    setCompareIds([]);
  };

  // Analyze Selfie Flow with Gemini Output
  const handleAnalyzeComplete = (imageSrc: string, geminiResult: GeminiSkinResponse) => {
    setAnalyzedImageSrc(imageSrc);
    const confidencePct = geminiResult.confidence <= 1
      ? Math.round(geminiResult.confidence * 100)
      : Math.round(geminiResult.confidence);

    setRecentAnalysis({
      skinTone: geminiResult.skinTone as SkinTone,
      undertone: geminiResult.undertone as Undertone,
      confidence: confidencePct,
      hexColor: geminiResult.hexColor || '#CD9B74',
      shadeFamily: geminiResult.skinTone === 'Unknown'
        ? 'Inconclusive Complexion'
        : `${geminiResult.skinTone} ${geminiResult.undertone} Shade Spectrum`,
      lightingQuality: geminiResult.skinTone === 'Unknown' ? 'Sub-optimal' : 'Optimal',
      notes: geminiResult.explanation || '',
      analyzedAt: new Date().toISOString(),
      imagePreviewUrl: imageSrc,
    });
    setCurrentPage('analysis-result');
  };

  const handleUseAnalysisResult = (tone: SkinTone, undertone: Undertone) => {
    setUser((prev) => ({
      ...prev,
      skinTone: tone,
      undertone,
      lastAnalysisDate: 'Just now',
    }));
    // Re-group and match products for the newly determined skin complexion
    setProducts((prev) => deduplicateAndGroupProducts(prev, tone, undertone));
    setCurrentPage('recommendations');
  };

  const handleLoginSuccess = async (email: string, password?: string) => {
    const loginPass = password || '';
    // Backend login - directly checks credentials in Supabase database
    const loginData = await apiLogin(email, loginPass);

    if (!loginData?.user) {
      throw new Error('Authentication failed: No user account data returned.');
    }

    const assignedRole = loginData.user.role || (email.toLowerCase() === 'admin@gmail.com' ? 'admin' : 'user');

    setUser((prev) => ({
      ...prev,
      id: String(loginData.user.userId || 'usr_001'),
      name: loginData.user.name,
      email: loginData.user.email,
      role: assignedRole,
      country: loginData.user.country || 'Bangladesh',
      budget: loginData.user.budget || 3000,
      skinTone: loginData.user.skinTone || prev.skinTone || 'Medium',
      undertone: loginData.user.undertone || prev.undertone || 'Warm',
      isEmailVerified: true,
      twoFactorEnabled: false,
    }));

    // Load this user's persistent favorites from the shared database
    try {
      const userFavs = await fetchFavorites();
      if (userFavs) {
        setFavoriteIds(userFavs.map((f: any) => f.id || `prod_${f.productId}`));
      }
    } catch {}

    // Load profile and calibrated skin tone
    try {
      const profile = await fetchUserProfile();
      if (profile) {
        setUser((prev) => ({
          ...prev,
          skinTone: profile.skinTone || prev.skinTone,
          undertone: profile.undertone || prev.undertone,
          lastAnalysisDate: profile.lastAnalysisDate || prev.lastAnalysisDate,
          isEmailVerified: true,
          twoFactorEnabled: false,
        }));
      }
    } catch {}

    sessionStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_user_role', assignedRole);
    sessionStorage.setItem('makeupmatch_user_role', assignedRole);
    localStorage.setItem('makeupmatch_user_email', loginData.user.email);
    sessionStorage.setItem('makeupmatch_user_email', loginData.user.email);
    localStorage.setItem('makeupmatch_user_name', loginData.user.name || '');
    sessionStorage.setItem('makeupmatch_user_name', loginData.user.name || '');

    setIsAuthenticated(true);
    setCurrentPage(assignedRole === 'admin' ? 'admin' : 'home');
    return loginData;
  };

  const handleSignUpSuccess = async (newProfile: Partial<UserProfile>) => {
    // Backend register - persists user into SQLite database
    const regData = await apiRegister({
      name: newProfile.name || 'Member',
      email: newProfile.email || 'user@example.com',
      password: newProfile.password || '12345678',
      country: newProfile.country || 'Bangladesh',
      budget: newProfile.budget || 3000,
      skinTone: newProfile.skinTone || 'Medium',
      undertone: newProfile.undertone || 'Warm',
    });

    if (!regData?.user) {
      throw new Error('Registration failed. Please try again.');
    }

    const assignedRole = regData.user.role || (regData.user.email?.toLowerCase() === 'admin@gmail.com' ? 'admin' : 'user');

    setUser((prev) => ({
      ...prev,
      ...newProfile,
      id: String(regData.user.userId),
      name: regData.user.name,
      email: regData.user.email,
      role: assignedRole,
      skinTone: (regData.user.skinTone || newProfile.skinTone || 'Medium') as SkinTone,
      undertone: (regData.user.undertone || newProfile.undertone || 'Warm') as Undertone,
    }));
    setFavoriteIds([]);

    sessionStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_user_role', assignedRole);
    sessionStorage.setItem('makeupmatch_user_role', assignedRole);
    localStorage.setItem('makeupmatch_user_email', regData.user.email);
    sessionStorage.setItem('makeupmatch_user_email', regData.user.email);
    localStorage.setItem('makeupmatch_user_name', regData.user.name || '');
    sessionStorage.setItem('makeupmatch_user_name', regData.user.name || '');

    setIsAuthenticated(true);
    setCurrentPage(assignedRole === 'admin' ? 'admin' : 'home');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('makeupmatch_is_logged_in');
    localStorage.removeItem('makeupmatch_is_logged_in');
    localStorage.removeItem('makeupmatch_auth_token');
    sessionStorage.removeItem('makeupmatch_auth_token');
    localStorage.removeItem('makeupmatch_user_role');
    sessionStorage.removeItem('makeupmatch_user_role');
    localStorage.removeItem('makeupmatch_user_email');
    sessionStorage.removeItem('makeupmatch_user_email');
    localStorage.removeItem('makeupmatch_user_name');
    sessionStorage.removeItem('makeupmatch_user_name');
    setIsAuthenticated(false);
    setAuthScreen('landing');
    setCurrentPage('home');
  };

  const currentSelectedProduct =
    products.find((p) => p.id === selectedProductId || `prod_${p.productId}` === selectedProductId) || products[0];

  // GATE: If user is not logged in, show First Page (LandingPage) with navigation to Login and Sign Up
  if (!isAuthenticated) {
    if (authScreen === 'login') {
      return (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onNavigateToSignUp={() => setAuthScreen('signup')}
          onNavigateHome={() => setAuthScreen('landing')}
        />
      );
    }

    if (authScreen === 'signup') {
      return (
        <SignUpPage
          onSignUpSuccess={handleSignUpSuccess}
          onNavigateToLogin={() => setAuthScreen('login')}
          onNavigateHome={() => setAuthScreen('landing')}
        />
      );
    }

    if (authScreen === 'products') {
      return (
        <div className="min-h-screen flex flex-col bg-[#FDF9F7] text-stone-900 selection:bg-[#FAD2E1]">
          <header className="sticky top-0 z-40 bg-[#FDF9F7]/95 backdrop-blur-md border-b border-[#FFE5D9]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
              <button
                onClick={() => setAuthScreen('landing')}
                className="text-left group cursor-pointer flex items-center gap-2"
              >
                <BrandFlowerIcon className="w-5 h-5 text-[#E5989B]" size={20} />
                <span className="text-xl font-serif-display font-bold tracking-tight text-stone-900 group-hover:text-[#A8585D] transition-colors">
                  AI MakeupMatch
                </span>
              </button>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setAuthScreen('landing')}
                  className="text-xs uppercase tracking-wider font-medium text-stone-600 hover:text-[#A8585D] px-3 py-1.5 transition-colors cursor-pointer"
                >
                  Home
                </button>
                <button
                  onClick={() => setAuthScreen('login')}
                  className="text-xs uppercase tracking-wider font-semibold text-stone-900 bg-white border border-[#FFE5D9] hover:border-[#E5989B] px-4 py-2 rounded-xl transition-all cursor-pointer shadow-2xs"
                >
                  Log In
                </button>
                <button
                  onClick={() => setAuthScreen('signup')}
                  className="text-xs uppercase tracking-wider font-semibold text-white bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:from-[#C97A7E] hover:to-[#A8585D] px-4 py-2 rounded-xl transition-all cursor-pointer shadow-xs"
                >
                  Sign Up
                </button>
              </div>
            </div>
          </header>
          <div className="bg-[#FFE5D9]/50 border-b border-[#FFB4A2]/40 px-4 py-2.5 text-center text-xs text-[#8F4349] font-medium">
            <span>Browsing product catalog preview. </span>
            <button
              onClick={() => setAuthScreen('signup')}
              className="text-[#A8585D] font-bold underline ml-1 cursor-pointer hover:text-[#8F4349]"
            >
              Create a free profile
            </button>
            <span> to unlock personalized AI skin shade matching!</span>
          </div>
          <main className="flex-1">
            <ProductsPage
              products={products}
              favoriteIds={[]}
              compareIds={[]}
              onToggleFavorite={() => setAuthScreen('login')}
              onToggleCompare={() => setAuthScreen('login')}
              onSelectProduct={(pId) => {
                setSelectedProductId(pId);
                setAuthScreen('login');
              }}
              initialCategory={productFilterParams.category}
              initialBrand={productFilterParams.brand}
            />
          </main>
          <Footer onNavigate={() => setAuthScreen('landing')} />
        </div>
      );
    }

    return (
      <LandingPage
        onNavigateToLogin={() => setAuthScreen('login')}
        onNavigateToSignUp={() => setAuthScreen('signup')}
        onNavigateToProducts={() => setAuthScreen('products')}
      />
    );
  }

  // Once authenticated, render full application
  return (
    <div className="min-h-screen flex flex-col bg-[#FDF9F7] text-stone-900 selection:bg-[#FAD2E1]">
      
      {/* Primary Clean Navigation */}
      <Navbar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        user={user}
        favoritesCount={favoriteIds.length}
        compareCount={compareIds.length}
        onLogout={handleLogout}
      />

      {/* Main View Area */}
      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            onNavigate={handleNavigate}
            featuredProducts={products}
            favoriteIds={favoriteIds}
            compareIds={compareIds}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {currentPage === 'dashboard' && (
          <DashboardPage
            user={user}
            recentAnalysis={recentAnalysis}
            recommendedProducts={products.filter((p) => p.skinTone === user.skinTone && p.undertone === user.undertone)}
            favoriteIds={favoriteIds}
            compareIds={compareIds}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onUpdateUser={(updated) => setUser((prev) => ({ ...prev, ...updated }))}
          />
        )}

        {currentPage === 'analyze-selfie' && (
          <AnalyzeSelfiePage
            onAnalyzeComplete={handleAnalyzeComplete}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'analysis-result' && (
          <AnalysisResultPage
            result={recentAnalysis}
            analyzedImage={analyzedImageSrc}
            onUseResult={handleUseAnalysisResult}
            onAnalyzeAgain={() => setCurrentPage('analyze-selfie')}
          />
        )}

        {currentPage === 'products' && (
          <ProductsPage
            products={products}
            favoriteIds={favoriteIds}
            compareIds={compareIds}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            initialCategory={productFilterParams.category}
            initialBrand={productFilterParams.brand}
          />
        )}

        {currentPage === 'product-details' && (
          <ProductDetailsPage
            productId={selectedProductId}
            initialProduct={currentSelectedProduct}
            isFavorite={favoriteIds.includes(currentSelectedProduct.id)}
            isInCompare={compareIds.includes(currentSelectedProduct.id)}
            currentUser={user}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onBack={() => setCurrentPage('products')}
            onNavigateToCompare={() => setCurrentPage('compare')}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'recommendations' && (
          <RecommendationsPage
            user={user}
            products={products}
            favoriteIds={favoriteIds}
            compareIds={compareIds}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'favorites' && (
          <FavoritesPage
            products={products}
            favoriteIds={favoriteIds}
            compareIds={compareIds}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'orders' && (
          <OrdersPage
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            currentUser={user}
          />
        )}

        {currentPage === 'profile' && (
          <ProfilePage
            user={user}
            onUpdateUser={(updated: Partial<UserProfile>) => setUser((prev) => ({ ...prev, ...updated }))}
            onNavigate={handleNavigate}
          />
        )}

        {currentPage === 'compare' && (
          <ComparePage
            products={products}
            compareIds={compareIds}
            onRemoveFromCompare={handleRemoveFromCompare}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onAddCompareId={handleAddCompareId}
          />
        )}

        {currentPage === 'admin' && (
          (user.role === 'admin' || user.email.toLowerCase() === 'admin@gmail.com') ? (
            <AdminDashboardPage
              products={products}
              currentUser={user}
              onAdminAuthenticated={(adminProf) => {
                setUser(adminProf);
              }}
              onNavigateHome={() => setCurrentPage('home')}
              onRefreshProducts={refreshCatalogProducts}
            />
          ) : (
            <div className="max-w-md mx-auto my-16 p-8 bg-white border border-rose-200 rounded-3xl text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-stone-900">Access Denied</h2>
              <p className="text-xs text-stone-600">
                Only administrative accounts can view the admin console.
              </p>
              <button
                onClick={() => setCurrentPage('home')}
                className="px-5 py-2.5 bg-stone-900 text-white rounded-full text-xs font-semibold hover:bg-stone-800 transition-colors cursor-pointer"
              >
                Return to Home
              </button>
            </div>
          )
        )}
      </main>

      {/* Floating Compare Tray */}
      {currentPage !== 'compare' && (
        <CompareTray
          products={products}
          compareIds={compareIds}
          onRemoveFromCompare={handleRemoveFromCompare}
          onClearCompare={handleClearCompare}
          onOpenCompare={() => setCurrentPage('compare')}
        />
      )}

      {/* Production Footer */}
      <Footer onNavigate={handleNavigate} />

    </div>
  );
};

export default App;

