<script lang="ts">
	/**
	 * The archived polls (`GET /api/polls?archived=true`), with a button to restore them
	 * (`PATCH /api/polls/[id]`).
	 */
	import { onMount } from 'svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { callApi } from '#lib/api-client.ts';
	import type { Page } from '#lib/server/db/types.ts';

	interface PollRow {
		id: number;
		title: string;
		description: string | null;
		role: 'owner' | 'editor' | 'viewer';
	}

	let result = $state<Page<PollRow> | null>(null);
	let pageNumber = $state(1);
	let error = $state<string | null>(null);

	const pageCount = $derived(result ? Math.max(Math.ceil(result.total / result.limit), 1) : 1);

	async function load() {
		const response = await callApi<Page<PollRow>>(
			'GET',
			`/api/polls?archived=true&limit=10&page=${pageNumber}`
		);
		if (response.ok) {
			result = response.data;
			error = null;
		} else {
			error = response.error.message;
		}
	}

	function goToPage(next: number) {
		pageNumber = next;
		load();
	}

	/** Takes a poll out of the archive; it shows up in the dashboard again. */
	async function restore(poll: PollRow) {
		const response = await callApi('PATCH', `/api/polls/${poll.id}`, { archived: false });
		if (response.ok) await load();
		else error = response.error.message;
	}

	onMount(load);
</script>

<svelte:head>
	<title>Archivierte Umfragen</title>
</svelte:head>

<main>
	<p><a href="/dashboard">← Zurück zum Dashboard</a></p>
	<h1>Archivierte Umfragen</h1>
	<ThemeToggle />

	{#if error}
		<p role="alert" class="error">{error}</p>
	{/if}

	{#if result}
		<ul>
			{#each result.items as poll (poll.id)}
				<li>
					<a href="/polls/{poll.id}/edit">{poll.title}</a>
					{#if poll.role !== 'viewer'}
						<button type="button" onclick={() => restore(poll)}>Wiederherstellen</button>
					{/if}
				</li>
			{:else}
				<li>Keine archivierten Umfragen.</li>
			{/each}
		</ul>

		{#if pageCount > 1}
			<nav class="pages" aria-label="Seiten">
				<button type="button" disabled={pageNumber <= 1} onclick={() => goToPage(pageNumber - 1)}>
					← Zurück
				</button>
				<span>Seite {pageNumber} von {pageCount}</span>
				<button
					type="button"
					disabled={pageNumber >= pageCount}
					onclick={() => goToPage(pageNumber + 1)}
				>
					Weiter →
				</button>
			</nav>
		{/if}
	{:else}
		<p>Lade …</p>
	{/if}
</main>

<style>
	main {
		max-width: 40rem;
		margin: 2rem auto;
		padding: 0 1rem;
	}
	li {
		margin-block: 0.5rem;
	}
	.pages {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
	.error {
		color: var(--color-foreground-attention);
	}
</style>
