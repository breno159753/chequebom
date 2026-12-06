import { useMemo, useState } from 'react';
import { CalendarClock, Camera, Pencil, Search, Trash2, X } from 'lucide-react';
import type { DB, Movement, MovementStatus, UserVisibility } from '../lib/types';
import { BANKS, DEFAULT_VISIBILITY, STATUS_LABEL } from '../lib/types';
import { DOC_MAXLEN, brl, daysUntil, fmtDate, maskDoc, onlyDigitsMax } from '../lib/utils';
import { Field, Modal, StatusPill, inputCls } from './Shared';

interface Props {
  db: DB;
  isAdmin: boolean;
  onlyClientId?: string;
  visibility?: UserVisibility;
  onChange: (db: DB) => void;
}

export default function MovementsView({ db, isAdmin, onlyClientId, visibility, onChange }: Props) {
  const vis: UserVisibility = { ...DEFAULT_VISIBILITY, ...(visibility || {}) };
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | MovementStatus>('all');
  const [detail, setDetail] = useState<Movement | null>(null);
  const [editing, setEditing] = useState<Movement | null>(null);

  // Campos do formulário de edição
  const [eBank, setEBank] = useState('');
  const [eAgency, setEAgency] = useState('');
  const [eAccount, setEAccount] = useState('');
  const [eCheque, setECheque] = useState('');
  const [eIssuer, setEIssuer] = useState('');
  const [eIssuerDoc, setEIssuerDoc] = useState('');
  const [eGross, setEGross] = useState('');
  const [eRate, setERate] = useState('');
  const [eTrade, setETrade] = useState('');
  const [eDue, setEDue] = useState('');
  const [eMethod, setEMethod] = useState<Movement['paymentMethod']>('Pix');
  const [ePix, setEPix] = useState('');
  const [eNotes, setENotes] = useState('');
  const [eStatus, setEStatus] = useState<MovementStatus>('aprovado');
  const [ePhoto, setEPhoto] = useState('');

  const list = useMemo(() => {
    let arr = [...db.movements].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
    if (onlyClientId) arr = arr.filter((m) => m.clientId === onlyClientId);
    if (status !== 'all') arr = arr.filter((m) => m.status === status);
    if (q.trim()) {
      const s = q.toLowerCase();
      arr = arr.filter((m) => {
        const c = db.clients.find((x) => x.id === m.clientId);
        return (c?.name || '').toLowerCase().includes(s) || m.issuer.toLowerCase().includes(s) || m.chequeNumber.includes(s) || m.bank.toLowerCase().includes(s);
      });
    }
    return arr;
  }, [db, q, status, onlyClientId]);

  const clientName = (id: string) => db.clients.find((c) => c.id === id)?.name || 'Cliente removido';

  const setStatusFor = (m: Movement, s: MovementStatus) => {
    const next: DB = JSON.parse(JSON.stringify(db));
    const found = next.movements.find((x: Movement) => x.id === m.id);
    if (found) { found.status = s; found.updatedAt = new Date().toISOString(); }
    onChange(next);
    setDetail(null);
  };

  const remove = (m: Movement) => {
    if (!confirm(`Apagar a troca do cheque ${m.chequeNumber}?`)) return;
    const next: DB = JSON.parse(JSON.stringify(db));
    next.movements = next.movements.filter((x: Movement) => x.id !== m.id);
    onChange(next);
    setDetail(null);
    setEditing(null);
  };

  const openEdit = (m: Movement) => {
    setEditing(m);
    setEBank(m.bank); setEAgency(m.agency); setEAccount(m.account); setECheque(m.chequeNumber);
    setEIssuer(m.issuer); setEIssuerDoc(m.issuerDoc); setEGross(String(m.gross)); setERate(String(m.rate));
    setETrade(m.tradeDate); setEDue(m.dueDate); setEMethod(m.paymentMethod); setEPix(m.pixKey);
    setENotes(m.notes); setEStatus(m.status); setEPhoto(m.photo || '');
    setDetail(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const gross = parseFloat(eGross) || 0;
    const rate = parseFloat(eRate) || 0;
    if (gross <= 0 || !eCheque.trim() || !eIssuer.trim() || !eDue) return;
    const discount = Math.round(gross * (rate / 100) * 100) / 100;
    const next: DB = JSON.parse(JSON.stringify(db));
    const found = next.movements.find((x: Movement) => x.id === editing.id);
    if (!found) return;
    Object.assign(found, {
      bank: eBank, agency: eAgency, account: eAccount, chequeNumber: eCheque.trim(),
      issuer: eIssuer.trim(), issuerDoc: maskDoc(eIssuerDoc), gross, rate, discount,
      net: Math.round((gross - discount) * 100) / 100, tradeDate: eTrade, dueDate: eDue,
      paymentMethod: eMethod, pixKey: ePix, notes: eNotes, status: eStatus,
      photo: ePhoto || undefined, updatedAt: new Date().toISOString(),
    });
    onChange(next);
    setEditing(null);
  };

  const onEditPhoto = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1200;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (ctx) { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); setEPhoto(canvas.toDataURL('image/jpeg', 0.8)); }
      URL.revokeObjectURL(url);
    };
    img.src = url;
    ev.target.value = '';
  };

  const hideValues = !isAdmin && !vis.showValues;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-black tracking-tight">{isAdmin ? 'Movimentações' : 'Meus cheques'}</h2>
        <p className="text-sm text-slate-500">{isAdmin ? 'Todas as trocas, com status, vencimento e valor líquido. Toque numa troca para ver, editar ou excluir.' : 'Só as suas trocas. O Administrador registra cada troca pra você.'}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente, emitente, nº do cheque ou banco..." className="w-full pl-10 pr-3 py-3 rounded-2xl border border-slate-200 bg-white outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="px-3 py-3 rounded-2xl border border-slate-200 bg-white outline-none font-bold text-sm">
          <option value="all">Todos os status</option>
          {(Object.keys(STATUS_LABEL) as MovementStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      {list.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-10 text-center text-slate-500">
          <p className="font-bold text-slate-700">Nenhuma troca por aqui ainda</p>
          <p className="text-sm mt-1">{isAdmin ? 'Faça a primeira em “Nova troca”.' : 'Quando o Administrador registrar uma troca pra você, ela aparece aqui.'}</p>
        </div>
      )}

      <div className="grid gap-3">
        {list.map((m) => {
          const d = daysUntil(m.dueDate);
          const overdue = d < 0 && ['analise', 'aprovado', 'pago'].includes(m.status);
          return (
            <button key={m.id} onClick={() => setDetail(m)} className="text-left bg-white rounded-3xl border border-slate-100 p-4 sm:p-5 hover:shadow-lg hover:shadow-slate-200/60 transition w-full">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center font-black text-xs shrink-0">{vis.showIssuer ? m.bank.slice(0, 2).toUpperCase() : 'CB'}</div>
                  <div className="min-w-0">
                    <p className="font-black truncate">{clientName(m.clientId)}</p>
                    <p className="text-xs text-slate-500 truncate">Cheque {m.chequeNumber}{vis.showIssuer ? ` • ${m.bank} • ${m.issuer}` : ''}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-black text-lg leading-none">{hideValues ? '••••••' : brl(m.net)}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{hideValues ? 'valores ocultos' : `bruto ${brl(m.gross)}${vis.showRate ? ` • taxa ${m.rate}%` : ''}`}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-3">
                <StatusPill status={m.status} />
                <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 ${overdue ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600'}`}>
                  <CalendarClock className="w-3.5 h-3.5" /> venc. {fmtDate(m.dueDate)} {d >= 0 ? `• faltam ${d}d` : `• vencido há ${-d}d`}
                </span>
                {m.photo && vis.showPhoto && <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-900 text-white flex items-center gap-1"><Camera className="w-3.5 h-3.5" /> com foto</span>}
                <span className="text-[11px] text-slate-400 ml-auto">Troca em {fmtDate(m.tradeDate)} • {m.paymentMethod}</span>
              </div>
            </button>
          );
        })}
      </div>

      {detail && (
        <Modal title={`Cheque ${detail.chequeNumber} — ${vis.showIssuer ? detail.bank : 'ChequeBom'}`} onClose={() => setDetail(null)} wide>
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <StatusPill status={detail.status} />
              <p className="text-sm text-slate-500">Cliente: <b className="text-slate-900">{clientName(detail.clientId)}</b></p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 rounded-2xl p-4"><p className="text-xs text-slate-400 font-bold uppercase">Valor bruto</p><p className="font-black text-lg mt-1">{hideValues ? '••••••' : brl(detail.gross)}</p></div>
              <div className="bg-red-50 rounded-2xl p-4"><p className="text-xs text-red-400 font-bold uppercase">Desconto {vis.showRate ? `${detail.rate}%` : ''}</p><p className="font-black text-lg mt-1 text-red-600">{hideValues ? '••••••' : `- ${brl(detail.discount)}`}</p></div>
              <div className="bg-emerald-50 rounded-2xl p-4"><p className="text-xs text-emerald-600 font-bold uppercase">Valor líquido</p><p className="font-black text-lg mt-1 text-emerald-700">{hideValues ? '••••••' : brl(detail.net)}</p></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 rounded-2xl p-4">
              <p><b>Emitente:</b> {vis.showIssuer ? `${detail.issuer} ${detail.issuerDoc ? `• ${detail.issuerDoc}` : ''}` : 'Oculto pelo administrador'}</p>
              <p><b>Agência / Conta:</b> {vis.showIssuer ? `${detail.agency || '-'} / ${detail.account || '-'}` : 'Oculto'}</p>
              <p><b>Data da troca:</b> {fmtDate(detail.tradeDate)}</p>
              <p><b>Vencimento:</b> {fmtDate(detail.dueDate)}</p>
              <p><b>Pagamento:</b> {detail.paymentMethod} {detail.pixKey && `• ${detail.pixKey}`}</p>
              <p><b>Criado em:</b> {fmtDate(detail.createdAt.slice(0, 10))}</p>
            </div>
            {detail.notes && <p className="text-sm bg-amber-50 rounded-2xl px-4 py-3"><b>Obs.:</b> {detail.notes}</p>}
            {vis.showPhoto && detail.photo ? (
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Foto do cheque (anexo)</p>
                <a href={detail.photo} target="_blank" rel="noreferrer">
                  <img src={detail.photo} alt="Foto do cheque" className="w-full max-h-80 object-contain rounded-2xl border border-slate-200 bg-slate-50" />
                </a>
                <p className="text-[11px] text-slate-400 mt-1">Toque na foto para abrir em tamanho maior. {detail.photoName || ''}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">{!vis.showPhoto ? 'Foto oculta pelo administrador.' : 'Sem foto do cheque anexada nesta troca.'}</p>
            )}
            {isAdmin && (
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Mudar status</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(STATUS_LABEL) as MovementStatus[]).filter((s) => s !== detail.status).map((s) => (
                    <button key={s} onClick={() => setStatusFor(detail, s)} className="px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold">{STATUS_LABEL[s]}</button>
                  ))}
                  <button onClick={() => openEdit(detail)} className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold flex items-center gap-1"><Pencil className="w-4 h-4" /> Editar troca</button>
                  <button onClick={() => remove(detail)} className="px-3 py-2 rounded-xl bg-red-50 text-red-600 text-sm font-bold flex items-center gap-1"><Trash2 className="w-4 h-4" /> Excluir</button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {editing && isAdmin && (
        <Modal title={`Editar troca — cheque ${editing.chequeNumber}`} onClose={() => setEditing(null)} wide>
          <form onSubmit={saveEdit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Banco"><select value={eBank} onChange={(e) => setEBank(e.target.value)} className={inputCls}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></Field>
              <Field label="Número do cheque *"><input value={eCheque} onChange={(e) => setECheque(onlyDigitsMax(e.target.value, 10))} maxLength={10} inputMode="numeric" className={inputCls} /></Field>
              <Field label="Agência"><input value={eAgency} onChange={(e) => setEAgency(onlyDigitsMax(e.target.value, 5))} maxLength={5} inputMode="numeric" className={inputCls} /></Field>
              <Field label="Conta"><input value={eAccount} onChange={(e) => setEAccount(e.target.value.slice(0, 12))} maxLength={12} className={inputCls} /></Field>
              <Field label="Emitente *"><input value={eIssuer} onChange={(e) => setEIssuer(e.target.value)} maxLength={80} className={inputCls} /></Field>
              <Field label="CPF / CNPJ do emitente"><input value={eIssuerDoc} onChange={(e) => setEIssuerDoc(maskDoc(e.target.value))} maxLength={DOC_MAXLEN} className={inputCls} /></Field>
              <Field label="Valor bruto (R$) *"><input value={eGross} onChange={(e) => setEGross(e.target.value)} type="number" min="0" step="0.01" className={inputCls} /></Field>
              <Field label="Taxa % *"><input value={eRate} onChange={(e) => setERate(e.target.value)} type="number" min="0" max="20" step="0.5" className={inputCls} /></Field>
              <Field label="Data da troca"><input value={eTrade} onChange={(e) => setETrade(e.target.value)} type="date" className={inputCls} /></Field>
              <Field label="Vencimento *"><input value={eDue} onChange={(e) => setEDue(e.target.value)} type="date" className={inputCls} /></Field>
              <Field label="Pagamento">
                <select value={eMethod} onChange={(e) => setEMethod(e.target.value as Movement['paymentMethod'])} className={inputCls}>
                  <option>Pix</option><option>TED</option><option>Dinheiro</option><option>Conta</option>
                </select>
              </Field>
              <Field label="Chave Pix"><input value={ePix} onChange={(e) => setEPix(e.target.value)} maxLength={80} className={inputCls} /></Field>
              <Field label="Status">
                <select value={eStatus} onChange={(e) => setEStatus(e.target.value as MovementStatus)} className={inputCls}>
                  {(Object.keys(STATUS_LABEL) as MovementStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </Field>
              <Field label="Observações"><input value={eNotes} onChange={(e) => setENotes(e.target.value)} maxLength={200} className={inputCls} /></Field>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wide mb-1">Foto do cheque</p>
              {ePhoto ? (
                <div className="relative">
                  <img src={ePhoto} alt="Foto do cheque" className="w-full max-h-48 object-cover rounded-2xl border border-slate-200" />
                  <button type="button" onClick={() => setEPhoto('')} className="absolute top-2 right-2 w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-slate-300 rounded-2xl py-4 cursor-pointer text-sm font-bold">
                  <Camera className="w-5 h-5 text-emerald-600" /> Trocar / adicionar foto
                  <input type="file" accept="image/*" capture="environment" onChange={onEditPhoto} className="hidden" />
                </label>
              )}
              <p className="text-[11px] text-slate-400 mt-1">Ao salvar, o desconto e o valor líquido são recalculados com a taxa nova.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-5 py-3 rounded-xl bg-slate-100 font-bold">Cancelar</button>
              <button className="flex-1 py-3 rounded-xl bg-emerald-600 text-white font-bold">Salvar alterações</button>
              <button type="button" onClick={() => editing && remove(editing)} className="px-4 py-3 rounded-xl bg-red-50 text-red-600 font-bold flex items-center gap-1"><Trash2 className="w-4 h-4" /> Excluir</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
