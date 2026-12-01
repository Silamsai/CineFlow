/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the CineFlow API, e.g. https://cineflow-api.<you>.workers.dev/api */
  readonly VITE_API_URL?: string;
  /** Google OAuth Web Client ID */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
