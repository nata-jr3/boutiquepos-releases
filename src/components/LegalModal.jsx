import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  FileText,
  Lock,
  Phone,
  Server,
  AlertCircle,
  CheckCircle2,
  Send,
  Globe
} from 'lucide-react';
import { playTapSound } from '../utils/sound';

/**
 * LegalModal: Dedicated modal for Ethiopian Retail SaaS Legal Documents
 * Covers "Privacy Policy (የግላዊነት መመሪያ)" and "Terms & Conditions (የአጠቃቀም ደንቦች)"
 * Bilingual (Amharic & English), local-first privacy, trial policies, and Telegram support.
 */
export default function LegalModal({ isOpen, onClose, initialTab = 'privacy' }) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'privacy' | 'terms'
  const [lang, setLang] = useState('am'); // 'am' | 'en'

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh] border border-stone-200 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/90">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-boutique-600 text-white flex items-center justify-center font-bold shadow-xs">
              {activeTab === 'privacy' ? (
                <ShieldCheck className="w-5 h-5 text-white" />
              ) : (
                <FileText className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm sm:text-base">
                {activeTab === 'privacy'
                  ? (lang === 'am' ? 'የግላዊነት መመሪያ (Privacy Policy)' : 'Privacy Policy')
                  : (lang === 'am' ? 'የአጠቃቀም ደንቦች (Terms & Conditions)' : 'Terms & Conditions')}
              </h2>
              <p className="text-[11px] text-stone-500 font-medium">
                BoutiquePOS Cloud &bull; Ethiopian Retail SaaS
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Language Switcher */}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setLang(lang === 'am' ? 'en' : 'am');
              }}
              className="px-2.5 py-1 rounded-xl bg-stone-200/80 hover:bg-stone-300 text-stone-800 text-[11px] font-bold transition flex items-center space-x-1"
              title="Toggle English / Amharic"
            >
              <Globe className="w-3.5 h-3.5 text-stone-600" />
              <span>{lang === 'am' ? 'English' : 'አማርኛ'}</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-stone-200/70 text-stone-700 flex items-center justify-center hover:bg-stone-300 transition active-press"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Toggle Navigation */}
        <div className="p-2 border-b border-stone-200 bg-stone-100/60 flex gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('privacy');
            }}
            className={`flex-1 py-2 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center space-x-1.5 ${
              activeTab === 'privacy'
                ? 'bg-white text-boutique-700 shadow-xs border border-stone-200'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'የግላዊነት መመሪያ' : 'Privacy Policy'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound();
              setActiveTab('terms');
            }}
            className={`flex-1 py-2 px-3 rounded-2xl text-xs font-black transition flex items-center justify-center space-x-1.5 ${
              activeTab === 'terms'
                ? 'bg-white text-boutique-700 shadow-xs border border-stone-200'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'የአጠቃቀም ደንቦች' : 'Terms & Conditions'}</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-stone-700 text-xs sm:text-sm leading-relaxed">
          {activeTab === 'privacy' ? (
            /* PRIVACY POLICY CONTENT */
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-start space-x-3">
                <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h4 className="font-extrabold text-xs sm:text-sm">
                    {lang === 'am'
                      ? 'የእርስዎ ዳታ የራስዎ የግል ንብረት ነው (100% Data Sovereignty)'
                      : '100% Store Owner Data Sovereignty'}
                  </h4>
                  <p className="text-[11px] sm:text-xs text-emerald-900">
                    {lang === 'am'
                      ? 'የቡቲክዎ የዕቃ ዝርዝር፣ የደንበኞችዎ እዳ፣ እና የዕለት ትርፍዎ በፍፁም ለሶስተኛ ወገን አይተላለፍም ወይም አይሸጥም።'
                      : 'Your inventory, client debts, and daily sales numbers belong strictly to you and are never sold or shared with any 3rd party.'}
                  </p>
                </div>
              </div>

              {/* 1. 100% Local-First Architecture */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <Lock className="w-4 h-4 text-boutique-600" />
                  <span>
                    {lang === 'am'
                      ? '1. 100% በራስዎ ስልክ ላይ የሚቀመጥ ዳታ (100% Local-First Storage)'
                      : '1. 100% Local-First Device Storage'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'ሁሉም የሱቅዎ ንግድ መረጃዎች (የዕቃ ክምችት፣ የምርት ፎቶዎች፣ የሽያጭ ደረሰኞች፣ የደንበኞች ዕዳ እና ትርፍ) 100% በስልክዎ ውስጣዊ ማከማቻ (IndexedDB) ላይ ብቻ ይቀመጣሉ። ወደ ክላውድ ሰርቨር የሚጫን ምንም አይነት የንግድ ዳታ የለም።'
                    : 'All retail business records (product catalog, item photos, customer debt ledger, sales history, and profit margins) are stored strictly on your local device (IndexedDB). Zero inventory, financial, or debtor data is ever uploaded to central cloud databases.'}
                </p>
              </div>

              {/* 2. Minimal Cloud Metadata */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <Phone className="w-4 h-4 text-sky-600" />
                  <span>
                    {lang === 'am'
                      ? '2. አነስተኛ የክላውድ መረጃ (Minimal Account Metadata)'
                      : '2. Minimal Cloud Platform Metadata'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'በክላውድ የሚመዘገበው ለመግቢያ የሚያስፈልግ የተረጋገጠ ስልክ ቁጥር፣ የ7-ቀን ሙከራ ፍትሃዊነትን የሚያረጋግጥ የመሳሪያ መለያ (Device Fingerprint)፣ የደንበኝነት ክፍያ ሁኔታ እና የደህንነት ኦዲት መዝገብ ብቻ ነው።'
                    : 'The cloud database retains strictly platform operational metadata: verified phone number authentication, device trial registry hashes to prevent trial abuse, subscription active dates, and tamper-evident security audit logs.'}
                </p>
              </div>

              {/* 3. Device Hardware Integrity */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <Server className="w-4 h-4 text-amber-600" />
                  <span>
                    {lang === 'am'
                      ? '3. የደህንነትና የመሳሪያ መለያ (Device Fingerprinting & Anti-Abuse)'
                      : '3. Device Fingerprinting & Anti-Abuse Safeguards'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'አንድ አካላዊ ስልክ አንድ ጊዜ ብቻ ነጻ የ7 ቀን ሙከራ እንዲያገኝ እና ሲስተሙን ከተንኮል-አዘል ጣልቃገብነት ለመጠበቅ የመሳሪያው ቴክኒካዊ መረጃ በኢንክሪፕሽን ተመስጥሮ ለፍቃድ ማረጋገጫ ብቻ ይውላል።'
                    : 'Technical device metrics (e.g., GPU driver strings, screen bounds, and client hashes) are used strictly to enforce one 7-day free trial per physical store device and prevent malicious clock-tampering or unauthorized spoofing.'}
                </p>
              </div>

              {/* 4. Complete Data Deletion Rights */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {lang === 'am'
                      ? '4. መረጃን የመሰረዝ መብት (Data Deletion & Right to be Forgotten)'
                      : '4. Data Deletion & Ownership'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'የሱቅዎን መረጃ በማንኛውም ሰዓት ሙሉ በሙሉ ከስልክዎ ማጥፋት ወይም ወደ ውጭ (Backup) ማውጣት ይችላሉ። ስራ ሲያቋርጡ መረጃዎ በጠያቂነትዎ ሙሉ በሙሉ ይሰረዛል።'
                    : 'Store owners retain the uninhibited right to export their product catalogs and transaction history or permanently wipe all account records from our cloud database by contacting customer support.'}
                </p>
              </div>
            </div>
          ) : (
            /* TERMS & CONDITIONS CONTENT */
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start space-x-3">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <h4 className="font-extrabold text-xs sm:text-sm">
                    {lang === 'am'
                      ? 'የቡቲክ ፖስ ክላውድ የአገልግሎት ስምምነት'
                      : 'BoutiquePOS Cloud Service Agreement'}
                  </h4>
                  <p className="text-[11px] sm:text-xs text-amber-900">
                    {lang === 'am'
                      ? 'ይህን ሶፍትዌር በመጠቀም ከዚህ በታች የተዘረዘሩትን የአሰራር ደንቦች ሙሉ በሙሉ እንደተቀበሉ ይቆጠራል።'
                      : 'By accessing or creating an account on BoutiquePOS Cloud, you agree to these operating terms tailored for retail merchants.'}
                  </p>
                </div>
              </div>

              {/* 1. Nature of SaaS Platform */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <FileText className="w-4 h-4 text-boutique-600" />
                  <span>
                    {lang === 'am'
                      ? '1. የአገልግሎቱ ባህሪ (SaaS Platform Nature)'
                      : '1. Software-as-a-Service Nature'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'ቡቲክ ፖስ ክላውድ የልጆች ልብስና ጫማ ቡቲኮች ሽያጫቸውን፣ የሳይዝ ክምችታቸውን፣ እና የደንበኛ እዳቸውን በስልካቸው እንዲያስተዳድሩ የሚያግዝ የሶፍትዌር አገልግሎት (SaaS) ነው።'
                    : 'BoutiquePOS Cloud provides retail inventory management, size matrix tracking, credit book record-keeping, and receipt sharing as a cloud-assisted SaaS service.'}
                </p>
              </div>

              {/* 2. Free Trial & 1-Device Policy */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>
                    {lang === 'am'
                      ? '2. የ7 ቀን ነጻ ሙከራ እና የአንድ መሳሪያ መመሪያ'
                      : '2. 7-Day Free Trial & Single-Device Policy'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'እያንዳንዱ አዲስ ሱቅ ለ7 ቀናት ሙሉ አገልግሎቱን ያለ ክፍያ እንዲሞክር ይፈቀድለታል። አንድ የሱቅ ስልክ ወይም ታብሌት የሚፈቀደው ለአንድ የሙከራ ጊዜ ብቻ ነው። የሙከራ ጊዜው ሲጠናቀቅ አገልግሎቱን ለማስቀጠል የደንበኝነት ፓኬጅ መምረጥ ያስፈልጋል።'
                    : 'Every new boutique is entitled to one 7-day fully functional free trial per physical store device. Continued usage after the trial period requires an active subscription package.'}
                </p>
              </div>

              {/* 3. Subscription & Telebirr Payments */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>
                    {lang === 'am'
                      ? '3. የደንበኝነት ክፍያና እድሳት (Subscriptions & Telebirr Renewals)'
                      : '3. Subscription Fees & Renewals'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'አዲስ ለተመዘገቡ ሱቆች የመጀመሪያ ወር በ50% ቅናሽ (400 ብር) ይቀርባል፤ ከዚያ በኋላ በመደበኛ 800 ብር/ወር ወይም በቅናሽ የረጅም ጊዜ ፓኬጆች (የ6 ወር፣ የ1 ዓመት) በቴሌብር ይከፈላል። ክፍያዎች አስቀድመው የሚከፈሉ (Prepaid) ሲሆኑ ምንም አስገዳጅ ውል የላቸውም።'
                    : 'First-time subscribers receive an introductory 50% discount (400 ETB for the first month), renewing at standard 800 ETB/mo thereafter, or via multi-month discounted bundles. Subscriptions are prepaid and carry no long-term lock-in commitments.'}
                </p>
              </div>

              {/* 4. Merchant Local Backup Responsibility */}
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center space-x-2 text-stone-900 font-black text-xs sm:text-sm">
                  <Server className="w-4 h-4 text-sky-600" />
                  <span>
                    {lang === 'am'
                      ? '4. የዳታ ባክአፕና የነጋዴው ሃላፊነት (Merchant Backup Responsibility)'
                      : '4. Local Backup Responsibility & Export'}
                  </span>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  {lang === 'am'
                    ? 'ዳታዎ ሙሉ በሙሉ በስልክዎ ላይ ስለሚቀመጥ፣ ስልክ ከመቀየርዎ ወይም የብራውዘር ታሪክ (Cache) ከማጽዳትዎ በፊት በሴቲንግ ውስጥ ባለው የአንድ-ንክኪ ባክአፕ (One-Tap .bpos Backup) የሱቅዎን ፋይል አውርደው በቴሌግራም ወይም በኢሜይል መያዝ የነጋዴው የግል ሃላፊነት ነው።'
                    : 'Because business records reside strictly on your local device for absolute privacy, merchants are responsible for regularly exporting local backup files (.bpos / .json via Settings) to a secure location (e.g. Telegram Saved Messages or email) before clearing browser cache or switching devices.'}
                </p>
              </div>
            </div>
          )}

          {/* Official Support & Contact Footer inside Modal */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-stone-900 to-stone-800 text-white flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-center sm:text-left">
              <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                {lang === 'am' ? 'የህግና የደንበኞች ድጋፍ' : 'Customer & Legal Support'}
              </span>
              <p className="text-xs font-semibold text-stone-200 mt-0.5">
                Questions about your data or terms? Chat with our team:
              </p>
            </div>

            <a
              href="https://t.me/Boutiquepos_et"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playTapSound()}
              className="py-2 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-extrabold flex items-center space-x-1.5 active-press transition shrink-0 shadow-md shadow-sky-500/20"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram: @Boutiquepos_et</span>
            </a>
          </div>
        </div>

        {/* Modal Bottom Close */}
        <div className="px-5 py-3 border-t border-stone-200 bg-stone-50 flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs active-press transition shadow-2xs"
          >
            {lang === 'am' ? 'ተረድቻለሁ (Close)' : 'I Understand & Close'}
          </button>
        </div>

      </div>
    </div>
  );
}
