// ChequeBom — os dados ficam salvos neste navegador (localStorage).

export type Role = 'admin' | 'user';

export type MovementStatus =
  | 'analise'
  | 'aprovado'
  | 'pago'
  | 'compensado'
  | 'devolvido'
  | 'cancelado';

export interface UserVisibility {
  dashboard: boolean;
  myCheques: boolean;
  showValues: boolean;
  showRate: boolean;
  showUpcoming: boolean;
  showChart: boolean;
  showIssuer: boolean;
  showPhoto: boolean;
}

export const DEFAULT_VISIBILITY: UserVisibility = {
  dashboard: true,
  myCheques: true,
  showValues: true,
  showRate: true,
  showUpcoming: true,
  showChart: true,
  showIssuer: true,
  showPhoto: true,
};

export const VISIBILITY_OPTIONS: { key: keyof UserVisibility; label: string; desc: string }[] = [
  { key: 'dashboard', label: 'Ver a tela inicial (Visão geral)', desc: 'Se desmarcar, o usuário não vê a tela inicial com os cartões e o resumo.' },
  { key: 'myCheques', label: 'Ver Meus cheques', desc: 'Se desmarcar, o usuário não vê a lista das trocas dele.' },
  { key: 'showValues', label: 'Ver os valores (bruto e líquido)', desc: 'Se desmarcar, os valores aparecem como ocultos para o usuário.' },
  { key: 'showRate', label: 'Ver a taxa %', desc: 'Se desmarcar, o usuário não vê a taxa de desconto da troca.' },
  { key: 'showUpcoming', label: 'Ver próximos vencimentos', desc: 'Se desmarcar, some a lista de vencimentos da tela inicial.' },
  { key: 'showChart', label: 'Ver gráfico de volume', desc: 'Se desmarcar, some o gráfico dos últimos 7 dias da tela inicial.' },
  { key: 'showIssuer', label: 'Ver dados do emitente', desc: 'Se desmarcar, o usuário não vê quem emitiu o cheque nem o banco.' },
  { key: 'showPhoto', label: 'Ver a foto do cheque', desc: 'Se desmarcar, o usuário não vê a foto anexada do cheque.' },
];

export interface Address {
  cep: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export const emptyAddress = (): Address => ({
  cep: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: '',
});

export function formatAddress(a?: Address | null): string {
  if (!a) return '';
  const parts: string[] = [];
  if (a.street) parts.push(a.number ? `${a.street}, ${a.number}` : a.street);
  if (a.complement) parts.push(a.complement);
  if (a.neighborhood) parts.push(a.neighborhood);
  if (a.city || a.state) parts.push([a.city, a.state].filter(Boolean).join('/'));
  if (a.cep) parts.push(`CEP ${a.cep}`);
  return parts.join(' — ');
}

export function addressFromString(s?: string): Address {
  const a = emptyAddress();
  if (s) a.street = s;
  return a;
}

export interface AppSettings {
  allowAdminSignup: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  cpfCnpj: string;
  phone: string;
  codeUsed?: string;
  createdAt: string;
  visibility?: UserVisibility;
  address?: Address;
}

export interface InviteCode {
  id: string;
  code: string;
  createdAt: string;
  createdBy: string;
  usedBy?: string;
  usedByName?: string;
  usedAt?: string;
}

export interface Client {
  id: string;
  name: string;
  cpfCnpj: string;
  phone: string;
  email: string;
  address: string;
  addressObj?: Address;
  limit: number;
  notes: string;
  active: boolean;
  createdAt: string;
  userId?: string;
}

export interface Movement {
  id: string;
  clientId: string;
  bank: string;
  agency: string;
  account: string;
  chequeNumber: string;
  issuer: string;
  issuerDoc: string;
  gross: number;
  rate: number;
  discount: number;
  net: number;
  tradeDate: string;
  dueDate: string;
  paymentMethod: 'Pix' | 'TED' | 'Dinheiro' | 'Conta';
  pixKey: string;
  notes: string;
  photo?: string;
  photoName?: string;
  status: MovementStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DB {
  users: User[];
  codes: InviteCode[];
  clients: Client[];
  movements: Movement[];
  settings: AppSettings;
}

export const STATUS_LABEL: Record<MovementStatus, string> = {
  analise: 'Em análise',
  aprovado: 'Aprovado',
  pago: 'Pago',
  compensado: 'Compensado',
  devolvido: 'Devolvido',
  cancelado: 'Cancelado',
};

export const BANKS = [
  'Banco do Brasil',
  'Bradesco',
  'Itaú',
  'Caixa Econômica',
  'Santander',
  'Nubank',
  'Inter',
  'Sicoob',
  'Sicredi',
  'BTG Pactual',
  'Safra',
  'Banrisul',
  'Outro',
];
