import React, { useState } from 'react';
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
  Sparkles,
  FileText
} from 'lucide-react';
import { formatETB, PAYMENT_METHOD_CONFIG } from '../utils/constants';
import { playTapSound, playSuccessChime } from '../utils/sound';
import {
  generateDigitalReceiptText,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  getSmsShareUrl,
  formatPaymentChannel,
  normalizeReceiptNumber
} from '../utils/receiptGenerator';

export default function ReceiptModal() {
  const { receiptModal, setReceiptModal, setActiveTab, showToast } = useStore();
  const { currentTenant } = useTenant();

  const [copiedText, setCopiedText] = useState(false);
  const [showRawText, setShowRawText] = useState(false);

  if (!receiptModal) return null;

  // 1. Dynamic Store Profile Binding (never hardcoded)
  const storeName = receiptModal.storeName || currentTenant?.shopName || 'Boutique Store';
  const storePhone = receiptModal.storePhone || currentTenant?.phone || '';
  const cleanReceiptNumber = normalizeReceiptNumber(receiptModal.receiptNumber);

  // 2. Dynamic Payment Method Configuration
  const paymentChannelLabel = formatPaymentChannel(receiptModal.paymentMethod);
  const paymentConfig = PAYMENT_METHOD_CONFIG[receiptModal.paymentMethod] || {
    label: paymentChannelLabel,
    badgeClass: 'bg-stone-100 text-stone-800 border-stone-200'
  };

  const isPartialCredit = receiptModal.paymentMethod === 'credit' && receiptModal.debtAmount > 0;

  // 3. Dynamic Digital Receipt Text (100% Plain-Text with Bold Markdown)
  const receiptText = generateDigitalReceiptText({
    storeName,
    storePhone,
    receiptNumber: receiptModal.receiptNumber,
    timestamp: receiptModal.timestamp,
    paymentMethod: receiptModal.paymentMethod,
    items: receiptModal.items,
    totalAmount: receiptModal.totalRevenue,
    paidAmount: receiptModal.paidAmount,
    debtAmount: receiptModal.debtAmount
  });

  // 1. Direct Telegram Share (Plain text only, url=&text=...)
  const handleTelegramShare = () => {
    playTapSound();
    window.open(getTelegramShareUrl(receiptText), '_blank');
  };

  // 2. Direct WhatsApp Share
  const handleWhatsAppShare = () => {
    playTapSound();
    window.open(getWhatsAppShareUrl(receiptText, receiptModal.customerPhone), '_blank');
  };

  // 3. Direct Normal Message (SMS) Share
  const handleSmsShare = () => {
    playTapSound();
    const smsUrl = getSmsShareUrl(receiptText, receiptModal.customerPhone);
    window.location.href = smsUrl;
  };

  // 4. Copy Slip Text directly to Clipboard
  const handleCopyText = async () => {
    playSuccessChime();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(receiptText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = receiptText;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedText(true);
      showToast('Receipt copied to clipboard! Paste directly into SMS or Chat.', 'info');
      setTimeout(() => setCopiedText(false), 2500);
    } catch {
      showToast('Could not copy automatically. You can view & copy from Text Slip Preview.', 'warning');
    }
  };

  // 5. System Web Share API
  const handleNativeShare = async () => {
    playTapSound();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Receipt #${cleanReceiptNumber}`,
          text: receiptText
        });
        showToast('Receipt shared via system share!', 'success');
      } catch (err) {
        if (err.name !== 'AbortError') {
          handleCopyText();
        }
      }
    } else {
      handleCopyText();
    }
  };

  const handleClose = () => {
    playTapSound();
    setReceiptModal(null);
    setActiveTab('sell');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-sm rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[92vh] border border-stone-200">
        {/* Success Header */}
        <div className="bg-gradient-to-br from-boutique-600 to-boutique-800 text-white p-5 text-center relative">
          <button
            onClick={handleClose}
            className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 transition active-press"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-2 backdrop-blur-xs shadow-inner">
            <CheckCircle2 className="w-7 h-7 text-amber-300" />
          </div>

          <h2 className="text-xl font-black tracking-tight">Sale Completed!</h2>
          <p className="text-xs text-boutique-100 font-medium">
            Inventory variant stock updated
          </p>

          <div className="mt-3 inline-flex items-center space-x-2 bg-white/15 px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-xs">
            <span>#{cleanReceiptNumber}</span>
            <span>&bull;</span>
            <span>
              {new Date(receiptModal.timestamp).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        </div>

        {/* Receipt Slip Content */}
        <div className="p-4 overflow-y-auto space-y-3.5 text-stone-800 text-xs">
          {/* Shop Header Identity (Dynamic) */}
          <div className="text-center pb-2 border-b border-stone-200">
            <h3 className="font-extrabold text-stone-900 text-sm flex items-center justify-center space-x-1.5">
              <span>🌸</span>
              <span className="truncate">{storeName.toUpperCase()}</span>
            </h3>
            {storePhone && (
              <p className="text-[11px] text-stone-500 font-medium">
                Retail Counter: {storePhone}
              </p>
            )}
          </div>

          {/* Payment Channel Badge */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-200">
            <span className="font-semibold text-stone-500">Payment Channel:</span>
            <span className={`px-2.5 py-1 rounded-lg font-bold text-xs border ${paymentConfig.badgeClass}`}>
              {paymentChannelLabel}
            </span>
          </div>

          {/* Customer info if recorded */}
          {receiptModal.customerName && (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-200">
              <span className="font-semibold text-stone-500">Customer:</span>
              <span className="font-bold text-stone-900">
                {receiptModal.customerName} {receiptModal.customerPhone ? `(${receiptModal.customerPhone})` : ''}
              </span>
            </div>
          )}

          {/* Partial Credit Notice if applicable */}
          {isPartialCredit && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center space-x-1">
                  <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                  <span>Paid Now:</span>
                </span>
                <span className="text-emerald-700 font-black">
                  {formatETB(receiptModal.paidAmount || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between font-bold pt-1 border-t border-amber-200/60">
                <span>Remaining Debt:</span>
                <span className="text-amber-950 font-black">
                  {formatETB(receiptModal.debtAmount)}
                </span>
              </div>
            </div>
          )}

          {/* Purchased Items List */}
          <div className="space-y-2 border-t border-b border-dashed border-stone-200 py-3">
            <p className="font-bold text-stone-500 uppercase tracking-wider text-[10px]">
              Purchased Items ({receiptModal.items.reduce((a, b) => a + (Number(b.quantity) || 1), 0)})
            </p>
            {receiptModal.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between space-x-2 py-0.5">
                <div className="flex items-center space-x-2 min-w-0">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name || item.productName}
                      className="w-8 h-8 rounded-lg object-cover bg-stone-100 border border-stone-200 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-stone-100 border border-stone-200 flex items-center justify-center font-bold text-stone-400 shrink-0">
                      👕
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-stone-900 truncate text-xs">
                      {item.name || item.productName}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Size: <span className="font-semibold text-stone-700">{item.size}</span> × {item.quantity}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-extrabold text-stone-900 text-xs">
                    {formatETB((item.price ?? item.soldPrice ?? item.unitPrice ?? 0) * (item.quantity || 1))}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Total Row */}
          <div className="flex justify-between items-baseline pt-1">
            <span className="font-extrabold text-stone-900 text-sm">Total Amount</span>
            <span className="font-black text-boutique-700 text-lg">
              {formatETB(receiptModal.totalRevenue)}
            </span>
          </div>

          {/* Owner Net Profit Insight */}
          {receiptModal.totalProfit !== undefined && receiptModal.totalProfit !== null && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between">
              <div className="flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-[11px] font-bold">Your Net Profit:</span>
              </div>
              <span className="font-black text-xs text-emerald-700">
                +{formatETB(receiptModal.totalProfit)}
              </span>
            </div>
          )}

          {/* Plain-Text Receipt Preview Toggle */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowRawText(!showRawText)}
              className="w-full text-[11px] font-bold text-stone-500 hover:text-stone-800 flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-stone-100 transition"
            >
              <span className="flex items-center space-x-1.5">
                <FileText className="w-3.5 h-3.5 text-stone-400" />
                <span>{showRawText ? 'Hide Text Slip Preview' : 'Show Text Slip Preview'}</span>
              </span>
              <span className="text-[10px] text-boutique-600 uppercase font-black">
                {showRawText ? '▲ Collapse' : '▼ View Plain Text'}
              </span>
            </button>

            {showRawText && (
              <pre className="mt-2 text-[10px] font-mono text-stone-700 whitespace-pre-wrap bg-stone-50 p-2.5 rounded-xl border border-stone-200 leading-relaxed max-h-40 overflow-y-auto select-all">
                {receiptText}
              </pre>
            )}
          </div>
        </div>

        {/* Dynamic Digital Sharing Action Bar */}
        <div className="p-3.5 bg-stone-50 border-t border-stone-200 space-y-2.5">
          {/* Primary Channels: Telegram, WhatsApp, Normal Message / SMS */}
          <div className="grid grid-cols-3 gap-2">
            {/* Telegram Button */}
            <button
              type="button"
              onClick={handleTelegramShare}
              className="py-2.5 px-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[48px]"
              title="Share via Telegram"
            >
              <div className="flex items-center space-x-1">
                <Send className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">Telegram</span>
              </div>
              <span className="text-[9px] text-sky-100 font-medium">Instant Slip</span>
            </button>

            {/* WhatsApp Button */}
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[48px]"
              title="Share via WhatsApp"
            >
              <div className="flex items-center space-x-1">
                <MessageCircle className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">WhatsApp</span>
              </div>
              <span className="text-[9px] text-emerald-100 font-medium">Instant Slip</span>
            </button>

            {/* Normal Message / SMS Button */}
            <button
              type="button"
              onClick={handleSmsShare}
              className="py-2.5 px-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold flex flex-col items-center justify-center text-center shadow-2xs active-press transition min-h-[48px]"
              title="Share via Normal SMS Message"
            >
              <div className="flex items-center space-x-1">
                <MessageSquare className="w-3.5 h-3.5 text-white" />
                <span className="text-xs">SMS Msg</span>
              </div>
              <span className="text-[9px] text-blue-100 font-medium">Text Message</span>
            </button>
          </div>

          {/* Secondary Actions: Copy Text & System Share */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className={`py-2 px-2 rounded-xl font-bold flex items-center justify-center space-x-1.5 text-xs active-press transition ${
                copiedText
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-stone-200 hover:bg-stone-300 text-stone-800'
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
              className="py-2 px-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold flex items-center justify-center space-x-1.5 text-xs active-press transition"
            >
              <Share2 className="w-3.5 h-3.5 text-stone-700" />
              <span>System Share</span>
            </button>
          </div>

          {/* Next Customer Button */}
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-3.5 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-2 text-sm min-h-[48px]"
          >
            <span>Next Customer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
