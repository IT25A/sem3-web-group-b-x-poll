import { requireAdmin } from '#lib/server/auth/guard.ts';
import type { LayoutServerLoad } from './$types';

/**
 * All admin pages: only for members of the ADMIN_GROUP OIDC group. The lists themselves are
 * loaded in the browser from `/api/admin/...`; the own id is needed to block self-deletion.
 */
export const load: LayoutServerLoad = (event) => {
	requireAdmin(event);
	return { adminId: event.locals.userId };
};
