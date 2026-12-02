import React from 'react';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

interface PermissionGateProps {
  resource: string;
  action: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGate: React.FC<PermissionGateProps> = ({
  resource,
  action,
  children,
  fallback,
}) => {
  const { hasPermission } = useAuth();

  if (hasPermission(resource, action)) {
    return <>{children}</>;
  }

  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  return null;
};

export const AccessDenied: React.FC<{
  resource: string;
  action?: string;
  onGoBack?: () => void;
}> = ({ resource, action = 'read', onGoBack }) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95 duration-200">
      <div className="glass-card rounded-2xl p-8 max-w-md w-full flex flex-col items-center">
      <div className="w-16 h-16 rounded-2xl bg-rose-500/14 border border-rose-500/28 text-rose-700 dark:text-rose-300 flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-rose-500/14 text-rose-700 dark:text-rose-300 text-xs font-semibold mb-3">
        <Lock className="w-3 h-3" />
        <span>{t('accessDenied')}</span>
      </div>

      <h2 className="font-display text-xl font-bold text-[#0A1730] dark:text-[#F8FAFC] mb-2">
        {t('insufficientPermissions')}
      </h2>

      <p className="text-xs text-[#475569] dark:text-[#CBD5E1] max-w-md mb-6 leading-relaxed">
        {t('insufficientPermissionsDescPrefix')}<strong className="text-[#0A1730] dark:text-[#F8FAFC]">{user?.role || t('guest')}</strong>{t('insufficientPermissionsDescSuffix')} <code className="px-1.5 py-0.5 bg-[#0F2D6B]/8 dark:bg-white/10 rounded-lg font-mono text-[11px] text-rose-700 dark:text-rose-300">{resource}:{action}</code>
      </p>

      <button
        onClick={onGoBack || (() => window.history.back())}
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl glass-soft hover:bg-white/90 dark:hover:bg-white/10 text-[#0A1730] dark:text-[#F8FAFC] text-xs font-semibold transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t('returnToDashboard')}</span>
      </button>
      </div>
    </div>
  );
};

export const ModuleDisabled: React.FC<{
  moduleKey: string;
  onGoBack?: () => void;
}> = ({ moduleKey, onGoBack }) => {
  const { t } = useLanguage();

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in-95 duration-200">
      <div className="glass-card rounded-2xl p-8 max-w-md w-full flex flex-col items-center">
      <div className="w-16 h-16 rounded-2xl bg-[#1E3A8A]/14 border border-[#1E3A8A]/28 text-[#0F2D6B] dark:text-[#93C5FD] flex items-center justify-center mb-4">
        <Lock className="w-8 h-8" />
      </div>

      <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#1E3A8A]/14 text-[#0F2D6B] dark:text-[#93C5FD] text-xs font-semibold mb-3">
        <span>{t('modules.moduleDisabledBadge', 'Módulo Desactivado')}</span>
      </div>

      <h2 className="font-display text-xl font-bold text-[#0A1730] dark:text-[#F8FAFC] mb-2">
        {t('modules.moduleDisabledTitle', 'Funcionalidad No Disponible')}
      </h2>

      <p className="text-xs text-[#475569] dark:text-[#CBD5E1] max-w-md mb-6 leading-relaxed">
        {t('modules.moduleDisabledDesc', 'Este módulo ha sido desactivado por el Administrador de su empresa o no está contratado actualmente.')}
      </p>

      <button
        onClick={onGoBack || (() => window.history.back())}
        className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl glass-soft hover:bg-white/90 dark:hover:bg-white/10 text-[#0A1730] dark:text-[#F8FAFC] text-xs font-semibold transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{t('returnToDashboard')}</span>
      </button>
      </div>
    </div>
  );
};

