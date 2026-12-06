import { useState } from 'react';
import { Check, Copy, KeyRound, Plus, Trash2, UserCheck } from 'lucide-react';
import type { DB } from '../lib/types';
import { genCode, uid } from '../lib/utils';
import { fmtDate } from '../lib/utils';

interface Props {
  db: DB;
  adminId: string;
  onChange: (db: DB) => void;
}

export default function CodesView({ db, adminId, onChange }: Props) {
  const [copied, setCopied] = useState('');
  const [msg, setMsg] = useState('');

  const generate = () => {
    const next: DB = JSON.parse(JSON.stringify(db));
    const code = genCode();
    next.codes.unshift({ id: uid(), code, createdAt: new Date().toISOString().slice(0, 10), createdBy: adminId });
    onChange(next);
    setMsg(`Código ${code} criado. Envie ele ao cliente para ele se cadastrar.`);
  };

  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); } catch { /* clipboard pode falhar no preview */ }
    setCopied(code);
    setTimeout(() => setCopied(''), 1500);
  };

  const remove = (id: string) => {
    const next: DB = JSON.parse(JSON.stringify(db));
    next.codes = next.codes.filter((c) => c.id !== id || c.usedBy);
    if (next.codes.length === db.codes.length) {
      setMsg('Código já usado não pode ser apagado.');
      return;
    }
    onChange(next);
  };

  const available = db.codes.filter((c) => !c.usedBy);
  const used = db.codes.filter((c) => c.usedBy);

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-br from-slate-900 to-emerald-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-xl font-black tracking-tight flex items-center gap-2"><KeyRound className="w-5 h-5 text-lime-300" /> Códigos de acesso</h2>
          <p className="text-emerald-100/80 text-sm mt-1 max-w-lg">Cada usuário precisa de um código único para se cadastrar. Gere um código, envie ao cliente e, quando ele se cadastrar, o código fica marcado como usado.</p>
        </div>
        <button onClick={generate} className="shrink-0 bg-lime-400 text-slate-900 font-black px-5 py-3 rounded-2xl hover:bg-lime-300 active:scale-[0.98] flex items-center gap-2">
          <Plus className="w-5 h-5" /> Gerar novo código
        </button>
      </div>

      {msg && <p className="text-sm bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-2xl px-4 py-3">{msg}</p>}

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-3xl border border-slate-100 p-5"><p className="text-3xl font-black">{available.length}</p><p className="text-sm text-slate-500">códigos disponíveis</p></div>
        <div className="bg-white rounded-3xl border border-slate-100 p-5"><p className="text-3xl font-black">{used.length}</p><p className="text-sm text-slate-500">códigos já usados</p></div>
      </div>

      {db.codes.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-8 text-center text-slate-500">Nenhum código ainda. Clique em “Gerar novo código”.</div>
      )}

      <div className="grid gap-3">
        {db.codes.map((c) => (
          <div key={c.id} className="bg-white rounded-3xl border border-slate-100 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${c.usedBy ? 'bg-slate-100 text-slate-400' : 'bg-emerald-100 text-emerald-700'}`}>
                {c.usedBy ? <UserCheck className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
              </div>
              <div>
                <p className="font-mono font-black text-lg tracking-widest">{c.code}</p>
                <p className="text-xs text-slate-500">Criado em {fmtDate(c.createdAt)}{c.usedBy ? ` • Usado por ${c.usedByName || ''} em ${fmtDate(c.usedAt || '')}` : ' • Disponível'}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold px-3 py-1.5 rounded-full ${c.usedBy ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-700'}`}>{c.usedBy ? 'Usado' : 'Disponível'}</span>
              <button onClick={() => copy(c.code)} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5">
                {copied === c.code ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied === c.code ? 'Copiado' : 'Copiar'}
              </button>
              {!c.usedBy && (
                <button onClick={() => remove(c.id)} className="p-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100" title="Apagar código"><Trash2 className="w-4 h-4" /></button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
