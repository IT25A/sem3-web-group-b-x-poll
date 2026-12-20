/**
 * Splits the value of `ADMIN_GROUP` into group names. It can hold one group or a list
 * separated by commas, e.g. `app:x-poll:admin, staff`. Spaces around names and empty entries
 * are ignored.
 */
export function parseAdminGroups(value: string | undefined): string[] {
	return (value ?? '')
		.split(',')
		.map((group) => group.trim())
		.filter((group) => group !== '');
}

/** Whether the user's groups contain at least one of the admin groups. */
export function isInAnyGroup(
	userGroups: string[] | null | undefined,
	adminGroups: string[]
): boolean {
	return !!userGroups && adminGroups.some((group) => userGroups.includes(group));
}
