"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface CartItem {
  key: string;
  productId: number;
  variantId?: number;
  slug: string;
  name: string;
  size: string;
  color: string;
  price: number;
  image: string;
  qty: number;
  maxStock: number;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, "key" | "qty">) => void;
  stepQty: (key: string, delta: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "naqsh.cart.v2";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setItems(
            parsed.filter(
              (x): x is CartItem =>
                Boolean(x) &&
                typeof x === "object" &&
                typeof (x as CartItem).key === "string" &&
                typeof (x as CartItem).qty === "number" &&
                (x as CartItem).qty > 0
            )
          );
        }
      }
    } catch {
      // Ignore unavailable/corrupt localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items, hydrated]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const addItem = useCallback((incoming: Omit<CartItem, "key" | "qty">) => {
    const key = `${incoming.productId}|${incoming.variantId ?? incoming.size}|${incoming.size}`;
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.key === key);
      if (idx >= 0) {
        const current = prev[idx];
        const nextQty = Math.min(current.maxStock || 20, current.qty + 1, 20);
        const copy = [...prev];
        copy[idx] = { ...current, qty: nextQty, price: incoming.price, image: incoming.image };
        return copy;
      }
      return [...prev, { ...incoming, key, qty: 1 }];
    });
  }, []);

  const stepQty = useCallback((key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((x) => {
          if (x.key !== key) return x;
          const nextQty = x.qty + delta;
          if (nextQty <= 0) return null;
          return { ...x, qty: Math.min(x.maxStock || 20, nextQty, 20) };
        })
        .filter((x): x is CartItem => x !== null)
    );
  }, []);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((x) => x.key !== key));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const count = items.reduce((sum, x) => sum + x.qty, 0);
  const total = items.reduce((sum, x) => sum + x.price * x.qty, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        count,
        total,
        isOpen,
        openCart,
        closeCart,
        addItem,
        stepQty,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
