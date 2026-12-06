// UUID — o Supabase usa id UUID nas tabelas, então todo registro novo
// já nasce com um id válido para o banco.
export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

export const onlyDigits = (v: string) => (v || '').replace(/\D/g, '');

export const brl = (v: number) =>
  (v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const addDaysISO = (iso: string, days: number) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export const fmtDate = (iso: string) => {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export const daysUntil = (iso: string) => {
  if (!iso) return 0;
  const a = new Date(todayISO() + 'T12:00:00').getTime();
  const b = new Date(iso + 'T12:00:00').getTime();
  return Math.round((b - a) / 86400000);
};

export function validateCpfCnpj(doc: string): { ok: boolean; kind: 'CPF' | 'CNPJ' | null; msg: string } {
  const d = onlyDigits(doc);
  if (d.length === 11) {
    if (/^(\d)\1+$/.test(d)) return { ok: false, kind: 'CPF', msg: 'CPF inválido.' };
    let s = 0;
    for (let i = 0; i < 9; i++) s += parseInt(d[i]) * (10 - i);
    let r = (s * 10) % 11;
    if (r === 10) r = 0;
    if (r !== parseInt(d[9])) return { ok: false, kind: 'CPF', msg: 'CPF inválido. Confira os dígitos.' };
    s = 0;
    for (let i = 0; i < 10; i++) s += parseInt(d[i]) * (11 - i);
    r = (s * 10) % 11;
    if (r === 10) r = 0;
    if (r !== parseInt(d[10])) return { ok: false, kind: 'CPF', msg: 'CPF inválido. Confira os dígitos.' };
    return { ok: true, kind: 'CPF', msg: 'CPF válido. Só a validação é grátis, a consulta de CPF de terceiro é paga.' };
  }
  if (d.length === 14) {
    if (/^(\d)\1+$/.test(d)) return { ok: false, kind: 'CNPJ', msg: 'CNPJ inválido.' };
    const calc = (base: string, weights: number[]) => {
      let s = 0;
      for (let i = 0; i < base.length; i++) s += parseInt(base[i]) * weights[i];
      const rest = s % 11;
      return rest < 2 ? 0 : 11 - rest;
    };
    const d1 = calc(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    if (d1 !== parseInt(d[12])) return { ok: false, kind: 'CNPJ', msg: 'CNPJ inválido. Confira os dígitos.' };
    const d2 = calc(d.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    if (d2 !== parseInt(d[13])) return { ok: false, kind: 'CNPJ', msg: 'CNPJ inválido. Confira os dígitos.' };
    return { ok: true, kind: 'CNPJ', msg: 'CNPJ válido. Dá pra consultar na BrasilAPI, grátis.' };
  }
  return { ok: false, kind: null, msg: 'Informe um CPF com 11 dígitos ou um CNPJ com 14 dígitos.' };
}

export const DOC_MAXLEN = 18; // CNPJ formatado: 00.000.000/0001-00
export const PHONE_MAXLEN = 15; // (11) 99999-9999
export const CODE_MAXLEN = 9; // CB-XXXXXX
export const CEP_MAXLEN = 9; // 00000-000

export function maskCep(v: string) {
  const d = onlyDigits(v).slice(0, 8);
  return d.replace(/(\d{5})(\d)/, '$1-$2');
}

// Máscara com trava: não deixa digitar mais do que cabe.
// CPF = 11 dígitos (000.000.000-00), CNPJ = 14 dígitos (00.000.000/0001-00).
export function maskDoc(v: string) {
  const d = onlyDigits(v).slice(0, 14);
  if (d.length <= 11) {
    return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export function maskPhone(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}

// Trava genérica para campos só com números: agência (5), conta (12), nº do cheque (10).
export const onlyDigitsMax = (v: string, max: number) => onlyDigits(v).slice(0, max);

export function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `CB-${out}`;
}

export function parseMoney(v: string) {
  const n = parseFloat(v.replace(/[^\d,.-]/g, '').replace('.', '').replace(',', '.'));
  return isNaN(n) ? 0 : n;
}
