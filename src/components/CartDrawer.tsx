import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, Product, StoreSettings } from '../types';
import { formatINR } from '../utils/format';
import { JewelleryVisual } from './JewelleryArt';

interface CartDrawerProps {
  open: boolean;
  cart: CartItem[];
  products: Product[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemove: (productId: string) => void;
  onViewCart: () => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  cart,
  products,
  settings,
  onClose,
  onUpdateQty,
  onRemove,
  onViewCart,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const lines = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter((x): x is { item: CartItem; product: Product } => Boolean(x));

  const subtotal = lines.reduce((sum, l) => sum + l.product.price * l.item.quantity, 0);
  const remaining = Math.max(0, settings.freeShippingThreshold - subtotal);
  const pct = Math.min(100, Math.round((subtotal / Math.max(1, settings.freeShippingThreshold)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-[#241B13]/45 backdrop-blur-[1px]"
        onClick={onClose}
      />

      <aside className="relative w-full max-w-[430px] bg-[#FFFDF8] h-full flex flex-col border-l border-[#E6DDD0] shadow-2xl animate-drawer-in">
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E6DDD0]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4 text-[#A6823F]" strokeWidth={1.7} />
            <h2 className="font-display text-[24px] font-medium text-[#34291F]">
              Shopping Bag
            </h2>
            <span className="text-[12px] text-[#7A6B5D] tabular-nums">
              ({lines.reduce((s, l) => s + l.item.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 text-[#5A4B3E] hover:text-[#34291F] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping threshold indicator */}
        <div className="px-6 py-3.5 bg-[#F9F5EE] border-b border-[#EDE3D5]">
          <p className="text-[12px] text-[#5A4B3E] mb-2">
            {remaining === 0
              ? 'Your order qualifies for complimentary All-India shipping.'
              : `Add ${formatINR(remaining)} more for complimentary All-India shipping.`}
          </p>
          <div className="h-1 bg-[#E6DDD0] w-full overflow-hidden">
            <div
              className="h-full bg-[#C6A15B] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5 divide-y divide-[#EDE3D5]">
          {lines.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <p className="font-display text-[26px] text-[#34291F]">Your bag is empty</p>
              <p className="text-[13px] text-[#7A6B5D]">
                Discover modern everyday necklaces, rings, bracelets, and earrings.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 bg-[#34291F] text-[#FFFDF8] text-[12px] font-medium tracking-[0.05em] hover:bg-[#C6A15B] transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            lines.map(({ item, product }) => (
              <div key={product.id} className="py-4 first:pt-0 flex gap-4">
                <div className="w-20 h-20 shrink-0 border border-[#EAE1D5] overflow-hidden">
                  <JewelleryVisual
                    illustrationKey={product.illustrationKey}
                    customImageUrl={product.customImageUrl}
                    alt={product.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[14px] font-medium text-[#34291F] truncate">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="text-[#7A6B5D] hover:text-[#9F3A26] p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[12px] text-[#7A6B5D]">{product.subcategory}</p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-[#D8CBB8]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="px-2 py-1 text-[#34291F] hover:bg-[#F6F0E6] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-[12px] font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, Math.min(product.stock, item.quantity + 1))}
                        aria-label="Increase quantity"
                        className="px-2 py-1 text-[#34291F] hover:bg-[#F6F0E6] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-[14px] font-semibold text-[#34291F] tabular-nums">
                      {formatINR(product.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {lines.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E6DDD0] bg-[#FFFFFF] space-y-4">
            <div className="flex items-center justify-between text-[15px]">
              <span className="text-[#5A4B3E]">Subtotal</span>
              <span className="font-semibold text-[#34291F] tabular-nums">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="text-[11px] text-[#7A6B5D]">
              Coupon codes and delivery charges are calculated at checkout.
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-3.5 bg-[#34291F] text-[#FFFDF8] text-[13px] font-medium tracking-[0.06em] hover:bg-[#C6A15B] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
              <button
                type="button"
                onClick={onViewCart}
                className="w-full py-2.5 border border-[#D8CBB8] text-[#34291F] text-[12px] font-medium hover:border-[#34291F] transition-colors cursor-pointer"
              >
                View Full Bag
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
