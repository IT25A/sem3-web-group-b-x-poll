<script lang="ts">
	/** The /poll prototype (hard-coded sample questions) in the shared live shell. */
	import { page } from '$app/state';
	import LiveShell from '#lib/components/LiveShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const VIEW_NAMES: Record<string, string> = {
		'/poll/vote': 'Vote',
		'/poll/present': 'Presentation',
		'/poll/moderate': 'Moderator'
	};

	const viewName = $derived(VIEW_NAMES[page.route.id ?? ''] ?? null);
</script>

<svelte:head>
	<title>{viewName ?? 'Overview'} - Prototype - x-poll</title>
</svelte:head>

<LiveShell view={viewName} homeHref="/poll">
	{@render children()}
</LiveShell>
