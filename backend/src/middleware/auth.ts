/**
 * Middleware Hono: valida JWT en Authorization: Bearer <token>.
 * Inyecta `c.get('user')` con el payload del token.
 */
import { createMiddleware } from 'hono/factory';
import { verifyJwt } from '../auth';
import type { AppEnv } from '../env';

export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const auth = c.req.header('authorization');
  if (!auth || !auth.startsWith('Bearer ')) {
    return c.json({ error: 'no_autenticado' }, 401);
  }
  const token = auth.slice(7);
  const payload = await verifyJwt(token);
  if (!payload) return c.json({ error: 'token_invalido_o_expirado' }, 401);
  c.set('user', payload);
  await next();
});