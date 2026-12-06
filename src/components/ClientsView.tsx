import { useMemo, useState } from 'react';
import { KeyRound, Pencil, Phone, Plus, Search, Trash2, Users } from 'lucide-react';
import type { Address, Client, DB, Movement } from '../lib/types';
import { addressFromString, emptyAddress, formatAddress } from '../lib/types';
import AddressForm from './AddressForm';
import { DOC_MAXLEN, PHONE_MAXLEN, brl, genCode, maskDoc, maskPhone, onlyDigits, uid, validateCpfCnpj } from '../lib/utils';
import { Avatar, Field, Modal, inputCls } from './Shared';
import { lookupCnpj } from '../lib/brasilapi';

interface Props {
  db: DB;
  onChange: (db: DB) => void;
  onNewMovement: (clientId: string) => void;
}

export default function ClientsView({ db, onChange, onNewMovement }: Props) {
  const [q, setQ] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [detail, setDetail] = useState<Client | null>(null);
  const [msg, setMsg] = useState('');

  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState<Address>(() => emptyAddress());
  const [limit, setLimit] = useState('');
  const [notes, setNotes] = useState('');
  const [cnpjMsg, setCnpjMsg] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const totals = useMemo(() => {
    const map = new Map<string, { total: number; count: number; active: number }>();
    for (const m of db.movements) {
      const t = map.get(m.clientId) || { total: 0, count: 0, active: 0 };
      t.total += m.gross;
      t.count += 1;
      if (['analise', 'aprovado', 'pago'].includes(m.status)) t.active += 1;
      map.set(m.clientId, t);
    }
    return map;
  }, [db.movements]);

  const filtered = db.clients.filter((c) =>
    (c.name + c.cpfCnpj + c.email + c.phone).toLowerCase().includes(q.toLowerCase())
  );

  const openNew = () => {
    setEditing(null); setName(''); setDoc(''); setPhone(''); setEmail(''); setAddress(emptyAddress()); setLimit(''); setNotes(''); setCnpjMsg('');
    setShowForm(true);
  };
  const openEdit = (c: Client) => {
    setEditing(c); setName(c.name); setDoc(c.cpfCnpj); setPhone(c.phone); setEmail(c.email); setAddress(c.addressObj || addressFromString(c.address)); setLimit(String(c.limit || '')); setNotes(c.notes); setCnpjMsg('');
    setShowForm(true);
  };

  const lookup = async () => {
    const check = validateCpfCnpj(doc);
    if (!check.ok || check.kind !== 'CNPJ') { setCnpjMsg(check.msg); return; }
    setLookingUp(true); setCnpjMsg('Consultando BrasilAPI...');
    try {
      const info = await lookupCnpj(onlyDigits(doc));
      setName(info.razao_social);
      setAddress({ cep: address.cep, street: info.logradouro || address.street, number: info.numero || address.number, complement: address.complement, neighborhood: info.bairro || address.neighborhood, city: info.municipio || address.city, state: info.uf || address.state });
      setCnpjMsg(`Encontrado: ${info.razao_social} — situação ${info.situacao_cadastral}.`);
    } catch {
      setCnpjMsg('CNPJ não encontrado na BrasilAPI.');
    } finally { setLookingUp(false); }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCpfCnpj(doc);
    if (!check.ok) { setCnpjMsg(check.msg); return; }
    const next: DB = JSON.parse(JSON.stringify(db));
    if (editing) {
      const c = next.clients.find((x) => x.id === editing.id);
      if (!c) return;
      Object.assign(c, { name: name.trim(), cpfCnpj: maskDoc(doc), phone: maskPhone(phone), email: email.trim().toLowerCase(), address: formatAddress(address), addressObj: address, limit: parseFloat(limit) || 0, notes });
    } else {
      if (next.clients.some((x) => onlyDigits(x.cpfCnpj) === onlyDigits(doc))) { setCnpjMsg('Já existe um cliente com este CPF/CNPJ.'); return; }
      const linked = next.users.find((u) => onlyDigits(u.cpfCnpj) === onlyDigits(doc) || u.email.trim().toLowerCase() === email.trim().toLowerCase());
      next.clients.unshift({
        id: uid(), name: name.trim(), cpfCnpj: maskDoc(doc), phone: maskPhone(phone),
        email: email.trim().toLowerCase(), address: formatAddress(address), addressObj: address, limit: parseFloat(limit) || 0, notes,
        active: true, createdAt: new Date().toISOString().slice(0, 10), userId: linked?.id,
      });
    }
    onChange(next);
    setShowForm(false);
    setMsg(editing ? 'Cliente atualizado.' : 'Cliente cadastrado. Agora você já pode fazer uma troca pra ele.');
  };

  const toggleActive = (c: Client) => {
    const next: DB = JSON.parse(JSON.stringify(db));
    const found = next.clients.find((x) => x.id === c.id);
    if (found) found.active = !found.active;
    onChange(next);
  };

  const remove = (c: Client) => {
    if (db.movements.some((m) => m.clientId === c.id)) { setMsg('Este cliente já tem trocas registradas e não pode ser apagado. Desative ele se precisar.'); return; }
    if (!confirm(`Apagar o cliente ${c.name}?`)) return;
    const next: DB = JSON.parse(JSON.stringify(db));
    next.clients = next.clients.filter((x) => x.id !== c.id);
    onChange(next);
  };

  const genCodeFor = (c: Client) => {
    const next: DB = JSON.parse(JSON.stringify(db));
    const code = genCode();
    next.codes.unshift({ id: uid(), code, createdAt: new Date().toISOString().slice(0, 10), createdBy: db.users.find((u) => u.role === 'admin')?.id || '' });
    onChange(next);
    setMsg(`Código ${code} gerado para ${c.name}. Envie a ele para se cadastrar no app.`);
  };

  const detailMovs: Movement[] = detail ? db.movements.filter((m) => m.clientId === detail.id) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2"><Users className="w-6 h-6 text-emerald-600" /> Clientes</h2>
          <p className="text-sm text-slate-500">Os clientes são os usuários do app. Cadastre aqui antes de fazer a troca.</p>
        </div>
        <button onClick={openNew} className="bg-emerald-600 text-white font-bold px-5 py-3 rounded-2xl hover:bg-emerald-700 flex items-center gap-2 justify-center"><Plus className="w-5 h-5" /> Novo cliente</button>
      </div>

      {msg && <p className="text-sm bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-2xl px-4 py-3">{msg}</p>}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, CPF/CNPJ, e-mail ou telefone..." className="w-full pl-10 pr-3 py-3 rounded-2xl border border-slate-200 bg-white outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
      </div>

      {filtered.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-slate-200 p-10 text-center">
          <p className="font-bold">Nenhum cliente encontrado</p>
          <p className="text-sm text-slate-500 mt-1">Cadastre seu primeiro cliente para começar a trocar cheques.</p>
          <button onClick={openNew} className="mt-4 bg-slate-900 text-white font-bold px-5 py-2.5 rounded-xl">Cadastrar cliente</button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-3">
        {filtered.map((c) => {
          const t = totals.get(c.id) || { total: 0, count: 0, active: 0 };
          const linked = c.userId ? db.users.find((u) => u.id === c.userId) : null;
          return (
            <div key={c.id} className="bg-white rounded-3xl border border-slate-100 p-5 hover:shadow-lg hover:shadow-slate-200/60 transition">
              <div className="flex items-start gap-3">
                <Avatar name={c.name} />
                <div className="flex-1 min-w-0">
                  <p className="font-black leading-tight truncate">{c.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{c.cpfCnpj} • {c.phone || 'sem telefone'}</p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${c.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>{c.active ? 'Ativo' : 'Inativo'}</span>
                    {linked && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700">Tem acesso ao app</span>}
                    {!linked && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Sem acesso — gere um código</span>}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                <div className="bg-slate-50 rounded-2xl py-2"><p className="font-black text-sm">{brl(t.total)}</p><p className="text-[11px] text-slate-400">total trocado</p></div>
                <div className="bg-slate-50 rounded-2xl py-2"><p className="font-black text-sm">{t.count}</p><p className="text-[11px] text-slate-400">trocas</p></div>
                <div className="bg-slate-50 rounded-2xl py-2"><p className="font-black text-sm">{t.active}</p><p className="text-[11px] text-slate-400">em aberto</p></div>
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                <button onClick={() => onNewMovement(c.id)} className="flex-1 bg-emerald-600 text-white text-sm font-bold px-3 py-2.5 rounded-xl hover:bg-emerald-700">Nova troca</button>
                <button onClick={() => setDetail(c)} className="px-3 py-2.5 rounded-xl bg-slate-100 text-sm font-bold hover:bg-slate-200">Ver</button>
                <button onClick={() => genCodeFor(c)} className="px-3 py-2.5 rounded-xl bg-amber-100 text-amber-800 text-sm font-bold hover:bg-amber-200 flex items-center gap-1"><KeyRound className="w-4 h-4" /> Código</button>
                <button onClick={() => openEdit(c)} className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200" title="Editar"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => remove(c)} className="p-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100" title="Apagar"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {showForm && (
        <Modal title={editing ? 'Editar cliente' : 'Novo cliente'} onClose={() => setShowForm(false)}>
          <form onSubmit={save} className="space-y-4">
            <Field label="CPF / CNPJ *">
              <div className="flex gap-2">
                <input value={doc} onChange={(e) => setDoc(maskDoc(e.target.value))} required maxLength={DOC_MAXLEN} placeholder="000.000.000-00" className={inputCls} />
                <button type="button" onClick={lookup} disabled={lookingUp} className="shrink-0 px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-60">BrasilAPI</button>
              </div>
            </Field>
            {cnpjMsg && <p className="text-xs bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">{cnpjMsg}</p>}
            <Field label="Nome / Razão social *"><input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="Ex.: Mercado Bom Preço" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Telefone / WhatsApp"><input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} maxLength={PHONE_MAXLEN} className={inputCls} placeholder="(11) 99999-9999" /></Field>
              <Field label="E-mail"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={inputCls} placeholder="cliente@exemplo.com" /></Field>
            </div>
            <AddressForm value={address} onChange={setAddress} />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Limite (R$)" hint="Limite de troca para este cliente"><input value={limit} onChange={(e) => setLimit(e.target.value)} type="number" min="0" step="0.01" className={inputCls} placeholder="0,00" /></Field>
              <Field label="Observações"><input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} placeholder="Ex.: sempre paga em dia" /></Field>
            </div>
            <button className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700">{editing ? 'Salvar alterações' : 'Cadastrar cliente'}</button>
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)} wide>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar name={detail.name} size="lg" />
              <div>
                <p className="text-sm text-slate-500">{detail.cpfCnpj} • {detail.phone}</p>
                <p className="text-sm text-slate-500">{detail.email} • {detail.address || 'Sem endereço'}</p>
                <p className="text-sm mt-1">Limite: <b>{brl(detail.limit)}</b> • {detail.active ? 'Ativo' : 'Inativo'}</p>
                {detail.notes && <p className="text-sm text-slate-500">Obs.: {detail.notes}</p>}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => { setDetail(null); toggleActive(detail); }} className="px-4 py-2.5 rounded-xl bg-slate-100 font-bold text-sm">{detail.active ? 'Desativar cliente' : 'Ativar cliente'}</button>
              <button onClick={() => { setDetail(null); onNewMovement(detail.id); }} className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm">Nova troca pra ele</button>
            </div>
            <h4 className="font-black">Histórico de trocas ({detailMovs.length})</h4>
            {detailMovs.length === 0 ? (
              <p className="text-sm text-slate-500">Ainda não tem nenhuma troca.</p>
            ) : (
              <div className="space-y-2">
                {detailMovs.map((m) => (
                  <div key={m.id} className="flex justify-between bg-slate-50 rounded-2xl px-4 py-3 text-sm">
                    <span>Cheque {m.chequeNumber} • {m.bank} • venc. {m.dueDate.split('-').reverse().join('/')}</span>
                    <b>{brl(m.net)}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
