import { useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import type { Address } from '../lib/types';
import { CEP_MAXLEN, maskCep, onlyDigits } from '../lib/utils';
import { lookupCep } from '../lib/brasilapi';
import { Field, inputCls } from './Shared';

interface Props {
  value: Address;
  onChange: (a: Address) => void;
}

export default function AddressForm({ value, onChange }: Props) {
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const set = (key: keyof Address, v: string) => onChange({ ...value, [key]: v });

  const searchCep = async () => {
    const digits = onlyDigits(value.cep);
    if (digits.length !== 8) { setMsg('Digite o CEP com 8 números para buscar.'); return; }
    setLoading(true); setMsg('Buscando CEP...');
    try {
      const info = await lookupCep(digits);
      onChange({
        ...value,
        cep: maskCep(info.cep || digits),
        street: info.street || value.street,
        neighborhood: info.neighborhood || value.neighborhood,
        city: info.city || value.city,
        state: info.state || value.state,
      });
      setMsg('Endereço preenchido pelo CEP. Confira o número e o complemento.');
    } catch {
      setMsg('CEP não encontrado. Preencha o endereço à mão.');
    } finally { setLoading(false); }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <p className="font-black text-sm flex items-center gap-2"><MapPin className="w-4 h-4 text-emerald-600" /> Endereço completo</p>
      <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
        <Field label="CEP">
          <input value={value.cep} onChange={(e) => set('cep', maskCep(e.target.value))} maxLength={CEP_MAXLEN} inputMode="numeric" placeholder="00000-000" className={inputCls} />
        </Field>
        <button type="button" onClick={searchCep} disabled={loading} className="px-3 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-60">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Buscar CEP
        </button>
      </div>
      {msg && <p className="text-xs bg-white border border-slate-100 rounded-xl px-3 py-2">{msg}</p>}
      <div className="grid grid-cols-[1fr_110px] gap-3">
        <Field label="Rua / Logradouro"><input value={value.street} onChange={(e) => set('street', e.target.value)} maxLength={100} placeholder="Ex.: Rua das Flores" className={inputCls} /></Field>
        <Field label="Número"><input value={value.number} onChange={(e) => set('number', e.target.value.slice(0, 10))} maxLength={10} placeholder="120" className={inputCls} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Complemento"><input value={value.complement} onChange={(e) => set('complement', e.target.value)} maxLength={50} placeholder="Apto, sala, bloco..." className={inputCls} /></Field>
        <Field label="Bairro"><input value={value.neighborhood} onChange={(e) => set('neighborhood', e.target.value)} maxLength={60} placeholder="Centro" className={inputCls} /></Field>
        <Field label="Cidade"><input value={value.city} onChange={(e) => set('city', e.target.value)} maxLength={60} placeholder="São Paulo" className={inputCls} /></Field>
        <Field label="UF"><input value={value.state} onChange={(e) => set('state', e.target.value.toUpperCase().slice(0, 2))} maxLength={2} placeholder="SP" className={inputCls} /></Field>
      </div>
    </div>
  );
}
