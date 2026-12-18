// Scans src/routes (and helpers in src/lib) for links between pages and writes
// an interactive graph to scripts/sitemap/sitemap.html.
//
//   npm run sitemap              generate once
//   npm run sitemap -- --watch   regenerate whenever src/ changes
//
// Detected link types:
//   a         <a href="...">
//   form      <form action="..."> / formaction="..." (no action = posts to itself)
//   goto      goto('...')
//   redirect  redirect(303, '...')
//   fetch     fetch('...') / new EventSource('...')
//
// Links inside +layout files are expanded onto every page the layout wraps
// ("inherited"); links inside src/lib files are attributed to the route files
// that import and call them ("via").

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const SRC = path.join(ROOT, 'src');
const ROUTES = path.join(SRC, 'routes');
const LIB = path.join(SRC, 'lib');
const TEMPLATE = path.join(HERE, 'template.html');
const OUTPUT = path.join(HERE, 'sitemap.html');

const CODE_EXT = /\.(svelte|ts|js)$/;
const HOLE = '\u0000'; // stands in for an interpolated `${...}` / `{...}` part of a URL

// ---------------------------------------------------------------- helpers

function walk(dir) {
	if (!fs.existsSync(dir)) return [];
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) return walk(full);
		return CODE_EXT.test(entry.name) && !entry.name.endsWith('.d.ts') ? [full] : [];
	});
}

const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');

function lineCol(text, index) {
	const before = text.slice(0, index);
	const line = before.split('\n').length;
	const col = index - before.lastIndexOf('\n');
	return { line, col };
}

function snippetAt(text, line) {
	return (text.split('\n')[line - 1] ?? '').trim().slice(0, 160);
}

/** Route id of a directory below src/routes, e.g. "/(protected)/oidc-example". */
function routeIdOf(dir) {
	const r = path.relative(ROUTES, dir).split(path.sep).join('/');
	return r ? `/${r}` : '/';
}

/** URL path of a route id: route groups like "(protected)" are not part of the URL. */
function urlOf(routeId) {
	const segs = routeId.split('/').filter((s) => s && !/^\(.+\)$/.test(s));
	return '/' + segs.join('/');
}

function groupsOf(routeId) {
	return routeId.split('/').filter((s) => /^\(.+\)$/.test(s));
}

/** Matches a concrete path against a route's URL pattern; returns a specificity score or -1. */
function matchScore(pattern, target) {
	const p = pattern.split('/').filter(Boolean);
	const t = target.split('/').filter(Boolean);
	let score = 0;
	let i = 0;
	for (let j = 0; j < p.length; j++) {
		const seg = p[j];
		if (/^\[\.\.\..+\]$/.test(seg)) return score; // [...rest] swallows the remainder
		if (/^\[\[.+\]\]$/.test(seg)) {
			// [[optional]]: take it if the remaining lengths line up
			if (t.length - i > p.length - j - 1) i++;
			continue;
		}
		if (i >= t.length) return -1;
		if (/^\[.+\]$/.test(seg)) {
			i++;
			score += 1;
			continue;
		}
		if (t[i] === seg) score += 3;
		else if (t[i].includes(HOLE)) score += 1;
		else return -1;
		i++;
	}
	return i === t.length ? score : -1;
}

// ------------------------------------------------------------ extraction

// The parsed forms below are { value } (a URL, HOLE marking interpolated parts),
// { self: true } (links to the current page) or { dynamic: true } (URL computed at runtime).

