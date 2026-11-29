import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  Boxes,
  Search,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Tag,
  Maximize2,
  SlidersHorizontal,
  Info,
  ShoppingCart,
  Clock,
  Flame,
  Copy,
  Check,
  Lock
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  formatETB,
  formatProfitMargin
} from '../utils/constants';
import { playTapSound } from '../utils/sound';
import RestockListView from './RestockListView';

export default function StockListScreen() {
  const {
    products,
    updateStock,
    deleteProduct,
    setEnlargedImage,
    setActiveTab,
    setStockCorrectionModal,
    setClearanceModal,
    checkIsSlowMoving
  } = useStore();

  const { isCashierMode, currentTenant } = useTenant();
  const [activeSubView, setActiveSubView] = useState('inventory'); // 'inventory' | 'restock'
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [showAgingOnly, setShowAgingOnly] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState(false);

  // Stagnant Stock Radar: items unsold for 30+ days with quantity > 0
  const agingProducts = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 86400000;
    return products.filter((p) => {
      const units = Object.values(p.sizes || {}).reduce((a, b) => a + (Number(b) || 0), 0);
      if (units <= 0) return false;

      if (p.lastSoldAt) {
        return new Date(p.lastSoldAt).getTime() < thirtyDaysAgo;
      }
      if (p.last_sold_at) {
        return new Date(p.last_sold_at).getTime() < thirtyDaysAgo;
      }
      if (p.createdAt) {
        return new Date(p.createdAt).getTime() < thirtyDaysAgo;
      }
      return false;
    });
  }, [products]);

  // Overall Inventory Analytics (Memoized < 20ms)
  const {
    totalStockUnits,
    totalCostValuation,
    totalRetailValuation,
    potentialGrossProfit,
    lowStockCount
  } = useMemo(() => {
    let units = 0;
    let costVal = 0;
    let retailVal = 0;
    let lowCount = 0;

    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      const sizeVals = Object.values(p.sizes || {});
      let itemUnits = 0;
      for (let j = 0; j < sizeVals.length; j++) {
        const q = Number(sizeVals[j]) || 0;
        itemUnits += q;
        if (q <= 1) lowCount++;
      }
      units += itemUnits;
      costVal += itemUnits * (p.costPrice || 0);
      retailVal += itemUnits * (p.sellPrice || 0);
    }

    return {
      totalStockUnits: units,
      totalCostValuation: costVal,
      totalRetailValuation: retailVal,
      potentialGrossProfit: retailVal - costVal,
      lowStockCount: lowCount
    };
  }, [products]);

  // Filtered Items (Memoized < 20ms)
  const filteredProducts = useMemo(() => {
    const listToFilter = showAgingOnly ? agingProducts : products;
    const q = search.trim().toLowerCase();

    return listToFilter.filter((p) => {
      if (selectedCat !== 'all' && p.category !== selectedCat) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.supplierName?.toLowerCase().includes(q) ||
          p.batchTag?.toLowerCase().includes(q) ||
          p.customSource?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, agingProducts, showAgingOnly, selectedCat, search]);

  const handleCopyClearancePromo = () => {
    if (agingProducts.length === 0) return;
    const shopName = currentTenant?.shopName || 'Boutique Store';
    const phone = currentTenant?.phone || '';

    let text = `🔥 ልዩ የክሊራንስ ሽያጭ ቅናሽ ከ ${shopName}! 🔥\n\n`;
    text += `የተወሰኑ የቀሩ የልጆች ልብሶችና ጫማዎች በታላቅ ቅናሽ ተዘጋጅተዋል:\n\n`;
    agingProducts.slice(0, 10).forEach((item, idx) => {
      const discountPrice = Math.round(item.sellPrice * 0.85);
      text += `${idx + 1}. 👗 ${item.name}\n`;
      text += `   • መደበኛ ዋጋ: ${item.sellPrice} ETB ➡️ የክሊራንስ ዋጋ: ${discountPrice} ETB\n`;
    });
    text += `\n📍 ሱቃችን ድረስ መጥተው ይጎብኙ ወይም ይደውሉልን: 📞 ${phone}\n`;
    text += `⚡ ዕቃዎቹ እስኪያልቁ ድረስ ብቻ!`;

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedPromo(true);
      setTimeout(() => setCopiedPromo(false), 2500);
    }
  };

  return (
    <div className="pb-28 lg:pb-12 max-w-md lg:max-w-6xl mx-auto px-4 pt-3 space-y-4">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-stone-900 tracking-tight">
            Inventory & Stock ERP
          </h1>
          <p className="text-xs text-stone-500 font-medium">
            Live audits, restock engine & clearance
          </p>
        </div>
        <button
          onClick={() => setActiveTab('add')}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-boutique-600 text-white flex items-center space-x-1 shadow-xs active-press"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Item</span>
        </button>
      </div>

      {/* Segmented Sub-Tab Switcher: [Stock List] vs [Restock Shopping List] */}
      <div className="flex p-1 bg-stone-200/80 rounded-2xl text-xs font-black">
        <button
          onClick={() => {
            playTapSound();
            setActiveSubView('inventory');
          }}
          className={`flex-1 py-2 rounded-xl transition-all active-press flex items-center justify-center space-x-1.5 ${
            activeSubView === 'inventory'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Boxes className="w-4 h-4 text-boutique-600" />
          <span>Current Stock ({products.length})</span>
        </button>

        <button
          onClick={() => {
            playTapSound();
            setActiveSubView('restock');
          }}
          className={`flex-1 py-2 rounded-xl transition-all active-press flex items-center justify-center space-x-1.5 ${
            activeSubView === 'restock'
              ? 'bg-boutique-600 text-white shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Restock List</span>
          {lowStockCount > 0 && (
            <span
              className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                activeSubView === 'restock'
                  ? 'bg-amber-300 text-stone-900'
                  : 'bg-red-500 text-white'
              }`}
            >
              {lowStockCount}
            </span>
          )}
        </button>
      </div>

      {/* Sub-view rendering */}
      {activeSubView === 'restock' ? (
        <RestockListView />
      ) : (
        <div className="space-y-4">
          {/* Inventory Valuation KPI Card */}
          <div className="bg-gradient-to-br from-stone-900 to-stone-800 rounded-3xl p-4 text-white shadow-soft space-y-3">
            <div className="flex items-center justify-between text-xs text-stone-300 font-semibold">
              <span className="flex items-center space-x-1.5">
                <Boxes className="w-4 h-4 text-amber-400" />
                <span>Store Inventory Valuation</span>
              </span>
              <span className="bg-white/10 px-2 py-0.5 rounded-full text-amber-300 font-bold">
                {totalStockUnits} Units
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
                  Total Wholesale Cost
                </p>
                <p className="text-sm font-black text-white mt-0.5">
                  {isCashierMode ? '🔒 Hidden' : formatETB(totalCostValuation)}
                </p>
              </div>
              <div className="p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider">
                  Retail Potential Value
                </p>
                <p className="text-sm font-black text-amber-300 mt-0.5">
                  {formatETB(totalRetailValuation)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-xs">
              <span className="text-stone-300">Potential Gross Profit:</span>
              <span className="font-extrabold text-emerald-400">
                {isCashierMode ? '🔒 Hidden' : `+${formatETB(potentialGrossProfit)}`}
              </span>
            </div>
          </div>

          {/* Stagnant Stock Radar: 30+ Days Unsold Items Banner */}
          {agingProducts.length > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-3xl p-3.5 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4 text-amber-700" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-amber-950">
                      ⚠️ 30+ ቀናት ያልተሸጡ ዕቃዎች ({agingProducts.length} items)
                    </h3>
                    <p className="text-[11px] text-amber-800 font-medium">
                      Stagnant Inventory Radar • Free up locked cash flow
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAgingOnly(!showAgingOnly)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold border transition ${
                    showAgingOnly
                      ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                      : 'bg-white text-amber-900 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  {showAgingOnly ? 'Show All' : 'Filter Aging'}
                </button>
              </div>

              <div className="pt-1 border-t border-amber-200/80">
                <button
                  onClick={handleCopyClearancePromo}
                  className="w-full py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white text-xs font-black shadow-xs flex items-center justify-center space-x-1.5 active-press transition"
                >
                  {copiedPromo ? (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>ተቀድቷል! (Clearance Text Copied!)</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>📢 Copy Clearance Promo Text (ለቴሌግራም ቻናል)</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Search and Category Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter inventory..."
                className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-stone-200 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-boutique-500 shadow-2xs"
              />
            </div>

            <div className="flex items-center space-x-1.5 overflow-x-auto hide-scrollbar">
              <button
                onClick={() => setSelectedCat('all')}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap active-press transition ${
                  selectedCat === 'all'
                    ? 'bg-stone-900 text-white'
                    : 'bg-white text-stone-700 border border-stone-200'
                }`}
              >
                All ({products.length})
              </button>
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setSelectedCat(k)}
                  className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap active-press transition ${
                    selectedCat === k
                      ? 'bg-stone-900 text-white'
                      : 'bg-white text-stone-700 border border-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Product List Cards */}
          <div className="space-y-3">
            {products.length === 0 ? (
              <div className="bg-white rounded-3xl p-6 text-center border border-stone-200 shadow-2xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-xl mx-auto shadow-inner">
                  📦
                </div>
                <p className="font-extrabold text-stone-900 text-sm">
                  Store Stock is Clean & Empty
                </p>
                <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                  You are in Real-Time Shop mode. Tap below to capture photos and register your actual children's items.
                </p>
                <button
                  onClick={() => {
                    playTapSound();
                    setActiveTab('add');
                  }}
                  className="py-2.5 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/30 active-press transition"
                >
                  + Add Stock Item Now
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-6 text-center border border-stone-200 text-xs text-stone-500 font-bold">
                No items match your search or filter.
              </div>
            ) : (
              filteredProducts.map((prod) => {
              const sizeEntries = Object.entries(prod.sizes || {});
              const totalUnits = sizeEntries.reduce((a, [, q]) => a + (Number(q) || 0), 0);
              const margin = formatProfitMargin(prod.sellPrice, prod.costPrice);
              const { isSlowMoving, daysAging } = checkIsSlowMoving(prod);

              return (
                <div
                  key={prod.id}
                  className={`bg-white rounded-3xl p-3.5 border shadow-2xs space-y-3 transition ${
                    isSlowMoving
                      ? 'border-amber-300 ring-1 ring-amber-200/80 bg-amber-50/20'
                      : 'border-stone-200 hover:border-boutique-300'
                  }`}
                >
                  {/* Product Header Row */}
                  <div className="flex items-start justify-between space-x-3">
                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() =>
                          setEnlargedImage({
                            src: prod.image,
                            title: prod.name,
                            subtitle: `${prod.supplierName} • Stock: ${totalUnits}`
                          })
                        }
                        className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition text-white"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => {
                        playTapSound();
                        setStockCorrectionModal(prod);
                      }}
                      title="Click to open Damage / Recount Correction Modal"
                    >
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        <span
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                            prod.sourceType === 'shein'
                              ? 'bg-rose-100 text-rose-800'
                              : prod.sourceType === 'other'
                              ? 'bg-amber-100 text-amber-900 border border-amber-200'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {prod.sourceType === 'shein'
                            ? prod.batchTag || 'Shein'
                            : prod.sourceType === 'other'
                            ? `📦 ${prod.customSource || 'Other'}`
                            : prod.supplierName}
                        </span>

                        {prod.setType && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-stone-100 text-stone-700">
                            {prod.setType}
                          </span>
                        )}

                        {/* Phase 3: Deadstock / Slow Moving Tag */}
                        {isSlowMoving && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-200 text-amber-950 border border-amber-300 animate-soft-pulse flex items-center space-x-0.5">
                            <Clock className="w-3 h-3 text-amber-800" />
                            <span>Slow Moving ({daysAging}d)</span>
                          </span>
                        )}

                        {prod.isClearance && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200">
                            Clearance
                          </span>
                        )}
                      </div>

                      <h3 className="font-extrabold text-stone-900 text-xs mt-1 truncate">
                        {prod.name}
                      </h3>

                      <div className="flex items-center space-x-2 mt-0.5 text-xs">
                        <span className="font-black text-boutique-700">
                          Sell: {formatETB(prod.sellPrice)}
                        </span>
                        {!isCashierMode && (
                          <>
                            <span className="text-stone-400">•</span>
                            <span className="text-stone-500 font-semibold">
                              Cost: {formatETB(prod.costPrice)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => {
                          playTapSound();
                          setStockCorrectionModal(prod);
                        }}
                        className="text-stone-500 hover:text-boutique-600 p-1.5 rounded-lg hover:bg-stone-100 active-press"
                        title="Audit / Stock Correction / Report Damage"
                        aria-label="Stock correction"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>

                      {!isCashierMode && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete "${prod.name}" from stock?`)) {
                              deleteProduct(prod.id);
                            }
                          }}
                          className="text-stone-400 hover:text-red-500 p-1.5 rounded-lg active-press"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Phase 3: Deadstock Clearance Trigger Banner */}
                  {isSlowMoving && (
                    <div className="p-2.5 rounded-2xl bg-amber-100/70 border border-amber-300 flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-1.5 text-amber-950 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        <span>Zero sales in {daysAging} days. Create clearance price?</span>
                      </div>
                      <button
                        onClick={() => {
                          playTapSound();
                          setClearanceModal(prod);
                        }}
                        className="py-1 px-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-[11px] shadow-xs active-press whitespace-nowrap ml-2"
                      >
                        Clearance
                      </button>
                    </div>
                  )}

                  {/* Sizes Run & Live Quick Replenishment */}
                  <div className="p-2.5 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-stone-600">
                      <span>{isCashierMode ? 'Size Stock Breakdown (Read-Only):' : 'Size Stock Breakdown (Tap +/- to adjust):'}</span>
                      <span className="text-stone-900 font-extrabold">{totalUnits} in stock</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {sizeEntries.map(([size, count]) => {
                        const qty = Number(count) || 0;
                        const isLow = qty <= 1;

                        return (
                          <div
                            key={size}
                            className={`p-1.5 rounded-xl border flex items-center justify-between ${
                              qty === 0
                                ? 'bg-stone-100/70 border-stone-200 text-stone-400'
                                : isLow
                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                : 'bg-white border-stone-200 text-stone-800'
                            }`}
                          >
                            <div className="flex items-center space-x-1">
                              <span className="text-xs font-bold">{size}</span>
                              {isLow && qty > 0 && (
                                <span className="text-[9px] font-bold text-amber-700 bg-amber-100 px-1 rounded">
                                  Low
                                </span>
                              )}
                              {qty === 0 && (
                                <span className="text-[9px] font-bold text-red-600 bg-red-100 px-1 rounded">
                                  Out
                                </span>
                              )}
                            </div>

                            {isCashierMode ? (
                              <div className="flex items-center space-x-1 px-2 py-0.5 bg-stone-100 rounded-lg text-stone-700">
                                <span className="font-mono font-black text-xs">{qty}</span>
                                <span className="text-[10px] text-stone-400">units</span>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-1">
                                <button
                                  onClick={() => updateStock(prod.id, size, -1)}
                                  disabled={qty <= 0}
                                  className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs flex items-center justify-center active-press disabled:opacity-30"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-6 text-center font-black text-xs">
                                  {qty}
                                </span>
                                <button
                                  onClick={() => updateStock(prod.id, size, 1)}
                                  className="w-6 h-6 rounded-md bg-boutique-100 hover:bg-boutique-200 text-boutique-800 font-bold text-xs flex items-center justify-center active-press"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tap card hint */}
                  <button
                    onClick={() => {
                      playTapSound();
                      setStockCorrectionModal(prod);
                    }}
                    className="w-full text-center text-[10px] text-stone-400 hover:text-boutique-700 font-semibold flex items-center justify-center space-x-1 pt-0.5"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Tap for Damaged / Recount / Audit Log</span>
                  </button>
                </div>
              );
            }))}
          </div>
        </div>
      )}
    </div>
  );
}
