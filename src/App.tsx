import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CompareTray } from './components/CompareTray';
import { HomePage } from './pages/HomePage';
import { ProductsPage } from './pages/ProductsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { MatchedShadesPage } from './pages/MatchedShadesPage';
import { AnalyzeSelfiePage } from './pages/AnalyzeSelfiePage';
import { AnalysisResultPage } from './pages/AnalysisResultPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { ComparePage } from './pages/ComparePage';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { SignUpPage } from './pages/SignUpPage';
import { LandingPage } from './pages/LandingPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { PlansPage } from './pages/PlansPage';
import { BkashTransactionPage } from './pages/BkashTransactionPage';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { BrandFlowerIcon } from './components/BrandFlowerIcon';
import {
  initialUserProfile,
  adminUserProfile,
  mockProducts,
  defaultAnalysisResult,
  heroImg,
} from './data/mockData';
import { deduplicateAndGroupProducts } from './utils/productUtils';
import {
  PlanStatusInfo,
  Product,
  ProductCategory,
  SkinAnalysisResult,
  SkinTone,
  Undertone,
  UserNotificationItem,
  UserProfile,
} from './types';
import {
  checkBackendHealth,
  fetchProducts,
  fetchUserProfile,
  fetchFavorites,
  fetchMyPlanStatus,
  fetchUserNotifications,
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
  const [authScreen, setAuthScreen] = useState<'landing' | 'login' | 'signup' | 'products'>(() => {
    if (typeof window !== 'undefined') {
      const view = new URLSearchParams(window.location.search).get('view');
      if (view === 'products') return 'products';
    }
    return 'landing';
  });

  const [currentPage, setCurrentPage] = useState<string>('home');
  const [user, setUser] = useState<UserProfile>(() => {
    const storedRole = localStorage.getItem('makeupmatch_user_role') || sessionStorage.getItem('makeupmatch_user_role');
    const storedEmail = localStorage.getItem('makeupmatch_user_email') || sessionStorage.getItem('makeupmatch_user_email');
    if (storedEmail) {
      return {
        ...(storedRole === 'admin' || storedEmail.toLowerCase() === 'admin@gmail.com' ? adminUserProfile : initialUserProfile),
        email: storedEmail,
        role: (storedRole as any) || (storedEmail.toLowerCase() === 'admin@gmail.com' ? 'admin' : 'user'),
        name: localStorage.getItem('makeupmatch_user_name') || 'User',
      };
    }
    return initialUserProfile;
  });
  const [products, setProducts] = useState<Product[]>(mockProducts);
  const [recentAnalysis, setRecentAnalysis] = useState<SkinAnalysisResult>(defaultAnalysisResult);
  const [analyzedImageSrc, setAnalyzedImageSrc] = useState<string | undefined>(undefined);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(initialUserProfile.savedFavoriteIds);
  const [compareIds, setCompareIds] = useState<string[]>(initialUserProfile.compareListIds);
  const [selectedProductId, setSelectedProductId] = useState<string>('prod_1');
  const [selectedProductShade, setSelectedProductShade] = useState<string | undefined>(undefined);
  const [productReturnPage, setProductReturnPage] = useState<string>('products');
  const [productFilterParams, setProductFilterParams] = useState<{ category?: ProductCategory; brand?: string }>({});

  // Database status
  const [dbStatus, setDbStatus] = useState<{ connected: boolean; message: string; version?: string } | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  // Membership Plan, Quota & Notifications state
  const [planStatus, setPlanStatus] = useState<PlanStatusInfo | null>(null);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [selectedPaidPlan, setSelectedPaidPlan] = useState<'premium' | 'elite'>('premium');
  const [isPostSignUpPlans, setIsPostSignUpPlans] = useState(false);

  const refreshPlanAndNotifications = useCallback(async () => {
    try {
      const [statusData, notifData] = await Promise.all([
        fetchMyPlanStatus(),
        fetchUserNotifications(),
      ]);
      setPlanStatus(statusData);
      setNotifications(notifData);
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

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
            role: userProf.role || prev.role,
            country: userProf.country,
            budget: userProf.budget,
            skinTone: userProf.skinTone,
            undertone: userProf.undertone,
            avatarUrl: userProf.avatarUrl || userProf.profilePic,
            profilePic: userProf.profilePic || userProf.avatarUrl,
            phoneNumber: userProf.phoneNumber,
            address: userProf.address,
            isEmailVerified: Boolean(userProf.isEmailVerified),
            twoFactorEnabled: Boolean(userProf.twoFactorEnabled),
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

  useEffect(() => {
    if (isAuthenticated) {
      void refreshPlanAndNotifications();
    }
  }, [isAuthenticated, refreshPlanAndNotifications]);

  // Scroll to top on page navigation
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage, selectedProductId, isAuthenticated]);

  // Dynamic SEO canonical & OpenGraph URL resolution
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalUrl);
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalUrl);
  }, [currentPage, authScreen, isAuthenticated]);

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
    if (page !== 'plans') {
      setIsPostSignUpPlans(false);
    }
    setCurrentPage(page);
  };

  const handleSelectProduct = (productId: string, shadeName?: string) => {
    setSelectedProductId(productId);
    setSelectedProductShade(shadeName);
    if (currentPage !== 'product-details') {
      setProductReturnPage(currentPage);
    }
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
      hexColor: geminiResult.standardHexColor || geminiResult.hexColor || '#B98C6B',
      measuredHexColor: geminiResult.measuredHexColor,
      standardToneName: geminiResult.standardToneName,
      standardHexColor: geminiResult.standardHexColor || geminiResult.hexColor,
      shadeFamily: geminiResult.standardToneName
        ? `${geminiResult.standardToneName}`
        : geminiResult.skinTone === 'Unknown'
        ? 'Inconclusive Complexion'
        : `${geminiResult.skinTone} ${geminiResult.undertone} Shade Spectrum`,
      lightingQuality: geminiResult.skinTone === 'Unknown' ? 'Sub-optimal' : 'Optimal',
      notes: geminiResult.explanation || '',
      analyzedAt: new Date().toISOString(),
      imagePreviewUrl: imageSrc,
      lab: geminiResult.lab,
      ita: geminiResult.ita,
      totalSkinPixels: geminiResult.totalSkinPixels,
      thinkingLevel: geminiResult.thinkingLevel,
      source: geminiResult.source,
      modelUsed: geminiResult.modelUsed,
      zones: geminiResult.zones,
      compositePatchDataUrl: geminiResult.compositePatchDataUrl,
      annotatedFaceDataUrl: geminiResult.annotatedFaceDataUrl,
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
    setCurrentPage('analysis-matches');
  };

  const completeAuthenticatedSession = async (authData: {
    user: any;
    token?: string;
    isNewUser?: boolean;
  }) => {
    if (!authData?.user) {
      throw new Error('Authentication failed: No user account data returned.');
    }

    const assignedRole =
      authData.user.role ||
      (authData.user.email?.toLowerCase() === 'admin@gmail.com' ? 'admin' : 'user');

    setUser((prev) => ({
      ...prev,
      id: String(authData.user.userId || prev.id || 'usr_001'),
      name: authData.user.name,
      email: authData.user.email,
      role: assignedRole,
      country: authData.user.country || 'Bangladesh',
      budget: authData.user.budget || 3000,
      skinTone: (authData.user.skinTone || prev.skinTone || 'Medium') as SkinTone,
      undertone: (authData.user.undertone || prev.undertone || 'Warm') as Undertone,
      avatarUrl: authData.user.avatarUrl || authData.user.profilePic || prev.avatarUrl,
      profilePic: authData.user.profilePic || authData.user.avatarUrl || prev.profilePic,
      isEmailVerified: Boolean(authData.user.isEmailVerified ?? true),
      twoFactorEnabled: Boolean(authData.user.twoFactorEnabled),
    }));

    try {
      const userFavs = await fetchFavorites();
      if (userFavs) {
        setFavoriteIds(userFavs.map((f: any) => f.id || `prod_${f.productId}`));
      }
    } catch {}

    try {
      const profile = await fetchUserProfile();
      if (profile) {
        setUser((prev) => ({
          ...prev,
          skinTone: profile.skinTone || prev.skinTone,
          undertone: profile.undertone || prev.undertone,
          avatarUrl: profile.avatarUrl || profile.profilePic || prev.avatarUrl,
          profilePic: profile.profilePic || profile.avatarUrl || prev.profilePic,
          lastAnalysisDate: profile.lastAnalysisDate || prev.lastAnalysisDate,
          isEmailVerified: Boolean(profile.isEmailVerified ?? prev.isEmailVerified),
          twoFactorEnabled: Boolean(profile.twoFactorEnabled),
        }));
      }
    } catch {}

    sessionStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_is_logged_in', 'true');
    localStorage.setItem('makeupmatch_user_role', assignedRole);
    sessionStorage.setItem('makeupmatch_user_role', assignedRole);
    localStorage.setItem('makeupmatch_user_email', authData.user.email);
    sessionStorage.setItem('makeupmatch_user_email', authData.user.email);
    localStorage.setItem('makeupmatch_user_name', authData.user.name || '');
    sessionStorage.setItem('makeupmatch_user_name', authData.user.name || '');

    setIsAuthenticated(true);
    const goToPlans = Boolean(authData.isNewUser && assignedRole !== 'admin');
    setIsPostSignUpPlans(goToPlans);
    void refreshPlanAndNotifications();
    setCurrentPage(assignedRole === 'admin' ? 'admin' : goToPlans ? 'plans' : 'home');
    return authData;
  };

  const handleLoginSuccess = async (email: string, password?: string) => {
    const loginPass = password || '';
    const loginData = await apiLogin(email, loginPass);
    return completeAuthenticatedSession({ ...loginData, isNewUser: false });
  };

  const handleSignUpSuccess = async (newProfile: Partial<UserProfile>) => {
    const regData = await apiRegister({
      name: newProfile.name || 'Member',
      email: newProfile.email || 'user@example.com',
      password: newProfile.password || '12345678',
      country: newProfile.country || 'Bangladesh',
      budget: newProfile.budget || 3000,
      skinTone: newProfile.skinTone || 'Medium',
      undertone: newProfile.undertone || 'Warm',
    });

    if (regData?.requiresEmailVerification) {
      return regData;
    }

    if (!regData?.user) {
      throw new Error('Registration failed. Please try again.');
    }

    setFavoriteIds([]);
    return completeAuthenticatedSession({ ...regData, isNewUser: true });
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
    sessionStorage.setItem('makeupmatch_is_logged_in', 'false');
    setPlanStatus(null);
    setNotifications([]);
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
          onAuthComplete={completeAuthenticatedSession}
          onNavigateToSignUp={() => setAuthScreen('signup')}
          onNavigateHome={() => setAuthScreen('landing')}
        />
      );
    }

    if (authScreen === 'signup') {
      return (
        <SignUpPage
          onSignUpSuccess={handleSignUpSuccess}
          onAuthComplete={completeAuthenticatedSession}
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
        onNavigateToHome={() => {
          setIsAuthenticated(true);
          setCurrentPage('home');
        }}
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
        unreadNotificationsCount={notifications.filter((n) => !n.isRead).length}
        planStatus={planStatus}
        onOpenNotifications={() => {
          void refreshPlanAndNotifications();
          setIsNotificationsOpen(true);
        }}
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

        {currentPage === 'plans' && (
          <PlansPage
            planStatus={planStatus}
            onRefreshPlanStatus={refreshPlanAndNotifications}
            onSelectPaidPlan={(code) => {
              setSelectedPaidPlan(code);
              setIsPostSignUpPlans(false);
              setCurrentPage('bkash-checkout');
            }}
            onNavigate={handleNavigate}
            isPostSignUp={isPostSignUpPlans}
          />
        )}

        {currentPage === 'bkash-checkout' && (
          <BkashTransactionPage
            initialPlanCode={selectedPaidPlan}
            planStatus={planStatus}
            onRefreshPlanStatus={refreshPlanAndNotifications}
            onNavigate={handleNavigate}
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
            planStatus={planStatus}
            onRefreshPlanStatus={refreshPlanAndNotifications}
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

        {currentPage === 'analysis-matches' && (
          <MatchedShadesPage
            user={user}
            analysisResult={recentAnalysis}
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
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
            initialProduct={
              selectedProductShade && currentSelectedProduct
                ? {
                    ...currentSelectedProduct,
                    shade: selectedProductShade,
                    shadeName: selectedProductShade,
                  }
                : currentSelectedProduct
            }
            isFavorite={favoriteIds.includes(currentSelectedProduct.id)}
            isInCompare={compareIds.includes(currentSelectedProduct.id)}
            currentUser={user}
            onToggleFavorite={handleToggleFavorite}
            onToggleCompare={handleToggleCompare}
            onBack={() => setCurrentPage(productReturnPage || 'products')}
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
          <AdminDashboardPage
            products={products}
            currentUser={user}
            onAdminAuthenticated={(adminProf) => {
              setUser(adminProf);
            }}
            onNavigateHome={() => setCurrentPage('home')}
            onRefreshProducts={refreshCatalogProducts}
          />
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

      {/* Interactive Notifications & Dispute Messaging Drawer */}
      <NotificationsDrawer
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        onRefreshNotifications={refreshPlanAndNotifications}
        onNavigate={handleNavigate}
      />

    </div>
  );
};

export default App;

