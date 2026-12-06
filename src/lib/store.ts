import type { DB } from './types';

const DB_KEY = 'chequebom_db_v1';
const SESSION_KEY = 'chequebom_session_v1';
const BIO_KEY = 'chequebom_biometric_v1';
const OLD_ADMIN_EMAIL = 'admin@chequebom.com';

export function emptyDB(): DB {
  return { users: [], codes: [], clients: [], movements: [], settings: { allowAdminSignup: true } };
}

export function loadLocalDB(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return emptyDB();
    const parsed = JSON.parse(raw) as DB;
    let users = parsed.users || [];
    // Remove o Administrador antigo, se ele ainda estiver salvo neste
    // navegador, para o dono do app poder se cadastrar como Administrador.
    // Os outros registros — clientes, usuários e movimentações — ficam.
    const demoAdmin = users.find(
      (u) => u.role === 'admin' && u.email.trim().toLowerCase() === OLD_ADMIN_EMAIL
    );
    if (demoAdmin) {
      users = users.filter((u) => u.id !== demoAdmin.id);
      if (localStorage.getItem(SESSION_KEY) === demoAdmin.id) {
        localStorage.removeItem(SESSION_KEY);
      }
      try {
        const bioRaw = localStorage.getItem(BIO_KEY);
        if (bioRaw && JSON.parse(bioRaw).userId === demoAdmin.id) {
          localStorage.removeItem(BIO_KEY);
        }
      } catch {
        // ignora
      }
      const cleaned: DB = {
        users,
        codes: parsed.codes || [],
        clients: parsed.clients || [],
        movements: parsed.movements || [],
        settings: parsed.settings || { allowAdminSignup: true },
      };
      localStorage.setItem(DB_KEY, JSON.stringify(cleaned));
      return cleaned;
    }
    return {
      users,
      codes: parsed.codes || [],
      clients: parsed.clients || [],
      movements: parsed.movements || [],
      settings: parsed.settings || { allowAdminSignup: true },
    };
  } catch {
    return emptyDB();
  }
}

export function loadDB(): DB { return loadLocalDB(); }

export function saveDB(db: DB) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

export function loadSession(): string | null {
  return localStorage.getItem(SESSION_KEY);
}

export function saveSession(userId: string | null) {
  if (userId) localStorage.setItem(SESSION_KEY, userId);
  else localStorage.removeItem(SESSION_KEY);
}

const SETTINGS_KEY = 'chequebom_settings_v1';
export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return JSON.parse(raw) as DB['settings'];
  } catch { /* ignora */ }
  return { allowAdminSignup: true };
}
export function saveSettings(s: DB['settings']) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function clearAll() {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SESSION_KEY);
}
