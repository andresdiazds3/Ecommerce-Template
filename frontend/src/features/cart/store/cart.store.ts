import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { storeConfig } from '@/config/store.config';

export interface CartItem {
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  sku: string;
  imageUrl: string | null;
  unitBasePrice: number;
  unitFinalPrice: number;
  maxStock: number;
  quantity: number;
}

export type AddCartItemInput = Omit<CartItem, 'quantity'>;

export interface CartSummary {
  itemCount: number;
  subtotalBase: number;
  discountTotal: number;
  subtotalFinal: number;
  shippingCost: number;
  freeShippingRemaining: number;
  total: number;
}

export interface ServerCartSyncItem {
  variantId: string;
  unitBasePrice: number;
  unitFinalPrice: number;
  availableStock: number;
  imageUrl: string | null;
}

interface CartStoreState {
  items: CartItem[];
  isDrawerOpen: boolean;
  addItem: (item: AddCartItemInput, quantity?: number) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  syncServerItems: (serverItems: ServerCartSyncItem[]) => void;
  clearCart: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  setDrawerOpen: (isOpen: boolean) => void;
}

/**
 * Calcula totales estimados del carrito en COP enteros (HU-13 / RF-05).
 * En checkout (HU-15) el backend recalcula 100% de precios, descuentos y envío contra PostgreSQL.
 */
export function computeCartSummary(items: CartItem[]): CartSummary {
  let itemCount = 0;
  let subtotalBase = 0;
  let subtotalFinal = 0;

  for (const item of items) {
    itemCount += item.quantity;
    subtotalBase += item.unitBasePrice * item.quantity;
    subtotalFinal += item.unitFinalPrice * item.quantity;
  }

  const discountTotal = Math.max(0, subtotalBase - subtotalFinal);
  const qualifiesFreeShipping =
    subtotalFinal >= storeConfig.freeShippingThresholdCop;
  const shippingCost =
    items.length === 0 || qualifiesFreeShipping
      ? 0
      : storeConfig.shippingFlatRateCop;
  const freeShippingRemaining = Math.max(
    0,
    storeConfig.freeShippingThresholdCop - subtotalFinal,
  );

  return {
    itemCount,
    subtotalBase,
    discountTotal,
    subtotalFinal,
    shippingCost,
    freeShippingRemaining,
    total: subtotalFinal + shippingCost,
  };
}

export const useCartStore = create<CartStoreState>()(
  persist(
    (set) => ({
      items: [],
      isDrawerOpen: false,

      addItem: (incoming, rawQty = 1) => {
        const qtyToAdd = Math.max(1, Math.floor(rawQty));
        if (incoming.maxStock <= 0) return;

        set((state) => {
          const existing = state.items.find(
            (i) => i.variantId === incoming.variantId,
          );
          if (existing) {
            const nextQty = Math.min(
              incoming.maxStock,
              existing.quantity + qtyToAdd,
            );
            return {
              items: state.items.map((item) =>
                item.variantId === incoming.variantId
                  ? { ...incoming, quantity: nextQty }
                  : item,
              ),
            };
          }

          return {
            items: [
              ...state.items,
              {
                ...incoming,
                quantity: Math.min(incoming.maxStock, qtyToAdd),
              },
            ],
          };
        });
      },

      updateQuantity: (variantId, rawQty) => {
        const nextQty = Math.floor(rawQty);
        set((state) => {
          if (nextQty <= 0) {
            return {
              items: state.items.filter((item) => item.variantId !== variantId),
            };
          }
          return {
            items: state.items.map((item) =>
              item.variantId === variantId
                ? { ...item, quantity: Math.min(item.maxStock, nextQty) }
                : item,
            ),
          };
        });
      },

      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((item) => item.variantId !== variantId),
        })),

      syncServerItems: (serverItems) =>
        set((state) => {
          const byVariantId = new Map(
            serverItems.map((item) => [item.variantId, item]),
          );
          let hasChanges = false;

          const nextItems = state.items.map((localItem) => {
            const fresh = byVariantId.get(localItem.variantId);
            if (!fresh) return localItem;

            const updatedImageUrl = fresh.imageUrl ?? localItem.imageUrl;
            if (
              localItem.unitBasePrice === fresh.unitBasePrice &&
              localItem.unitFinalPrice === fresh.unitFinalPrice &&
              localItem.maxStock === fresh.availableStock &&
              localItem.imageUrl === updatedImageUrl
            ) {
              return localItem;
            }

            hasChanges = true;
            return {
              ...localItem,
              unitBasePrice: fresh.unitBasePrice,
              unitFinalPrice: fresh.unitFinalPrice,
              maxStock: fresh.availableStock,
              imageUrl: updatedImageUrl,
            };
          });

          // Evita re-renders innecesarios si los precios y stock ya estaban al día
          return hasChanges ? { items: nextItems } : state;
        }),

      clearCart: () => set({ items: [] }),
      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),
      setDrawerOpen: (isOpen) => set({ isDrawerOpen: isOpen }),
    }),
    {
      name: 'horizon_cart_v1',
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
