<script lang="ts">
	/**
	 * All sessions of the user, running and ended. The list, the filters and the pages are
	 * loaded from `GET /api/sessions`; "End" uses `PATCH /api/sessions/[id]`. The poll filter is
	 * filled from `GET /api/polls`.
	 */
	import { onMount } from 'svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
	import { page as route } from '$app/state';
	import { callApi } from '#lib/api-client.ts';
	import type { Page } from '#lib/server/db/types.ts';

	/** A session as the API sends it (dates are text). */
	interface SessionRow {
		id: number;
		poll_id: number;
		poll_title: string;
		join_code: string;
		created_at: string;
		expires_at: string;
		participants: number;
		is_moderator: boolean;
	}
	interface PollOption {
		id: number;
		title: string;
	}

	// the poll can be preselected with `/sessions?poll_id=3` (link in the editor)
	let pollId = $state(route.url.searchParams.get('poll_id') ?? '');
	let status = $state('');
	let q = $state('');
	let pageNumber = $state(1);

	let result = $state<Page<SessionRow> | null>(null);
	let polls = $state<PollOption[]>([]);
	let error = $state<string | null>(null);
	let loading = $state(true);

	const pageCount = $derived(result ? Math.max(Math.ceil(result.total / result.limit), 1) : 1);

	/** Loads the current page of sessions with the current filters. */
	async function load() {
		loading = true;
		const params = new URLSearchParams({ page: String(pageNumber), limit: '10' });
		if (pollId) params.set('poll_id', pollId);
		if (status) params.set('status', status);
		if (q.trim()) params.set('q', q.trim());

		const response = await callApi<Page<SessionRow>>('GET', `/api/sessions?${params}`);
		if (response.ok) {
			result = response.data;
			error = null;
		} else {
			error = response.error.message;
		}
		loading = false;
	}

	/** A changed filter starts again at the first page. */
	function filter() {
		pageNumber = 1;
		load();
	}

	function goToPage(next: number) {
		pageNumber = next;
		load();
	}

	/** Ends a running session (`PATCH /api/sessions/[id]`). */
	async function end(session: SessionRow) {
		if (!confirm(`Session "${session.poll_title}" (${session.join_code}) jetzt beenden?`)) return;
		const response = await callApi('PATCH', `/api/sessions/${session.id}`, { ended: true });
		if (response.ok) await load();
		else error = response.error.message;
	}

	const isRunning = (session: SessionRow) => new Date(session.expires_at) > new Date();

	const formatDate = (text: string) =>
		new Date(text).toLocaleString('de-DE', {
			dateStyle: 'short',
			timeStyle: 'short',
			timeZone: 'Europe/Berlin'
		});

	onMount(async () => {
		const response = await callApi<Page<{ id: number; title: string }>>(
			'GET',
			'/api/polls?limit=100'
		);
		if (response.ok) polls = response.data.items;
		await load();
	});
</script>

<svelte:head>
	<title>Sessions</title>
</svelte:head>

<main>
	<p><a href="/dashboard">← Zurück zum Dashboard</a></p>
	<h1>Sessions</h1>
	<ThemeToggle />

	<form
		class="filters"
		onsubmit={(event) => {
			event.preventDefault();
			filter();
		}}
	>
		<label>
			Poll
			<select bind:value={pollId}>
				<option value="">Alle</option>
				{#each polls as poll (poll.id)}
					<option value={String(poll.id)}>{poll.title}</option>
				{/each}
			</select>
		</label>
		<label>
			Status
			<select bind:value={status}>
				<option value="">Alle</option>
				<option value="running">Laufend</option>
				<option value="ended">Beendet</option>
			</select>
		</label>
		<label>
			Titel enthält
			<input type="search" bind:value={q} />
		</label>
		<button type="submit">Filtern</button>
	</form>

	{#if error}
		<p role="alert" class="error">{error}</p>
	{/if}

	{#if result}
		<p>{result.total} {result.total === 1 ? 'Session' : 'Sessions'}</p>
		<table>
			<thead>
				<tr>
					<th scope="col">Poll</th>
					<th scope="col">Gestartet</th>
					<th scope="col">Status</th>
					<th scope="col">Teilnehmer</th>
					<th scope="col">Aktionen</th>
				</tr>
			</thead>
			<tbody>
				{#each result.items as session (session.id)}
					<tr>
						<td>{session.poll_title}</td>
						<td>{formatDate(session.created_at)}</td>
						<td>{isRunning(session) ? `Läuft (Code ${session.join_code})` : 'Beendet'}</td>
						<td>{session.participants}</td>
						<td class="actions">
							{#if isRunning(session) && session.is_moderator}
								<a href="/sessions/{session.id}/moderate">Moderieren</a>
								<a href="/sessions/{session.id}/present" target="_blank">Präsentieren</a>
							{/if}
							<a href="/sessions/{session.id}/results">Ergebnisse</a>
							{#if isRunning(session) && session.is_moderator}
								<button type="button" onclick={() => end(session)}>Beenden</button>
							{/if}
						</td>
					</tr>
				{:else}
					<tr><td colspan="5">Keine Sessions gefunden.</td></tr>
				{/each}
			</tbody>
		</table>

		<nav class="pages" aria-label="Seiten">
			<button
				type="button"
				disabled={pageNumber <= 1 || loading}
				onclick={() => goToPage(pageNumber - 1)}
			>
				← Zurück
			</button>
			<span>Seite {pageNumber} von {pageCount}</span>
			<button
				type="button"
				disabled={pageNumber >= pageCount || loading}
				onclick={() => goToPage(pageNumber + 1)}
			>
				Weiter →
			</button>
		</nav>
	{:else if loading}
		<p>Lade …</p>
	{/if}
</main>

<style>
	main {
		max-width: 60rem;
		margin: 2rem auto;
		padding: 0 1rem;
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: 1rem;
		margin-block-end: 1rem;
	}
	.filters label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th,
	td {
		padding: 0.5rem;
		text-align: start;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}
	.pages {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-block: 1rem;
	}
	.error {
		color: var(--color-foreground-attention);
	}
</style>
