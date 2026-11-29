import React, { useState, useEffect } from 'react';
import { useTenant } from '../context/TenantContext';
import { ShieldAlert, X, Delete, Lock, KeyRound } from 'lucide-react';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';

export default function OwnerPinOverrideModal({
  isOpen,
  onClose,
  onSuccess,
  title = 'የባለቤት ማረጋገጫ (Owner PIN Required)',
  subtitle = 'ይህንን ተግባር ለማከናወን የባለቤቱን 4-አሃዝ ፒን ያስገቡ (Enter 4-digit Master Owner PIN to proceed)',
  actionLabel = 'Authorize Action'
}) {
  const { verifyOwnerPin, switchToOwnerMode, currentTenant } = useTenant();
  const [pin, setPin] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setErrorMessage('');
      setIsShaking(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDigitTap = (digit) => {
    if (isVerifying || pin.length >= 4) return;
    playTapSound();
    setErrorMessage('');
    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === 4) {
      validatePin(nextPin);
    }
  };

  const handleBackspace = () => {
    if (isVerifying || pin.length === 0) return;
    playTapSound();
    setErrorMessage('');
    setPin((prev) => prev.slice(0, -1));
  };

  const validatePin = (testPin) => {
    setIsVerifying(true);
    const isValid = verifyOwnerPin(testPin);
    if (isValid) {
      playSuccessChime();
      setTimeout(() => {
        setIsVerifying(false);
        if (onSuccess) {
          onSuccess(testPin);
        }
        onClose();
      }, 250);
    } else {
      playWarningSound();
      setIsShaking(true);
      setErrorMessage('የተሳሳተ የባለቤት ፒን (Incorrect Master PIN)');
      logSecurityEvent({
        event_type: AUDIT_EVENT_TYPES.AUTH_FAILED,
        details: { action: title || 'Owner PIN Override Attempt', status: 'denied', reason: 'Incorrect Master Owner PIN' },
        shop_name: currentTenant?.shopName || 'Bole Kids Corner',
        cashier_name: currentTenant?.cashierName
          ? `Cashier: ${currentTenant.cashierName} · Target: Owner Master PIN`
          : 'Target: Owner Master PIN',
        tenant_phone: currentTenant?.phone,
        device_fingerprint: currentTenant?.deviceFingerprint
      });
      setTimeout(() => {
        setIsShaking(false);
        setPin('');
        setIsVerifying(false);
      }, 350);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-stone-900 border border-stone-800 text-white rounded-3xl w-full max-w-sm p-6 shadow-2xl relative overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-stone-400 hover:text-white rounded-full bg-stone-800/60 hover:bg-stone-800 transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center pt-2 pb-4">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
            <KeyRound className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-white">{title}</h2>
          <p className="text-xs text-stone-400 mt-1 px-2 leading-relaxed">{subtitle}</p>
        </div>

        {/* PIN Dots */}
        <div className="flex flex-col items-center py-2">
          <div
            className={`flex items-center justify-center space-x-4 py-2 transition-transform ${
              isShaking ? 'animate-pin-shake' : ''
            }`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const isFilled = pin.length > idx;
              return (
                <div
                  key={idx}
                  className={`w-4 h-4 rounded-full transition-all duration-150 ${
                    isFilled
                      ? 'bg-amber-400 border-2 border-amber-400 scale-110 shadow-sm shadow-amber-400/50'
                      : 'bg-transparent border-2 border-stone-600'
                  }`}
                />
              );
            })}
          </div>

          <div className="h-5 mt-1">
            {errorMessage ? (
              <span className="text-xs font-semibold text-rose-400 animate-in fade-in">{errorMessage}</span>
            ) : (
              <span className="text-[11px] text-stone-500 font-mono">{pin.length} / 4</span>
            )}
          </div>
        </div>

        {/* Mini Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto mt-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigitTap(digit)}
              className="h-12 rounded-2xl bg-stone-800/80 hover:bg-stone-700/80 active:bg-stone-600 text-lg font-semibold text-white border border-stone-700/60 transition active:scale-95 shadow-sm"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="h-12 rounded-2xl text-xs font-bold text-stone-400 hover:text-white transition active:scale-95"
          >
            ተመለስ
          </button>
          <button
            type="button"
            onClick={() => handleDigitTap('0')}
            className="h-12 rounded-2xl bg-stone-800/80 hover:bg-stone-700/80 active:bg-stone-600 text-lg font-semibold text-white border border-stone-700/60 transition active:scale-95 shadow-sm"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            disabled={pin.length === 0}
            className={`h-12 rounded-2xl flex items-center justify-center transition active:scale-95 ${
              pin.length > 0 ? 'text-stone-300 hover:text-white' : 'text-stone-600 cursor-not-allowed opacity-30'
            }`}
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
