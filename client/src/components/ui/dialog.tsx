import React, { createContext, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';

// Context
const DialogContext = createContext<{ open: boolean; setOpen: (v: boolean) => void }>({
  open: false,
  setOpen: () => {},
});

// Root
interface DialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({ open: controlledOpen, onOpenChange, children }) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (v: boolean) => {
    setInternalOpen(v);
    onOpenChange?.(v);
  };
  return <DialogContext.Provider value={{ open, setOpen }}>{children}</DialogContext.Provider>;
};

// Trigger
interface DialogTriggerProps {
  children: React.ReactElement;
  asChild?: boolean;
}

export const DialogTrigger: React.FC<DialogTriggerProps> = ({ children }) => {
  const { setOpen } = useContext(DialogContext);
  return React.cloneElement(children, {
    onClick: (e: React.MouseEvent) => {
      children.props.onClick?.(e);
      setOpen(true);
    },
  });
};

// Content – siempre centrado en pantalla per AGENTS.md
interface DialogContentProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export const DialogContent: React.FC<DialogContentProps> = ({ children, className, ...props }) => {
  const { open, setOpen } = useContext(DialogContext);
  if (!open) return null;
  const content = (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-50 bg-[#0A1730]/45 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      {/* Panel – siempre centrado */}
      <div
        className={clsx(
          'fixed inset-0 z-50 flex items-center justify-center p-4 m-auto',
          'pointer-events-none'
        )}
      >
        <div
          role="dialog"
          aria-modal="true"
          className={clsx(
            'relative pointer-events-auto w-full max-w-lg rounded-2xl glass-modal p-6 m-auto',
            className
          )}
          {...props}
        >
          {/* Close button */}
          <button
            className="absolute top-4 right-4 text-[#475569] hover:text-[#0A1730] dark:text-[#94A3B8] dark:hover:text-white text-xl leading-none"
            onClick={() => setOpen(false)}
            aria-label="Cerrar"
          >
            ×
          </button>
          {children}
        </div>
      </div>
    </>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
};

// Header
export const DialogHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={clsx('flex flex-col space-y-1.5 mb-4', className)} {...props} />
);

// Title
export const DialogTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className, ...props }) => (
  <h2 className={clsx('text-lg font-semibold text-slate-900', className)} {...props} />
);

// Description
export const DialogDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({ className, ...props }) => (
  <p className={clsx('text-sm text-slate-500', className)} {...props} />
);
