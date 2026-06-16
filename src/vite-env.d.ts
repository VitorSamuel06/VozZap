/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_VERSION: string;
  readonly VITE_MAX_AUDIO_SIZE: string;
  readonly VITE_MAX_AUDIO_DURATION: string;
  readonly VITE_SUPPORTED_AUDIO_FORMATS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
