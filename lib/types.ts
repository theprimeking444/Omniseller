export type Role = 'customer' | 'vendor' | 'admin';

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  vendor_status?: 'pending' | 'approved' | 'rejected' | null;
  store_name?: string | null;
  nin_status?: string | null;
  vendor_fee_paid?: number | null;
  picture: string | null;
  active?: number;
  created_at?: string;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  icon: string;
  sort: number;
  active: number;
};

export type Product = {
  id: number;
  title: string;
  slug: string;
  description: string;
  category_id: number;
  category_name?: string;
  category_slug?: string;
  category_icon?: string;
  price: number;
  compare_at_price: number | null;
  was_price_confirmed: number;
  stock: number;
  sizes: string[];
  colors: string[];
  images: string[];
  vendor_id: number | null;
  vendor_name?: string | null;
  store_name?: string | null;
  is_sample: number;
  status: 'approved' | 'pending' | 'rejected';
  reject_reason?: string | null;
  is_flash: number;
  is_top: number;
  is_new: number;
  rating?: number;
  review_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type Review = {
  id: number;
  product_id: number;
  user_id: number | null;
  author_name: string;
  rating: number;
  body: string;
  photos: string[];
  is_demo: number;
  created_at: string;
  product_title?: string;
  product_slug?: string;
};

export type PickupPoint = {
  id: number;
  name: string;
  address: string;
  weekday_label: string;
  weekday_open: string;
  weekday_close: string;
  saturday_label: string;
  saturday_open: string;
  saturday_close: string;
  active: number;
  sort: number;
};

export type DeliveryLocation = {
  id: number;
  zone: string;
  name: string;
  amount: number;
  active: number;
  sort: number;
};

export type Voucher = {
  id: number;
  code: string;
  description: string;
  type: 'percent' | 'fixed';
  value: number;
  min_spend: number;
  max_discount: number | null;
  active: number;
  expires_at: string | null;
  usage_limit: number | null;
  used: number;
};

export type Banner = {
  id: number;
  eyebrow: string;
  title: string;
  subtitle: string;
  cta_label: string;
  cta_link: string;
  theme: string;
  tone: string;
  active: number;
  sort: number;
};

export type OrderStatus = 'Placed' | 'Confirmed' | 'Ready for pickup' | 'Collected' | 'Cancelled' | 'Refunded';

export type OrderItem = {
  id: number;
  order_id: number;
  product_id: number | null;
  vendor_id: number | null;
  title: string;
  price: number;
  qty: number;
  size: string | null;
  color: string | null;
  image: string | null;
  reviewed: number;
  slug?: string;
  is_sample?: number;
};

export type OrderEvent = {
  id: number;
  order_id: number;
  status: string;
  note: string | null;
  created_at: string;
};

export type Order = {
  id: number;
  order_ref: string;
  user_id: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  pickup_point_id: number | null;
  pickup_name: string;
  pickup_address: string;
  pickup_hours: string;
  subtotal: number;
  discount: number;
  total: number;
  voucher_code: string | null;
  status: OrderStatus;
  order_code: string;
  fulfilment?: 'pickup' | 'delivery';
  delivery_location?: string | null;
  delivery_address?: string | null;
  delivery_fee?: number;
  payment_status: string;
  payment_ref: string | null;
  stock_restored?: number;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  events?: OrderEvent[];
};

export type CartItem = {
  productId: number;
  slug: string;
  title: string;
  price: number;
  image: string;
  qty: number;
  size: string | null;
  color: string | null;
  stock: number;
  isSample?: number;
};
