<script lang="ts">
	/** The participant view of a session in the shared live shell. */
	import { page } from '$app/state';
	import LiveShell from '#lib/components/LiveShell.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const pollTitle = $derived<string | undefined>(page.data.pollTitle);
</script>

<svelte:head>
	<title>{pollTitle ? `${pollTitle} - Vote - x-poll` : 'Vote - x-poll'}</title>
</svelte:head>

<!-- no home link: participants have no account and nothing else to go to -->
<LiveShell>
	{#snippet meta()}
		{#if pollTitle}<span class="title">{pollTitle}</span>{/if}
	{/snippet}
	{@render children()}
</LiveShell>

<style>
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
