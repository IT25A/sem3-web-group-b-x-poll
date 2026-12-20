import { error } from '@sveltejs/kit';
import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { auth } from '#lib/server/auth/index.ts';
import { isAdmin, requireLogin } from '#lib/server/auth/guard.ts';
import { upsertUser } from '#lib/server/db/queries/users.ts';

/**
 * Remembers which users are already in the database. Better Auth runs without a database,
 * so the user row is created/updated here; the memo keeps this to one write per login
 * (or per change of name, e-mail or username) instead of one per request.
 */
const knownUsers = new Map<string, { id: number; fingerprint: string }>();

async function syncUser(user: NonNullable<App.Locals['user']>): Promise<number | null> {
	const fingerprint = JSON.stringify([user.username, user.name, user.email]);
	const known = knownUsers.get(user.sub);
	if (known?.fingerprint === fingerprint) return known.id;

	try {
		const row = await upsertUser({
			sub: user.sub,
			username: user.username,
			name: user.name,
			email: user.email
		});
		knownUsers.set(user.sub, { id: row.id, fingerprint });
		return row.id;
	} catch (error) {
		// a database problem must not break every page, only the pages that need the user id
		console.error('Could not sync user to the database', error);
		return known?.id ?? null;
	}
}

// routes in src/routes/(dev) only exist while developing
const blockDevRoutes: Handle = ({ event, resolve }) => {
	if (!import.meta.env.DEV && event.route.id?.startsWith('/(dev)')) error(404, 'Not found');
	return resolve(event);
};

const sessionHandle: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });
	event.locals.user = session?.user ?? null;
	event.locals.userId = event.locals.user ? await syncUser(event.locals.user) : null;
	event.locals.isAdmin = isAdmin(event.locals.user);
	return resolve(event);
};

const protectHandle: Handle = ({ event, resolve }) => {
	if (event.route.id?.startsWith('/(protected)')) requireLogin(event);
	return resolve(event);
};

const authHandle: Handle = ({ event, resolve }) =>
	svelteKitHandler({ event, resolve, auth, building });

export const handle = sequence(blockDevRoutes, sessionHandle, protectHandle, authHandle);
