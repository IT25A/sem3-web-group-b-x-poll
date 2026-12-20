<script lang="ts">
	/** Frame of the admin pages: live shell, tabs and the shared look of search, table, messages and pages. */
	import { page } from '$app/state';
	import LiveShell from '#lib/components/LiveShell.svelte';
	import LogoutButton from '#lib/components/LogoutButton.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const TABS = [
		{ href: '/admin/users', label: 'Users' },
		{ href: '/admin/polls', label: 'Polls' }
	];
</script>

<LiveShell view="Admin" homeHref="/">
	{#snippet meta()}
		<a class="bar-link" href="/dashboard">Dashboard</a>
		<span class="user">{data.user.name}</span>
		<LogoutButton class="admin-logout" />
	{/snippet}

	<div class="admin">
		<nav class="tabs" aria-label="Admin pages">
			{#each TABS as tab (tab.href)}
				<a href={tab.href} aria-current={page.url.pathname === tab.href ? 'page' : undefined}>
					{tab.label}
				</a>
			{/each}
		</nav>
		{@render children()}
	</div>
</LiveShell>

<style>
	.bar-link {
		color: var(--color-foreground-primary);
		font-weight: 600;
		text-decoration: none;
	}

	.bar-link:hover {
		color: var(--color-foreground-accent);
	}

	.user {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	:global(.admin-logout) {
		flex: none;
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		background: none;
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	:global(.admin-logout:hover) {
		background: var(--color-state-secondary-hover);
	}

	@media (max-width: 40rem) {
		.user {
			display: none;
		}
	}

	.admin {
		box-sizing: border-box;
		width: 100%;
		max-width: 72rem;
		margin: 0 auto;
		padding: var(--space-5) var(--space-5) var(--space-8);
	}

	.tabs {
		display: flex;
		gap: var(--space-1);
		margin-bottom: var(--space-6);
		border-bottom: 1px solid var(--color-stroke-subtle);
	}

	.tabs a {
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

	/* ---------- shared by the list pages ---------- */
	.admin :global(.list-head) {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-5);
	}

	.admin :global(h1) {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: 0;
		font-size: clamp(1.75rem, 4vw, 2.25rem);
		line-height: 1.15;
	}

	.admin :global(.count) {
		padding: var(--space-1) var(--space-3);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-secondary);
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}

	.admin :global(.filters) {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.admin :global(.filters input),
	.admin :global(.filters select) {
		min-width: 0;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		border-radius: 0;
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font: inherit;
	}

	.admin :global(.filters input) {
		width: 16rem;
	}

	.admin :global(.filters button) {
		padding: var(--space-2) var(--space-4);
		border: none;
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.admin :global(.filters button:hover) {
		background: var(--color-state-accent-hover);
	}

	.admin :global(.table-wrap) {
		overflow-x: auto;
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.admin :global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
	}

	.admin :global(th),
	.admin :global(td) {
		padding: var(--space-3) var(--space-4);
		text-align: left;
		vertical-align: top;
		white-space: nowrap;
	}

	.admin :global(thead th) {
		border-bottom: 2px solid var(--color-stroke-default);
		color: var(--color-foreground-secondary);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.admin :global(tbody tr + tr) {
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.admin :global(tbody tr:hover) {
		background: var(--color-background-secondary);
	}

	.admin :global(td.num),
	.admin :global(th.num) {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.admin :global(td.wide) {
		min-width: 14rem;
		white-space: normal;
	}

	.admin :global(.sub) {
		display: block;
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	.admin :global(.tag) {
		display: inline-block;
		padding: 0 var(--space-2);
		border: 1px solid var(--color-stroke-default);
		font-size: 0.8125rem;
	}

	.admin :global(.tag.accent) {
		border-color: var(--color-stroke-accent);
		color: var(--color-foreground-accent);
	}

	.admin :global(td.actions) {
		width: 1%;
		text-align: right;
		vertical-align: middle;
	}

	.admin :global(button.danger) {
		padding: var(--space-1) var(--space-3);
		border: 1px solid currentColor;
		background: transparent;
		color: var(--color-foreground-attention);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
	}

	.admin :global(button.danger:hover:not(:disabled)) {
		background: var(--color-background-attention-subtle);
	}

	.admin :global(button.danger:disabled) {
		cursor: default;
		opacity: 0.5;
	}

	.admin :global(.message) {
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-left: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
	}

	.admin :global(.message.error) {
		border-left-color: var(--color-foreground-attention);
		background: var(--color-background-attention-subtle);
		color: var(--color-foreground-attention);
	}

	.admin :global(.table-wrap[aria-busy='true']) {
		opacity: 0.6;
		transition: opacity 0.15s;
	}

	.admin :global(.sr-only) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.admin :global(.empty) {
		padding: var(--space-8) var(--space-5);
		color: var(--color-foreground-secondary);
		text-align: center;
	}
</style>
