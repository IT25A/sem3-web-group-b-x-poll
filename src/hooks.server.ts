import { error } from '@sveltejs/kit';
import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { auth } from '#lib/server/auth/index.ts';
import { isAdmin, requireLogin } from '#lib/server/auth/guard.ts';
import { syncUser } from '#lib/server/auth/user-sync.ts';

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
