import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Camera, Check, Loader2, Search, X } from 'lucide-react';
import type { DB, Movement } from '../lib/types';
import { BANKS } from '../lib/types';
import { DOC_MAXLEN, brl, daysUntil, fmtDate, maskDoc, onlyDigits, onlyDigitsMax, todayISO, uid, validateCpfCnpj } from '../lib/utils';
import { Avatar, Field, inputCls } from './Shared';
import { lookupCnpj } from '../lib/brasilapi';

interface Props {
  db: DB;
  initialClientId?: string;
  onSave: (m: Movement) => void;
  onCancel: () => void;
}

function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1200;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) { URL.revokeObjectURL(url); reject(new Error('Não deu pra ler a foto.')); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não deu pra ler a foto.')); };
    img.src = url;
  });
}

export default function NewMovement({ db, initialClientId, onSave, onCancel }: Props) {
  const [step, setStep] = useState(1);
  const [clientId, setClientId] = useState(initialClientId || '');
  const [clientSearch, setClientSearch] = useState('');
  const [bank, setBank] = useState(BANKS[0]);
  const [agency, setAgency] = useState('');
  const [account, setAccount] = useState('');
  const [chequeNumber, setChequeNumber] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issuerDoc, setIssuerDoc] = useState('');
  const [gross, setGross] = useState('');
  const [rate, setRate] = useState('4');
  const [tradeDate, setTradeDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Pix' | 'TED' | 'Dinheiro' | 'Conta'>('Pix');
  const [pixKey, setPixKey] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [status, setStatus] = useState<Movement['status']>('aprovado');
  const [err, setErr] = useState('');
  const [issuerMsg, setIssuerMsg] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const grossNum = parseFloat(gross) || 0;
  const rateNum = parseFloat(rate) || 0;
  const discount = Math.round(grossNum * (rateNum / 100) * 100) / 100;
  const net = Math.round((grossNum - discount) * 100) / 100;
  const client = db.clients.find((c) => c.id === clientId);
  const activeClients = db.clients.filter((c) => c.active);
  const shownClients = activeClients.filter((c) =>
    (c.name + c.cpfCnpj).toLowerCase().includes(clientSearch.toLowerCase())
  );

  const issuerCheck = issuerDoc ? validateCpfCnpj(issuerDoc) : null;

  const steps = ['Cliente', 'Cheque', 'Taxa e datas', 'Resumo'];

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      setPhoto(dataUrl);
      setPhotoName(file.name);
    } catch {
      setErr('Não deu pra ler essa foto. Tenta outra foto do cheque.');
    }
    e.target.value = '';
  };

  const lookupIssuer = async () => {
    if (!issuerCheck || !issuerCheck.ok || issuerCheck.kind !== 'CNPJ') {
      setIssuerMsg(issuerCheck?.msg || 'Informe um CNPJ válido para consultar.');
      return;
    }
    setLookingUp(true);
    try {
      const info = await lookupCnpj(onlyDigits(issuerDoc));
      setIssuer(info.razao_social);
      setIssuerMsg(`BrasilAPI: ${info.razao_social} — ${info.situacao_cadastral}.`);
    } catch {
      setIssuerMsg('CNPJ não encontrado na BrasilAPI.');
    } finally { setLookingUp(false); }
  };

  const canNext1 = !!clientId;
  const canNext2 = chequeNumber.trim() && issuer.trim() && grossNum > 0;
  const canNext3 = !!dueDate && rateNum >= 0;

  const save = () => {
    if (!clientId || !chequeNumber.trim() || !issuer.trim() || grossNum <= 0 || !dueDate) {
      setErr('Confira: cliente, número do cheque, emitente, valor e vencimento são obrigatórios.');
      return;
    }
    const now = new Date().toISOString();
    onSave({
      id: uid(), clientId, bank, agency, account, chequeNumber: chequeNumber.trim(),
      issuer: issuer.trim(), issuerDoc: maskDoc(issuerDoc), gross: grossNum, rate: rateNum,
      discount, net, tradeDate, dueDate, paymentMethod, pixKey, notes,
      photo: photo || undefined, photoName: photoName || undefined,
      status, createdAt: now, updatedAt: now,
    });
  };

  const summary = useMemo(() => ({ gross: grossNum, discount, net, days: dueDate ? daysUntil(dueDate) : 0 }), [grossNum, discount, net, dueDate]);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={onCancel} className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50"><ArrowLeft className="w-5 h-5" /></button>
        <div>
          <h2 className="text-2xl font-black tracking-tight">Nova troca de cheque</h2>
          <p className="text-sm text-slate-500">Em 4 passos, com o valor líquido calculado na hora.</p>
        </div>
      </div>

      <div className="flex gap-2">
        {steps.map((s, i) => (
          <div key={s} className={`flex-1 rounded-2xl px-3 py-2.5 text-center text-xs font-bold ${step === i + 1 ? 'bg-slate-900 text-white' : step > i + 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-white border border-slate-200 text-slate-400'}`}>
            {i + 1}. {s}
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-5 items-start">
        <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="font-black text-lg">1. Pra quem é a troca?</h3>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input value={clientSearch} onChange={(e) => setClientSearch(e.target.value)} placeholder="Buscar cliente..." className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500" />
              </div>
              {activeClients.length === 0 && <p className="text-sm text-amber-700 bg-amber-50 rounded-xl px-3 py-2">Você ainda não tem clientes ativos. Cadastre um cliente primeiro na aba Clientes.</p>}
              <div className="grid sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                {shownClients.map((c) => (
                  <button key={c.id} type="button" onClick={() => setClientId(c.id)} className={`text-left flex items-center gap-3 rounded-2xl border-2 p-3 ${clientId === c.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 hover:border-slate-300'}`}>
                    <Avatar name={c.name} />
                    <span className="min-w-0"><span className="block font-bold text-sm truncate">{c.name}</span><span className="block text-xs text-slate-500">{c.cpfCnpj}</span></span>
                    {clientId === c.id && <Check className="w-5 h-5 text-emerald-600 ml-auto shrink-0" />}
                  </button>
                ))}
              </div>
              {err && <p className="text-sm text-red-700 bg-red-50 rounded-xl px-3 py-2">{err}</p>}
              <button disabled={!canNext1} onClick={() => setStep(2)} className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2">Continuar <ArrowRight className="w-4 h-4" /></button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h3 className="font-black text-lg">2. Dados do cheque</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Banco *">
                  <select value={bank} onChange={(e) => setBank(e.target.value)} className={inputCls}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select>
                </Field>
                <Field label="Número do cheque *"><input value={chequeNumber} onChange={(e) => setChequeNumber(onlyDigitsMax(e.target.value, 10))} maxLength={10} inputMode="numeric" className={inputCls} placeholder="Ex.: 001234" /></Field>
                <Field label="Agência"><input value={agency} onChange={(e) => setAgency(onlyDigitsMax(e.target.value, 5))} maxLength={5} inputMode="numeric" className={inputCls} placeholder="1234" /></Field>
                <Field label="Conta"><input value={account} onChange={(e) => setAccount(e.target.value.slice(0, 12))} maxLength={12} className={inputCls} placeholder="56789-0" /></Field>
              </div>
              <Field label="Emitente (quem assinou o cheque) *"><input value={issuer} onChange={(e) => setIssuer(e.target.value)} className={inputCls} placeholder="Nome ou empresa emitente" /></Field>
              <Field label="CPF / CNPJ do emitente" hint="CNPJ consulta grátis na BrasilAPI. CPF só valida o número.">
                <div className="flex gap-2">
                  <input value={issuerDoc} onChange={(e) => setIssuerDoc(maskDoc(e.target.value))} maxLength={DOC_MAXLEN} className={inputCls} placeholder="000.000.000-00" />
                  <button type="button" onClick={lookupIssuer} disabled={lookingUp} className="shrink-0 px-3 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1 disabled:opacity-60">
                    {lookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Building2 className="w-4 h-4" />} BrasilAPI
                  </button>
                </div>
              </Field>
              {(issuerMsg || issuerCheck) && <p className={`text-xs rounded-xl px-3 py-2 ${issuerCheck?.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-600'}`}>{issuerMsg || issuerCheck?.msg}</p>}
              <Field label="Valor bruto do cheque (R$) *"><input value={gross} onChange={(e) => setGross(e.target.value)} type="number" min="0" step="0.01" className={inputCls} placeholder="0,00" /></Field>
              <Field label="Foto do cheque (anexo)" hint="Só como comprovante. O app não tenta ler os dados da foto, você confere e digita os campos.">
                {photo ? (
                  <div className="relative">
                    <img src={photo} alt="Foto do cheque" className="w-full max-h-64 object-cover rounded-2xl border border-slate-200" />
                    <button type="button" onClick={() => { setPhoto(''); setPhotoName(''); }} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center shadow"><X className="w-4 h-4" /></button>
                    <p className="text-xs text-slate-500 mt-1 truncate">{photoName}</p>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-2xl py-6 cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/50 text-center">
                    <Camera className="w-7 h-7 text-emerald-600" />
                    <span className="text-sm font-bold">Tirar foto ou enviar foto do cheque</span>
                    <span className="text-[11px] text-slate-400">No celular abre a câmera. Na foto, tente deixar o cheque inteiro e legível.</span>
                    <input type="file" accept="image/*" capture="environment" onChange={onPhoto} className="hidden" />
                  </label>
                )}
              </Field>
              <div className="flex gap-2">
                <button onClick={() => setStep(1)} className="px-5 py-3 rounded-xl bg-slate-100 font-bold">Voltar</button>
                <button disabled={!canNext2} onClick={() => setStep(3)} className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2">Continuar <ArrowRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h3 className="font-black text-lg">3. Taxa, datas e pagamento</h3>
              <div>
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Taxa de desconto</span>
                  <span className="text-2xl font-black text-emerald-600">{rateNum}%</span>
                </div>
                <input type="range" min="0" max="20" step="0.5" value={rateNum} onChange={(e) => setRate(e.target.value)} className="w-full accent-emerald-600 mt-2" />
                <div className="flex justify-between text-[11px] text-slate-400"><span>0%</span><span>10%</span><span>20%</span></div>
                <div className="flex gap-2 mt-2">
                  {[2, 3, 4, 5, 8, 10].map((r) => (
                    <button key={r} type="button" onClick={() => setRate(String(r))} className={`px-3 py-1.5 rounded-full text-xs font-bold ${rateNum === r ? 'bg-slate-900 text-white' : 'bg-slate-100'}`}>{r}%</button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Data da troca *"><input value={tradeDate} onChange={(e) => setTradeDate(e.target.value)} type="date" className={inputCls} /></Field>
                <Field label="Vencimento / bom para *"><input value={dueDate} onChange={(e) => setDueDate(e.target.value)} type="date" className={inputCls} /></Field>
              </div>
              <Field label="Como o cliente vai receber?">
                <div className="grid grid-cols-4 gap-2">
                  {(['Pix', 'TED', 'Dinheiro', 'Conta'] as const).map((m) => (
                    <button key={m} type="button" onClick={() => setPaymentMethod(m)} className={`py-2.5 rounded-xl text-sm font-bold border-2 ${paymentMethod === m ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200'}`}>{m}</button>
                  ))}
                </div>
              </Field>
              {paymentMethod === 'Pix' && (
                <Field label="Chave Pix do cliente"><input value={pixKey} onChange={(e) => setPixKey(e.target.value)} className={inputCls} placeholder="CPF, e-mail, telefone ou chave aleatória" /></Field>
              )}
              <Field label="Status inicial">
                <select value={status} onChange={(e) => setStatus(e.target.value as Movement['status'])} className={inputCls}>
                  <option value="analise">Em análise</option>
                  <option value="aprovado">Aprovado</option>
                  <option value="pago">Pago</option>
                </select>
              </Field>
              <Field label="Observações"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputCls} placeholder="Ex.: cliente pediu urgência, cheque de fornecedor..." /></Field>
              <div className="flex gap-2">
                <button onClick={() => setStep(2)} className="px-5 py-3 rounded-xl bg-slate-100 font-bold">Voltar</button>
                <button disabled={!canNext3} onClick={() => setStep(4)} className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2">Ver resumo <ArrowRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h3 className="font-black text-lg">4. Confira antes de salvar</h3>
              <div className="bg-slate-50 rounded-2xl p-4 space-y-2 text-sm">
                <p><b>Cliente:</b> {client?.name}</p>
                <p><b>Cheque:</b> {chequeNumber} • {bank} • Ag. {agency || '-'} • Conta {account || '-'}</p>
                <p><b>Emitente:</b> {issuer} {issuerDoc && `• ${issuerDoc}`}</p>
                <p><b>Troca:</b> {fmtDate(tradeDate)} • <b>Vencimento:</b> {fmtDate(dueDate)} {dueDate && <span className="text-slate-500">({summary.days >= 0 ? `faltam ${summary.days} dias` : `vencido há ${-summary.days} dias`})</span>}</p>
                <p><b>Pagamento:</b> {paymentMethod} {pixKey && `• ${pixKey}`} • <b>Status:</b> {status}</p>
                <p><b>Foto do cheque:</b> {photo ? 'anexada ✓' : 'sem foto'}</p>
                {notes && <p><b>Obs.:</b> {notes}</p>}
                {photo && <img src={photo} alt="Foto do cheque" className="w-full max-h-48 object-cover rounded-2xl border border-slate-200 mt-2" />}
              </div>
              {err && <p className="text-sm text-red-700 bg-red-50 rounded-xl px-3 py-2">{err}</p>}
              <div className="flex gap-2">
                <button onClick={() => setStep(3)} className="px-5 py-3 rounded-xl bg-slate-100 font-bold">Voltar</button>
                <button onClick={save} className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 flex items-center justify-center gap-2"><Check className="w-5 h-5" /> Salvar troca</button>
              </div>
            </div>
          )}
        </div>

        {/* Painel ao vivo */}
        <div className="bg-slate-900 text-white rounded-3xl p-6 lg:sticky lg:top-5">
          <p className="text-xs font-bold uppercase tracking-widest text-lime-300">Resumo ao vivo</p>
          <p className="text-sm text-slate-300 mt-3">Cliente</p>
          <p className="font-black text-lg leading-tight">{client?.name || 'Selecione um cliente'}</p>
          <div className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-slate-300">Valor bruto</span><b>{brl(summary.gross)}</b></div>
            <div className="flex justify-between border-b border-white/10 pb-3"><span className="text-slate-300">Taxa ({rateNum}%)</span><b className="text-red-300">- {brl(summary.discount)}</b></div>
            <div className="flex justify-between items-baseline"><span className="text-slate-300">Cliente recebe</span><span className="text-3xl font-black text-lime-300">{brl(summary.net)}</span></div>
          </div>
          {dueDate && <p className="mt-4 text-xs bg-white/10 rounded-xl px-3 py-2">Vencimento {fmtDate(dueDate)} • {summary.days >= 0 ? `faltam ${summary.days} dias` : `vencido há ${-summary.days} dias`}</p>}
          <p className="mt-4 text-[11px] text-slate-400 leading-relaxed">O desconto é o valor bruto vezes a taxa. O líquido é o que o cliente recebe via {paymentMethod}.</p>
        </div>
      </div>
    </div>
  );
}
