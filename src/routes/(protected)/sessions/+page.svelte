<script lang="ts">
	/**
	 * All sessions of the user, running and ended. The list, the filters and the pages are
	 * loaded from `GET /api/sessions`; "End" uses `PATCH /api/sessions/[id]`. The poll filter is
	 * filled from `GET /api/polls`.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { callApi } from '#lib/api-client.ts';
	import { ApiList } from '#lib/api-list.svelte.ts';
	import AppShell from '#lib/components/AppShell.svelte';
	import Pager from '#lib/components/Pager.svelte';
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

	// the poll can be preselected with `/sessions?poll_id=3` (link in the editor)
	const list = new ApiList<SessionRow>(
		'/api/sessions',
		page.url.searchParams,
		{ poll_id: '', status: '', q: '' },
		10
	);
	let polls = $state<{ id: number; title: string }[]>([]);
	let endingId = $state<number | null>(null);

	onMount(async () => {
		const response = await callApi<Page<{ id: number; title: string }>>(
			'GET',
			'/api/polls?limit=100'
		);
		if (response.ok) polls = response.data.items;
		await list.load();
	});

	/** Ends a running session (`PATCH /api/sessions/[id]`). */
	async function end(session: SessionRow) {
		if (!confirm(`End the session of “${session.poll_title}” (${session.join_code}) now?`)) return;
		endingId = session.id;
		const response = await callApi('PATCH', `/api/sessions/${session.id}`, { ended: true });
		endingId = null;
		if (response.ok) await list.load();
		else list.error = response.error.message;
	}

	const isRunning = (session: SessionRow) => new Date(session.expires_at) > new Date();

	const formatDate = (text: string) =>
		new Date(text).toLocaleString('en-GB', {
			dateStyle: 'medium',
			timeStyle: 'short',
			timeZone: 'Europe/Berlin'
		});
</script>

<svelte:head>
	<title>Sessions - x-poll</title>
</svelte:head>

<AppShell view="Sessions">
	<div class="page-head">
		<div>
			<p class="eyebrow">Sessions</p>
			<h1>
				All sessions
				{#if list.result}<span class="count">{list.result.total}</span>{/if}
			</h1>
		</div>
	</div>

	<form
		class="filters card"
		role="search"
		onsubmit={(event) => {
			event.preventDefault();
			list.search();
		}}
	>
		<label class="field">
			Poll
			<select bind:value={list.filters.poll_id} onchange={() => list.search()}>
				<option value="">All polls</option>
				{#each polls as poll (poll.id)}
					<option value={String(poll.id)}>{poll.title}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			Status
			<select bind:value={list.filters.status} onchange={() => list.search()}>
				<option value="">All</option>
				<option value="running">Running</option>
				<option value="ended">Ended</option>
			</select>
		</label>
		<label class="field grow">
			Poll title contains
			<input type="search" bind:value={list.filters.q} />
		</label>
		<button class="button primary" type="submit">Search</button>
	</form>

	{#if list.error}
		<p class="message error" role="alert">{list.error}</p>
	{/if}

	<div class="table-wrap card" aria-busy={list.loading}>
		{#if !list.result}
			<p class="empty">{list.error ? 'The sessions could not be loaded.' : 'Loading…'}</p>
		{:else if list.result.items.length === 0}
			<p class="empty">No sessions found.</p>
		{:else}
			<table>
				<thead>
					<tr>
						<th scope="col">Poll</th>
						<th scope="col">Started</th>
						<th scope="col">Status</th>
						<th scope="col" class="num">Participants</th>
						<th scope="col"><span class="sr-only">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each list.result.items as session (session.id)}
						{@const running = isRunning(session)}
						<tr>
							<td class="wide"><strong>{session.poll_title}</strong></td>
							<td>{formatDate(session.created_at)}</td>
							<td>
								{#if running}
									<span class="tag accent">Running - {session.join_code}</span>
								{:else}
									<span class="tag">Ended</span>
								{/if}
							</td>
							<td class="num">{session.participants}</td>
							<td>
								<div class="actions">
									{#if running && session.is_moderator}
										<a class="button small primary" href="/sessions/{session.id}/moderate"
											>Moderate</a
										>
										<a class="button small" href="/sessions/{session.id}/present" target="_blank">
											Present ↗
										</a>
									{/if}
									<a class="button small" href="/sessions/{session.id}/results">Results</a>
									{#if running && session.is_moderator}
										<button
											type="button"
											class="button small danger"
											disabled={endingId !== null}
											onclick={() => end(session)}
										>
											{endingId === session.id ? 'Ending…' : 'End'}
										</button>
									{/if}
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>

	{#if list.result}
		<Pager
			page={list.page}
			limit={list.result.limit}
			total={list.result.total}
			disabled={list.loading}
			onpage={(next) => list.goTo(next)}
		/>
	{/if}
</AppShell>

<style>
	h1 {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.count {
		padding: var(--space-1) var(--space-3);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-secondary);
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-3);
		margin-bottom: var(--space-4);
		padding: var(--space-4);
	}

	.filters .field {
		min-width: 10rem;
	}

	.filters .grow {
		flex: 1 1 12rem;
	}

	.table-wrap {
		overflow-x: auto;
		padding: 0;
	}

	.table-wrap[aria-busy='true'] {
		opacity: 0.6;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.9375rem;
	}

	th,
	td {
		padding: var(--space-3) var(--space-4);
		text-align: left;
		vertical-align: middle;
		white-space: nowrap;
	}

	thead th {
		border-bottom: 2px solid var(--color-stroke-default);
		color: var(--color-foreground-secondary);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	tbody tr + tr {
		border-top: 1px solid var(--color-stroke-subtle);
	}

	tbody tr:hover {
		background: var(--color-background-secondary);
	}

	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.wide {
		min-width: 12rem;
		white-space: normal;
	}

	.tag {
		display: inline-block;
		padding: 0 var(--space-2);
		border: 1px solid var(--color-stroke-default);
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
	}

	.tag.accent {
		border-color: var(--color-stroke-accent);
		color: var(--color-foreground-accent);
		font-weight: 600;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-2);
	}
</style>
