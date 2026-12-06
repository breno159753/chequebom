import { supabase } from './supabase';
import type { Client, DB, InviteCode, Movement, User } from './types';
import { DEFAULT_VISIBILITY, emptyAddress } from './types';

// ---------- conversão linha do Supabase <-> objeto do app ----------

const toUser = (r: any): User => ({
  id: r.id, name: r.name || '', email: r.email || '', password: r.password || '',
  role: r.role, cpfCnpj: r.cpf_cnpj || '', phone: r.phone || '',
  codeUsed: r.code_used || undefined, createdAt: (r.created_at || '').slice(0, 10),
  visibility: r.visibility || undefined, address: r.address || undefined,
});
const toUserRow = (u: User) => ({
  id: u.id, name: u.name, email: u.email, password: u.password, role: u.role,
  cpf_cnpj: u.cpfCnpj, phone: u.phone || '', code_used: u.codeUsed || null,
  visibility: u.visibility || DEFAULT_VISIBILITY, address: u.address || emptyAddress(),
  created_at: u.createdAt || new Date().toISOString().slice(0, 10),
});

const toCode = (r: any): InviteCode => ({
  id: r.id, code: r.code, createdAt: (r.created_at || '').slice(0, 10),
  createdBy: r.created_by || '', usedBy: r.used_by || undefined,
  usedByName: r.used_by_name || undefined, usedAt: r.used_at ? r.used_at.slice(0, 10) : undefined,
});
const toCodeRow = (c: InviteCode) => ({
  id: c.id, code: c.code, created_at: c.createdAt || new Date().toISOString().slice(0, 10),
  created_by: c.createdBy || null, used_by: c.usedBy || null,
  used_by_name: c.usedByName || null, used_at: c.usedAt || null,
});

const toClient = (r: any): Client => ({
  id: r.id, name: r.name || '', cpfCnpj: r.cpf_cnpj || '', phone: r.phone || '',
  email: r.email || '', address: r.address || '', addressObj: r.address_obj || undefined,
  limit: Number(r.limit || 0), notes: r.notes || '', active: r.active !== false,
  createdAt: (r.created_at || '').slice(0, 10), userId: r.user_id || undefined,
});
const toClientRow = (c: Client) => ({
  id: c.id, name: c.name, cpf_cnpj: c.cpfCnpj, phone: c.phone || '', email: c.email || '',
  address: c.address || '', address_obj: c.addressObj || emptyAddress(),
  limit: c.limit || 0, notes: c.notes || '', active: c.active !== false,
  user_id: c.userId || null, created_at: c.createdAt || new Date().toISOString().slice(0, 10),
});

const toMovement = (r: any): Movement => ({
  id: r.id, clientId: r.client_id, bank: r.bank || '', agency: r.agency || '',
  account: r.account || '', chequeNumber: r.cheque_number || '', issuer: r.issuer || '',
  issuerDoc: r.issuer_doc || '', gross: Number(r.gross || 0), rate: Number(r.rate || 0),
  discount: Number(r.discount || 0), net: Number(r.net || 0),
  tradeDate: (r.trade_date || '').slice(0, 10), dueDate: (r.due_date || '').slice(0, 10),
  paymentMethod: r.payment_method || 'Pix', pixKey: r.pix_key || '', notes: r.notes || '',
  photo: r.photo || undefined, photoName: r.photo_name || undefined,
  status: r.status, createdAt: (r.created_at || '').slice(0, 10),
  updatedAt: (r.updated_at || r.created_at || '').slice(0, 10),
});
const toMovementRow = (m: Movement) => ({
  id: m.id, client_id: m.clientId, bank: m.bank, agency: m.agency || '', account: m.account || '',
  cheque_number: m.chequeNumber || '', issuer: m.issuer || '', issuer_doc: m.issuerDoc || '',
  gross: m.gross || 0, rate: m.rate || 0, discount: m.discount || 0, net: m.net || 0,
  trade_date: m.tradeDate, due_date: m.dueDate, payment_method: m.paymentMethod,
  pix_key: m.pixKey || '', notes: m.notes || '', photo: m.photo || null,
  photo_name: m.photoName || null, status: m.status,
  created_at: m.createdAt || new Date().toISOString().slice(0, 10),
  updated_at: m.updatedAt || new Date().toISOString().slice(0, 10),
});

// ---------- leitura ----------

export async function fetchDBFromSupabase(settings: DB['settings']): Promise<DB> {
  const [usersRes, codesRes, clientsRes, movsRes] = await Promise.all([
    supabase.from('app_users').select('*').order('created_at', { ascending: true }),
    supabase.from('invite_codes').select('*').order('created_at', { ascending: true }),
    supabase.from('clients').select('*').order('created_at', { ascending: true }),
    supabase.from('movements').select('*').order('created_at', { ascending: true }),
  ]);
  const err = usersRes.error || codesRes.error || clientsRes.error || movsRes.error;
  if (err) throw new Error(err.message);
  return {
    users: (usersRes.data || []).map(toUser),
    codes: (codesRes.data || []).map(toCode),
    clients: (clientsRes.data || []).map(toClient),
    movements: (movsRes.data || []).map(toMovement),
    settings,
  };
}

