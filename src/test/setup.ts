/**
 * Loaded before the tests (`node --import ./src/test/setup.ts --test ...`).
 *
 * - `$app/env/private` only exists inside SvelteKit/Vite. Here it is replaced by test values.
 * - The database pool is replaced by `fakeDb` (see `fake-db.ts`), so no PostgreSQL is needed.
 */
import { registerHooks } from 'node:module';
import { fakeDb } from './fake-db.ts';

const ENV_URL = new URL('./env.ts', import.meta.url).href;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === '$app/env/private') return { url: ENV_URL, shortCircuit: true };
		return nextResolve(specifier, context);
	}
});

// `src/lib/server/db/index.ts` reuses `globalThis.pool` if there is one (for hot reloads)
(globalThis as unknown as { pool: unknown }).pool = fakeDb;
