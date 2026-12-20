import { requireAdmin } from '#lib/server/auth/guard.ts';
import type { LayoutServerLoad } from './$types';

/** All admin pages: only for members of the ADMIN_GROUP OIDC group. */
export const load: LayoutServerLoad = (event) => {
	requireAdmin(event);
};
