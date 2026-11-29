import React, { useState, useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import {
  ShoppingCart,
  Copy,
  Check,
  PhoneCall,
  MapPin,
  Building2,
  AlertTriangle,
  ArrowRight,
  Filter,
  PackageCheck,
  Share2
} from 'lucide-react';
import { formatETB } from '../utils/constants';
import { playTapSound, playSuccessChime } from '../utils/sound';

export default function RestockListView() {
  const { products, suppliers } = useStore();
  const [threshold, setThreshold] = useState(1); // default stock <= 1
  const [copiedKey, setCopiedKey] = useState(null);

  // Compile all variants needing restock
  const restockItems = useMemo(() => {
    const list = [];
    products.forEach((prod) => {
      Object.entries(prod.sizes || {}).forEach(([size, qty]) => {
        const count = Number(qty) || 0;
        if (count <= threshold) {
          list.push({
            productId: prod.id,
            productName: prod.name,
            category: prod.category,
            sourceType: prod.sourceType,
            batchTag: prod.batchTag,
            supplierId: prod.supplierId,
            supplierName: prod.supplierName,
            costPrice: prod.costPrice,
            sellPrice: prod.sellPrice,
            size,
            currentStock: count,
            suggestedReorder: count === 0 ? 4 : 3
          });
        }
      });
    });
    return list;
  }, [products, threshold]);

  // Group by Source & Supplier
  const sheinItems = restockItems.filter((i) => i.sourceType === 'shein');
  const merkatoItems = restockItems.filter((i) => i.sourceType === 'merkato');

  // Group Merkato by individual supplier
  const merkatoBySupplier = useMemo(() => {
    const groups = {};
    merkatoItems.forEach((item) => {
      const supKey = item.supplierId || item.supplierName || 'General Merkato';
      if (!groups[supKey]) {
        const supRecord = suppliers.find((s) => s.id === item.supplierId);
        groups[supKey] = {
          supplierName: item.supplierName,
          phone: supRecord?.phone || 'N/A',
          shopLocation: supRecord?.shopLocation || 'Merkato, Addis Ababa',
          items: []
        };
      }
      groups[supKey].items.push(item);
    });
    return groups;
  }, [merkatoItems, suppliers]);

  // Copy helpers
  const handleCopy = (text, key) => {
    playSuccessChime();
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Generate full text checklist
  const generateFullText = () => {
    const dateStr = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    let txt = `🛍️ *BOUTIQUE RESTOCK & REORDER LIST*\n`;
    txt += `📅 Date: ${dateStr}\n`;
    txt += `Threshold: ≤${threshold} units remaining\n\n`;

    if (Object.keys(merkatoBySupplier).length > 0) {
      txt += `🏢 *MERKATO WHOLESALE SHOPPING LIST:*\n`;
      txt += `=====================================\n`;
      Object.entries(merkatoBySupplier).forEach(([, sup]) => {
        txt += `📍 *${sup.supplierName}*\n`;
        txt += `📞 Phone: ${sup.phone} | 🏢 Location: ${sup.shopLocation}\n`;
        sup.items.forEach((item) => {
          txt += `  • ${item.productName} — Size: ${item.size} (${item.currentStock} left, Need ${item.suggestedReorder} pcs)\n`;
        });
        txt += `\n`;
      });
    }

    if (sheinItems.length > 0) {
      txt += `✨ *SHEIN CARGO REORDER LIST:*\n`;
      txt += `=====================================\n`;
      sheinItems.forEach((item) => {
        txt += `  • ${item.productName} [${item.batchTag || 'Shein'}]\n`;
        txt += `    - Size: ${item.size} (${item.currentStock} left, Need ${item.suggestedReorder} pcs)\n`;
      });
      txt += `\n`;
    }

    txt += `Generated from Boutique POS Children's ERP 🌟`;
    return txt;
  };

  const generateSupplierText = (sup) => {
    let txt = `📍 *MERKATO ORDER: ${sup.supplierName}*\n`;
    txt += `📞 ${sup.phone} • 🏢 ${sup.shopLocation}\n`;
    txt += `------------------------------------\n`;
    sup.items.forEach((item) => {
      txt += `• ${item.productName} (Size ${item.size}): Need ${item.suggestedReorder} pcs\n`;
    });
    return txt;
  };

  return (
    <div className="space-y-4">
      {/* Restock Header & Threshold Controls */}
      <div className="bg-gradient-to-br from-boutique-600 to-boutique-800 rounded-3xl p-4 text-white shadow-soft space-y-3">
        <div className="flex items-center justify-between text-xs text-boutique-200 font-semibold">
          <span className="flex items-center space-x-1.5">
            <ShoppingCart className="w-4 h-4 text-amber-300" />
            <span>Smart Restock & Shopping List</span>
          </span>
          <span className="bg-white/20 px-2 py-0.5 rounded-full text-white font-bold">
            {restockItems.length} Variants Low
          </span>
        </div>

        <div>
          <span className="text-[10px] text-boutique-200 font-extrabold uppercase tracking-wider block">
            Items Needed for Restock
          </span>
          <div className="flex items-baseline space-x-2 mt-0.5">
            <span className="text-2xl font-black text-amber-300">
              {restockItems.length}
            </span>
            <span className="text-xs text-boutique-200 font-medium">
              garment size runs need re-ordering
            </span>
          </div>
        </div>

        {/* Threshold Selectors */}
        <div className="flex items-center justify-between pt-2 border-t border-white/15 text-xs">
          <span className="text-stone-200 font-medium text-[11px]">Show items with stock:</span>
          <div className="flex space-x-1">
            {[
              { val: 0, label: '0 only (Out)' },
              { val: 1, label: '≤ 1 unit' },
              { val: 2, label: '≤ 2 units' }
            ].map((t) => (
              <button
                key={t.val}
                onClick={() => {
                  playTapSound();
                  setThreshold(t.val);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-black transition ${
                  threshold === t.val
                    ? 'bg-white text-boutique-800 shadow-xs'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 1-Tap Copy Full Shopping List Button */}
      <button
        onClick={() => handleCopy(generateFullText(), 'full')}
        className={`w-full py-3 px-4 rounded-2xl font-black text-xs shadow-md transition flex items-center justify-center space-x-2 active-press min-h-[48px] ${
          copiedKey === 'full'
            ? 'bg-emerald-600 text-white'
            : 'bg-stone-900 hover:bg-black text-white'
        }`}
      >
        {copiedKey === 'full' ? (
          <>
            <Check className="w-4 h-4 text-amber-300" />
            <span>Copied Entire Restock List to Clipboard!</span>
          </>
        ) : (
          <>
            <Copy className="w-4 h-4 text-amber-400" />
            <span>📋 Copy Complete Shopping List (Telegram / Notes)</span>
          </>
        )}
      </button>

      {/* Section 1: Merkato Restock List (Grouped by Supplier) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center space-x-1.5">
            <Building2 className="w-4 h-4 text-sky-700" />
            <span>Merkato Wholesale Restock ({merkatoItems.length})</span>
          </h2>
        </div>

        {Object.keys(merkatoBySupplier).length === 0 ? (
          <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center text-xs text-stone-400 font-medium">
            ✅ All Merkato wholesale items are adequately stocked!
          </div>
        ) : (
          Object.entries(merkatoBySupplier).map(([supKey, sup]) => {
            const isCopied = copiedKey === supKey;

            return (
              <div
                key={supKey}
                className="bg-white rounded-3xl p-3.5 border border-sky-200 shadow-2xs space-y-3"
              >
                {/* Supplier Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-extrabold text-stone-900 text-xs flex items-center space-x-1.5">
                      <span>{sup.supplierName}</span>
                    </h3>
                    <p className="text-[11px] text-stone-500 flex items-center space-x-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-stone-400" />
                      <span>{sup.shopLocation}</span>
                    </p>
                    {sup.phone && sup.phone !== 'N/A' && (
                      <a
                        href={`tel:${sup.phone}`}
                        className="inline-flex items-center space-x-1 text-[11px] text-boutique-600 font-bold mt-0.5"
                      >
                        <PhoneCall className="w-3 h-3 text-boutique-500" />
                        <span>{sup.phone}</span>
                      </a>
                    )}
                  </div>

                  {/* Copy Supplier Order Button */}
                  <button
                    onClick={() => handleCopy(generateSupplierText(sup), supKey)}
                    className={`py-1.5 px-2.5 rounded-xl text-[10px] font-bold border transition flex items-center space-x-1 ${
                      isCopied
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{isCopied ? 'Copied!' : 'Copy Order'}</span>
                  </button>
                </div>

                {/* Items to buy from this supplier */}
                <div className="space-y-1.5 border-t border-stone-100 pt-2">
                  {sup.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded-xl bg-stone-50 border border-stone-200/80 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-stone-900">{item.productName}</p>
                        <p className="text-[11px] text-stone-500">
                          Size: <strong className="text-stone-800">{item.size}</strong> • Cost: {formatETB(item.costPrice)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                            item.currentStock === 0
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.currentStock === 0 ? '0 in stock' : `${item.currentStock} left`}
                        </span>
                        <p className="text-[10px] font-bold text-sky-700 mt-0.5">
                          Need: +{item.suggestedReorder} pcs
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Section 2: Shein Restock List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black text-stone-900 uppercase tracking-wider flex items-center space-x-1.5">
            <span className="text-rose-600">✨</span>
            <span>Shein Cargo Restock ({sheinItems.length})</span>
          </h2>
        </div>

        {sheinItems.length === 0 ? (
          <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center text-xs text-stone-400 font-medium">
            ✅ All Shein items are adequately stocked!
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-3.5 border border-rose-200 shadow-2xs space-y-2">
            {sheinItems.map((item, idx) => (
              <div
                key={idx}
                className="p-2 rounded-xl bg-rose-50/50 border border-rose-100 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[9px] font-black px-1 py-0.2 rounded bg-rose-100 text-rose-800 uppercase">
                      {item.batchTag || 'Shein'}
                    </span>
                    <p className="font-bold text-stone-900">{item.productName}</p>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Size: <strong className="text-stone-800">{item.size}</strong> • Cost: {formatETB(item.costPrice)}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                      item.currentStock === 0
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.currentStock === 0 ? '0 left' : `${item.currentStock} left`}
                  </span>
                  <p className="text-[10px] font-bold text-rose-700 mt-0.5">
                    Reorder: {item.suggestedReorder} pcs
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
