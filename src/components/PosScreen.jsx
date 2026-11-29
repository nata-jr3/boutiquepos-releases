import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  Search,
  Maximize2,
  Plus,
  ShoppingBag,
  Sparkles,
  Layers,
  Filter,
  Check,
  History,
  RefreshCw,
  WifiOff,
  AlertTriangle
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatETB,
  SIZES_BY_CATEGORY
} from '../utils/constants';
import { playTapSound } from '../utils/sound';

export default function PosScreen() {
  const {
    isOnline,
    is3DayWarning,
    warningMessage,
    currentTenant,
    setPaymentModalOpen,
    subscriptionDaysRemaining
  } = useTenant();

  const {
    products,
    addToCart,
    cart,
    cartItemCount,
    cartTotalRevenue,
    setIsCartOpen,
    setEnlargedImage,
    setRecentSalesModalOpen,
    setActiveTab,
    pendingSyncCount
  } = useStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedSource, setSelectedSource] = useState('all'); // 'all' | 'shein' | 'merkato' | 'other'
  const [recentlyAddedKey, setRecentlyAddedKey] = useState(null);
  const searchInputRef = useRef(null);

  // Desktop keyboard shortcut: F2 or / focuses instant item search
  useEffect(() => {
    const handleFocusSearch = () => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    };
    window.addEventListener('boutiquepos-focus-search', handleFocusSearch);
    return () => window.removeEventListener('boutiquepos-focus-search', handleFocusSearch);
  }, []);

  const handleAddToCartWithPop = (productId, size) => {
    const key = `${productId}_${size}`;
    setRecentlyAddedKey(key);
    setTimeout(() => {
      setRecentlyAddedKey((current) => (current === key ? null : current));
    }, 650);
    addToCart(productId, size);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(25);
      } catch {}
    }
  };

  // Filter products based on search, category, and source
  const filteredProducts = useMemo(() => {
    return products.filter((prod) => {
      // Category filter
      if (selectedCategory !== 'all' && prod.category !== selectedCategory) {
        return false;
      }

      // Source filter
      if (selectedSource !== 'all' && prod.sourceType !== selectedSource) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = prod.name.toLowerCase().includes(query);
        const matchesBatch = prod.batchTag?.toLowerCase().includes(query);
        const matchesSupplier = prod.supplierName?.toLowerCase().includes(query);
        const matchesSet = prod.setType?.toLowerCase().includes(query);
        return matchesName || matchesBatch || matchesSupplier || matchesSet;
      }

      return true;
    });
  }, [products, selectedCategory, selectedSource, searchQuery]);

  // Check how many of a particular variant are already in cart
  const getCartQuantityForVariant = (productId, size) => {
    const item = cart.find(
      (c) => c.productId === productId && c.size === size
    );
    return item ? item.quantity : 0;
  };

  return (
    <div className="pb-24 lg:pb-10 max-w-md lg:max-w-none mx-auto px-3.5 lg:px-6 pt-3 space-y-3">
      {/* Desktop Keyboard Shortcuts Bar (>= 1024px) */}
      <div className="hidden lg:flex items-center justify-between px-3.5 py-2 rounded-2xl bg-white border border-stone-200/90 text-[11px] text-stone-600 shadow-2xs">
        <div className="flex items-center space-x-2 font-bold text-stone-800">
          <Sparkles className="w-3.5 h-3.5 text-boutique-600" />
          <span>Desktop Counter POS</span>
        </div>
        <div className="flex items-center space-x-4 font-medium">
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-300 font-mono text-[10px] font-bold text-stone-800">F2</kbd>
            {' / '}
            <kbd className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-300 font-mono text-[10px] font-bold text-stone-800">/</kbd>
            {' '}Search
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-300 font-mono text-[10px] font-bold text-stone-800">Enter</kbd>
            {' '}Checkout
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-300 font-mono text-[10px] font-bold text-stone-800">Esc</kbd>
            {' '}Close Modal
          </span>
        </div>
      </div>
      {/* 3-Day Expiration Warning Notice */}
      {is3DayWarning && currentTenant?.status === 'active_paid' && (
        <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-3 flex items-center justify-between text-xs text-amber-950 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center space-x-2.5 flex-1 mr-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <p className="font-bold leading-tight text-[11px] sm:text-xs">
              {warningMessage || `Subscription expires in ${subscriptionDaysRemaining} days. Connect online to renew via Telebirr.`}
            </p>
          </div>
          <button
            onClick={() => {
              playTapSound();
              setPaymentModalOpen(true);
            }}
            className="shrink-0 bg-amber-600 hover:bg-amber-700 active-press text-white font-extrabold px-3 py-1.5 rounded-xl text-[11px] shadow-xs transition"
          >
            Renew via Telebirr
          </button>
        </div>
      )}

      {/* Offline Mode & Silent Sync Status Pill */}
      {!isOnline && currentTenant?.status === 'active_paid' && (
        <div className="flex items-center justify-between bg-stone-900 text-white px-3.5 py-2 rounded-2xl text-[11px] font-medium shadow-2xs">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-bold">Offline Mode (Paid License Active)</span>
          </div>
          {pendingSyncCount > 0 ? (
            <span className="text-[10px] bg-amber-500/25 border border-amber-400/40 text-amber-300 px-2.5 py-0.5 rounded-full font-extrabold">
              ● {pendingSyncCount} {pendingSyncCount === 1 ? 'sale' : 'sales'} queued for sync
            </span>
          ) : (
            <span className="text-[10px] text-stone-400">All local data secure</span>
          )}
        </div>
      )}

      {/* Online Syncing Status Bar (When reconnected with pending items) */}
      {isOnline && pendingSyncCount > 0 && (
        <div className="flex items-center justify-between bg-boutique-50 border border-boutique-200 text-boutique-950 px-3.5 py-1.5 rounded-2xl text-[11px] font-bold shadow-2xs">
          <div className="flex items-center space-x-2">
            <RefreshCw className="w-3.5 h-3.5 text-boutique-600 animate-spin" />
            <span>Syncing {pendingSyncCount} offline {pendingSyncCount === 1 ? 'sale' : 'sales'} to cloud...</span>
          </div>
          <span className="text-[10px] text-boutique-700 font-extrabold uppercase tracking-wide">Silent Sync</span>
        </div>
      )}

      {/* Top Search & Returns Quick Bar */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-stone-600" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items, patterns, suppliers... (F2 or /)"
              className="w-full pl-9 pr-8 py-2.5 bg-white rounded-2xl border border-stone-200 text-xs font-medium placeholder-stone-600 focus:outline-hidden focus:ring-2 focus:ring-boutique-500 shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-stone-600 hover:text-stone-800 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Counter Returns / Exchanges Shortcut */}
          <button
            onClick={() => {
              playTapSound();
              setRecentSalesModalOpen(true);
            }}
            className="p-2.5 rounded-2xl bg-white border border-stone-200 text-stone-700 hover:text-boutique-700 flex items-center space-x-1 shadow-2xs active-press transition"
            title="Recent Sales, Returns & Exchanges"
            aria-label="Recent sales"
          >
            <History className="w-4 h-4 text-boutique-600" />
            <span className="text-[11px] font-extrabold hidden sm:inline">Returns</span>
          </button>
        </div>

        {/* Source Toggle: All / Shein / Merkato */}
        <div className="flex items-center space-x-1.5 p-1 bg-stone-200/80 rounded-xl text-xs font-bold">
          <button
            onClick={() => setSelectedSource('all')}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              selectedSource === 'all'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            All Sources
          </button>
          <button
            onClick={() => setSelectedSource('shein')}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              selectedSource === 'shein'
                ? 'bg-white text-boutique-700 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            ✨ Shein
          </button>
          <button
            onClick={() => setSelectedSource('merkato')}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              selectedSource === 'merkato'
                ? 'bg-white text-sky-800 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            🏢 Merkato
          </button>
          <button
            onClick={() => setSelectedSource('other')}
            className={`flex-1 py-1.5 rounded-lg transition-all active-press ${
              selectedSource === 'other'
                ? 'bg-white text-amber-800 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            📦 Other / ሌላ
          </button>
        </div>

        {/* Horizontal Category Pill Bar */}
        <div className="flex items-center space-x-1.5 overflow-x-auto hide-scrollbar py-0.5">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition active-press ${
              selectedCategory === 'all'
                ? 'bg-boutique-600 text-white shadow-xs'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
            }`}
          >
            All Items ({products.length})
          </button>

          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const count = products.filter((p) => p.category === key).length;
            const isSelected = selectedCategory === key;
            return (
              <button
                key={key}
                onClick={() => setSelectedCategory(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition active-press flex items-center space-x-1 ${
                  isSelected
                    ? 'bg-boutique-600 text-white shadow-xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`text-[10px] px-1 rounded-full ${
                    isSelected ? 'bg-white/25 text-white' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Column Responsive Visual Card Grid */}
      {products.length === 0 ? (
        <div className="bg-white rounded-3xl p-6 text-center border border-stone-200 shadow-2xs mt-2 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-2xl mx-auto shadow-inner">
            ⚡
          </div>
          <div>
            <h3 className="font-black text-stone-900 text-base">
              Real-Time Shop Ready!
            </h3>
            <p className="text-xs text-stone-500 mt-1 max-w-xs mx-auto leading-relaxed">
              Your boutique database is clean with <strong>zero sample items</strong>. Take photos of your real clothes and shoes behind the counter to stock your shelves!
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              onClick={() => {
                playTapSound();
                setActiveTab('add');
              }}
              className="py-3 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 flex items-center justify-center space-x-1.5 active-press transition"
            >
              <Plus className="w-4 h-4" />
              <span>+ Take Photo & Add First Item</span>
            </button>
          </div>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center text-stone-600 border border-stone-200 shadow-2xs mt-4">
          <Layers className="w-10 h-10 text-stone-300 mx-auto mb-2" />
          <p className="font-bold text-stone-800 text-sm">No items match your filter</p>
          <p className="text-xs text-stone-600 mt-1">
            Try switching categories or clear your search query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 lg:gap-4">
          {filteredProducts.map((product) => {
            const sizeEntries = Object.entries(product.sizes || {});
            const totalStock = sizeEntries.reduce(
              (acc, [, qty]) => acc + (Number(qty) || 0),
              0
            );

            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden flex flex-col justify-between transition-all hover:shadow-soft"
              >
                {/* Product Thumbnail with tap-to-enlarge */}
                <div className="relative aspect-square w-full bg-stone-100 overflow-hidden group">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />

                  {/* Badges on top of image */}
                  <div className="absolute top-1.5 left-1.5 right-1.5 flex items-start justify-between pointer-events-none">
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs uppercase tracking-wider backdrop-blur-xs ${
                        product.sourceType === 'shein'
                          ? 'bg-rose-500/90 text-white'
                          : product.sourceType === 'other'
                          ? 'bg-amber-600/90 text-white'
                          : 'bg-sky-600/90 text-white'
                      }`}
                    >
                      {product.sourceType === 'shein'
                        ? product.batchTag || 'SHEIN'
                        : product.sourceType === 'other'
                        ? `📦 ${product.customSource || product.batchTag || 'OTHER'}`
                        : product.supplierName?.slice(0, 14) || 'MERKATO'}
                    </span>

                    {product.setType && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md shadow-xs bg-stone-900/80 text-white backdrop-blur-xs">
                        {product.setType}
                      </span>
                    )}
                  </div>

                  {/* Tap-to-enlarge inspect button */}
                  <button
                    onClick={() =>
                      setEnlargedImage({
                        src: product.image,
                        title: product.name,
                        subtitle: `${
                          product.sourceType === 'shein'
                            ? `Batch: ${product.batchTag}`
                            : product.supplierName
                        } • ${product.setType || CATEGORY_LABELS[product.category]}`,
                        price: product.sellPrice
                      })
                    }
                    className="absolute bottom-1.5 right-1.5 bg-black/60 hover:bg-black/80 text-white p-1.5 rounded-lg backdrop-blur-xs active-press transition"
                    title="Tap to zoom & inspect fabric pattern"
                    aria-label="Enlarge image"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Out of Stock banner */}
                  {totalStock <= 0 && (
                    <div className="absolute inset-0 bg-stone-900/60 backdrop-blur-2xs flex items-center justify-center p-2">
                      <span className="text-white text-xs font-black bg-red-600 px-2 py-1 rounded-md shadow-md uppercase tracking-wider">
                        Out of Stock
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Information */}
                <div className="p-2.5 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h3 className="font-bold text-stone-900 text-xs leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="text-sm font-black text-boutique-700">
                        {formatETB(product.sellPrice)}
                      </span>
                      <span className="text-[10px] text-stone-600 font-medium">
                        Stock: {totalStock}
                      </span>
                    </div>
                  </div>

                  {/* Size Stock Chips Grid: Tapping adds to Cart! */}
                  <div className="pt-1 border-t border-stone-100">
                    <p className="text-[10px] font-extrabold text-stone-600 uppercase tracking-wider mb-1">
                      Tap Size to Sell:
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {sizeEntries.map(([size, qty]) => {
                        const stockCount = Number(qty) || 0;
                        const inStock = stockCount > 0;
                        const cartCount = getCartQuantityForVariant(product.id, size);
                        const isAtMaxInCart = cartCount >= stockCount;
                        const isPopping = recentlyAddedKey === `${product.id}_${size}`;

                        return (
                          <button
                            key={size}
                            onClick={() => handleAddToCartWithPop(product.id, size)}
                            disabled={!inStock || isAtMaxInCart}
                            className={`relative min-h-[36px] px-2 py-1 rounded-lg text-xs font-bold transition-all active-press flex items-center space-x-1 ${
                              isPopping
                                ? 'scale-110 -translate-y-0.5 shadow-md ring-2 ring-amber-400 bg-boutique-600 text-white'
                                : !inStock
                                ? 'bg-stone-100 text-stone-400 cursor-not-allowed line-through opacity-60 border border-stone-200'
                                : isAtMaxInCart
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : cartCount > 0
                                ? 'bg-boutique-600 text-white shadow-xs'
                                : 'bg-stone-50 hover:bg-boutique-100 text-stone-800 border border-stone-300 hover:border-boutique-400'
                            }`}
                            style={{ minWidth: '40px' }}
                            title={
                              !inStock
                                ? `Size ${size} is out of stock`
                                : `Tap to add Size ${size} (${stockCount} in stock)`
                            }
                          >
                            {/* Animated "+1" pop badge */}
                            {isPopping && (
                              <span className="absolute -top-3.5 -right-1 bg-amber-400 text-stone-950 font-black text-[9px] px-1.5 py-0.2 rounded-full animate-bounce shadow-md border border-amber-300 z-10">
                                +1
                              </span>
                            )}
                            <span>{size}</span>
                            <span
                              className={`text-[10px] font-black rounded-full px-1 ${
                                cartCount > 0
                                  ? 'bg-white/30 text-white'
                                  : 'bg-stone-200 text-stone-600'
                              }`}
                            >
                              {inStock ? stockCount : 0}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Quick Cart Summary Bar */}
      {cartItemCount > 0 && (
        <div className="fixed bottom-16 left-0 right-0 z-30 px-3 py-1 pointer-events-none">
          <div className="max-w-md mx-auto pointer-events-auto">
            <button
              onClick={() => setIsCartOpen(true)}
              className="w-full bg-gradient-to-r from-boutique-600 to-boutique-700 text-white rounded-2xl p-3 shadow-float flex items-center justify-between active-press transition animate-in slide-in-from-bottom-2"
            >
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center font-bold">
                  <ShoppingBag className="w-4 h-4 text-white" />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-white/90">
                    {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} in cart
                  </p>
                  <p className="text-sm font-black text-amber-300">
                    {formatETB(cartTotalRevenue)}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-1.5 bg-white text-boutique-700 font-extrabold text-xs px-3 py-1.5 rounded-xl shadow-xs">
                <span>View Cart / Pay</span>
                <span>→</span>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
