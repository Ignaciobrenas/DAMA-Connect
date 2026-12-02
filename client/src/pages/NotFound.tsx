import React from 'react';
import { motion } from 'framer-motion';
import { Compass, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AuroraBackdrop } from '../components/layout/AuroraBackdrop';

interface NotFoundProps {
  onBack: () => void;
}

export const NotFound: React.FC<NotFoundProps> = ({ onBack }) => {
  const { t } = useLanguage();

  return (
    <div data-testid="notfound-page" className="min-h-[80vh] relative flex items-center justify-center p-4">
      <AuroraBackdrop />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="max-w-md w-full glass-card rounded-3xl p-8 md:p-12 text-center relative overflow-hidden"
      >
        <div className="relative z-10">
          <div className="w-20 h-20 mx-auto brand-gradient text-white rounded-3xl flex items-center justify-center mb-8 rotate-3 shadow-brand">
            <Compass className="w-10 h-10" />
          </div>

          <h1 data-testid="notfound-code" className="font-display text-6xl font-bold font-mono tabular-nums text-[#0A1730] dark:text-[#F8FAFC] tracking-tighter mb-4">
            404
          </h1>
          <h2 className="font-display text-xl font-bold text-[#0A1730] dark:text-[#F8FAFC] mb-4">
            {t('notfound.title', 'Ruta Desconocida')}
          </h2>
          <p className="text-[#475569] dark:text-[#CBD5E1] text-sm leading-relaxed mb-10">
            {t('notfound.description', 'El módulo o página que buscas no existe en tu configuración actual o no tienes los permisos necesarios para acceder (RBAC).')}
          </p>

          <button
            data-testid="notfound-back-btn"
            onClick={onBack}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 brand-solid-gradient hover:opacity-95 text-white rounded-2xl text-sm font-bold shadow-brand transition-all active:scale-[0.98] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('notfound.back', 'Volver a la Base')}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