/** A JS expression used as URL: string literal, template literal, or anything else. */
function parseJsUrl(expr) {
	const s = expr.trim();
	const lit = s.match(/^(['"`])([\s\S]*)\1$/);
	if (lit) return { value: lit[1] === '`' ? lit[2].replace(/\$\{[^}]*\}/g, HOLE) : lit[2] };
	if (/^\$?page\.url\.pathname$/.test(s)) return { self: true };
	return { dynamic: true };
}

/** A Svelte attribute value: "static {interpolated}" or {expression}. */
function parseAttrUrl(quotedValue, bracedExpr) {
	if (bracedExpr != null) return parseJsUrl(bracedExpr.slice(1, -1));
	return { value: quotedValue.replace(/\{[^}]*\}/g, HOLE) };
}

// Attribute value: "…" | '…' | {expr} (one level of nested braces, enough for `${x}` in template literals)
const ATTR_VALUE = String.raw`(?:"([^"]*)"|'([^']*)'|(\{(?:[^{}]|\{[^{}]*\})*\}))`;
// First call argument: a complete string/template literal, or an expression up to `,` or `)`
const JS_ARG = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\`(?:[^\`\\]|\\.)*\`|[^,)]+)`;
// Inside a tag, `=>` of an inline arrow function must not end the tag.
const IN_TAG = String.raw`(?:=>|[^>])*`;

const PATTERNS = [
	{
		type: 'a',
		svelteOnly: true,
		re: new RegExp(String.raw`<a\b${IN_TAG}?\shref\s*=\s*${ATTR_VALUE}`, 'g'),
		parse: (m) => ({ raw: m[1] ?? m[2] ?? m[3], ...parseAttrUrl(m[1] ?? m[2], m[3]) })
	},
	{
		type: 'form',
		svelteOnly: true,
		re: new RegExp(String.raw`<form\b${IN_TAG}>`, 'g'),
		parse: (m) => {
			const a = m[0].match(new RegExp(String.raw`\saction\s*=\s*${ATTR_VALUE}`));
			// No action attribute: the form posts to its own page.
			return a ? { raw: a[1] ?? a[2] ?? a[3], ...parseAttrUrl(a[1] ?? a[2], a[3]) } : { raw: '(no action)', self: true };
		}
	},
	{
		type: 'form',
		svelteOnly: true,
		re: new RegExp(String.raw`\sformaction\s*=\s*${ATTR_VALUE}`, 'g'),
		parse: (m) => ({ raw: m[1] ?? m[2] ?? m[3], ...parseAttrUrl(m[1] ?? m[2], m[3]) })
	},
	{ type: 'goto', re: new RegExp(String.raw`\bgoto\(\s*${JS_ARG}`, 'g') },
	{ type: 'redirect', re: new RegExp(String.raw`\bredirect\(\s*\d+\s*,\s*${JS_ARG}`, 'g') },
	{ type: 'fetch', re: new RegExp(String.raw`\bfetch\(\s*${JS_ARG}`, 'g') },
	{ type: 'fetch', re: new RegExp(String.raw`\bnew\s+EventSource\(\s*${JS_ARG}`, 'g') }
];

/** All links written in one file. Comments are blanked first so commented-out links don't count. */
function extractLinks(file) {
	const text = fs.readFileSync(file, 'utf8');
	const isSvelte = file.endsWith('.svelte');
	const blank = (c) => c.replace(/[^\n]/g, ' '); // keeps offsets, so line numbers stay right
	const scan = text
		.replace(/<!--[\s\S]*?-->/g, blank)
		.replace(/\/\*[\s\S]*?\*\//g, blank)
		.replace(/(^|[^:'"`\\])(\/\/[^\n]*)/gm, (_, pre, c) => pre + blank(c));
	const links = [];
	for (const p of PATTERNS) {
		if (p.svelteOnly && !isSvelte) continue;
		for (const m of scan.matchAll(p.re)) {
			const parsed = p.parse ? p.parse(m) : { raw: m[1].trim(), ...parseJsUrl(m[1]) };
			// fetch() with a computed URL is usually an external API call: not interesting here.
			if (p.type === 'fetch' && parsed.dynamic) continue;
			const { line, col } = lineCol(text, m.index + (m[0].length - m[0].trimStart().length));
			links.push({ type: p.type, ...parsed, line, col, snippet: snippetAt(text, line) });
		}
	}
	return links.sort((a, b) => a.line - b.line || a.col - b.col);
}

/** Resolves a lib import specifier (#lib/..., $lib/..., ./...) to an absolute file path, if it exists. */
function resolveImport(spec, fromFile) {
	let base;
	if (spec.startsWith('#lib/') || spec.startsWith('$lib/')) base = path.join(LIB, spec.slice(5));
	else if (spec === '#lib' || spec === '$lib') base = path.join(LIB, 'index');
	else if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec);
	else return null;
	const candidates = [base, `${base}.ts`, `${base}.js`, `${base}.svelte`, path.join(base, 'index.ts'), path.join(base, 'index.js')];
	return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

/** Imports of lib files that themselves contain links, with the first call/usage site in this file. */
function helperUses(file, libLinks) {
	const text = fs.readFileSync(file, 'utf8');
	const uses = [];
	for (const m of text.matchAll(/import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g)) {
		const target = resolveImport(m[2], file);
		if (!target || !libLinks.has(target)) continue;
		const names = m[1].replace(/[{}]/g, ' ').split(/[\s,]+/).filter((n) => /^[A-Za-z_$][\w$]*$/.test(n) && n !== 'type' && n !== 'as');
		const importEnd = m.index + m[0].length;
		let at = m.index;
		for (const name of names) {
			const re = new RegExp(`(?<![\\w$.])${name.replace(/\$/g, '\\$')}\\s*[(<]|<${name}\\b`, 'g');
			re.lastIndex = importEnd;
			const use = re.exec(text);
			if (use) {
				at = use.index;
				break;
			}
		}
		const { line, col } = lineCol(text, at);
		uses.push({ libFile: target, line, col, snippet: snippetAt(text, line) });
	}
	return uses;
}

// ------------------------------------------------------------------ build

function build() {
	const routeFiles = walk(ROUTES);
	const libFiles = walk(LIB);

	// Lib files containing links, so imports of them can be followed one level.
	const libLinks = new Map();
	for (const f of libFiles) {
		const links = extractLinks(f);
		if (links.length) libLinks.set(f, links);
	}

	/** All links of a route file: its own plus those of lib helpers it uses. */
	function linksOf(file) {
		const own = extractLinks(file).map((l) => ({ ...l, file: rel(file) }));
		const via = helperUses(file, libLinks).flatMap((use) =>
			libLinks.get(use.libFile).map((l) => ({
				...l,
				file: rel(file),
				line: use.line,
				col: use.col,
				snippet: use.snippet,
				via: { file: rel(use.libFile), line: l.line, col: l.col, snippet: l.snippet }
			}))
		);
		return [...own, ...via];
	}

	// ---- nodes
	const nodes = new Map();
	const layouts = [];
	const sources = []; // { nodeId, links }

	for (const file of routeFiles) {
		const name = path.basename(file);
		const routeId = routeIdOf(path.dirname(file));
		let kind;
		if (/^\+page(\.server)?\.(svelte|ts|js)$/.test(name)) kind = 'page';
		else if (/^\+server\.(ts|js)$/.test(name)) kind = 'endpoint';
		else if (/^\+layout(\.server)?\.(svelte|ts|js)$/.test(name)) {
			const links = linksOf(file);
			if (links.length) layouts.push({ file: rel(file), routeId, links });
			continue;
		} else continue;

		const id = `${kind}:${routeId}`;
		if (!nodes.has(id)) {
			nodes.set(id, { id, kind, routeId, url: urlOf(routeId), groups: groupsOf(routeId), files: [] });
		}
		nodes.get(id).files.push(rel(file));
		sources.push({ nodeId: id, links: linksOf(file) });
	}
	for (const n of nodes.values()) n.files.sort((a, b) => (a.endsWith('.svelte') ? -1 : 1) - (b.endsWith('.svelte') ? -1 : 1));

	const pages = [...nodes.values()].filter((n) => n.kind === 'page');
	const endpoints = [...nodes.values()].filter((n) => n.kind === 'endpoint');

	function resolveTarget(link, fromNode) {
		if (link.self) return fromNode.id;
		if (link.dynamic) {
			const id = 'dynamic:';
			if (!nodes.has(id)) nodes.set(id, { id, kind: 'dynamic', url: '(computed URL)', routeId: null, groups: [], files: [] });
			return id;
		}
		const v = link.value;
		if (/^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith('//')) return null; // external URL, mailto: …
		if (v === '' || v.startsWith('?') || v.startsWith('#')) return fromNode.id;
		// Resolve relative URLs the way the browser would, from the page's own URL.
		const url = new URL(v.replaceAll(HOLE, '__HOLE__'), `http://x${fromNode.url}`);
		const target = decodeURIComponent(url.pathname).replaceAll('__HOLE__', HOLE);
		const candidates = link.type === 'fetch' ? [...endpoints, ...pages] : [...pages, ...endpoints];
		let best = null;
		let bestScore = -1;
		for (const n of candidates) {
			const s = matchScore(n.url, target);
			if (s > bestScore) [best, bestScore] = [n, s];
		}
		if (best) return best.id;
		const shown = target.replaceAll(HOLE, '…');
		const id = `missing:${shown}`;
		if (!nodes.has(id)) nodes.set(id, { id, kind: 'missing', url: shown, routeId: null, groups: [], files: [] });
		return id;
	}

	function makeEdge(link, fromNode, extra = {}) {
		const to = resolveTarget(link, fromNode);
		if (!to) return null;
		return {
			from: fromNode.id,
			to,
			type: link.type,
			raw: link.raw,
			file: link.file,
			line: link.line,
			col: link.col,
			snippet: link.snippet,
			...(link.via && { via: link.via }),
			...extra
		};
	}

	const edges = [];
	for (const { nodeId, links } of sources) {
		const from = nodes.get(nodeId);
		for (const l of links) {
			const e = makeEdge(l, from);
			if (e) edges.push(e);
		}
	}

	// Layout links apply to every page below the layout's directory.
	for (const layout of layouts) {
		const prefix = layout.routeId === '/' ? '/' : layout.routeId + '/';
		const scoped = pages.filter((p) => p.routeId === layout.routeId || p.routeId.startsWith(prefix));
		for (const page of scoped) {
			for (const l of layout.links) {
				const e = makeEdge(l, page, { layout: layout.file });
				if (e) edges.push(e);
			}
		}
	}

	edges.forEach((e, i) => (e.id = `e${i}`));

	return {
		generatedAt: new Date().toISOString(),
		root: ROOT.split(path.sep).join('/'),
		nodes: [...nodes.values()],
		edges,
		layouts: layouts.map((l) => ({ file: l.file, routeId: l.routeId, url: urlOf(l.routeId) }))
	};
}

/**
 * Scans the project and returns the complete viewer page. Also used by the /sitemap dev route.
 * @param {{ live?: boolean }} [options] live: served by the dev server, so a reload rescans
 */
export function renderSitemap({ live = false } = {}) {
	const data = { ...build(), live };
	const json = JSON.stringify(data).replace(/</g, '\\u003c');
	const template = fs.readFileSync(TEMPLATE, 'utf8');
	return { data, html: template.split('/*__SITEMAP_DATA__*/null').join(json) };
}

function write() {
	const { data, html } = renderSitemap();
	fs.writeFileSync(OUTPUT, html);
	const counts = Object.entries(
		data.edges.reduce((acc, e) => ((acc[e.type] = (acc[e.type] ?? 0) + 1), acc), {})
	)
		.map(([t, n]) => `${n} ${t}`)
		.join(', ');
	console.log(`[sitemap] ${data.nodes.length} nodes, ${data.edges.length} links (${counts})`);
	console.log(`[sitemap] wrote ${rel(OUTPUT)}`);
}

// Only write files when run as a script (`npm run sitemap`), not when imported by the route.
const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) write();

if (isCli && process.argv.includes('--watch')) {
	let timer;
	const rerun = () => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			try {
				write();
			} catch (err) {
				console.error('[sitemap]', err);
			}
		}, 150);
	};
	fs.watch(SRC, { recursive: true }, rerun);
	fs.watch(TEMPLATE, rerun);
	console.log('[sitemap] watching src/ for changes… (Ctrl+C to stop)');
}
