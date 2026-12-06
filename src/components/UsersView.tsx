import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Pencil, Plus, Search, Settings2, ShieldCheck, Trash2, User as UserIcon } from 'lucide-react';
import type { Address, DB, User, UserVisibility } from '../lib/types';
import { DEFAULT_VISIBILITY, VISIBILITY_OPTIONS, emptyAddress, formatAddress } from '../lib/types';
import AddressForm from './AddressForm';
import { DOC_MAXLEN, PHONE_MAXLEN, genCode, maskDoc, maskPhone, onlyDigits, uid, validateCpfCnpj } from '../lib/utils';
import { Avatar, Field, Modal, inputCls } from './Shared';

interface Props {
  db: DB;
  currentUser: User;
  onChange: (db: DB) => void;
}

export default function UsersView({ db, currentUser, onChange }: Props) {
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState<User | null>(null);
  const [perms, setPerms] = useState<User | null>(null);
  const [showNew, setShowNew] = useState(false);

  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [address, setAddress] = useState<Address>(() => emptyAddress());
  const [formErr, setFormErr] = useState('');

  const filtered = db.users.filter((u) =>
    (u.name + u.email + u.cpfCnpj).toLowerCase().includes(q.toLowerCase())
  );

  const visOf = (u: User): UserVisibility => ({ ...DEFAULT_VISIBILITY, ...(u.visibility || {}) });
  const hiddenCount = (u: User) => Object.values(visOf(u)).filter((v) => !v).length;

  const openEdit = (u: User) => {
    setEditing(u); setName(u.name); setDoc(u.cpfCnpj); setPhone(u.phone); setEmail(u.email); setPassword(''); setAddress(u.address || emptyAddress()); setFormErr('');
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const check = validateCpfCnpj(doc);
    if (!check.ok) { setFormErr(check.msg); return; }
    if (db.users.some((x) => x.id !== editing.id && x.email.trim().toLowerCase() === email.trim().toLowerCase())) {
      setFormErr('Já existe outro usuário com este e-mail.'); return;
    }
    const next: DB = JSON.parse(JSON.stringify(db));
    const found = next.users.find((x) => x.id === editing.id);
    if (!found) return;
    found.name = name.trim();
    found.email = email.trim().toLowerCase();
    found.cpfCnpj = maskDoc(doc);
    found.phone = maskPhone(phone);
    found.address = address;
    if (password.trim()) {
      if (password.length < 6) { setFormErr('A nova senha precisa ter pelo menos 6 caracteres.'); return; }
      found.password = password;
    }
    // Mantém o cliente vinculado atualizado
    const cli = next.clients.find((c) => c.userId === found.id);
    if (cli) { cli.name = found.name; cli.cpfCnpj = found.cpfCnpj; cli.phone = found.phone; cli.email = found.email; cli.addressObj = address; cli.address = formatAddress(address) || cli.address; }
    onChange(next);
    setEditing(null);
    setMsg(`Usuário ${found.name} atualizado.`);
  };

  const removeUser = (u: User) => {
    if (u.id === currentUser.id) { setMsg('Você não pode excluir o seu próprio Administrador.'); return; }
    if (u.role === 'admin') { setMsg('Só existe 1 Administrador e ele não pode ser excluído.'); return; }
    if (!confirm(`Excluir o usuário ${u.name}? As trocas dele continuam no cliente, mas ele não entra mais no app.`)) return;
    const next: DB = JSON.parse(JSON.stringify(db));
    next.users = next.users.filter((x) => x.id !== u.id);
    const cli = next.clients.find((c) => c.userId === u.id);
    if (cli) delete cli.userId;
    onChange(next);
    setMsg(`Usuário ${u.name} excluído.`);
  };

  const openNew = () => {
    setName(''); setDoc(''); setPhone(''); setEmail(''); setPassword(''); setAddress(emptyAddress()); setFormErr(''); setShowNew(true);
  };

  const saveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCpfCnpj(doc);
    if (!name.trim() || password.length < 6) { setFormErr('Preencha o nome e uma senha com pelo menos 6 caracteres.'); return; }
    if (!check.ok) { setFormErr(check.msg); return; }
    if (db.users.some((x) => x.email.trim().toLowerCase() === email.trim().toLowerCase())) { setFormErr('Já existe um usuário com este e-mail.'); return; }
    const next: DB = JSON.parse(JSON.stringify(db));
    const code = genCode();
    const user: User = {
      id: uid(), name: name.trim(), email: email.trim().toLowerCase(), password,
      role: 'user', cpfCnpj: maskDoc(doc), phone: maskPhone(phone), address, codeUsed: code,
      createdAt: new Date().toISOString().slice(0, 10), visibility: { ...DEFAULT_VISIBILITY },
    };
    next.codes.unshift({ id: uid(), code, createdAt: new Date().toISOString().slice(0, 10), createdBy: currentUser.id, usedBy: user.id, usedByName: user.name, usedAt: new Date().toISOString().slice(0, 10) });
    next.users.push(user);
    const cli = next.clients.find((c) => onlyDigits(c.cpfCnpj) === onlyDigits(doc) || c.email.trim().toLowerCase() === user.email);
    if (cli) { cli.userId = user.id; cli.addressObj = address; cli.address = formatAddress(address) || cli.address; }
    onChange(next);
    setShowNew(false);
    setMsg(`Usuário ${user.name} criado com o código ${code}. Ele já pode entrar com e-mail e senha.`);
  };

  const toggleVis = (u: User, key: keyof UserVisibility) => {
    const next: DB = JSON.parse(JSON.stringify(db));
    const found = next.users.find((x) => x.id === u.id);
    if (!found) return;
    const vis = { ...DEFAULT_VISIBILITY, ...(found.visibility || {}) };
    vis[key] = !vis[key];
    found.visibility = vis;
    onChange(next);
    setPerms({ ...u, visibility: vis });
  };

  const toggleAdminSignup = () => {
    const next: DB = JSON.parse(JSON.stringify(db));
    next.settings = { allowAdminSignup: !(next.settings?.allowAdminSignup ?? true) };
    onChange(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-tight flex items-center gap-2"><UserIcon className="w-6 h-6 text-emerald-600" /> Usuários</h2>
          <p className="text-sm text-slate-500">Aqui o Administrador edita, exclui e escolhe o que cada usuário pode ver no app dele.</p>
        </div>
        <button onClick={openNew} className="bg-emerald-600 text-white font-bold px-5 py-3 rounded-2xl hover:bg-emerald-700 flex items-center gap-2 justify-center"><Plus className="w-5 h-5" /> Novo usuário</button>
      </div>

      {msg && <p className="text-sm bg-emerald-50 text-emerald-800 border border-emerald-100 rounded-2xl px-4 py-3">{msg}</p>}

      <div className="bg-white rounded-3xl border border-slate-100 p-5 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-black">Cadastro de Administrador na tela de entrada</p>
            <p className="text-sm text-slate-500">Se desmarcar, quem abrir o app não vê mais a opção de se cadastrar como Administrador. Só aparece o cadastro de Usuário, com código.</p>
          </div>
        </div>
        <button onClick={toggleAdminSignup} className={`shrink-0 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 ${db.settings?.allowAdminSignup ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
          {db.settings?.allowAdminSignup ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          {db.settings?.allowAdminSignup ? 'Mostrando' : 'Oculto'}
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar usuário por nome, e-mail ou CPF/CNPJ..." className="w-full pl-10 pr-3 py-3 rounded-2xl border border-slate-200 bg-white outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" />
      </div>

      <div className="grid gap-3">
        {filtered.map((u) => {
          const hidden = hiddenCount(u);
          const linked = db.clients.find((c) => c.userId === u.id);
          return (
            <div key={u.id} className="bg-white rounded-3xl border border-slate-100 p-5">
              <div className="flex flex-wrap items-start gap-3 justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={u.name} />
                  <div className="min-w-0">
                    <p className="font-black truncate">{u.name} {u.id === currentUser.id && <span className="text-xs text-slate-400">(você)</span>}</p>
                    <p className="text-xs text-slate-500 truncate">{u.email} • {u.cpfCnpj} • {u.phone || 'sem telefone'}</p>
                    {u.address && formatAddress(u.address) && <p className="text-xs text-slate-400 truncate mt-0.5">{formatAddress(u.address)}</p>}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${u.role === 'admin' ? 'bg-slate-900 text-white' : 'bg-sky-100 text-sky-700'}`}>{u.role === 'admin' ? 'Administrador' : 'Usuário'}</span>
                      {linked && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Cliente: {linked.name}</span>}
                      {u.role === 'user' && (
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${hidden > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>
                          {hidden > 0 ? `${hidden} item(ns) oculto(s) pra ele` : 'Vê tudo no app'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {u.role === 'user' && (
                    <button onClick={() => setPerms(u)} className="px-3 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold flex items-center gap-1.5"><Settings2 className="w-4 h-4" /> O que ele vê</button>
                  )}
                  <button onClick={() => openEdit(u)} className="px-3 py-2.5 rounded-xl bg-slate-100 text-sm font-bold flex items-center gap-1.5"><Pencil className="w-4 h-4" /> Editar</button>
                  {u.role !== 'admin' && (
                    <button onClick={() => removeUser(u)} className="px-3 py-2.5 rounded-xl bg-red-50 text-red-600 text-sm font-bold flex items-center gap-1.5"><Trash2 className="w-4 h-4" /> Excluir</button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <Modal title={`Editar ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit} className="space-y-4">
            <Field label="Nome *"><input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={inputCls} /></Field>
            <Field label="CPF / CNPJ *"><input value={doc} onChange={(e) => setDoc(maskDoc(e.target.value))} required maxLength={DOC_MAXLEN} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Telefone"><input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} maxLength={PHONE_MAXLEN} className={inputCls} /></Field>
              <Field label="E-mail *"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required maxLength={80} className={inputCls} /></Field>
            </div>
            <AddressForm value={address} onChange={setAddress} />
            <Field label="Nova senha (opcional)" hint="Deixe em branco para manter a senha atual."><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Mínimo 6 caracteres" className={inputCls} /></Field>
            <p className="text-xs text-slate-400">O tipo da conta não muda aqui: só existe 1 Administrador, e usuário não vira Administrador.</p>
            {formErr && <p className="text-sm bg-red-50 text-red-700 rounded-xl px-3 py-2">{formErr}</p>}
            <button className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold">Salvar alterações</button>
          </form>
        </Modal>
      )}

      {showNew && (
        <Modal title="Novo usuário" onClose={() => setShowNew(false)}>
          <form onSubmit={saveNew} className="space-y-4">
            <p className="text-sm text-slate-500">O usuário já nasce com um código gerado automaticamente e pode entrar com e-mail e senha. Depois você ajusta o que ele vê em “O que ele vê”.</p>
            <Field label="Nome *"><input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} className={inputCls} /></Field>
            <Field label="CPF / CNPJ *"><input value={doc} onChange={(e) => setDoc(maskDoc(e.target.value))} required maxLength={DOC_MAXLEN} className={inputCls} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Telefone"><input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} maxLength={PHONE_MAXLEN} className={inputCls} /></Field>
              <Field label="E-mail *"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required maxLength={80} className={inputCls} /></Field>
            </div>
            <AddressForm value={address} onChange={setAddress} />
            <Field label="Senha *"><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={6} className={inputCls} /></Field>
            {formErr && <p className="text-sm bg-red-50 text-red-700 rounded-xl px-3 py-2">{formErr}</p>}
            <button className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold">Criar usuário</button>
          </form>
        </Modal>
      )}

      {perms && (
        <Modal title={`O que ${perms.name} vê no app`} onClose={() => setPerms(null)}>
          <div className="space-y-3">
            <p className="text-sm text-slate-500">Marque o que ele <b>pode</b> ver. O que ficar desmarcado some do app dele na hora que ele entrar de novo.</p>
            {VISIBILITY_OPTIONS.map((opt) => {
              const vis = visOf(perms);
              const on = vis[opt.key];
              return (
                <button key={opt.key} type="button" onClick={() => toggleVis(perms, opt.key)} className={`w-full text-left flex items-start gap-3 rounded-2xl border-2 p-4 ${on ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200 bg-slate-50 opacity-80'}`}>
                  <span className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${on ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-white'}`}>{on ? '✓' : ''}</span>
                  <span>
                    <span className="block font-bold text-sm">{opt.label}</span>
                    <span className="block text-xs text-slate-500 mt-0.5">{opt.desc}</span>
                  </span>
                </button>
              );
            })}
            <p className="text-xs text-slate-400 flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> Dica: se quiser esconder tudo de valores, desmarque “Ver os valores” e “Ver a taxa %”. O usuário continua vendo o status e o vencimento dos cheques dele.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
