import type { Deps, Actor } from '../shared';
import { tenantOf } from '../shared';
import { loadProfile } from './replyEngine';

/** GET /ai/profile */
export function getAIProfile(d: Deps, actor: Actor) {
  return loadProfile(d, tenantOf(actor));
}
