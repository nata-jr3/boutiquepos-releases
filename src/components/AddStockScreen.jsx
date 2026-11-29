import React, { useState, useRef, useId } from 'react';
import { useStore } from '../context/StoreContext';
import {
  Camera,
  Image as ImageIcon,
  RotateCcw,
  Trash2,
  Plus,
  Minus,
  Sparkles,
  Building2,
  DollarSign,
  Tag,
  Check,
  AlertCircle
} from 'lucide-react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  SET_TYPES,
  SIZES_BY_CATEGORY,
  formatETB,
  formatProfitMargin
} from '../utils/constants';
import { compressImage } from '../utils/imageCompressor';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import { isCapacitor, capturePhotoNative } from '../utils/platformBridge';
import AddSupplierModal from './AddSupplierModal';

export default function AddStockScreen() {
  const { suppliers, addProduct } = useStore();

  // Form states
  const [imagePreview, setImagePreview] = useState(null);
  const [imageCompressionStats, setImageCompressionStats] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [name, setName] = useState('');
  const [sourceType, setSourceType] = useState('shein'); // 'shein' | 'merkato' | 'other'
  const [batchTag, setBatchTag] = useState('SH-2024-OCT-02');
  const [customSourceName, setCustomSourceName] = useState('');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');

  const [category, setCategory] = useState(CATEGORIES.CLOTHES);
  const [setType, setSetType] = useState('3-pc Set');

  const [costPrice, setCostPrice] = useState('500');
  const [sellPrice, setSellPrice] = useState('950');

  // Multi-size stock run map: sizeKey -> quantity
  const [sizesStock, setSizesStock] = useState({
    '0-3M': 2,
    '3-6M': 3,
    '6-12M': 3,
    '1-2Y': 2,
    '2-3Y': 2,
    '3-4Y': 0,
    '4-5Y': 0,
    '6-8Y': 0,
    '9-12Y': 0
  });

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [errors, setErrors] = useState({});

  // Input refs for file capture
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);

  // Generate unique IDs for accessibility
  const itemNameId = useId();
  const batchTagId = useId();
  const merkatoSupplierId = useId();
  const costPriceId = useId();
  const sellPriceId = useId();

  // Handle Category Switch - resets size stock matrix accordingly
  const handleCategoryChange = (newCat) => {
    playTapSound();
    setCategory(newCat);
    const availableSizes = SIZES_BY_CATEGORY[newCat] || [];
    const newStockMap = {};

    if (newCat === CATEGORIES.CLOTHES) {
      availableSizes.forEach((sz) => {
        newStockMap[sz] = sz === '0-3M' || sz === '3-6M' || sz === '6-12M' ? 2 : 0;
      });
    } else if (newCat === CATEGORIES.SHOES) {
      availableSizes.forEach((sz) => {
        // Pre-fill realistic middle sizes like 28-32
        newStockMap[sz] = ['28', '29', '30', '31', '32'].includes(sz) ? 2 : 0;
      });
    } else if (newCat === CATEGORIES.BLANKETS) {
      availableSizes.forEach((sz) => {
        newStockMap[sz] = sz === 'Crib / Small' ? 3 : sz === 'Medium' ? 2 : 0;
      });
    } else {
      // Party equipment: 1 unit / pack counter
      newStockMap['Standard Pack'] = 10;
    }

    setSizesStock(newStockMap);
  };

  // Image Processing & Auto-compression to max 800x800 quality 0.7
  const handleFileSelected = async (fileOrDataUrl) => {
    if (!fileOrDataUrl) return;
    setIsCompressing(true);
    playTapSound();

    try {
      const result = await compressImage(fileOrDataUrl, 800, 0.7);
      setImagePreview(result.dataUrl);
      setImageCompressionStats({
        originalKB: result.originalSizeKB,
        compressedKB: result.compressedSizeKB,
        savingsPercent: result.savingsPercent,
        dimensions: `${result.width}×${result.height}px`
      });
      setErrors((prev) => ({ ...prev, image: null }));
    } catch (err) {
      console.error('Compression error:', err);
      playWarningSound();
      setErrors((prev) => ({ ...prev, image: 'Failed to compress image' }));
    } finally {
      setIsCompressing(false);
    }
  };

  // Trigger native Capacitor Camera/Gallery on Android, or web file input otherwise
  const triggerPhotoPicker = async (mode = 'camera') => {
    playTapSound();
    if (isCapacitor()) {
      const nativeResult = await capturePhotoNative(mode);
      if (nativeResult && typeof nativeResult === 'string') {
        await handleFileSelected(nativeResult);
        return;
      }
      if (nativeResult?.cancelled) return;
    }
    if (mode === 'camera') {
      cameraInputRef.current?.click();
    } else {
      galleryInputRef.current?.click();
    }
  };

  // Increment / Decrement stock variant
  const adjustSizeStock = (size, delta) => {
    playTapSound();
    setSizesStock((prev) => {
      const current = Number(prev[size]) || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [size]: next };
    });
  };

  const setDirectSizeStock = (size, val) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setSizesStock((prev) => ({ ...prev, [size]: num }));
  };

  const handleQuickFill = (count) => {
    playTapSound();
    const updated = {};
    Object.keys(sizesStock).forEach((key) => {
      updated[key] = count;
    });
    setSizesStock(updated);
  };

  // Total stock calculation
  const totalStockCount = Object.values(sizesStock).reduce(
    (acc, q) => acc + (Number(q) || 0),
    0
  );

  // Profit Margin Live Preview
  const profitStats = formatProfitMargin(sellPrice, costPrice);

  // Form Submit
  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Item name is required';
    }

    const costNum = Number(costPrice) || 0;
    const sellNum = Number(sellPrice) || 0;
    if (sellNum <= 0) {
      newErrors.sellPrice = 'Valid selling price is required';
    }

    if (totalStockCount <= 0) {
      newErrors.stock = 'Please enter stock for at least one size variant';
    }

    if (Object.keys(newErrors).length > 0) {
      playWarningSound();
      setErrors(newErrors);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Default placeholder SVG if no photo taken yet
    const finalImage =
      imagePreview ||
      `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="%23C06B58" rx="24"/><text x="200" y="210" font-family="sans-serif" font-weight="bold" font-size="28" fill="%23FFFFFF" text-anchor="middle">${encodeURIComponent(
        name.slice(0, 18)
      )}</text></svg>`;

    const selectedSupplier = suppliers.find((s) => s.id === supplierId);

    const productPayload = {
      name: name.trim(),
      category,
      setType: category === CATEGORIES.CLOTHES ? setType : null,
      sourceType,
      batchTag:
        sourceType === 'shein'
          ? batchTag.trim() || 'SHEIN-GEN'
          : sourceType === 'other'
          ? customSourceName.trim() || 'OTHER-SRC'
          : null,
      supplierId: sourceType === 'merkato' ? supplierId : null,
      customSource: sourceType === 'other' ? (customSourceName.trim() || 'Other') : null,
      supplierName:
        sourceType === 'shein'
          ? 'Shein Direct'
          : sourceType === 'other'
          ? customSourceName.trim() || 'Other Supplier'
          : selectedSupplier?.name || 'Merkato Supplier',
      costPrice: costNum,
      sellPrice: sellNum,
      image: finalImage,
      imageOriginalKB: imageCompressionStats?.originalKB || 120,
      imageCompressedKB: imageCompressionStats?.compressedKB || 90,
      sizes: sizesStock
    };

    playSuccessChime();
    addProduct(productPayload);
  };

  return (
    <div className="pb-28 lg:pb-12 max-w-md lg:max-w-3xl mx-auto px-4 pt-3 space-y-4">
      {/* Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-stone-900 tracking-tight">
            Add New Stock
          </h1>
          <p className="text-xs text-stone-600 font-medium">
            Fast touch inventory entry
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-boutique-100 text-boutique-700">
          Step 1 to 5
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* STEP 1: Direct Mobile Camera & Image Optimization */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-stone-800 uppercase tracking-wider flex items-center space-x-1.5">
              <Camera className="w-4 h-4 text-boutique-600" />
              <span>1. Item Photo & Visual ID</span>
            </span>
            {imageCompressionStats && (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                {imageCompressionStats.compressedKB} KB (-{imageCompressionStats.savingsPercent}%)
              </span>
            )}
          </div>

          {/* Hidden File Inputs */}
          <input
            type="file"
            ref={cameraInputRef}
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileSelected(e.target.files[0]);
            }}
          />
          <input
            type="file"
            ref={galleryInputRef}
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) handleFileSelected(e.target.files[0]);
            }}
          />

          {/* Photo Preview / Capture Triggers */}
          {imagePreview ? (
            <div className="space-y-2">
              <div className="relative aspect-square w-full rounded-2xl overflow-hidden border-2 border-boutique-400 bg-stone-900">
                <img
                  src={imagePreview}
                  alt="Stock Preview"
                  className="w-full h-full object-cover"
                />
                {/* Floating compression badge */}
                <div className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-1 rounded-lg">
                  {imageCompressionStats?.dimensions} • {imageCompressionStats?.compressedKB} KB
                </div>
              </div>

              {/* Retake / Remove buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => triggerPhotoPicker('camera')}
                  className="py-2.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold flex items-center justify-center space-x-1.5 active-press transition min-h-[44px]"
                >
                  <RotateCcw className="w-4 h-4 text-stone-600" />
                  <span>Retake Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null);
                    setImageCompressionStats(null);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center justify-center space-x-1.5 active-press transition min-h-[44px]"
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {/* Prominent Direct Phone Camera Button (min 48px target) */}
              <button
                type="button"
                onClick={() => triggerPhotoPicker('camera')}
                disabled={isCompressing}
                className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-boutique-600 to-boutique-700 hover:from-boutique-700 hover:to-boutique-800 text-white font-extrabold text-sm shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-2.5 min-h-[52px]"
              >
                <Camera className="w-5 h-5 text-white" />
                <span>
                  {isCompressing ? 'Compressing Image...' : '📸 Take Photo (Camera)'}
                </span>
              </button>

              {/* Secondary Gallery Button */}
              <button
                type="button"
                onClick={() => triggerPhotoPicker('gallery')}
                disabled={isCompressing}
                className="w-full py-3 px-4 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs flex items-center justify-center space-x-2 active-press transition min-h-[44px]"
              >
                <ImageIcon className="w-4 h-4 text-stone-500" />
                <span>Choose from Gallery / Files</span>
              </button>
            </div>
          )}

          {errors.image && (
            <p className="text-xs text-red-600 font-semibold">{errors.image}</p>
          )}
        </section>

        {/* STEP 2: Item Name & Suggestions */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-2.5">
          <label htmlFor={itemNameId} className="block text-xs font-extrabold text-stone-800 uppercase tracking-wider">
            2. Item Title / Name <span className="text-red-500">*</span>
          </label>
          <input
            id={itemNameId}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((prev) => ({ ...prev, name: null }));
            }}
            placeholder="e.g. Floral Suspender 3-pc Dress Set"
            className="w-full px-3.5 py-3 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:ring-2 focus:ring-boutique-500 bg-white"
          />
          {errors.name && (
            <p className="text-xs text-red-600 font-semibold">{errors.name}</p>
          )}

          {/* Quick Name Presets for fast counter entry */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              'Floral Ruffle 3-pc Set',
              'LED Kids Sneakers',
              'Sherpa Swaddle Blanket',
              'Balloon Arch Kit 100pcs'
            ].map((preset) => (
              <button
                type="button"
                key={preset}
                onClick={() => {
                  playTapSound();
                  setName(preset);
                }}
                className="text-[11px] font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 px-2.5 py-1 rounded-lg border border-stone-200 active-press"
              >
                +{preset}
              </button>
            ))}
          </div>
        </section>

        {/* STEP 3: Supplier & Sourcing Architecture */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
          <span className="text-xs font-extrabold text-stone-800 uppercase tracking-wider">
            3. Supplier Source
          </span>

          {/* Shein vs Merkato vs Other Sourcing Toggle */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-stone-100 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSourceType('shein');
              }}
              className={`py-2 px-1 rounded-xl text-xs font-black transition-all active-press flex items-center justify-center space-x-1 ${
                sourceType === 'shein'
                  ? 'bg-boutique-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>✨ Shein</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSourceType('merkato');
              }}
              className={`py-2 px-1 rounded-xl text-xs font-black transition-all active-press flex items-center justify-center space-x-1 ${
                sourceType === 'merkato'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>🏢 Merkato</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSourceType('other');
              }}
              className={`py-2 px-1 rounded-xl text-xs font-black transition-all active-press flex items-center justify-center space-x-1 ${
                sourceType === 'other'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <span>📦 Other / ሌላ</span>
            </button>
          </div>

          {/* If Shein: Batch Tag Input */}
          {sourceType === 'shein' && (
            <div className="p-3 bg-boutique-50/70 rounded-2xl border border-boutique-100 space-y-2">
              <label htmlFor={batchTagId} className="block text-xs font-bold text-boutique-900">
                Shein Batch / Cargo Tag:
              </label>
              <input
                id={batchTagId}
                type="text"
                value={batchTag}
                onChange={(e) => setBatchTag(e.target.value)}
                placeholder="e.g. SH-2024-OCT-02"
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-boutique-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
              />
              <div className="flex gap-1.5 flex-wrap">
                {['SH-2024-OCT-01', 'SH-2024-OCT-02', 'SH-2024-AIR-EXP'].map(
                  (tag) => (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => setBatchTag(tag)}
                      className="text-[10px] font-bold bg-white text-boutique-700 px-2 py-0.5 rounded border border-boutique-200"
                    >
                      {tag}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {/* If Merkato: Dynamic Supplier Dropdown + Inline Add Supplier */}
          {sourceType === 'merkato' && (
            <div className="p-3 bg-sky-50/70 rounded-2xl border border-sky-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor={merkatoSupplierId} className="text-xs font-bold text-sky-950">
                  Merkato Supplier:
                </label>
                <button
                  type="button"
                  onClick={() => setSupplierModalOpen(true)}
                  className="text-xs font-bold text-sky-700 hover:text-sky-900 underline flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Supplier</span>
                </button>
              </div>

              <select
                id={merkatoSupplierId}
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-sky-300 text-xs font-bold bg-white focus:outline-hidden focus:ring-2 focus:ring-sky-500"
              >
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} — {sup.shopLocation}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* If Other: Custom Supplier / Sourcing Name Input */}
          {sourceType === 'other' && (
            <div className="p-3 bg-amber-50/80 rounded-2xl border border-amber-200 space-y-2">
              <label htmlFor="custom-source-input" className="block text-xs font-bold text-amber-950">
                የዕቃ ምንጭ / አቅራቢ ስም (Supplier / Source Name - Optional):
              </label>
              <input
                id="custom-source-input"
                type="text"
                value={customSourceName}
                onChange={(e) => setCustomSourceName(e.target.value)}
                placeholder="e.g. Dubai, Turkey, Bole Wholesale, Local Factory"
                className="w-full px-3 py-2 text-xs font-bold rounded-xl border border-amber-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              />
              <div className="flex gap-1.5 flex-wrap">
                {['Dubai', 'Turkey', 'China Cargo', 'Bole Wholesale', 'Local Factory'].map(
                  (tag) => (
                    <button
                      type="button"
                      key={tag}
                      onClick={() => setCustomSourceName(tag)}
                      className="text-[10px] font-bold bg-white text-amber-900 px-2 py-0.5 rounded border border-amber-300 hover:bg-amber-100 active-press"
                    >
                      {tag}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </section>

        {/* STEP 4: Categorization & Set Type Matrix */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
          <span className="text-xs font-extrabold text-stone-800 uppercase tracking-wider">
            4. Category & Set Specification
          </span>

          <div className="grid grid-cols-2 gap-2">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
              const isSelected = category === key;
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => handleCategoryChange(key)}
                  className={`py-3 px-3 rounded-2xl text-xs font-bold text-left transition-all active-press border ${
                    isSelected
                      ? 'bg-boutique-600 text-white border-boutique-600 shadow-xs'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* If Clothes: Set Type Pills */}
          {category === CATEGORIES.CLOTHES && (
            <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-1.5">
              <span className="text-xs font-bold text-stone-700">
                Piece / Set Type:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SET_TYPES.map((type) => {
                  const isSelected = setType === type;
                  return (
                    <button
                      type="button"
                      key={type}
                      onClick={() => {
                        playTapSound();
                        setSetType(type);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all active-press ${
                        isSelected
                          ? 'bg-stone-900 text-white shadow-xs'
                          : 'bg-white text-stone-700 border border-stone-200'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* STEP 5: Pricing in ETB & Live Profit Margin */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
          <span className="text-xs font-extrabold text-stone-800 uppercase tracking-wider">
            5. Pricing (Ethiopian Birr)
          </span>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={costPriceId} className="block text-[11px] font-bold text-stone-600 mb-1">
                Unit Cost Price (ETB)
              </label>
              <input
                id={costPriceId}
                type="number"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="Cost"
                className="w-full px-3 py-2.5 text-sm font-black rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500"
              />
            </div>
            <div>
              <label htmlFor={sellPriceId} className="block text-[11px] font-bold text-stone-600 mb-1">
                Retail Sell Price (ETB) <span className="text-red-500">*</span>
              </label>
              <input
                id={sellPriceId}
                type="number"
                value={sellPrice}
                onChange={(e) => {
                  setSellPrice(e.target.value);
                  setErrors((prev) => ({ ...prev, sellPrice: null }));
                }}
                placeholder="Selling"
                className="w-full px-3 py-2.5 text-sm font-black rounded-xl border border-boutique-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-boutique-500 text-boutique-700"
              />
            </div>
          </div>

          {errors.sellPrice && (
            <p className="text-xs text-red-600 font-semibold">{errors.sellPrice}</p>
          )}

          {/* Live Profit Margin Badge */}
          <div className="p-2.5 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-600">Expected Profit Margin:</span>
            <span
              className={`font-black px-2 py-0.5 rounded-lg ${
                profitStats.isLoss
                  ? 'bg-red-100 text-red-700'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              +{formatETB(profitStats.profit)} / unit ({profitStats.marginPercent}%)
            </span>
          </div>
        </section>

        {/* STEP 6: Multi-Size Stock Entry Grid */}
        <section className="bg-white rounded-3xl p-4 border border-stone-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-extrabold text-stone-800 uppercase tracking-wider">
                6. Multi-Size Stock Run
              </span>
              <p className="text-[11px] text-stone-500">
                Total Units: <strong className="text-stone-900">{totalStockCount}</strong>
              </p>
            </div>

            {/* Quick Fill Shortcuts */}
            <div className="flex items-center space-x-1">
              <span className="text-[10px] text-stone-400 font-semibold">Fill all:</span>
              {[1, 2, 3].map((num) => (
                <button
                  type="button"
                  key={num}
                  onClick={() => handleQuickFill(num)}
                  className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-[11px] flex items-center justify-center border border-stone-200 active-press"
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {errors.stock && (
            <p className="text-xs text-red-600 font-semibold">{errors.stock}</p>
          )}

          {/* Size Steppers Matrix */}
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(sizesStock).map(([sz, qty]) => {
              const count = Number(qty) || 0;
              return (
                <div
                  key={sz}
                  className={`p-2 rounded-xl border flex items-center justify-between transition ${
                    count > 0
                      ? 'bg-boutique-50/60 border-boutique-200'
                      : 'bg-stone-50 border-stone-200 opacity-70'
                  }`}
                >
                  <span className="text-xs font-black text-stone-800">{sz}</span>
                  <div className="flex items-center space-x-1">
                    <button
                      type="button"
                      onClick={() => adjustSizeStock(sz, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 text-stone-700 font-bold flex items-center justify-center hover:bg-stone-100 active-press"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      value={count}
                      onChange={(e) => setDirectSizeStock(sz, e.target.value)}
                      className="w-8 text-center text-xs font-black bg-transparent focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => adjustSizeStock(sz, 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-stone-300 text-stone-700 font-bold flex items-center justify-center hover:bg-stone-100 active-press"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* STEP 7: Save Stock Button (sticky, min 48px) */}
        <div className="sticky bottom-18 z-20 pt-2">
          <button
            type="submit"
            className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-boutique-600 to-boutique-700 hover:from-boutique-700 hover:to-boutique-800 text-white font-black text-sm shadow-float active-press transition flex items-center justify-center space-x-2 min-h-[52px]"
          >
            <Check className="w-5 h-5 text-amber-300" />
            <span>Save Item to Boutique Stock</span>
          </button>
        </div>
      </form>

      {/* Add Merkato Supplier Modal */}
      <AddSupplierModal
        isOpen={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        onSupplierCreated={(newId) => setSupplierId(newId)}
      />
    </div>
  );
}
