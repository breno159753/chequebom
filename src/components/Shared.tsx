import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import type { MovementStatus } from '../lib/types';
import { STATUS_LABEL } from '../lib/types';

export const STATUS_STYLE: Record<MovementStatus, string> = {
  analise: 'bg-amber-100 text-amber-800 border-amber-200',
  aprovado: 'bg-sky-100 text-sky-800 border-sky-200',
  pago: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  compensado: 'bg-violet-100 text-violet-800 border-violet-200',
  devolvido: 'bg-red-100 text-red-800 border-red-200',
  cancelado: 'bg-slate-200 text-slate-600 border-slate-300',
};

export function StatusPill({ status }: { status: MovementStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  const cls = size === 'lg' ? 'w-14 h-14 text-lg' : 'w-10 h-10 text-sm';
  return (
    <div className={`${cls} rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-black shrink-0`}>
      {initials || '?'}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div
        className={`bg-white w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 z-10">
          <h3 className="font-black text-lg tracking-tight">{title}</h3>
          <button onClick={onClose} className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'w-full px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 text-sm';
