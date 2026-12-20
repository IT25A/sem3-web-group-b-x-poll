import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { ADMIN_GROUP } from '$app/env/private';
import { isInAnyGroup, parseAdminGroups } from './admin-groups.ts';

const adminGroups = parseAdminGroups(ADMIN_GROUP);

/** Whether the user is in one of the admin groups of the identity provider (ADMIN_GROUP). */
export function isAdmin(user: App.Locals['user']): boolean {
	return isInAnyGroup(user?.groups, adminGroups);
}

/** Lets only admins through: logged-out users go to the login, everyone else gets a 403. */
export function requireAdmin(event: RequestEvent) {
	const user = requireLogin(event);
	if (!event.locals.isAdmin) error(403, 'Only admins can open this page');
	return user;
}

/** Returns the signed-in user or redirects to the login page. */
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
