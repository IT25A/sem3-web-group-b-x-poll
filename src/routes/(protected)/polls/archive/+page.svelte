<script lang="ts">
	/**
	 * The archived polls (`GET /api/polls?archived=true`), with a button to restore them
	 * (`PATCH /api/polls/[id]`).
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { callApi } from '#lib/api-client.ts';
	import { ApiList } from '#lib/api-list.svelte.ts';
	import AppShell from '#lib/components/AppShell.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import type { PollRole } from '#lib/server/db/types.ts';

	interface PollRow {
		id: number;
		title: string;
		description: string | null;
		role: PollRole;
		question_count: number;
		archived_at: string | null;
	}

	const list = new ApiList<PollRow>(
		'/api/polls?archived=true',
		page.url.searchParams,
		{ q: '' },
		12
	);
	let restoringId = $state<number | null>(null);
	let notice = $state<string | null>(null);

	onMount(() => list.load());

	const formatDate = (date: string) =>
		new Date(date).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Berlin' });

	/** Takes a poll out of the archive; it shows up on the dashboard again. */
	async function restore(poll: PollRow) {
		restoringId = poll.id;
		const response = await callApi('PATCH', `/api/polls/${poll.id}`, { archived: false });
		restoringId = null;
		if (!response.ok) {
			list.error = response.error.message;
			return;
		}
		notice = `“${poll.title}” is back on the dashboard.`;
		if (list.result?.items.length === 1 && list.page > 1) list.page -= 1;
		await list.load();
	}
</script>

<svelte:head>
	<title>Archive - x-poll</title>
</svelte:head>

<AppShell view="Archive">
	<div class="page-head">
		<div>
			<p class="eyebrow">Archive</p>
			<h1>Archived polls</h1>
			<p class="lead">Archived polls keep their results but are hidden from the dashboard.</p>
		</div>
		<form
			class="search"
			role="search"
			onsubmit={(event) => {
				event.preventDefault();
				notice = null;
				list.search();
			}}
		>
			<label for="archive-search" class="sr-only">Search archived polls</label>
			<input id="archive-search" type="search" bind:value={list.filters.q} placeholder="Title" />
			<button class="button primary">Search</button>
		</form>
	</div>

	{#if list.error}
		<p class="message error" role="alert">{list.error}</p>
	{:else if notice}
		<p class="message" role="status">{notice}</p>
	{/if}

	{#if !list.result}
		<p class="empty">{list.error ? 'The archive could not be loaded.' : 'Loading…'}</p>
	{:else if list.result.items.length === 0}
		<p class="empty card">
			{list.filters.q ? `No archived polls match “${list.filters.q}”.` : 'The archive is empty.'}
		</p>
	{:else}
		<ul class="grid" aria-busy={list.loading}>
			{#each list.result.items as poll (poll.id)}
				<li class="card poll">
					<a class="title" href="/polls/{poll.id}/edit">{poll.title}</a>
					{#if poll.description}<p class="description">{poll.description}</p>{/if}
					<p class="meta">
						{poll.question_count === 1 ? '1 question' : `${poll.question_count} questions`}
						{#if poll.archived_at}- archived {formatDate(poll.archived_at)}{/if}
					</p>
					{#if poll.role !== 'viewer'}
						<button
							type="button"
							class="button small"
							disabled={restoringId !== null}
							onclick={() => restore(poll)}
						>
							{restoringId === poll.id ? 'Restoring…' : '↺ Restore'}
						</button>
					{/if}
				</li>
			{/each}
		</ul>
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
	.search {
		display: flex;
		gap: var(--space-2);
	}

	.search input {
		width: 14rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: var(--space-4);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.grid[aria-busy='true'] {
		opacity: 0.6;
	}

	.poll {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
		border-style: dashed;
	}

	.title {
		color: var(--color-foreground-primary);
		font-size: 1.125rem;
		font-weight: 700;
		text-decoration: none;
	}

	.title:hover {
		color: var(--color-foreground-accent);
	}

	.description {
		display: -webkit-box;
		margin: 0;
		overflow: hidden;
		color: var(--color-foreground-secondary);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	.meta {
		margin: auto 0 var(--space-1);
		padding-top: var(--space-2);
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}
</style>
