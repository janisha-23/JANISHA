export type CategorySlug = 'necklaces' | 'rings' | 'bracelets' | 'earrings';

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  tagline: string;
  description: string;
  subcategories: string[];
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  sku: string;
  slug: string;
  name: string;
  category: CategorySlug;
  subcategory: string;
  price: number;
  compareAtPrice: number | null;
  shortNote: string;
  description: string;
  finish: string;
  dimensions: string;
  careNote: string;
  stock: number;
  isBestseller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  isExclusive: boolean;
  isActive: boolean;
  illustrationKey: string;
  customImageUrl: string | null;
  galleryImageUrls: string[];
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  type: 'percentage' | 'flat';
  value: number;
  minOrderValue: number;
  maxDiscount: number | null;
  isActive: boolean;
  usageCount: number;
  expiresAt: string | null;
}

export type OrderStatus =
  | 'Payment Verification Pending'
  | 'COD Order Placed'
  | 'Payment Confirmed'
  | 'Payment Rejected'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'UPI_QR' | 'COD';

export type PaymentStatus =
  | 'Pending Verification'
  | 'Payment Confirmed'
  | 'Payment Rejected'
  | 'COD - Due on Delivery'
  | 'Paid';

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  price: number;
  quantity: number;
  category: CategorySlug;
  illustrationKey: string;
  customImageUrl: string | null;
}

export interface OrderTimelineEvent {
  status: string;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  trackingNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pincode: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCharge: number;
  codFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  upiTransactionId: string | null;
  hasPaymentScreenshot: boolean;
  paymentSubmittedAt: string | null;
  paymentVerifiedAt: string | null;
  paymentVerificationNote: string | null;
  orderStatus: OrderStatus;
  notes: string;
  timeline: OrderTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentVerificationEvent {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  amount: number;
  upiTransactionId: string;
  decision: 'Submitted' | 'Approved' | 'Rejected';
  note: string;
  actedBy: string;
  timestamp: string;
}

export interface Review {
  id: string;
  productId: string;
  productName: string;
  customerName: string;
  rating: number;
  title: string;
  comment: string;
  isApproved: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'New' | 'Reviewed' | 'Resolved';
  createdAt: string;
}

export interface StoreSettings {
  announcementEnabled: boolean;
  announcementText: string;
  freeShippingThreshold: number;
  flatShippingCharge: number;
  codEnabled: boolean;
  codFee: number;
  supportEmail: string;
  supportPhone: string;
  instagramHandle: string;
  estimatedDispatchNote: string;
  storeLocation: string;
  upiPayeeLabel: string;
  upiInstructions: string;
  officialQrUploaded: boolean;
  officialQrUpdatedAt: string | null;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface BootstrapPayload {
  categories: Category[];
  products: Product[];
  reviews: Review[];
  settings: StoreSettings;
}

export interface ProductImageRecord {
  id: string;
  productId: string | null;
  url: string;
  label: string;
  isPrimary: boolean;
  uploadedAt: string;
}

export interface AdminOverviewStats {
  totalRevenue: number;
  pendingVerificationRevenue: number;
  codOrders: number;
  codRevenuePending: number;
  totalOrders: number;
  pendingPayments: number;
  pendingOrders: number;
  completedOrders: number;
  activeProducts: number;
  lowStockCount: number;
  customerCount: number;
  pendingReviews: number;
  unreadMessages: number;
  categoryBreakdown: Array<{
    category: CategorySlug;
    label: string;
    productCount: number;
    stockTotal: number;
    orderRevenue: number;
  }>;
  monthlySales: Array<{
    label: string;
    orders: number;
    revenue: number;
  }>;
}
