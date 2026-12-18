// Types for the part of generate.js that the /sitemap route imports.
// (Without this file, svelte-check would type-check the plain-JS script in strict mode.)

export function renderSitemap(options?: { live?: boolean }): {
	data: {
		generatedAt: string;
		root: string;
		live: boolean;
		nodes: unknown[];
		edges: unknown[];
		layouts: unknown[];
	};
	html: string;
};
