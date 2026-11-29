import React, { useState, useEffect, useRef } from 'react';
import { useTenant } from '../context/TenantContext';
import { Store, Delete, LogOut, Lock, ShieldCheck } from 'lucide-react';
import { playTapSound, playSuccessChime, playWarningSound } from '../utils/sound';
import { verifyPin, verifyPinWithRole } from '../utils/pinAuth';
import { logSecurityEvent, AUDIT_EVENT_TYPES } from '../utils/auditLogger';

export default function QuickLockScreen() {
  const { currentTenant, unlockWithPin, logoutTenant } = useTenant();

  const [enteredPin, setEnteredPin] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [unlockedRole, setUnlockedRole] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  // Keypad numbers configuration with iOS style lettering
  const KEYPAD_ROWS = [
    [
      { num: '1', letters: '' },
      { num: '2', letters: 'ABC' },
      { num: '3', letters: 'DEF' }
    ],
    [
      { num: '4', letters: 'GHI' },
      { num: '5', letters: 'JKL' },
      { num: '6', letters: 'MNO' }
    ],
    [
      { num: '7', letters: 'PQRS' },
      { num: '8', letters: 'TUV' },
      { num: '9', letters: 'WXYZ' }
    ]
  ];

  // Handle number tap
  const handleDigitTap = (digit) => {
    if (isVerifying || isSuccess || enteredPin.length >= 4) return;
    playTapSound();
    setErrorMessage('');
    const newPin = enteredPin + digit;
    setEnteredPin(newPin);

    // Auto-submit as soon as the 4th digit is entered
    if (newPin.length === 4) {
      validatePinCode(newPin);
    }
  };

  // Handle backspace tap
  const handleBackspace = () => {
    if (isVerifying || isSuccess || enteredPin.length === 0) return;
    playTapSound();
    setErrorMessage('');
    setEnteredPin((prev) => prev.slice(0, -1));
  };

  // Validate PIN against tenant profile using cryptographic hash
  const validatePinCode = async (pinToTest) => {
    setIsVerifying(true);
    try {
      const result = await verifyPinWithRole(pinToTest, currentTenant);
      if (result.isValid) {
        const detectedRole = result.role || 'owner';
        setIsSuccess(true);
        setUnlockedRole(detectedRole);
        playSuccessChime();
        // Smooth scale-fade transition before unlocking to POS
        setTimeout(() => {
          unlockWithPin(detectedRole);
        }, 360);
      } else {
        triggerErrorShake();
      }
    } catch (err) {
      triggerErrorShake();
    } finally {
      setIsVerifying(false);
    }
  };

  const triggerErrorShake = () => {
    playWarningSound();
    setIsShaking(true);
    setErrorMessage('የተሳሳተ የይለፍ ቃል (Incorrect PIN. Try again)');
    logSecurityEvent({
      event_type: AUDIT_EVENT_TYPES.AUTH_FAILED,
      details: { attempt: 'Invalid PIN entered at QuickLock Counter' },
      tenant_phone: currentTenant?.phone,
      shop_name: currentTenant?.shopName || 'Bole Kids Corner',
      cashier_name: currentTenant?.cashierName ? `Cashier: ${currentTenant.cashierName}` : 'Staff Register PIN',
      device_fingerprint: currentTenant?.deviceFingerprint
    });
    setTimeout(() => {
      setIsShaking(false);
      setEnteredPin('');
    }, 320);
  };

  // Keyboard accessibility support for physical numbers & backspace
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigitTap(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enteredPin, isVerifying, isSuccess]);

  return (
    <div
      className={`fixed inset-0 z-50 bg-gradient-to-b from-stone-950 via-stone-900 to-black text-white flex flex-col justify-between items-center px-4 py-8 select-none transition-all duration-300 ${
        isSuccess ? 'scale-105 opacity-0' : 'opacity-100'
      }`}
    >
      {/* Top Header Identity */}
      <div className="w-full max-w-xs text-center flex flex-col items-center pt-2 sm:pt-4 space-y-3">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-2xl shadow-boutique-600/30 border border-boutique-400/20">
          <Store className="w-8 h-8 text-white" />
        </div>

        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
            {currentTenant?.shopName || 'Boutique Store'}
          </h1>
          <p className="text-xs text-stone-400 font-medium mt-0.5">
            {currentTenant?.ownerName ? `${currentTenant.ownerName} • ` : ''}
            <span className="font-mono text-stone-400">{currentTenant?.phone}</span>
          </p>
        </div>

        <div className="pt-2">
          {isSuccess && unlockedRole ? (
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-in fade-in zoom-in-95">
              <span>{unlockedRole === 'cashier' ? '👤 ካሼር ተከፍቷል (Cashier Mode)' : '👑 ባለቤት ተከፍቷል (Owner Mode)'}</span>
            </div>
          ) : (
            <>
              <p className="text-xs font-bold text-stone-300">
                Enter 4-Digit Passcode
              </p>
              <p className="text-[11px] text-stone-500 font-medium">
                የይለፍ ቃልዎን ያስገቡ
              </p>
            </>
          )}
        </div>
      </div>

      {/* 4 Indicator Dots with Spring Scale & 300ms Error Shake */}
      <div className="w-full max-w-xs flex flex-col items-center my-auto py-4">
        <div
          className={`flex items-center justify-center space-x-6 py-3 transition-transform ${
            isShaking ? 'animate-pin-shake' : ''
          }`}
        >
          {[0, 1, 2, 3].map((index) => {
            const isFilled = enteredPin.length > index;
            return (
              <div
                key={index}
                className={`w-4 h-4 rounded-full transition-all duration-200 transform ${
                  isSuccess
                    ? 'bg-emerald-400 border-2 border-emerald-400 scale-125 shadow-lg shadow-emerald-400/60'
                    : isFilled
                    ? 'bg-white border-2 border-white scale-110 shadow-md shadow-white/40'
                    : 'bg-transparent border-2 border-stone-600/80 scale-100'
                }`}
              />
            );
          })}
        </div>

        {/* Error caption or subtitle */}
        <div className="h-6 mt-2 flex items-center justify-center">
          {errorMessage ? (
            <p className="text-xs font-bold text-red-400 text-center animate-in fade-in">
              {errorMessage}
            </p>
          ) : (
            <p className="text-[11px] text-stone-500 font-mono tracking-wider">
              {enteredPin.length}/4
            </p>
          )}
        </div>
      </div>

      {/* iOS-Style Custom Numeric Keypad */}
      <div className="w-full max-w-xs pb-4">
        <div className="grid grid-cols-3 gap-y-3 gap-x-4 place-items-center">
          {/* Rows 1 to 3: Digits 1 to 9 */}
          {KEYPAD_ROWS.flat().map((btn) => (
            <button
              key={btn.num}
              type="button"
              onClick={() => handleDigitTap(btn.num)}
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-stone-900/80 hover:bg-stone-850 active:bg-stone-750 text-white flex flex-col items-center justify-center border border-stone-800/80 active:scale-95 transition-transform duration-75 select-none shadow-md backdrop-blur-md"
              aria-label={`Digit ${btn.num}`}
            >
              <span className="text-2xl sm:text-3xl font-light leading-none">
                {btn.num}
              </span>
              {btn.letters ? (
                <span className="text-[9px] tracking-widest text-stone-400 font-semibold uppercase mt-0.5">
                  {btn.letters}
                </span>
              ) : (
                <span className="h-2" />
              )}
            </button>
          ))}

          {/* Row 4: Sign Out Link (Bottom Left) */}
          <button
            type="button"
            onClick={() => {
              playTapSound();
              logoutTenant();
            }}
            className="w-18 h-18 sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center text-stone-400 hover:text-white active:scale-95 transition active-press select-none"
            title="Sign out of this shop account"
          >
            <LogOut className="w-4 h-4 mb-0.5 text-stone-400" />
            <span className="text-[11px] font-bold leading-tight">ውጣ</span>
            <span className="text-[9px] text-stone-500 uppercase tracking-tighter">Sign Out</span>
          </button>

          {/* Row 4: Digit 0 (Centered) */}
          <button
            type="button"
            onClick={() => handleDigitTap('0')}
            className="w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-stone-900/80 hover:bg-stone-850 active:bg-stone-750 text-white flex flex-col items-center justify-center border border-stone-800/80 active:scale-95 transition-transform duration-75 select-none shadow-md backdrop-blur-md"
            aria-label="Digit 0"
          >
            <span className="text-2xl sm:text-3xl font-light leading-none">0</span>
            <span className="h-2" />
          </button>

          {/* Row 4: Backspace / Delete Button (Bottom Right) */}
          <button
            type="button"
            onClick={handleBackspace}
            disabled={enteredPin.length === 0}
            className={`w-18 h-18 sm:w-20 sm:h-20 rounded-full flex items-center justify-center active:scale-95 transition select-none ${
              enteredPin.length > 0 ? 'text-stone-300 hover:text-white' : 'text-stone-700 cursor-not-allowed opacity-40'
            }`}
            aria-label="Delete last digit"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
