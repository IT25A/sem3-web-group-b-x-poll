import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

// Dev-only page. Vite replaces import.meta.env.DEV with `false` in production builds, so the
// import is removed and the component is not part of the build; the route then answers 404.
export const load: PageLoad = async () => {
	if (import.meta.env.DEV) {
		const { default: Colors } = await import('#lib/dev/Colors.svelte');
		return { Colors };
	}
	error(404, 'Not found');
};
