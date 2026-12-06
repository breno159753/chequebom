import { useEffect, useState } from 'react';
import { authenticateBiometric, biometricErrorMessage, isPlatformAuthenticatorAvailable, loadStoredBiometric } from '../lib/biometric';
import {
  BadgeCheck, Fingerprint, KeyRound, Lock, LogIn, Mail, Phone, ShieldCheck,
  Sparkles, Ticket, User as UserIcon, UserPlus, Eye, EyeOff,
} from 'lucide-react';
import type { Address, DB, User } from '../lib/types';
import { emptyAddress } from '../lib/types';
import AddressForm from './AddressForm';
import { CODE_MAXLEN, DOC_MAXLEN, PHONE_MAXLEN, genCode, maskDoc, maskPhone, onlyDigits, uid, validateCpfCnpj } from '../lib/utils';

interface Props {
  db: DB;
  onLogin: (user: User) => void;
  onRegister: (user: User, db: DB) => void;
  onBiometricUser: (userId: string) => User | null;
}

export default function AuthScreen({ db, onLogin, onRegister, onBiometricUser }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPass, setShowPass] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioLoading, setBioLoading] = useState(false);
  const [bioErr, setBioErr] = useState('');
  const storedBio = loadStoredBiometric();
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [doc, setDoc] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState<Address>(() => emptyAddress());
  const [role, setRole] = useState<'admin' | 'user'>('user');

  const adminExists = db.users.some((u) => u.role === 'admin');
  useEffect(() => { isPlatformAuthenticatorAvailable().then(setBioAvailable); }, []);
  const allowAdminSignup = db.settings?.allowAdminSignup ?? true;
  const showAdminOption = allowAdminSignup && !adminExists;
  const docCheck = doc ? validateCpfCnpj(doc) : null;

  const doBiometricLogin = async () => {
    setBioErr(''); setBioLoading(true);
    try {
      const stored = loadStoredBiometric();
      if (!stored) { setBioErr('Nenhuma biometria ativada neste aparelho. Entre com e-mail e senha e ative a biometria dentro do app.'); return; }
      const ok = await authenticateBiometric(stored);
      if (!ok) { setBioErr('Não foi possível confirmar a biometria.'); return; }
      const u = onBiometricUser(stored.userId);
      if (!u) { setBioErr('Usuário da biometria não encontrado neste aparelho. Entre com e-mail e senha.'); return; }
      onLogin(u);
    } catch (e) {
      setBioErr(biometricErrorMessage(e));
    } finally {
      setBioLoading(false);
    }
  };

  const doLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const u = db.users.find((x) => x.email.trim().toLowerCase() === email.trim().toLowerCase());
    if (!u || u.password !== password) {
      setErr('E-mail ou senha incorretos. Confira e tente de novo.');
      return;
    }
    onLogin(u);
  };

  const doRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setOk('');
    if (!name.trim() || !email.trim() || password.length < 6) {
      setErr('Preencha nome, e-mail e uma senha com pelo menos 6 caracteres.');
      return;
    }
    if (!docCheck || !docCheck.ok) {
      setErr(docCheck?.msg || 'Informe um CPF ou CNPJ válido.');
      return;
    }
    if (db.users.some((x) => x.email.trim().toLowerCase() === email.trim().toLowerCase())) {
      setErr('Já existe uma conta com este e-mail. Faça login.');
      return;
    }
    const next: DB = JSON.parse(JSON.stringify(db));
    if (role === 'admin') {
      if (!allowAdminSignup) {
        setErr('O cadastro de Administrador está oculto pelo Administrador. Peça um código para se cadastrar como Usuário.');
        return;
      }
      if (adminExists) {
        setErr('Já existe um Administrador. Peça um código a ele para se cadastrar como Usuário.');
        return;
      }
      const user: User = {
        id: uid(), name: name.trim(), email: email.trim().toLowerCase(), password,
        role: 'admin', cpfCnpj: maskDoc(doc), phone: maskPhone(phone), address, createdAt: new Date().toISOString().slice(0, 10),
      };
      next.users.push(user);
      // O admin já nasce com 1 código pronto para o primeiro cliente
      next.codes.push({ id: uid(), code: genCode(), createdAt: new Date().toISOString().slice(0, 10), createdBy: user.id });
      onRegister(user, next);
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const found = next.codes.find((c) => c.code === cleanCode && !c.usedBy);
    if (!found) {
      setErr('Código inválido ou já usado. Peça um código novo ao Administrador.');
      return;
    }
    const user: User = {
      id: uid(), name: name.trim(), email: email.trim().toLowerCase(), password,
      role: 'user', cpfCnpj: maskDoc(doc), phone: maskPhone(phone), codeUsed: cleanCode,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    found.usedBy = user.id;
    found.usedByName = user.name;
    found.usedAt = new Date().toISOString().slice(0, 10);
    next.users.push(user);
    // Vincula o usuário ao cliente com mesmo CPF/CNPJ ou e-mail, se o admin já cadastrou
    const cli = next.clients.find(
      (c) => onlyDigits(c.cpfCnpj) === onlyDigits(doc) || c.email.trim().toLowerCase() === user.email
    );
    if (cli) { cli.userId = user.id; if (!cli.addressObj) { cli.addressObj = address; cli.address = address.street ? `${address.street}${address.number ? ', ' + address.number : ''}` : cli.address; } }
    onRegister(user, next);
  };

  return (
    <div className="min-h-screen bg-[#07130f] text-white flex flex-col lg:flex-row">
      {/* Lado esquerdo — marca */}
      <div className="lg:w-[46%] relative overflow-hidden bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 p-8 lg:p-12 flex flex-col justify-between">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -left-16 bottom-24 w-64 h-64 rounded-full bg-lime-300/20 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white text-emerald-700 flex items-center justify-center shadow-lg">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <p className="text-2xl font-black tracking-tight leading-none">Cheque<span className="text-lime-300">Bom</span></p>
              <p className="text-emerald-100 text-xs mt-1">Troca de cheques sem complicação</p>
            </div>
          </div>
        </div>
        <div className="relative mt-10 lg:mt-0">
          <h1 className="text-4xl lg:text-5xl font-black leading-[1.05] tracking-tight">
            Troque cheques<br />com segurança<br /><span className="text-lime-300">e no seu ritmo.</span>
          </h1>

          <div className="mt-8 grid grid-cols-3 gap-3 max-w-md">
            {[
              { icon: Ticket, t: 'Código único', s: 'por usuário' },
              { icon: BadgeCheck, t: 'CNPJ grátis', s: 'via BrasilAPI' },
              { icon: Sparkles, t: 'Taxa na hora', s: 'líquido automático' },
            ].map((x) => (
              <div key={x.t} className="bg-white/10 border border-white/15 rounded-2xl p-3">
                <x.icon className="w-5 h-5 text-lime-300" />
                <p className="text-xs font-bold mt-2 leading-tight">{x.t}</p>
                <p className="text-[11px] text-emerald-100/80">{x.s}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Lado direito — entrada */}
      <div className="flex-1 bg-slate-50 text-slate-900 flex items-center justify-center p-5 lg:p-10">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-3xl shadow-xl shadow-slate-900/5 border border-slate-100 p-6 sm:p-8">
            <div className="grid grid-cols-2 bg-slate-100 rounded-full p-1 mb-6">
              <button onClick={() => { setMode('login'); setErr(''); setOk(''); }} className={`py-2.5 rounded-full text-sm font-bold ${mode === 'login' ? 'bg-slate-900 text-white shadow' : 'text-slate-500'}`}>Entrar</button>
              <button onClick={() => { setMode('register'); setErr(''); setOk(''); }} className={`py-2.5 rounded-full text-sm font-bold ${mode === 'register' ? 'bg-slate-900 text-white shadow' : 'text-slate-500'}`}>Cadastrar</button>
            </div>

            {mode === 'login' ? (
              <form onSubmit={doLogin} className="space-y-4">
                <div>
                  <h2 className="text-2xl font-black tracking-tight">Bem-vindo de volta</h2>
                  <p className="text-sm text-slate-500 mt-1">Entre com seu e-mail e senha.</p>
                </div>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">E-mail</span>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required placeholder="voce@exemplo.com" className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                  </div>
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Senha</span>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input value={password} onChange={(e) => setPassword(e.target.value)} type={showPass ? 'text' : 'password'} required placeholder="••••••••" className="w-full pl-10 pr-10 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                    <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                  </div>
                </label>
                {err && <p className="text-sm bg-red-50 text-red-700 border border-red-100 rounded-xl px-3 py-2">{err}</p>}
                <button className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-[0.98] flex items-center justify-center gap-2">
                  <LogIn className="w-4 h-4" /> Entrar no ChequeBom
                </button>
                {storedBio && (
                  <button type="button" onClick={doBiometricLogin} disabled={bioLoading || !bioAvailable} className="w-full py-3 rounded-xl bg-white border-2 border-slate-900 text-slate-900 font-bold hover:bg-slate-50 active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50">
                    <Fingerprint className="w-5 h-5 text-emerald-600" /> {bioLoading ? 'Aguardando Face ID / digital...' : `Entrar com biometria — ${storedBio.name.split(' ')[0]}`}
                  </button>
                )}
                {storedBio && !bioAvailable && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2">Biometria ativada para {storedBio.name}, mas este aparelho/navegador não está liberando a biometria agora. Verifique se a digital ou o Face ID está ativado no aparelho.</p>}
                {bioErr && <p className="text-sm bg-red-50 text-red-700 border border-red-100 rounded-xl px-3 py-2">{bioErr}</p>}
              </form>
            ) : (
              <form onSubmit={doRegister} className="space-y-4">
                <div>
                  <h2 className="text-2xl font-black tracking-tight">Criar sua conta</h2>
                </div>

                {showAdminOption ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setRole('admin')} className={`rounded-2xl border-2 p-3 text-left ${role === 'admin' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}>
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      <p className="font-bold text-sm mt-1">Administrador</p>
                    </button>
                    <button type="button" onClick={() => setRole('user')} className={`rounded-2xl border-2 p-3 text-left ${role === 'user' ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200'}`}>
                      <UserIcon className="w-5 h-5 text-emerald-600" />
                      <p className="font-bold text-sm mt-1">Usuário / Cliente</p>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-3 flex items-start gap-3">
                    <UserIcon className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-sm">Usuário / Cliente</p>
                      <p className="text-[11px] text-slate-500 leading-tight">Cadastro de Administrador oculto. Você se cadastra como Usuário, com o código gerado pelo Administrador.</p>
                    </div>
                  </div>
                )}

                {role === 'user' && (
                  <label className="block">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wide flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" /> Código do Administrador *</span>
                    <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, CODE_MAXLEN))} required maxLength={CODE_MAXLEN} placeholder="CB-XXXXXX" className="mt-1 w-full px-3 py-3 rounded-xl border border-slate-200 bg-amber-50 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 font-mono tracking-widest uppercase" />
                    <span className="text-[11px] text-slate-400">Cada usuário tem o seu código. Sem código, não dá pra cadastrar.</span>
                  </label>
                )}

                <label className="block">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Nome completo / Razão social *</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ex.: Mercado Bom Preço" className="mt-1 w-full px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">CPF / CNPJ *</span>
                    <input value={doc} onChange={(e) => setDoc(maskDoc(e.target.value))} required maxLength={DOC_MAXLEN} placeholder="000.000.000-00" className="mt-1 w-full px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Telefone</span>
                    <div className="relative mt-1">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} maxLength={PHONE_MAXLEN} placeholder="(11) 99999-9999" className="w-full pl-10 pr-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                    </div>
                  </label>
                </div>
                {docCheck && <p className={`text-xs rounded-xl px-3 py-2 ${docCheck.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{docCheck.msg}</p>}
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">E-mail *</span>
                  <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required placeholder="voce@exemplo.com" className="mt-1 w-full px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Senha *</span>
                  <input value={password} onChange={(e) => setPassword(e.target.value)} type={showPass ? 'text' : 'password'} required minLength={6} placeholder="Mínimo 6 caracteres" className="mt-1 w-full px-3 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
                </label>
                <AddressForm value={address} onChange={setAddress} />
                {err && <p className="text-sm bg-red-50 text-red-700 border border-red-100 rounded-xl px-3 py-2">{err}</p>}
                {ok && <p className="text-sm bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-xl px-3 py-2">{ok}</p>}
                <button className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 active:scale-[0.98] flex items-center justify-center gap-2">
                  <UserPlus className="w-4 h-4" /> {role === 'admin' ? 'Criar Administrador' : 'Cadastrar com meu código'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
