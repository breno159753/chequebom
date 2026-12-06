// Biometria do ChequeBom.
// Usa WebAuthn / Passkey do próprio aparelho: digital no Android,
// Face ID no iPhone, digital ou rosto no computador com sensor.
// A digital/rosto nunca sai do aparelho e nunca é salva no app.
// O app só guarda o ID da credencial criada no aparelho.
// Precisa de HTTPS (o Bolt já usa) e de biometria ativada no aparelho.

import type { User } from './types';

const KEY = 'chequebom_biometric_v1';

export interface StoredBiometric {
  userId: string;
  email: string;
  name: string;
  credentialId: string;
  createdAt: string;
}

export function isWebAuthnSupported() {
  return typeof window !== 'undefined' && 'PublicKeyCredential' in window && !!navigator.credentials;
}

export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isWebAuthnSupported()) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function loadStoredBiometric(): StoredBiometric | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StoredBiometric) : null;
  } catch {
    return null;
  }
}

export function saveStoredBiometric(data: StoredBiometric) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function clearStoredBiometric() {
  localStorage.removeItem(KEY);
}

export function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBuffer(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomChallenge(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(32));
}

function userIdBytes(user: User): Uint8Array {
  const bytes = new Uint8Array(32);
  const text = new TextEncoder().encode(user.id);
  bytes.set(text.slice(0, 32));
  return bytes;
}

export async function registerBiometric(user: User): Promise<StoredBiometric> {
  if (!isWebAuthnSupported()) throw new Error('Este navegador não suporta biometria.');
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomChallenge(),
      rp: { name: 'ChequeBom' },
      user: { id: userIdBytes(user), name: user.email, displayName: user.name },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      attestation: 'none',
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error('Não foi possível criar a biometria. Tente de novo.');
  const stored: StoredBiometric = {
    userId: user.id,
    email: user.email,
    name: user.name,
    credentialId: bufferToBase64Url(credential.rawId),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  saveStoredBiometric(stored);
  return stored;
}

export async function authenticateBiometric(stored: StoredBiometric): Promise<boolean> {
  if (!isWebAuthnSupported()) throw new Error('Este navegador não suporta biometria.');
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: randomChallenge(),
      allowCredentials: [{ id: base64UrlToBuffer(stored.credentialId), type: 'public-key' }],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;
  return !!credential;
}

export function biometricErrorMessage(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError') return 'Biometria cancelada ou tempo esgotado. Tente de novo ou entre com e-mail e senha.';
    if (err.name === 'NotSupportedError') return 'Este aparelho ou navegador não suporta biometria.';
    if (err.name === 'SecurityError') return 'A biometria só funciona em conexão segura (HTTPS). Abra o app no endereço seguro do Bolt.';
    if (err.name === 'InvalidStateError') return 'Já existe uma biometria para este usuário neste aparelho. Use “Entrar com biometria”.';
  }
  if (err instanceof Error) return err.message;
  return 'Não foi possível usar a biometria agora. Entre com e-mail e senha.';
}
