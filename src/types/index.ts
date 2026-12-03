export type SkinTone = 'Very Fair' | 'Fair' | 'Light' | 'Medium' | 'Tan' | 'Deep' | 'Unknown';
export type Undertone = 'Warm' | 'Cool' | 'Neutral' | 'Olive' | 'Unknown';
export type ProductCategory = string;
export type AvailabilityStatus = string;

export interface ScoreBreakdown {
  skinToneMatch: number;
  undertoneMatch: number;
  budgetMatch: number;
  countryAvailability: number;
  categoryPreference: number;
  total: number;
}

export interface ProductVariant {
  variantId: number;
  productId: number;
  shadeName: string;
  shadeNumber?: string;
  shadeColor?: string;
  colorFamily?: string;
  swatchHex?: string;
  swatchImageUrl?: string;
  skinTone?: SkinTone | string | null;
  undertone?: Undertone | string | null;
  imageUrl?: string;
  purchaseLink?: string;
  isVerified?: boolean;
  isActive?: boolean;
}

export interface Product {
  id: string;
  productId?: number;
  name: string;
  brand: string;
  brandId?: number;
  brandOrigin?: string;
  brandWebsite?: string;
  officialUrl?: string;
  category: ProductCategory;
  categoryId?: number;
  price: number;
  currency: string;
  skinTone?: SkinTone | string | null;
  undertone?: Undertone | string | null;
  shade?: string;
  shadeName?: string;
  shadeHex?: string;
  hasVariants?: boolean;
  variantCount?: number;
  variants?: ProductVariant[];
  matchPercentage: number;
  matchScore?: number;
  scoreBreakdown?: ScoreBreakdown;
  reason?: string;
  availability: AvailabilityStatus;
  isAvailableInCountry?: boolean;
  country: string;
  rating?: number;
  reviewsCount?: number;
  image?: string;
  imageUrl?: string;
  image_url?: string;
  isVerified?: boolean;
  image_verified?: boolean;
  verificationStatus?: 'VERIFIED' | 'UNVERIFIED' | 'INCOMPLETE';
  barcode?: string;
  sourceUrl?: string;
  source_url?: string;
  sourceName?: string;
  description: string;
  coverage?: string;
  finish?: string;
  featured?: boolean;
  purchaseLink?: string;
  budgetCategory?: 'best_match' | 'slightly_above' | 'alternative';
  localPrice?: number;
  localCurrency?: string;
  createdAt?: string;
  created_at?: string;
  availabilityList?: Array<{
    availabilityId: number;
    country: string;
    isAvailable: boolean;
    purchaseLink: string;
    localPrice: number;
    currency: string;
  }>;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  password?: string;
  role?: 'admin' | 'user';
  skinTone: SkinTone;
  undertone: Undertone;
  budget?: number;
  currency: string;
  country: string;
  avatarUrl?: string;
  profilePic?: string;
  phoneNumber?: string;
  phone_number?: string;
  address?: string;
  savedFavoriteIds: string[];
  compareListIds: string[];
  lastAnalysisDate?: string;
  isEmailVerified?: boolean;
  twoFactorEnabled?: boolean;
}

export interface SkinAnalysisResult {
  skinTone: SkinTone;
  undertone: Undertone;
  confidence: number;
  analyzedAt: string;
  imagePreviewUrl?: string;
  hexColor: string;
  measuredHexColor?: string;
  standardToneName?: string;
  standardHexColor?: string;
  shadeFamily: string;
  notes: string;
  lightingQuality: 'Optimal' | 'Acceptable' | 'Sub-optimal' | 'Inconclusive / Dark';
  lab?: { L: number; a: number; b: number };
  ita?: number;
  totalSkinPixels?: number;
  thinkingLevel?: string;
  source?: string;
  modelUsed?: string;
  zones?: Array<{
    name: string;
    pixelCount: number;
    hexColor: string;
    lab: { L: number; a: number; b: number };
    included: boolean;
    exclusionReason?: string;
  }>;
  compositePatchDataUrl?: string;
  annotatedFaceDataUrl?: string;
}

export interface BrandItem {
  id: string;
  name: string;
  origin: string;
  type?: 'Local' | 'International';
  productCount: number;
  status?: 'Active' | 'Inactive';
}

export interface CategoryItem {
  id: string;
  name: ProductCategory;
  slug?: string;
  description?: string;
  activeCount?: number;
}

export type PlanCode = 'normal' | 'premium' | 'elite';
export type TransactionStatus = 'pending' | 'waiting' | 'accepted' | 'denied';

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  priceBdt: number;
  dailyAnalysisLimit: number;
  dailyLiveLimit: number;
  durationDays: number;
  description: string;
}

export interface PlanStatusInfo {
  userId: number;
  role: string;
  isAdmin: boolean;
  planCode: PlanCode;
  planName: string;
  priceBdt: number;
  dailyAnalysisLimit: number;
  dailyLiveLimit: number;
  analysesUsedToday: number;
  liveUsedToday: number;
  remainingAnalyses: number;
  remainingLiveCamera: number;
  usageDate: string;
  planStartedAt: string | null;
  planExpiresAt: string | null;
  lastRenewedAt: string | null;
  isExpired: boolean;
  canRenewSamePlan: boolean;
  nextRenewalAvailableAt: string | null;
  openTransaction: {
    id: number;
    plan_code: PlanCode;
    status: TransactionStatus;
    transaction_id: string;
    created_at: string;
  } | null;
  unreadNotificationsCount: number;
  merchantBkashNumber: string;
  plans: PlanDefinition[];
}

export interface TransactionMessageItem {
  id: number;
  transactionRowId: number;
  senderUserId: number;
  senderRole: 'user' | 'admin';
  senderName: string;
  message: string;
  createdAt: string;
}

export interface BkashTransactionItem {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  planCode: PlanCode;
  amount: number;
  bkashMerchantNumber: string;
  senderPhone: string;
  transactionId: string;
  screenshotData?: string;
  status: TransactionStatus;
  adminNote?: string | null;
  reviewedBy?: number | null;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  currentUserPlan?: PlanCode;
  messages: TransactionMessageItem[];
}

export interface UserNotificationItem {
  id: number;
  userId: number;
  transactionId: number | null;
  bkashTxCode: string | null;
  txStatus: TransactionStatus | null;
  planCode: PlanCode | null;
  amount: number | null;
  title: string;
  message: string;
  type: 'accepted' | 'denied' | 'waiting' | 'reply' | 'info';
  isRead: boolean;
  createdAt: string;
}

