import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.chequebom.app',
  appName: 'ChequeBom',
  webDir: 'dist',
  // O app usa o Supabase na nuvem, então não precisa de servidor local.
  // A biometria (Face ID / digital) continua usando o recurso do aparelho.
};

export default config;
