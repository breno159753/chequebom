import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowLeftRight, BadgeCheck, Building2, CalendarClock,
  Fingerprint, KeyRound, LayoutDashboard, LogOut, Plus, ShieldCheck, TrendingUp, UserCog,
  Users, Wallet,
} from 'lucide-react';
import type { DB, Movement, User, UserVisibility } from './lib/types';
import { DEFAULT_VISIBILITY } from './lib/types';
import { clearAll, emptyDB, loadLocalDB, loadSession, saveDB, saveSession, loadSettings, saveSettings } from './lib/store';
import { fetchDBFromSupabase, syncDBToSupabase, clearSupabase, migrateLocalToSupabase, isLocalDBEmpty } from './lib/supabaseStore';
import { brl, daysUntil, fmtDate, todayISO } from './lib/utils';
import AuthScreen from './components/AuthScreen';
import ClientsView from './components/ClientsView';
import CodesView from './components/CodesView';
import CnpjView from './components/CnpjView';
import MovementsView from './components/MovementsView';
import NewMovement from './components/NewMovement';
import UsersView from './components/UsersView';
import { Avatar, StatusPill } from './components/Shared';
import { biometricErrorMessage, clearStoredBiometric, isPlatformAuthenticatorAvailable, loadStoredBiometric, registerBiometric } from './lib/biometric';

type View = 'dashboard' | 'nova' | 'movs' | 'clientes' | 'usuarios' | 'codigos' | 'cnpj';

