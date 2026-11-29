import React, { createContext, useContext, useState, useEffect } from 'react';
import enTranslations from '../locales/en.json';
import amTranslations from '../locales/am.json';

const translations = {
  en: enTranslations,
  am: amTranslations
};

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem('boutique_lang');
      if (saved && (saved === 'en' || saved === 'am')) return saved;
      return 'am'; // Default to Amharic for Ethiopian target audience
    } catch {
      return 'am';
    }
  });

  const setLang = (newLang) => {
    if (newLang === 'en' || newLang === 'am') {
      setLangState(newLang);
      try {
        localStorage.setItem('boutique_lang', newLang);
      } catch {
        // ignore localStorage errors
      }
    }
  };

  const toggleLang = () => {
    setLang(lang === 'am' ? 'en' : 'am');
  };

  // Helper function to resolve nested keys like "hero.header" or "features.camera.title"
  const t = (keyPath, fallback = '') => {
    if (!keyPath) return fallback;
    const parts = keyPath.split('.');
    
    // Check in current language
    let current = translations[lang];
    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        current = null;
        break;
      }
    }

    if (current !== null && current !== undefined) {
      return current;
    }

    // Fallback to English if not found in current language
    let fallbackObj = translations.en;
    for (const part of parts) {
      if (fallbackObj && typeof fallbackObj === 'object' && part in fallbackObj) {
        fallbackObj = fallbackObj[part];
      } else {
        fallbackObj = null;
        break;
      }
    }

    if (fallbackObj !== null && fallbackObj !== undefined) {
      return fallbackObj;
    }

    return fallback || keyPath;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
