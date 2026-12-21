'use client';

import { createContext, useContext } from 'react';
import type { CartItem, Category, Product, User } from '@/lib/types';

export type AuthMode = 'login' | 'signup';

export type StoreContextValue = {
  route: string;
  path: string;
  query: URLSearchParams;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  user: User | null;
  authReady: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  categories: Category[];
  refreshCategories: () => Promise<void>;
  theme: string;
  config: { paystackEnabled: boolean };
  refreshConfig: () => Promise<void>;
  cart: CartItem[];
  cartLoaded: boolean;
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, opts?: { qty?: number; size?: string | null; color?: string | null }, event?: { clientX: number; clientY: number }) => void;
  updateQty: (productId: number, size: string | null, color: string | null, qty: number) => void;
  removeFromCart: (productId: number, size: string | null, color: string | null) => void;
  clearCart: () => void;
  wishlist: number[];
  wishlistLoaded: boolean;
  toggleWishlist: (productId: number, event?: { stopPropagation?: () => void }) => void;
  openAuth: (mode?: AuthMode, next?: string) => void;
  toast: (message: string, tone?: 'ok' | 'error') => void;
  flyToCart: (image: string, point?: { clientX: number; clientY: number }) => void;
  dataVersion: number;
  bump: () => void;
  refreshWishlist: () => Promise<void>;
};

export const StoreContext = createContext<StoreContextValue | null>(null);

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreApp');
  return ctx;
}
