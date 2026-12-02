import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Cookie, Settings, Check, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const CookieBanner: React.FC = () => {
  const { t } = useLanguage();
  const [isVisible, setIsVisible] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem('dama_cookie_consent');
    if (consent) {
      try {
        const parsed = JSON.parse(consent);
        if (typeof parsed.analytics === 'boolean') setAnalyticsEnabled(parsed.analytics);
      } catch {}
    } else {
      const timer = setTimeout(() => setIsVisible(true), 1200);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const handleOpenCookieBanner = () => {
      try {
        const saved = localStorage.getItem('dama_cookie_consent');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.analytics === 'boolean') setAnalyticsEnabled(parsed.analytics);
        }
      } catch {}
      setShowConfig(true);
      setIsVisible(true);
    };
    window.addEventListener('dama:open-cookie-banner', handleOpenCookieBanner);
    return () => window.removeEventListener('dama:open-cookie-banner', handleOpenCookieBanner);
  }, []);

  const persistCookieConsent = (analytics: boolean) => {
    const payload = { technical: true, analytics, timestamp: new Date().toISOString() };
    localStorage.setItem('dama_cookie_consent', JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('dama:cookie-consent-updated', { detail: payload }));
  };

  const handleAcceptAll = () => {
    setAnalyticsEnabled(true);
    persistCookieConsent(true);
    setIsVisible(false);
  };

  const handleRejectNonEssential = () => {
    setAnalyticsEnabled(false);
    persistCookieConsent(false);
    setIsVisible(false);
  };

  const handleSavePreferences = () => {
    persistCookieConsent(analyticsEnabled);
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 m-auto pointer-events-none">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="pointer-events-auto glass-modal rounded-2xl p-6 sm:p-8 max-w-lg w-full relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1.5 brand-gradient" />

            <div className="flex flex-col items-center text-center">
              <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-4 border border-blue-100 dark:border-blue-900/50">
                <Cookie className="w-7 h-7" />
              </div>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                {t('cookies.title', 'Configuración de Privacidad y Cookies')}
              </h3>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                {t(
                  'cookies.description',
                  'En cumplimiento del Art. 22.2 de la LSSI-CE y la Guía de Cookies de la AEPD, le informamos de que utilizamos cookies técnicas necesarias para el funcionamiento seguro de la plataforma y cookies analíticas para mejorar su experiencia. Puede aceptar todas, rechazar las no esenciales o personalizar sus preferencias.'
                )}
              </p>

              {showConfig ? (
                <div className="w-full text-left bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 mb-6 border border-slate-200/80 dark:border-slate-700/60 space-y-4">
                  {/* Cookies Técnicas */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {t('cookies.technicalTitle', 'Cookies Técnicas y de Sesión')}
                        </span>
                        <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold px-1.5 py-0.5 rounded">
                          {t('cookies.required', 'Obligatorias')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('cookies.technicalDesc', 'Imprescindibles para autenticación segura (JWT), aislamiento multi-tenant y token anti-CSRF.')}
                      </p>
                    </div>
                    <div className="w-5 h-5 rounded bg-emerald-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Cookies Analíticas */}
                  <div className="flex items-start justify-between gap-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/70">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {t('cookies.analyticsTitle', 'Cookies Analíticas y de Rendimiento')}
                        </span>
                        <span className="text-[10px] bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-semibold px-1.5 py-0.5 rounded">
                          {t('cookies.optional', 'Opcionales')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t('cookies.analyticsDesc', 'Métricas de navegación anónimas para optimizar tiempos de respuesta y ergonomía del CRM.')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAnalyticsEnabled(!analyticsEnabled)}
                      className={`w-10 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 mt-0.5 ${
                        analyticsEnabled ? 'bg-blue-600 justify-end' : 'bg-slate-300 dark:bg-slate-600 justify-start'
                      }`}
                    >
                      <motion.div layout className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Botones de acción con la misma prominencia visual (Guía AEPD 2024 / LSSI-CE) */}
              <div className="w-full flex flex-col gap-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
                  <button
                    onClick={handleAcceptAll}
                    className="w-full px-4 py-2.5 brand-solid-gradient hover:opacity-95 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-brand transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    {t('cookies.acceptAll', 'Aceptar Todas')}
                  </button>
                  <button
                    onClick={handleRejectNonEssential}
                    className="w-full px-4 py-2.5 glass-soft hover:bg-white/90 dark:hover:bg-white/10 text-[#0A1730] dark:text-[#F8FAFC] text-xs sm:text-sm font-semibold rounded-xl transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    {t('cookies.rejectAll', 'Rechazar Opcionales')}
                  </button>
                </div>

                {showConfig ? (
                  <button
                    onClick={handleSavePreferences}
                    className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                  >
                    {t('cookies.savePreferences', 'Guardar Configuración')}
                  </button>
                ) : (
                  <button
                    onClick={() => setShowConfig(true)}
                    className="w-full px-4 py-2 glass-soft hover:bg-white/80 dark:hover:bg-white/10 text-[#334155] dark:text-[#CBD5E1] text-xs font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    {t('cookies.customize', 'Personalizar Cookies')}
                  </button>
                )}
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                <span className="font-mono uppercase tracking-wider">AEPD / LSSI-CE Art. 22.2 / RGPD</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
