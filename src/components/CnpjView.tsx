import { useState } from 'react';
import { Building2, Loader2, Search } from 'lucide-react';
import { lookupCnpj, type CnpjInfo } from '../lib/brasilapi';
import { maskDoc, onlyDigits, validateCpfCnpj } from '../lib/utils';

export default function CnpjView() {
  const [doc, setDoc] = useState('');
  const [info, setInfo] = useState<CnpjInfo | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setInfo(null);
    const check = validateCpfCnpj(doc);
    if (!check.ok) { setErr(check.msg); return; }
    if (check.kind === 'CPF') {
      setErr('CPF não dá pra consultar na BrasilAPI. Só dá pra validar se o número é verdadeiro. A consulta de CPF de terceiro é paga (Serasa).');
      return;
    }
    setLoading(true);
    try {
      const data = await lookupCnpj(onlyDigits(doc));
      setInfo(data);
    } catch {
      setErr('CNPJ não encontrado na BrasilAPI. Confira o número e tente de novo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h2 className="text-2xl font-black tracking-tight flex items-center gap-2"><Building2 className="w-6 h-6 text-emerald-600" /> Consultar CNPJ — grátis</h2>
        <p className="text-sm text-slate-500 mt-1">Consulta via BrasilAPI, sem chave e sem pagar nada. CPF não tem consulta pública: só validação.</p>
      </div>
      <form onSubmit={search} className="bg-white rounded-3xl border border-slate-100 p-5 flex flex-col sm:flex-row gap-3">
        <input value={doc} onChange={(e) => setDoc(maskDoc(e.target.value))} placeholder="00.000.000/0001-00" className="flex-1 px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
        <button disabled={loading} className="px-5 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center justify-center gap-2 disabled:opacity-60">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Consultar
        </button>
      </form>
      {err && <p className="text-sm bg-red-50 text-red-700 border border-red-100 rounded-2xl px-4 py-3">{err}</p>}
      {info && (
        <div className="bg-white rounded-3xl border border-slate-100 p-6 space-y-4">
          <div>
            <p className="text-xl font-black">{info.razao_social}</p>
            <p className="text-sm text-slate-500">{info.nome_fantasia || 'Sem nome fantasia'}</p>
            <span className={`inline-block mt-2 text-xs font-bold px-3 py-1 rounded-full ${info.situacao_cadastral === 'ATIVA' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{info.situacao_cadastral}</span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 rounded-2xl p-3"><p className="text-xs text-slate-400 font-bold uppercase">Endereço</p><p className="font-semibold mt-1">{info.logradouro}, {info.numero} — {info.bairro}, {info.municipio}/{info.uf} — CEP {info.cep}</p></div>
            <div className="bg-slate-50 rounded-2xl p-3"><p className="text-xs text-slate-400 font-bold uppercase">Atividade</p><p className="font-semibold mt-1">{info.cnae_fiscal_descricao || '-'}</p></div>
          </div>
        </div>
      )}
    </div>
  );
}
