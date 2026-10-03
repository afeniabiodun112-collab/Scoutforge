'use client';
import { Lock, X, Loader2 } from 'lucide-react';
import { cx } from '@/lib/utils';

export function Toggle({ on, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cx('relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50', on ? 'bg-accent' : 'bg-line')}>
      <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', on ? 'left-6' : 'left-1')} />
    </button>
  );
}

export function Modal({ title, onClose, children, wide }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
      <div className={cx('max-h-[85vh] w-full animate-fade-up overflow-y-auto rounded-2xl border border-line bg-card p-5 scroll-thin', wide ? 'max-w-xl' : 'max-w-md')} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="text-muted hover:text-ink"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const LockIcon = ({ className = 'h-3.5 w-3.5' }) => <Lock className={className} />;
export const Spinner = ({ className = 'h-4 w-4' }) => <Loader2 className={cx('animate-spin', className)} />;
export const Field = ({ label, children }) => (<div><label className="label">{label}</label>{children}</div>);
