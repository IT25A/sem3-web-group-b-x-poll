import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { ADMIN_GROUP } from '$app/env/private';

/** Whether the user is in the admin group of the identity provider (ADMIN_GROUP). */
export function isAdmin(user: App.Locals['user']): boolean {
	return !!ADMIN_GROUP && !!user?.groups?.includes(ADMIN_GROUP);
}

/** Lets only admins through: logged-out users go to the login, everyone else gets a 403. */
export function requireAdmin(event: RequestEvent) {
	const user = requireLogin(event);
	if (!event.locals.isAdmin) error(403, 'Only admins can open this page');
	return user;
}

/** Sends logged-out users to the login page and back afterwards; returns the logged-in user. */
export function requireLogin(event: RequestEvent) {
	if (!event.locals.user) {
		const target = event.url.pathname + event.url.search;
		redirect(303, `/login?redirect_to=${encodeURIComponent(target)}`);
	}
	return event.locals.user;
}

/**
 * Like `requireLogin`, but also returns the id of the user in the database (`id`), which the
 * queries need, e.g. `createPoll(user.id, ...)`.
 */
export function requireUser(event: RequestEvent) {
	const user = requireLogin(event);
	if (event.locals.userId == null) error(500, 'The user could not be loaded from the database');
	return { ...user, id: event.locals.userId };
}
