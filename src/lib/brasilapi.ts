export interface CnpjInfo {
  razao_social: string;
  nome_fantasia: string;
  situacao_cadastral: string;
  data_situacao_cadastral: string;
  logradouro: string;
  numero: string;
  bairro: string;
  municipio: string;
  uf: string;
  cep: string;
  cnae_fiscal_descricao: string;
}

export async function lookupCnpj(cnpjDigits: string): Promise<CnpjInfo> {
  const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjDigits}`);
  if (!res.ok) throw new Error('CNPJ não encontrado na BrasilAPI.');
  return (await res.json()) as CnpjInfo;
}

export interface CepInfo {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
}

export async function lookupCep(cepDigits: string): Promise<CepInfo> {
  const res = await fetch(`https://brasilapi.com.br/api/cep/v2/${cepDigits}`);
  if (!res.ok) throw new Error('CEP não encontrado.');
  return (await res.json()) as CepInfo;
}