export default function App() {
  const [db, setDb] = useState<DB>(() => ({ ...emptyDB(), settings: loadSettings() }));
  const [loading, setLoading] = useState(true);
  const [syncErr, setSyncErr] = useState('');
  const [syncing, setSyncing] = useState(false);
  const lastSynced = useRef<DB | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>('dashboard');
  const [newClientId, setNewClientId] = useState<string | undefined>(undefined);
  const [bioStored, setBioStored] = useState(() => loadStoredBiometric());
  const [bioMsg, setBioMsg] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  // Carrega do Supabase na abertura. Se o banco estiver vazio e ainda
  // houver dados salvos neste navegador, migra esses dados para o Supabase.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const settings = loadSettings();
      const local = loadLocalDB();
      try {
        let remote = await fetchDBFromSupabase(settings);
        if (isLocalDBEmpty(remote) && !isLocalDBEmpty(local)) {
          remote = await migrateLocalToSupabase({ ...local, settings });
        }
        if (cancelled) return;
        lastSynced.current = remote;
        setDb(remote);
        saveDB(remote); // cópia local, para abrir mesmo sem internet
        const s = loadSession();
        setUser(remote.users.find((u) => u.id === s) || null);
      } catch (e: any) {
        if (cancelled) return;
        // Sem Supabase por agora: abre com a cópia local e avisa.
        setSyncErr(`Não consegui conectar no Supabase (${e?.message || 'erro de rede'}). Abrindo com os dados salvos neste navegador.`);
        lastSynced.current = null;
        setDb({ ...local, settings });
        const s = loadSession();
        setUser(local.users.find((u) => u.id === s) || null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Toda mudança no db salva a cópia local e sincroniza só o que mudou no Supabase.
  useEffect(() => {
    if (loading) return;
    saveDB(db);
    saveSettings(db.settings);
    const prev = lastSynced.current;
    if (!prev) { lastSynced.current = db; return; }
    if (JSON.stringify(prev) === JSON.stringify(db)) return;
    setSyncing(true);
    syncDBToSupabase(prev, db)
      .then(() => { lastSynced.current = db; setSyncErr(''); })
      .catch((e: any) => setSyncErr(`Não consegui salvar no Supabase: ${e?.message || 'erro de rede'}. Os dados estão salvos neste navegador e serão sincronizados na próxima abertura.`))
      .finally(() => setSyncing(false));
  }, [db, loading]);
  useEffect(() => { isPlatformAuthenticatorAvailable().then(setBioAvailable); }, []);

  const isAdmin = user?.role === 'admin';
  const vis: UserVisibility = isAdmin ? { ...DEFAULT_VISIBILITY } : { ...DEFAULT_VISIBILITY, ...(user?.visibility || {}) };
  const myClientId = !isAdmin && user
    ? db.clients.find((c) => c.userId === user.id)?.id
    : undefined;

  const updateDb = (next: DB) => setDb(next);

  const handleLogin = (u: User) => { saveSession(u.id); setUser(u); setView('dashboard'); };
  const handleRegister = (u: User, next: DB) => { setDb(next); saveDB(next); saveSession(u.id); setUser(u); setView('dashboard'); };
  const logout = () => { saveSession(null); setUser(null); setView('dashboard'); };
  const enableBiometric = async () => {
    if (!user) return;
    setBioMsg(''); setBioBusy(true);
    try {
      const stored = await registerBiometric(user);
      setBioStored(stored);
      setBioMsg('Biometria ativada neste aparelho. Na próxima vez, use Face ID ou digital na tela de entrada.');
    } catch (e) {
      setBioMsg(biometricErrorMessage(e));
    } finally { setBioBusy(false); }
  };
  const disableBiometric = () => {
    clearStoredBiometric();
    setBioStored(null);
    setBioMsg('Biometria desativada neste aparelho.');
  };
  const resetAll = async () => {
    if (!confirm('Apagar TODOS os dados do Supabase e deste navegador e voltar para a tela de entrada?')) return;
    try { await clearSupabase(); } catch { /* segue apagando o local */ }
    clearAll(); lastSynced.current = { ...emptyDB(), settings: { allowAdminSignup: true } };
    setDb({ ...emptyDB(), settings: { allowAdminSignup: true } }); setUser(null); setView('dashboard');
  };

  const visibleMovs: Movement[] = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return db.movements;
    return myClientId ? db.movements.filter((m) => m.clientId === myClientId) : [];
  }, [db.movements, isAdmin, myClientId, user]);

  const kpis = useMemo(() => {
    const open = visibleMovs.filter((m) => ['analise', 'aprovado', 'pago'].includes(m.status));
    const gross = visibleMovs.reduce((s, m) => s + m.gross, 0);
    const net = visibleMovs.reduce((s, m) => s + m.net, 0);
    const devolvidos = visibleMovs.filter((m) => m.status === 'devolvido').length;
    const vencendo = open.filter((m) => { const d = daysUntil(m.dueDate); return d >= 0 && d <= 7; });
    const vencidos = open.filter((m) => daysUntil(m.dueDate) < 0);
    const avgRate = visibleMovs.length ? visibleMovs.reduce((s, m) => s + m.rate, 0) / visibleMovs.length : 0;
    return { gross, net, openCount: open.length, devolvidos, vencendo, vencidos, avgRate };
  }, [visibleMovs]);

  const upcoming = useMemo(
    () => [...visibleMovs].filter((m) => ['analise', 'aprovado', 'pago'].includes(m.status)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5),
    [visibleMovs]
  );

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayISO() + 'T12:00:00');
      d.setDate(d.getDate() - i);
      map.set(d.toISOString().slice(0, 10), 0);
    }
    for (const m of visibleMovs) {
      const key = m.tradeDate.slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) || 0) + m.gross);
    }
    const max = Math.max(1, ...map.values());
    return [...map.entries()].map(([date, total]) => ({ date, total, pct: Math.round((total / max) * 100) }));
  }, [visibleMovs]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-slate-100 p-8 text-center max-w-sm w-full">
          <p className="font-black text-xl">Cheque<span className="text-emerald-600">Bom</span></p>
          <p className="text-sm text-slate-500 mt-2">Conectando ao banco de dados (Supabase)...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen db={db} onLogin={handleLogin} onRegister={handleRegister} onBiometricUser={(id) => db.users.find((u) => u.id === id) || null} />;
  }

  const allNav: { id: View; label: string; icon: typeof LayoutDashboard; adminOnly?: boolean }[] = [
    { id: 'dashboard', label: 'Visão geral', icon: LayoutDashboard },
    { id: 'nova', label: 'Nova troca', icon: Plus, adminOnly: true },
    { id: 'movs', label: isAdmin ? 'Movimentações' : 'Meus cheques', icon: ArrowLeftRight },
    { id: 'clientes', label: 'Clientes', icon: Users, adminOnly: true },
    { id: 'usuarios', label: 'Usuários', icon: UserCog, adminOnly: true },
    { id: 'codigos', label: 'Códigos', icon: KeyRound, adminOnly: true },
    { id: 'cnpj', label: 'Consultar CNPJ', icon: Building2, adminOnly: true },
  ];
  let nav = allNav.filter((n) => !n.adminOnly || isAdmin);
  if (!isAdmin) nav = nav.filter((n) => (n.id === 'dashboard' ? vis.dashboard : n.id === 'movs' ? vis.myCheques : true));

  const openNew = (clientId?: string) => { setNewClientId(clientId); setView('nova'); };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex">
      <aside className="hidden lg:flex w-72 shrink-0 bg-slate-900 text-white flex-col p-5 sticky top-0 h-screen">
        <div className="flex items-center gap-3 px-1">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500 flex items-center justify-center"><ShieldCheck className="w-6 h-6" /></div>
          <div>
            <p className="font-black text-xl leading-none tracking-tight">Cheque<span className="text-lime-300">Bom</span></p>
            <p className="text-[11px] text-slate-400 mt-1">{isAdmin ? 'Painel do Administrador' : 'Área do Cliente'}</p>
          </div>
        </div>

        <nav className="mt-8 space-y-1.5 flex-1">
          {nav.map((n) => (
            <button key={n.id} onClick={() => setView(n.id)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold text-left ${view === n.id ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/25' : 'text-slate-300 hover:bg-white/10'}`}>
              <n.icon className="w-5 h-5" /> {n.label}
            </button>
          ))}
        </nav>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">{user.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              <span className="inline-block mt-1 text-[10px] font-black uppercase tracking-wide bg-lime-400 text-slate-900 px-2 py-0.5 rounded-full">{isAdmin ? 'Administrador' : 'Usuário'}</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-400 flex items-center gap-1.5"><Fingerprint className="w-4 h-4 text-lime-300" /> Biometria</p>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{bioStored ? `Ativada neste aparelho para ${bioStored.name}.` : 'Digital ou Face ID do aparelho.'}</p>
            {!bioAvailable && <p className="text-[11px] text-amber-300 mt-1">Este aparelho/navegador não liberou a biometria agora.</p>}
            {bioStored ? (
              <button onClick={disableBiometric} className="mt-2 w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs">Desativar biometria</button>
            ) : (
              <button onClick={enableBiometric} disabled={bioBusy || !bioAvailable} className="mt-2 w-full py-2 rounded-xl bg-lime-400 text-slate-900 font-bold text-xs disabled:opacity-50">{bioBusy ? 'Aguardando...' : 'Ativar Face ID / digital'}</button>
            )}
            {bioMsg && <p className="text-[11px] text-emerald-200 mt-2 leading-relaxed">{bioMsg}</p>}
          </div>
          <button onClick={logout} className="mt-4 w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-sm flex items-center justify-center gap-2"><LogOut className="w-4 h-4" /> Sair</button>
          <button onClick={resetAll} className="mt-2 w-full text-[11px] text-slate-500 hover:text-slate-300 underline">Apagar todos os dados e recomeçar</button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 pb-24 lg:pb-8">
        <header className="lg:hidden bg-slate-900 text-white px-4 py-4 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
            <p className="font-black text-lg">Cheque<span className="text-lime-300">Bom</span></p>
          </div>
          <button onClick={logout} className="p-2 rounded-xl bg-white/10"><LogOut className="w-5 h-5" /></button>
        </header>

        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
          {syncErr && <p className="mb-4 text-sm bg-amber-50 text-amber-800 border border-amber-100 rounded-2xl px-4 py-3">{syncErr}</p>}
          {syncing && !syncErr && <p className="mb-4 text-xs text-slate-400">Salvando no Supabase...</p>}
          {view === 'dashboard' && (isAdmin || vis.dashboard) && (
            <div className="space-y-5">
              <div className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden">
                <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white/10 blur-2xl" />
                <p className="text-emerald-100 text-sm">Olá, {user.name.split(' ')[0]} 👋</p>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1 relative">{isAdmin ? 'Quanto você já trocou hoje?' : 'Seus cheques em um só lugar'}</h1>
                <p className="text-emerald-100/90 text-sm mt-2 relative max-w-xl">{isAdmin ? 'Acompanhe o valor trocado, o que está pra vencer e o que voltou. Tudo calculado com a taxa de cada troca.' : 'Aqui você acompanha o status de cada cheque que o Administrador trocou pra você.'}</p>
                {isAdmin && (
                  <button onClick={() => openNew()} className="relative mt-5 bg-lime-400 text-slate-900 font-black px-5 py-3 rounded-2xl hover:bg-lime-300 flex items-center gap-2"><Plus className="w-5 h-5" /> Nova troca de cheque</button>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { icon: Wallet, label: 'Valor bruto trocado', value: vis.showValues ? brl(kpis.gross) : '••••••', sub: `${visibleMovs.length} trocas no total`, hide: !isAdmin && !vis.showValues },
                  { icon: TrendingUp, label: 'Valor líquido pago', value: vis.showValues ? brl(kpis.net) : '••••••', sub: vis.showRate ? `Taxa média ${kpis.avgRate.toFixed(1)}%` : 'Taxa oculta', hide: !isAdmin && !vis.showValues },
                  { icon: CalendarClock, label: 'Em aberto', value: String(kpis.openCount), sub: `${kpis.vencendo.length} vencem em até 7 dias`, hide: false },
                  { icon: AlertTriangle, label: 'Devolvidos / vencidos', value: String(kpis.devolvidos + kpis.vencidos.length), sub: `${kpis.devolvidos} devolvidos • ${kpis.vencidos.length} vencidos`, hide: false },
                ].filter((k) => !k.hide).map((k) => (
                  <div key={k.label} className="bg-white rounded-3xl border border-slate-100 p-4 sm:p-5">
                    <k.icon className="w-5 h-5 text-emerald-600" />
                    <p className="text-2xl font-black mt-3 tracking-tight leading-none">{k.value}</p>
                    <p className="text-xs font-bold text-slate-600 mt-1.5">{k.label}</p>
                    <p className="text-[11px] text-slate-400">{k.sub}</p>
                  </div>
                ))}
              </div>

              {(vis.showChart || vis.showUpcoming || isAdmin) && (
              <div className="grid lg:grid-cols-2 gap-5">
                {vis.showChart && (
                <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6">
                  <h3 className="font-black">Volume dos últimos 7 dias</h3>
                  <p className="text-xs text-slate-400">Valor bruto por dia da troca</p>
                  <div className="flex items-end gap-2 h-36 mt-5">
                    {byDay.map((d) => (
                      <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="text-[10px] font-bold text-slate-500">{d.total > 0 ? brl(d.total).replace(',00', '') : ''}</span>
                        <div className="w-full rounded-t-xl bg-gradient-to-t from-emerald-600 to-lime-400" style={{ height: `${Math.max(d.total > 0 ? 8 : 2, d.pct)}%` }} />
                        <span className="text-[10px] text-slate-400">{d.date.slice(8, 10)}/{d.date.slice(5, 7)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                )}

                {vis.showUpcoming && (
                <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black">Próximos vencimentos</h3>
                    <button onClick={() => setView('movs')} className="text-sm font-bold text-emerald-600">Ver todos</button>
                  </div>
                  {upcoming.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-4">Nada vencendo por aqui. {isAdmin ? 'Faça uma nova troca.' : ''}</p>
                  ) : (
                    <div className="space-y-2 mt-4">
                      {upcoming.map((m) => {
                        const c = db.clients.find((x) => x.id === m.clientId);
                        const d = daysUntil(m.dueDate);
                        return (
                          <div key={m.id} className="flex items-center gap-3 bg-slate-50 rounded-2xl px-4 py-3">
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-sm truncate">{c?.name || 'Cliente'}</p>
                              <p className="text-xs text-slate-500">Cheque {m.chequeNumber} • venc. {fmtDate(m.dueDate)}</p>
                            </div>
                            <StatusPill status={m.status} />
                            <b className="text-sm">{vis.showValues ? brl(m.net) : '••••••'}</b>
                            <span className={`text-[11px] font-bold ${d < 0 ? 'text-red-600' : 'text-slate-500'}`}>{d >= 0 ? `${d}d` : 'vencido'}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {kpis.devolvidos > 0 && (
                    <p className="mt-4 text-sm bg-red-50 text-red-700 rounded-2xl px-4 py-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /> Atenção: {kpis.devolvidos} cheque(s) devolvido(s). Confira na aba Movimentações.</p>
                  )}
                </div>
                )}
              </div>
              )}

              {isAdmin && db.clients.length > 0 && (
                <div className="bg-white rounded-3xl border border-slate-100 p-5 sm:p-6">
                  <h3 className="font-black flex items-center gap-2"><BadgeCheck className="w-5 h-5 text-emerald-600" /> Resumo rápido</h3>
                  <p className="text-sm text-slate-500 mt-1">{db.clients.filter((c) => c.active).length} clientes ativos • {db.codes.filter((c) => !c.usedBy).length} códigos disponíveis • {db.users.filter((u) => u.role === 'user').length} usuários cadastrados no app</p>
                </div>
              )}
            </div>
          )}

          {view === 'dashboard' && !isAdmin && !vis.dashboard && (
            <div className="bg-white rounded-3xl border border-slate-100 p-8 text-center">
              <h2 className="text-2xl font-black">Sua tela inicial está oculta</h2>
              <p className="text-sm text-slate-500 mt-2">O Administrador escolheu ocultar a Visão geral pra você. Use o menu abaixo para ver seus cheques.</p>
              {vis.myCheques && <button onClick={() => setView('movs')} className="mt-5 bg-emerald-600 text-white font-bold px-5 py-3 rounded-2xl">Ver meus cheques</button>}
            </div>
          )}

          {view === 'nova' && isAdmin && (
            <NewMovement
              db={db}
              initialClientId={newClientId}
              onCancel={() => setView('dashboard')}
              onSave={(m) => {
                const next: DB = JSON.parse(JSON.stringify(db));
                next.movements.unshift(m);
                setDb(next);
                setNewClientId(undefined);
                setView('movs');
              }}
            />
          )}

          {view === 'movs' && (
            <MovementsView db={db} isAdmin={!!isAdmin} onlyClientId={myClientId} visibility={vis} onChange={updateDb} />
          )}

          {view === 'clientes' && isAdmin && (
            <ClientsView db={db} onChange={updateDb} onNewMovement={openNew} />
          )}

          {view === 'usuarios' && isAdmin && (
            <UsersView db={db} currentUser={user} onChange={updateDb} />
          )}

          {view === 'codigos' && isAdmin && (
            <CodesView db={db} adminId={user.id} onChange={updateDb} />
          )}

          {view === 'cnpj' && isAdmin && <CnpjView />}
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 px-2 py-2 flex justify-around z-20">
        {nav.slice(0, 5).map((n) => (
          <button key={n.id} onClick={() => setView(n.id)} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold ${view === n.id ? 'text-emerald-600' : 'text-slate-400'}`}>
            <n.icon className="w-5 h-5" /> {n.label.split(' ')[0]}
          </button>
        ))}
      </nav>
    </div>
  );
}
