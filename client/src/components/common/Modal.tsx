import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full';
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
}

import { useLanguage } from '../../context/LanguageContext';

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  size = 'md',
  children,
  footer,
  closeOnBackdrop = true,
  closeOnEsc = true,
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  let closeLabel = 'Cerrar modal';
  try {
    const lang = useLanguage();
    if (lang && lang.t) closeLabel = lang.t('closeModal', 'Cerrar modal');
  } catch {
    // context not available
  }

  // Lock background scroll when open
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const handleKeyDown = (e: KeyboardEvent) => {
        if (closeOnEsc && e.key === 'Escape') {
          onClose();
        }
      };

      window.addEventListener('keydown', handleKeyDown);

      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, closeOnEsc, onClose]);

  if (!isOpen) return null;

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    full: 'max-w-5xl w-full',
  };

  const modalMarkup = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 m-auto overflow-y-auto">
      {/* Backdrop with smooth blur */}
      <div
        onClick={closeOnBackdrop ? onClose : undefined}
        className="fixed inset-0 bg-[#1c1512]/45 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Dialog Window */}
      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        className={clsx(
          'relative z-10 w-full m-auto glass-modal rounded-3xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200',
          sizeClasses[size]
        )}
      >
        {/* Header */}
        {(title || Icon) && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--glass-divider)] shrink-0">
            <div className="flex items-center space-x-3 truncate">
              {Icon && (
                <div className="w-9 h-9 rounded-xl bg-[#1E3A8A]/12 dark:bg-[#3B82F6]/20 border border-[#1E3A8A]/25 dark:border-[#60A5FA]/30 text-[#0F2D6B] dark:text-[#93C5FD] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              )}
              <div className="truncate">
                {title && (
                  <h3 className="font-display text-sm font-bold text-[#0A1730] dark:text-[#F8FAFC] truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[#475569] hover:text-[#0A1730] dark:text-[#94A3B8] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/10 transition-colors"
              aria-label={closeLabel}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 px-6 py-4 overflow-y-auto space-y-4 text-xs text-[#334155] dark:text-[#CBD5E1]">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="px-6 py-3.5 bg-[#0F2D6B]/[0.03] dark:bg-white/5 border-t border-[var(--glass-divider)] flex items-center justify-end space-x-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalMarkup, document.body) : modalMarkup;
};

export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
}> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  isDestructive = true,
  isLoading = false,
}) => {
  let defaultConfirm = 'Confirmar';
  let defaultCancel = 'Cancelar';
  let processingText = 'Procesando...';
  try {
    const lang = useLanguage();
    if (lang && lang.t) {
      defaultConfirm = lang.t('confirm', 'Confirmar');
      defaultCancel = lang.t('cancel', 'Cancelar');
      processingText = lang.t('processing', 'Procesando...');
    }
  } catch {
    // context not available
  }

  const finalConfirmText = confirmText || defaultConfirm;
  const finalCancelText = cancelText || defaultCancel;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-3.5 py-1.5 text-xs font-semibold text-gray-600 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50"
          >
            {finalCancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={clsx(
              'px-4 py-1.5 text-xs font-semibold text-white rounded-xl shadow-xs transition-colors disabled:opacity-50',
              isDestructive ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'
            )}
          >
            {isLoading ? processingText : finalConfirmText}
          </button>
        </>
      }
    >
      <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
        {message}
      </p>
    </Modal>
  );
};
