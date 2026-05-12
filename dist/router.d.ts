/**
 * Express router for balance-check.
 *
 * Mounts the reconciliation endpoints. Each handler reads the per-request
 * company from `req.operaCompany` (set by SAM's `resolveCompany`
 * middleware) and resolves the matching Knex pool from the AppContext.
 *
 * NB: per CLAUDE.md, all endpoints here are read-only against Opera SQL.
 * No table writes, no schema changes.
 */
import { Router } from 'express';
import type { AppContext } from './app-context.js';
export declare function createRouter(ctx: AppContext): Router;
//# sourceMappingURL=router.d.ts.map