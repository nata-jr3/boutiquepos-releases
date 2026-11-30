import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Smartphone,
  Laptop,
  CheckCircle2,
  ShieldCheck,
  Send,
  ArrowRight,
  ExternalLink,
  Sparkles,
  Info
} from 'lucide-react';
import { RELEASE_CONFIG } from '../config/downloads';
import { playTapSound } from '../utils/sound';
import { useLanguage } from '../context/LanguageContext';

/**
 * 3-Step Visual Install Guide Modal
 * Triggered when visitors click "Download for Android (.apk)" or "Download for Windows PC (.exe)"
 */
export default function DownloadGuideModal({ platform, isOpen, onClose, onLaunchWebPos }) {
  const { lang } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !platform) return null;

  const isAndroid = platform === 'android';
  const releaseInfo = isAndroid ? RELEASE_CONFIG.android : RELEASE_CONFIG.windows;
  const hasDirectBinary = releaseInfo.isConfigured;

  const handleInstantAppLaunch = async () => {
    playTapSound();
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        setDeferredPrompt(null);
      } catch {}
    }
    onClose();
    if (onLaunchWebPos) {
      onLaunchWebPos();
    } else {
      window.location.href = '/pos';
    }
  };

  const steps = isAndroid
    ? [
        {
          num: '1',
          title: lang === 'am' ? 'APK ፋይሉን ያውርዱ' : 'Download APK',
          desc: hasDirectBinary
            ? lang === 'am'
              ? 'የBoutiquePOS-Android.apk ፋይል በስልክዎ ላይ መውረድ ጀምሯል።'
              : 'Your BoutiquePOS-Android.apk file download is starting on your phone.'
            : lang === 'am'
            ? 'ቀጥታ APK ፋይሉ ገና ወደ ሰርቨር አልተጫነም፤ ከታች በ1-ክሊክ አፑን መክፈት ወይም በቴሌግራም መጠየቅ ይችላሉ።'
            : 'The standalone .apk binary is not hosted yet — launch the full offline POS directly below or request the APK via Telegram.'
        },
        {
          num: '2',
          title: lang === 'am' ? "ከተጠየቁ 'Install Anyway' የሚለውን ይጫኑ" : "Tap 'Install Anyway' if prompted",
          desc:
            lang === 'am'
              ? 'አንድሮይድ ከPlay Store ውጭ ለመጫን ፈቃድ ከጠየቀ "Allow / Install Anyway" ይምረጡ።'
              : 'If Android prompts for unknown apps permission, tap Settings ➔ Allow from this source ➔ Install Anyway.'
        },
        {
          num: '3',
          title: lang === 'am' ? 'አፑን ከፍተው የ7-ቀን ነጻ ሙከራ ይጀምሩ' : 'Open BoutiquePOS & Start 7-Day Free Trial',
          desc:
            lang === 'am'
              ? 'ሱቅዎን በስልክ ቁጥርዎ መዝግበው ያለ ኢንተርኔት ወዲያውኑ መሸጥ ይጀምሩ!'
              : 'Register your boutique name and phone number to unlock your 7-day full-feature trial.'
        }
      ]
    : [
        {
          num: '1',
          title: lang === 'am' ? 'Setup.exe ፋይሉን ያውርዱ' : 'Download Setup.exe',
          desc: hasDirectBinary
            ? lang === 'am'
              ? 'ቀላሉ የBoutiquePOS-Desktop-Setup.exe ፋይል በኮምፒውተርዎ ላይ መውረድ ጀምሯል።'
              : 'The lightweight Windows installer (.exe) is downloading to your Downloads folder.'
            : lang === 'am'
            ? 'የዊንዶውስ .exe ኢንስቶለር ፋይል ሊንክ ገና አልተገናኘም፤ ከታች ወዲያውኑ ዴስክቶፕ POS መክፈት ይችላሉ።'
            : 'The Windows Setup.exe binary URL (VITE_WINDOWS_EXE_URL) is not attached yet — launch the full Desktop POS counter right below or request Setup.exe via Telegram.'
        },
        {
          num: '2',
          title: lang === 'am' ? 'ኢንስቶለሩን ያስጀምሩ (Run Installer)' : 'Run Installer',
          desc:
            lang === 'am'
              ? 'የወረደውን ፋይል ሁለት ጊዜ ይጫኑ (Windows SmartScreen ከታየ "More info ➔ Run anyway" ይጫኑ)።'
              : 'Double-click Setup.exe to install (if SmartScreen appears, click "More info" ➔ "Run anyway").'
        },
        {
          num: '3',
          title: lang === 'am' ? 'ዴስክቶፕ አፑን ከፍተው የ7-ቀን ነጻ ሙከራ ይጀምሩ' : 'Open Desktop App & Start 7-Day Free Trial',
          desc:
            lang === 'am'
              ? 'በላፕቶፕዎ ሰፊ ስክሪን እና በኪቦርድ ሾርትከቶች (F2 / Enter) በፍጥነት መሸጥ ይጀምሩ!'
              : 'Launch BoutiquePOS Desktop and start selling with keyboard shortcuts (F2 / Enter).'
        }
      ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-3xl shadow-float overflow-hidden border border-stone-200 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-xs text-white ${
                isAndroid ? 'bg-emerald-600' : 'bg-stone-900'
              }`}
            >
              {isAndroid ? (
                <Smartphone className="w-5 h-5" />
              ) : (
                <Laptop className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-black text-stone-900 text-sm sm:text-base">
                {isAndroid
                  ? lang === 'am'
                    ? 'የአንድሮይድ አፕ መጫኛ መመሪያ (.apk)'
                    : 'Android App Install Guide (.apk)'
                  : lang === 'am'
                  ? 'የዊንዶውስ ፒሲ መጫኛ መመሪያ (.exe)'
                  : 'Windows PC Install Guide (.exe)'}
              </h3>
              <p className="text-[11px] text-stone-500 font-semibold">
                v{RELEASE_CONFIG.version} &bull; {releaseInfo.minOs} &bull; {releaseInfo.sizeHint}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-stone-200/80 hover:bg-stone-300 text-stone-700 flex items-center justify-center active-press transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {hasDirectBinary ? (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start space-x-2.5 text-xs text-emerald-950">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold block">
                  {lang === 'am' ? 'መውረድ ተጀምሯል!' : 'Your download has started!'}
                </span>
                <span className="text-[11px] text-emerald-800">
                  {lang === 'am'
                    ? 'ካልጀመረ ከታች ያለውን "ፋይሉን በቀጥታ አውርድ" የሚለውን ቁልፍ ይጫኑ።'
                    : 'Follow these 3 quick steps below. If the download did not start automatically, tap the direct download button below.'}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-2.5 text-xs text-amber-950">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold block">
                  {lang === 'am'
                    ? 'አፑን ወዲያውኑ መክፈት ወይም ፋይሉን በቴሌግራም ማግኘት ይችላሉ'
                    : 'Launch Instant Counter App or Request Installer'}
                </span>
                <span className="text-[11px] text-amber-900">
                  {lang === 'am'
                    ? 'የተዘጋጀው .exe/.apk ፋይል ወደ ሰርቨር እስኪጫን ድረስ ከታች "አፑን አሁን ክፈት" በመጫን ሙሉውን POS በፒሲ ወይም በስልክ ወዲያውኑ መጠቀም ይችላሉ።'
                    : 'Standalone installer file hosting is not linked yet. You can launch the full offline-capable Desktop/Mobile POS right now below, or request the installer file on Telegram.'}
                </span>
              </div>
            </div>
          )}

          {/* 3-Step Visual Guide */}
          <div className="space-y-2.5">
            {steps.map((step) => (
              <div
                key={step.num}
                className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/90 flex items-start space-x-3"
              >
                <div className="w-7 h-7 rounded-xl bg-boutique-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                  {step.num}
                </div>
                <div className="space-y-0.5">
                  <h4 className="font-extrabold text-xs sm:text-sm text-stone-900">
                    {step.title}
                  </h4>
                  <p className="text-[11px] text-stone-600 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Privacy Guarantee */}
          <div className="p-3 rounded-2xl bg-stone-100 border border-stone-200 flex items-center space-x-2.5 text-[11px] text-stone-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              {lang === 'am'
                ? '100% ያለ ኢንተርኔት የሚሰራ • የሱቅዎ መረጃ በራስዎ መሳሪያ ላይ ብቻ ይቀመጣል።'
                : '100% Offline-Capable • All store photos, inventory & debts stay locally on your device.'}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            {hasDirectBinary ? (
              <>
                <a
                  href={releaseInfo.url}
                  download={releaseInfo.filename}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => playTapSound()}
                  className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/25 flex items-center justify-center space-x-2 active-press transition"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {lang === 'am'
                      ? `ፋይሉን በቀጥታ አውርድ (${releaseInfo.filename})`
                      : `Direct Download (${releaseInfo.filename})`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>

                {!isAndroid && RELEASE_CONFIG.windows.msiUrl && (
                  <a
                    href={RELEASE_CONFIG.windows.msiUrl}
                    download="BoutiquePOS-Desktop.msi"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => playTapSound()}
                    className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 font-bold text-xs flex items-center justify-center space-x-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5 text-stone-600" />
                    <span>
                      {lang === 'am'
                        ? 'አማራጭ Windows Installer (.msi) አውርድ'
                        : 'Alternative Windows Installer (.msi)'}
                    </span>
                  </a>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={handleInstantAppLaunch}
                className="w-full py-3.5 px-4 rounded-2xl bg-boutique-600 hover:bg-boutique-700 text-white font-extrabold text-xs shadow-md shadow-boutique-600/25 flex items-center justify-center space-x-2 active-press transition"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>
                  {deferredPrompt
                    ? lang === 'am'
                      ? 'BoutiquePOS ን በመሳሪያዎ ላይ ይጫኑ እና ይክፈቱ'
                      : 'Install & Launch BoutiquePOS App Now'
                    : lang === 'am'
                    ? 'BoutiquePOS ን አሁን ይክፈቱ (Instant App)'
                    : 'Launch BoutiquePOS App Now (Full Counter Mode)'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href="https://t.me/BoutiqueposET"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playTapSound()}
                className="w-full py-2.5 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 font-bold text-xs flex items-center justify-center space-x-1.5 transition"
              >
                <Send className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>
                  {lang === 'am'
                    ? 'የቴሌግራም ቻናል (@BoutiqueposET)'
                    : 'Telegram Channel (@BoutiqueposET)'}
                </span>
                <ExternalLink className="w-3 h-3 text-sky-500 shrink-0" />
              </a>

              <a
                href="https://t.me/Boutiquepos_et"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => playTapSound()}
                className="w-full py-2.5 px-3 rounded-xl bg-boutique-50 hover:bg-boutique-100 text-boutique-900 border border-boutique-200 font-bold text-xs flex items-center justify-center space-x-1.5 transition"
              >
                <Send className="w-3.5 h-3.5 text-boutique-600 shrink-0" />
                <span>
                  {lang === 'am'
                    ? 'የደንበኛ ድጋፍ (@Boutiquepos_et)'
                    : 'Customer Support (@Boutiquepos_et)'}
                </span>
                <ExternalLink className="w-3 h-3 text-boutique-500 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
