<script lang="ts">
	/** Presentation, moderator and results view of a session in the shared live shell. */
	import { page } from '$app/state';
	import LiveShell from '#lib/components/LiveShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const VIEW_NAMES: Record<string, string> = {
		'/(protected)/sessions/[id]/present': 'Presentation',
		'/(protected)/sessions/[id]/moderate': 'Moderator',
		'/(protected)/sessions/[id]/results': 'Results'
	};

	const viewName = $derived(VIEW_NAMES[page.route.id ?? ''] ?? null);
	// the pages load these; the results page has them inside `session`
	const pollTitle = $derived<string | undefined>(
		page.data.pollTitle ?? page.data.session?.poll_title
	);
	const code = $derived<string | undefined>(page.data.code);
</script>

<svelte:head>
	<!-- the pages have no title of their own: e.g. "Moderator - Lecture 5 - x-poll" -->
	<title>{[viewName, pollTitle, 'x-poll'].filter(Boolean).join(' - ')}</title>
</svelte:head>

<LiveShell view={viewName} homeHref="/dashboard">
	{#snippet meta()}
		{#if pollTitle}<span class="title">{pollTitle}</span>{/if}
		{#if code}<span class="code">Code <strong>{code}</strong></span>{/if}
	{/snippet}
	{@render children()}
</LiveShell>

<style>
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.code {
		flex: none;
		padding: var(--space-1) var(--space-3);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-primary);
	}

	.code strong {
		letter-spacing: 0.08em;
		font-variant-numeric: tabular-nums;
	}

	@media (max-width: 40rem) {
		.title {
			display: none;
		}
	}
</style>
