import React, { useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  X,
  CheckCircle2,
  Share2,
  ArrowRight,
  UserCheck,
  Send,
  MessageCircle,
  MessageSquare,
  Copy,
  Check,
  FileText,
  Printer,
  Download,
  Lock,
  Crown,
  MapPin,
  Phone as PhoneIcon
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { formatETB, PAYMENT_METHOD_CONFIG } from '../utils/constants';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import {
  generateDigitalReceiptText,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getSmsShareUrl,
  formatPaymentChannel,
  normalizeReceiptNumber
} from '../utils/receiptGenerator';
import {
  encodeCode128B,
  getReceiptBarcodeValue,
  canPrintThermalReceipt,
  printThermalReceipt
} from '../utils/thermalPrinter';

function formatReceiptMoney(value) {
  const num = Number(value) || 0;
  return `${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })} ETB`;
}

export default function ReceiptModal() {
  const { receiptModal, setReceiptModal, setActiveTab, showToast } = useStore();
  const { currentTenant, setPaymentModalOpen, isOwnerMode } = useTenant();

  const [copiedText, setCopiedText] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printGateModalOpen, setPrintGateModalOpen] = useState(false);

  const thermalPaperRef = useRef(null);

  if (!receiptModal) return null;

  // 1. Dynamic Store Profile Binding
  const storeName = receiptModal.storeName || currentTenant?.shopName || 'Boutique Store';
  const storeLocation =
    receiptModal.storeLocation || currentTenant?.storeLocation || 'Addis Ababa, Ethiopia';
  const storePhone = receiptModal.storePhone || currentTenant?.phone || '';
  const cashierName =
    receiptModal.cashierName ||
    (isOwnerMode
      ? currentTenant?.ownerName || 'Owner'
      : currentTenant?.cashierName || 'Cashier');
  const cleanReceiptNumber = normalizeReceiptNumber(receiptModal.receiptNumber);

  const customConfig =
    currentTenant?.custom_receipt_config || currentTenant?.customReceiptConfig || null;

  // 2. Dynamic Payment & Totals
  const paymentChannelLabel = formatPaymentChannel(receiptModal.paymentMethod);
  const paymentConfig = PAYMENT_METHOD_CONFIG[receiptModal.paymentMethod] || {
    label: paymentChannelLabel,
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-200'
  };

  const isPartialCredit = Number(receiptModal.debtAmount) > 0;
  const splitTenders = Array.isArray(receiptModal.splitTenders) ? receiptModal.splitTenders : [];
  const discountTotal = Number(receiptModal.discountTotal || 0);

  const itemsList = Array.isArray(receiptModal.items) ? receiptModal.items : [];
  const computedSubtotal =
    receiptModal.subtotal !== undefined && receiptModal.subtotal !== null
      ? Number(receiptModal.subtotal)
      : itemsList.reduce(
          (acc, item) =>
            acc +
            Number(item.soldPrice ?? item.price ?? item.unitPrice ?? 0) *
              (Number(item.quantity) || 1),
          0
        );
  const taxAmount = Number(receiptModal.taxAmount || 0);
  const totalAmount = Number(receiptModal.totalRevenue ?? computedSubtotal + taxAmount);

  const amountReceived =
    receiptModal.amountReceived !== undefined && receiptModal.amountReceived !== null
      ? Number(receiptModal.amountReceived)
      : receiptModal.paymentMethod === 'credit'
      ? Number(receiptModal.paidAmount || 0)
      : totalAmount;

  const changeAmount =
    receiptModal.changeAmount !== undefined && receiptModal.changeAmount !== null
      ? Number(receiptModal.changeAmount)
      : Math.max(0, amountReceived - totalAmount);

  // Format Timestamp e.g. "Nov 29, 2026  04:32 PM"
  const txDate = receiptModal.timestamp ? new Date(receiptModal.timestamp) : new Date();
  const formattedReceiptDate = txDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const formattedReceiptTime = txDate.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  // Scannable Code128B Barcode SVG Bars
  const barcodeDigits = getReceiptBarcodeValue(cleanReceiptNumber, receiptModal.timestamp);
  const encodedBarcode = encodeCode128B(barcodeDigits);

  // 3. Hardware Thermal Print Tier Gate (Strict 2-Year Plan Only)
  const hasThermalPrintAccess = canPrintThermalReceipt(currentTenant);

  // 4. Plain-Text Digital Receipt (for WhatsApp, Telegram, SMS, Copy)
  const receiptText = generateDigitalReceiptText({
    storeName,
    storeLocation,
    storePhone,
    cashierName,
    customerName: receiptModal.customerName || '',
    receiptNumber: receiptModal.receiptNumber,
    timestamp: receiptModal.timestamp,
    paymentMethod: receiptModal.paymentMethod,
    splitTenders,
    items: receiptModal.items,
    subtotal: computedSubtotal,
    discountTotal,
    taxAmount,
    totalAmount,
    amountReceived,
    changeAmount,
    paidAmount: receiptModal.paidAmount,
    debtAmount: receiptModal.debtAmount,
    customReceiptConfig: customConfig
  });

  const handleClose = () => {
    playTapSound();
    setReceiptModal(null);
  };

  const handleViewDebt = () => {
    playTapSound();
    setReceiptModal(null);
    setActiveTab('debt');
  };

  const handleTelegramShare = () => {
    playTapSound();
    window.open(getTelegramShareUrl(receiptText), '_blank', 'noopener,noreferrer');
  };

  const handleWhatsAppShare = () => {
    playTapSound();
    window.open(getWhatsAppShareUrl(receiptText), '_blank', 'noopener,noreferrer');
  };

  const handleSmsShare = () => {
    playTapSound();
    window.location.href = getSmsShareUrl(receiptText);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(receiptText);
      playSuccessChime();
      setCopiedText(true);
      showToast('Digital receipt text copied to clipboard!', 'success');
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      showToast('Failed to copy text', 'error');
    }
  };

  const handleNativeShare = async () => {
    playTapSound();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${storeName} Receipt #${cleanReceiptNumber}`,
          text: receiptText
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopyText();
    }
  };

  const handleSaveReceiptImage = async () => {
    if (!thermalPaperRef.current || isSavingImage) return;
    playTapSound();
    setIsSavingImage(true);
    try {
      const canvas = await html2canvas(thermalPaperRef.current, {
        scale: 3,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Receipt-${cleanReceiptNumber}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      playSuccessChime();
      showToast('Receipt saved as image! Ready to send or print.', 'success');
    } catch (err) {
      console.error('Receipt image save failed:', err);
      showToast('Could not generate receipt image on this browser.', 'error');
    } finally {
      setIsSavingImage(false);
    }
  };

  const handlePhysicalThermalPrint = async () => {
    if (!hasThermalPrintAccess) {
      playWarningSound();
      setPrintGateModalOpen(true);
      return;
    }

    playTapSound();
    setIsPrinting(true);
    try {
      const result = await printThermalReceipt({
        storeName,
        storeLocation,
        storePhone,
        receiptNumber: cleanReceiptNumber,
        dateTimeText: `${formattedReceiptDate} ${formattedReceiptTime}`,
        cashierName,
        customerName: receiptModal.customerName || '',
        items: itemsList,
        discountTotal,
        subtotal: computedSubtotal,
        taxAmount,
        totalAmount,
        paymentMethodLabel: paymentChannelLabel,
        splitTenders,
        amountReceived,
        changeAmount,
        paidAmount: receiptModal.paidAmount,
        debtAmount: receiptModal.debtAmount,
        barcodeValue: barcodeDigits,
        customFooter: customConfig?.custom_footer || ''
      });

      if (result.ok) {
        playSuccessChime();
        if (result.mode === 'bluetooth_ble') {
          showToast('Printed cleanly to Bluetooth Thermal Printer!', 'success');
        }
      } else {
        playWarningSound();
        showToast(result.message || 'Thermal printer not connected.', 'warning');
      }
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-stone-100 w-full max-w-md rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[94vh] border border-stone-200">
        {/* Top Banner */}
        <div className="bg-emerald-600 px-4 py-3 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-100" />
            <div>
              <h2 className="text-sm font-extrabold leading-tight">Sale Completed!</h2>
              <p className="text-[10px] text-emerald-100">
                Stock deducted · Thermal &amp; Digital Slip Ready
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-full bg-white/20 hover:bg-white/30 transition"
            aria-label="Close receipt"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Scrollable Receipt Area */}
        <div className="overflow-y-auto flex-1 p-3 sm:p-4 space-y-3 hide-scrollbar">
          {/* Partial Credit Warning Banner (Outside Printable Sheet) */}
          {isPartialCredit && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <UserCheck className="w-4 h-4 text-amber-700 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold text-amber-950">
                    {receiptModal.customerName || 'Credit Customer'}
                  </p>
                  <p className="text-[11px] font-bold text-amber-800">
                    Unpaid Balance: {formatETB(receiptModal.debtAmount)}
                  </p>
                </div>
              </div>
              <button
                onClick={handleViewDebt}
                className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700"
              >
                Debt Book
              </button>
            </div>
          )}

          {/* Toggle Raw Text Preview */}
          <div className="flex items-center justify-between px-1">
            <span
              className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold ${paymentConfig.badgeClass}`}
            >
              {paymentChannelLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowRawText((prev) => !prev);
              }}
              className="flex items-center space-x-1 text-[11px] font-bold text-stone-600 hover:text-stone-900 bg-white px-2.5 py-1 rounded-lg border border-stone-200 shadow-2xs"
            >
              <FileText className="w-3 h-3" />
              <span>{showRawText ? 'Thermal Paper View' : 'Plain Text Preview'}</span>
            </button>
          </div>

          {showRawText ? (
            <div className="bg-stone-900 text-emerald-300 font-mono text-[11px] p-4 rounded-xl leading-relaxed whitespace-pre-wrap select-all shadow-inner border border-stone-800">
              {receiptText}
            </div>
          ) : (
            /* Crisp Authentic Thermal Paper Layout (58mm/80mm Printable Sheet) */
            <div
              ref={thermalPaperRef}
              className="thermal-print-sheet bg-white text-stone-950 mx-auto w-full max-w-[340px] rounded-xl shadow-md border border-stone-200 px-4 pt-4 pb-5 font-mono"
            >
              {/* Top Dashed Tear Line */}
              <div className="border-t-2 border-dashed border-stone-400 mb-3" />

              {/* Custom VIP Header / Store Identity */}
              <div className="text-center space-y-1 pb-3">
                {customConfig?.custom_header && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-stone-600">
                    {customConfig.custom_header}
                  </p>
                )}
                {customConfig?.logo_url && (
                  <img
                    src={customConfig.logo_url}
                    alt={storeName}
                    className="h-9 mx-auto object-contain mb-1 grayscale contrast-125"
                  />
                )}
                <h3 className="text-lg font-black tracking-tight text-stone-950 leading-snug">
                  {storeName}
                </h3>
                <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-stone-700">
                  <MapPin className="w-3 h-3 text-stone-800 shrink-0" />
                  <span>{storeLocation}</span>
                </div>
                {storePhone && (
                  <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-stone-700">
                    <PhoneIcon className="w-3 h-3 text-stone-800 shrink-0" />
                    <span>{storePhone}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-stone-400 my-2.5" />

              {/* Receipt Metadata */}
              <div className="space-y-1 text-[11px] text-stone-800 py-0.5">
                <div className="flex justify-between gap-2">
                  <span className="font-black text-stone-950">Receipt No:</span>
                  <span className="font-bold text-right">#{cleanReceiptNumber}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-stone-700">Date:</span>
                  <span className="text-right">
                    {formattedReceiptDate} &nbsp;{formattedReceiptTime}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-stone-700">Cashier:</span>
                  <span className="font-bold text-stone-900 text-right">{cashierName}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-stone-400 my-2.5" />

              {/* 4-Column Item Table: Qty | Item | Price | Total */}
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-dashed border-stone-400 text-stone-950">
                    <th className="py-1 text-left font-black w-8">Qty</th>
                    <th className="py-1 text-left font-black">Item</th>
                    <th className="py-1 text-right font-black">Price</th>
                    <th className="py-1 text-right font-black">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {itemsList.map((item, idx) => {
                    const qty = Number(item.quantity) || 1;
                    const unitPrice = Number(item.soldPrice ?? item.price ?? item.unitPrice ?? 0);
                    const lineDisc = Number(item.lineDiscountAmount || 0);
                    const lineTotal =
                      item.lineNet !== undefined
                        ? Number(item.lineNet)
                        : Math.max(0, unitPrice * qty - lineDisc);
                    const itemName = item.name || item.productName || 'Item';
                    return (
                      <tr key={`${item.productId || idx}-${item.size || idx}`} className="align-top">
                        <td className="py-1.5 font-bold text-stone-900 pr-1">{qty}</td>
                        <td className="py-1.5 pr-1.5">
                          <div className="font-bold text-stone-950 leading-tight">{itemName}</div>
                          {item.size && (
                            <div className="text-[9px] text-stone-500">
                              Size: {item.size}
                              {lineDisc > 0 ? ` · -${lineDisc.toLocaleString()} disc` : ''}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 text-right text-stone-700 whitespace-nowrap pr-1.5">
                          {unitPrice.toLocaleString()}
                        </td>
                        <td className="py-1.5 text-right font-bold text-stone-950 whitespace-nowrap">
                          {lineTotal.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="border-t border-dashed border-stone-400 my-2.5" />

              {/* Subtotal, Discounts, Optional Tax (15%) & Bold Total */}
              <div className="space-y-1 text-[11px] text-stone-800">
                {discountTotal > 0 && (
                  <div className="flex justify-between items-center text-stone-700">
                    <span className="font-semibold">Discounts:</span>
                    <span className="font-bold">-{formatReceiptMoney(discountTotal)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center">
                  <span className="font-semibold">Subtotal:</span>
                  <span className="font-bold text-stone-950">
                    {formatReceiptMoney(computedSubtotal)}
                  </span>
                </div>

                {taxAmount > 0 && (
                  <div className="flex justify-between items-center">
                    <span className="font-semibold">Tax (15%):</span>
                    <span className="font-bold text-stone-950">
                      {formatReceiptMoney(taxAmount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-baseline pt-1">
                  <span className="text-base font-black text-stone-950">Total:</span>
                  <span className="text-lg font-black text-stone-950">
                    {formatReceiptMoney(totalAmount)}
                  </span>
                </div>
              </div>

              <div className="border-t border-dashed border-stone-400 my-2.5" />

              {/* Payment Method, Split Tenders, Amount Received & Change */}
              <div className="space-y-1 text-[11px] text-stone-800">
                {receiptModal.customerName && (
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">Customer:</span>
                    <span className="font-bold text-stone-950 text-right">
                      {receiptModal.customerName}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">Payment Method:</span>
                  <span className="font-bold text-stone-950 text-right">
                    {paymentChannelLabel}
                  </span>
                </div>
                {receiptModal.paymentMethod === 'split' &&
                  splitTenders.map((t, i) => (
                    <div key={i} className="flex justify-between gap-2 pl-2 text-[10px] text-stone-700">
                      <span>• {formatPaymentChannel(t.method)}:</span>
                      <span className="font-bold">{formatReceiptMoney(t.amount)}</span>
                    </div>
                  ))}
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">
                    {isPartialCredit ? 'Paid Now:' : 'Amount Received:'}
                  </span>
                  <span className="font-bold text-stone-950">
                    {formatReceiptMoney(amountReceived)}
                  </span>
                </div>
                {isPartialCredit ? (
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">Remaining Debt:</span>
                    <span className="font-black text-stone-950">
                      {formatReceiptMoney(receiptModal.debtAmount || 0)}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">Change:</span>
                    <span className="font-bold text-stone-950">
                      {formatReceiptMoney(changeAmount)}
                    </span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-stone-400 my-3" />

              {/* Footer: Thank You + Heart + Custom Footer + Scannable Code128 Barcode */}
              <div className="text-center space-y-2">
                <p className="text-xs font-bold text-stone-900">Thank you for shopping with us!</p>
                <div className="text-stone-950 text-base leading-none select-none" aria-hidden="true">
                  ♥
                </div>

                {customConfig?.custom_footer && (
                  <p className="text-[10px] font-semibold text-stone-600 px-2">
                    {customConfig.custom_footer}
                  </p>
                )}
                {customConfig?.social_links && (
                  <p className="text-[10px] font-bold text-stone-700">{customConfig.social_links}</p>
                )}

                {/* Scannable Code128B Barcode SVG */}
                <div className="pt-1 flex flex-col items-center">
                  <svg
                    viewBox={`0 0 ${encodedBarcode.totalWidth} 44`}
                    className="w-52 h-11 text-stone-950"
                    role="img"
                    aria-label={`Receipt barcode ${barcodeDigits}`}
                  >
                    <rect x="0" y="0" width={encodedBarcode.totalWidth} height="44" fill="#ffffff" />
                    {encodedBarcode.rects.map((bar, idx) => (
                      <rect
                        key={idx}
                        x={bar.x}
                        y={2}
                        width={bar.width}
                        height={40}
                        fill="#000000"
                      />
                    ))}
                  </svg>
                  <p className="text-xs font-bold tracking-[0.22em] text-stone-900 mt-1">
                    {barcodeDigits}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2 pt-1 text-[10px] font-semibold text-stone-600">
                  <span className="flex-1 border-t border-dashed border-stone-400" />
                  <span>Visit us again!</span>
                  <span className="flex-1 border-t border-dashed border-stone-400" />
                </div>
              </div>
            </div>
          )}

          {/* Thermal Print Hardware Button (Strict 2-Year VIP Gate) + Save Image (All Users) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handlePhysicalThermalPrint}
              disabled={isPrinting}
              className={`py-2.5 px-3 rounded-xl font-extrabold text-xs flex items-center justify-center space-x-1.5 active-press transition min-h-[46px] ${
                hasThermalPrintAccess
                  ? 'bg-stone-900 hover:bg-black text-white shadow-sm'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300'
              }`}
            >
              {hasThermalPrintAccess ? (
                <Printer className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              <div className="text-left leading-tight">
                <div className="flex items-center space-x-1">
                  <span>{isPrinting ? 'Printing...' : 'Print Receipt'}</span>
                  {!hasThermalPrintAccess && (
                    <span className="px-1 py-0.2 rounded bg-amber-200 text-amber-900 text-[8px] font-black uppercase">
                      2-Yr VIP
                    </span>
                  )}
                </div>
                <span className="text-[9px] font-medium opacity-80 block">ብሉቱዝ / ፕሪንተር</span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleSaveReceiptImage}
              disabled={isSavingImage || showRawText}
              className="py-2.5 px-3 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 font-extrabold text-xs flex items-center justify-center space-x-1.5 active-press transition min-h-[46px] disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-boutique-600 shrink-0" />
              <div className="text-left leading-tight">
                <span className="block">{isSavingImage ? 'Saving...' : 'Save Image'}</span>
                <span className="text-[9px] font-medium text-stone-500 block">
                  PNG Thermal Slip
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Sticky Multi-Channel Digital Receipt Action Bar (All Tiers) */}
        <div className="p-3.5 bg-white border-t border-stone-200 space-y-2 shrink-0">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleTelegramShare}
              className="py-2 px-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[44px]"
              title="Share via Telegram"
            >
              <div className="flex items-center space-x-1">
                <Send className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">Telegram</span>
              </div>
              <span className="text-[9px] text-sky-100 font-medium">Instant Slip</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[44px]"
              title="Share via WhatsApp"
            >
              <div className="flex items-center space-x-1">
                <MessageCircle className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">WhatsApp</span>
              </div>
              <span className="text-[9px] text-emerald-100 font-medium">Instant Slip</span>
            </button>

            <button
              type="button"
              onClick={handleSmsShare}
              className="py-2 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[44px]"
              title="Share via Normal SMS Message"
            >
              <div className="flex items-center space-x-1">
                <MessageSquare className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">SMS Msg</span>
              </div>
              <span className="text-[9px] text-blue-100 font-medium">Text Message</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className={`py-2 px-2 rounded-xl font-bold flex items-center justify-center space-x-1.5 text-xs active-press transition ${
                copiedText
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-800'
              }`}
            >
              {copiedText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Text Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-stone-700" />
                  <span>Copy Text</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleNativeShare}
              className="py-2 px-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold flex items-center justify-center space-x-1.5 text-xs active-press transition"
            >
              <Share2 className="w-3.5 h-3.5 text-stone-700" />
              <span>System Share</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-2 text-sm min-h-[46px]"
          >
            <span>Next Customer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2-Year VIP Hardware Printer Lock Prompt */}
      {printGateModalOpen && (
        <div
          className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setPrintGateModalOpen(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-float border border-amber-200 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <Crown className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-black text-stone-900">
                🔒 2-Year VIP Thermal Printer Feature
              </h3>
              <p className="text-xs font-semibold text-stone-700 leading-relaxed">
                Hardware Thermal Printer Support (<span className="font-bold">ፕሪንተር ግንኙነት</span>) is
                exclusively unlocked on the <span className="font-black text-amber-700">2-Year Plan</span>!
              </p>
              <p className="text-[11px] font-bold text-stone-600 bg-stone-50 p-2.5 rounded-xl border border-stone-200 leading-relaxed">
                የብሉቱዝ እና ኮምፒውተር ደረሰኝ ፕሪንተር ግንኙነት የሚሰራው ለ2 ዓመት (2-Year VIP) ደንበኞች ብቻ ነው። አሁኑኑ
                በማደስ ፕሪንተርዎን ያገናኙ!
              </p>
              <p className="text-[10px] text-emerald-700 font-bold">
                💡 Digital sharing via Telegram, WhatsApp, SMS &amp; Save Image remains free on your current plan.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setPrintGateModalOpen(false);
                  setReceiptModal(null);
                  setPaymentModalOpen(true);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-black text-xs shadow-md active-press transition flex items-center justify-center space-x-1.5"
              >
                <span>🚀 Upgrade to 2-Year Plan Now</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintGateModalOpen(false)}
                className="w-full py-2 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-800"
              >
                Close · Continue with Digital Slip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