// ---------- sincronização por diferença ----------

const changed = (a: any, b: any) => JSON.stringify(a) !== JSON.stringify(b);

export async function syncDBToSupabase(prev: DB, next: DB): Promise<void> {
  // 1) upserts — usuários primeiro (códigos e clientes referenciam usuários)
  for (const u of next.users) {
    const old = prev.users.find((x) => x.id === u.id);
    if (!old || changed(toUserRow(old), toUserRow(u))) {
      const { error } = await supabase.from('app_users').upsert(toUserRow(u), { onConflict: 'id' });
      if (error) throw new Error(`usuário ${u.name}: ${error.message}`);
    }
  }
  for (const c of next.codes) {
    const old = prev.codes.find((x) => x.id === c.id);
    if (!old || changed(toCodeRow(old), toCodeRow(c))) {
      const { error } = await supabase.from('invite_codes').upsert(toCodeRow(c), { onConflict: 'id' });
      if (error) throw new Error(`código ${c.code}: ${error.message}`);
    }
  }
  for (const c of next.clients) {
    const old = prev.clients.find((x) => x.id === c.id);
    if (!old || changed(toClientRow(old), toClientRow(c))) {
      const { error } = await supabase.from('clients').upsert(toClientRow(c), { onConflict: 'id' });
      if (error) throw new Error(`cliente ${c.name}: ${error.message}`);
    }
  }
  for (const m of next.movements) {
    const old = prev.movements.find((x) => x.id === m.id);
    if (!old || changed(toMovementRow(old), toMovementRow(m))) {
      const { error } = await supabase.from('movements').upsert(toMovementRow(m), { onConflict: 'id' });
      if (error) throw new Error(`troca ${m.chequeNumber}: ${error.message}`);
    }
  }

  // 2) exclusões — movimentações primeiro, clientes depois, usuários por último
  for (const m of prev.movements.filter((x) => !next.movements.some((y) => y.id === x.id))) {
    const { error } = await supabase.from('movements').delete().eq('id', m.id);
    if (error) throw new Error(`excluir troca: ${error.message}`);
  }
  for (const c of prev.clients.filter((x) => !next.clients.some((y) => y.id === x.id))) {
    const { error } = await supabase.from('clients').delete().eq('id', c.id);
    if (error) throw new Error(`excluir cliente: ${error.message}`);
  }
  for (const c of prev.codes.filter((x) => !next.codes.some((y) => y.id === x.id))) {
    const { error } = await supabase.from('invite_codes').delete().eq('id', c.id);
    if (error) throw new Error(`excluir código: ${error.message}`);
  }
  for (const u of prev.users.filter((x) => !next.users.some((y) => y.id === x.id))) {
    // Códigos que apontam para esse usuário travariam a exclusão (FK).
    await supabase.from('invite_codes').update({ used_by: null, used_by_name: null, used_at: null }).eq('used_by', u.id);
    await supabase.from('invite_codes').update({ created_by: null }).eq('created_by', u.id);
    const { error } = await supabase.from('app_users').delete().eq('id', u.id);
    if (error) throw new Error(`excluir usuário: ${error.message}`);
  }
}

export async function clearSupabase(): Promise<void> {
  await supabase.from('movements').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('clients').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('invite_codes').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await supabase.from('app_users').delete().neq('id', '00000000-0000-0000-0000-000000000000');
}

// ---------- migração única do navegador (localStorage) para o Supabase ----------

export function isLocalDBEmpty(db: DB): boolean {
  return db.users.length === 0 && db.clients.length === 0 && db.movements.length === 0 && db.codes.length === 0;
}

export async function migrateLocalToSupabase(local: DB): Promise<DB> {
  const newId = () => crypto.randomUUID();
  const userMap = new Map<string, string>();
  const clientMap = new Map<string, string>();
  const codeMap = new Map<string, string>();
  local.users.forEach((u) => userMap.set(u.id, newId()));
  local.clients.forEach((c) => clientMap.set(c.id, newId()));
  local.codes.forEach((c) => codeMap.set(c.id, newId()));

  const users: User[] = local.users.map((u) => ({ ...u, id: userMap.get(u.id)! }));
  const codes: InviteCode[] = local.codes.map((c) => ({
    ...c, id: codeMap.get(c.id)!,
    createdBy: userMap.get(c.createdBy) || c.createdBy,
    usedBy: c.usedBy ? userMap.get(c.usedBy) || c.usedBy : undefined,
  }));
  const clients: Client[] = local.clients.map((c) => ({
    ...c, id: clientMap.get(c.id)!, userId: c.userId ? userMap.get(c.userId) || c.userId : undefined,
  }));
  const movements: Movement[] = local.movements.map((m) => ({
    ...m, id: newId(), clientId: clientMap.get(m.clientId) || m.clientId,
  }));
  const migrated: DB = { users, codes, clients, movements, settings: local.settings };
  await syncDBToSupabase(
    { users: [], codes: [], clients: [], movements: [], settings: local.settings },
    migrated,
  );
  return migrated;
}
