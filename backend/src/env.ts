/**
 * Tipos de enlaces (bindings) de Cloudflare, definidos en wrangler.toml.
 * Los secretos (JWT_SECRET, CORS_ORIGINS) se inyectan con `wrangler secret`.
 */
export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  SESSIONS: KVNamespace;
  ROOM: DurableObjectNamespace;
  JWT_SECRET: string;
  CORS_ORIGINS: string;
}

/** Tipado completo para Hono v4: Bindings + Variables. */
export type AppEnv = {
  Bindings: Env;
  Variables: { user: any };
};