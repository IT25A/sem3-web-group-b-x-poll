<script lang="ts">
	/**
	 * Frame of the pages for logged-in users (dashboard, editor, sessions, archive, admin):
	 * the live shell with theme switch, name and log-out, plus tabs between the areas.
	 * Name and admin flag come from the `(protected)` layout.
	 */
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import LiveShell from './LiveShell.svelte';
	import LogoutButton from './LogoutButton.svelte';
	import ThemeToggle from './ThemeToggle.svelte';

	let {
		view = null,
		width = 'wide',
		children
	}: {
		/** Name of the view in the bar, e.g. "Editor" */
		view?: string | null;
		/** `narrow` for forms, `wide` for lists and tables */
		width?: 'narrow' | 'medium' | 'wide';
		children: Snippet;
	} = $props();

	const userName = $derived<string | undefined>(page.data.user?.name);
	const isAdmin = $derived<boolean>(page.data.isAdmin === true);

	const tabs = $derived([
		{ href: '/dashboard', label: 'Polls', match: ['/dashboard', '/polls/new', '/polls/'] },
		{ href: '/sessions', label: 'Sessions', match: ['/sessions'] },
		{ href: '/polls/archive', label: 'Archive', match: ['/polls/archive'] },
		...(isAdmin ? [{ href: '/admin/users', label: 'Admin', match: ['/admin'] }] : [])
	]);

	/** The tab of the current page: the one with the longest matching prefix. */
	const current = $derived.by(() => {
		const path = page.url.pathname;
		let best: string | null = null;
		let bestLength = -1;
		for (const tab of tabs) {
			for (const prefix of tab.match) {
				if (path.startsWith(prefix) && prefix.length > bestLength) {
					best = tab.href;
					bestLength = prefix.length;
				}
			}
		}
		return best;
	});
</script>

<LiveShell {view} homeHref="/">
	{#snippet meta()}
		<ThemeToggle />
		{#if userName}<span class="user">{userName}</span>{/if}
		<LogoutButton class="app-logout" />
	{/snippet}

	<nav class="tabs" aria-label="Areas">
		<div class="tabs-inner">
			{#each tabs as tab (tab.href)}
				<a href={tab.href} aria-current={current === tab.href ? 'page' : undefined}>{tab.label}</a>
			{/each}
		</div>
	</nav>

	<main class="content {width}">
		{@render children()}
	</main>
</LiveShell>

<style>
	.user {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	:global(.app-logout) {
		flex: none;
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		background: none;
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	:global(.app-logout:hover) {
		background: var(--color-state-secondary-hover);
	}

	@media (max-width: 40rem) {
		.user {
			display: none;
		}
	}

	.tabs {
		border-bottom: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
	}

	.tabs-inner {
		box-sizing: border-box;
		display: flex;
		gap: var(--space-1);
		/* lines up with the logo in the bar above */
		padding: 0 calc(var(--space-5) - var(--space-4));
		overflow-x: auto;
	}

	@media (max-width: 30rem) {
		.tabs-inner {
			padding: 0;
		}

		.content {
			padding-inline: var(--space-4);
		}
	}

	.tabs a {
		flex: none;
		margin-bottom: -1px;
		padding: var(--space-3) var(--space-4);
		border-bottom: 3px solid transparent;
		color: var(--color-foreground-secondary);
		font-weight: 600;
		text-decoration: none;
	}

	.tabs a:hover {
		color: var(--color-foreground-primary);
	}

	.tabs a[aria-current='page'] {
		border-bottom-color: var(--color-stroke-accent);
		color: var(--color-foreground-primary);
	}

	.content {
		box-sizing: border-box;
		width: 100%;
		margin: 0 auto;
		padding: var(--space-6) var(--space-5) var(--space-8);
	}

	.content.narrow {
		max-width: 36rem;
	}

	.content.medium {
		max-width: 52rem;
	}

	.content.wide {
		max-width: 72rem;
	}

	/* ---------- shared look of the app pages (buttons, fields, cards, messages) ---------- */
	.content :global(.button) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		border: 1px solid var(--color-stroke-default);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color 0.15s;
	}

	.content :global(.button:hover:not(:disabled)) {
		background: var(--color-state-secondary-hover);
	}

	.content :global(.button.primary) {
		border-color: transparent;
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.content :global(.button.primary:hover:not(:disabled)) {
		background: var(--color-state-accent-hover);
	}

	.content :global(.button.danger) {
		border-color: currentColor;
		background: transparent;
		color: var(--color-foreground-attention);
	}

	.content :global(.button.danger:hover:not(:disabled)) {
		background: var(--color-background-attention-subtle);
	}

	.content :global(.button.small) {
		padding: var(--space-1) var(--space-3);
		font-size: 0.875rem;
	}

	.content :global(.button:disabled) {
		cursor: not-allowed;
		opacity: 0.5;
	}

	.content :global(.eyebrow) {
		margin: 0 0 var(--space-2);
		color: var(--color-foreground-accent);
		font-size: 0.875rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.content :global(h1) {
		margin: 0;
		font-size: clamp(1.75rem, 4vw, 2.25rem);
		line-height: 1.15;
	}

	.content :global(.page-head) {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-5);
	}

	.content :global(.lead) {
		margin: var(--space-2) 0 0;
		color: var(--color-foreground-secondary);
	}

	.content :global(.card) {
		padding: var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.content :global(.field) {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-weight: 600;
		font-size: 0.9375rem;
	}

	.content :global(.field .optional) {
		color: var(--color-foreground-secondary);
		font-weight: 400;
	}

	.content :global(:is(input:not([type='checkbox'], [type='radio']), select, textarea)) {
		box-sizing: border-box;
		min-width: 0;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		border-radius: 0;
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 400;
	}

	.content :global(:is(input, select, textarea):focus-visible) {
		outline: 2px solid var(--color-stroke-accent);
		outline-offset: -1px;
	}

	.content :global(:is(input, select, textarea):disabled) {
		background: var(--color-background-secondary);
		color: var(--color-foreground-secondary);
	}

	.content :global(textarea) {
		resize: vertical;
	}

	.content :global(input[type='checkbox']) {
		width: 1.125rem;
		height: 1.125rem;
		margin: 0;
		accent-color: var(--color-background-accent);
	}

	.content :global(.message) {
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-left: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
	}

	.content :global(.message.error) {
		border-left-color: var(--color-foreground-attention);
		background: var(--color-background-attention-subtle);
		color: var(--color-foreground-attention);
	}

	.content :global(.empty) {
		padding: var(--space-8) var(--space-5);
		color: var(--color-foreground-secondary);
		text-align: center;
	}

	.content :global(.sr-only) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
