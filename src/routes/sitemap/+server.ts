import { error } from '@sveltejs/kit';

// Dev-only graph of how the pages link to each other (see scripts/sitemap/README.md).
// Every request rescans src/, so a browser reload always shows the current state.
// Vite replaces import.meta.env.DEV with `false` in production builds, so this branch and the
// generator are removed from the build entirely; the route then answers 404.
export async function GET() {
	if (import.meta.env.DEV) {
		const { renderSitemap } = await import('../../../scripts/sitemap/generate.js');
		const { html } = renderSitemap({ live: true });
		return new Response(html, {
			headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }
		});
	}
	error(404, 'Not found');
}
