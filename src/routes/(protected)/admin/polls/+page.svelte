<script lang="ts">
	/** The polls of all users (`GET /api/admin/polls`) with deletion (`DELETE /api/admin/polls/[id]`). */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { callApi } from '#lib/api-client.ts';
	import { ApiList } from '#lib/api-list.svelte.ts';
	import Pager from '#lib/components/Pager.svelte';
	import type { AdminPollRow } from '#lib/server/db/queries/admin.ts';

	// JSON has no dates, they arrive as strings
	type PollRow = Omit<AdminPollRow, 'created_at' | 'updated_at' | 'archived_at'> & {
		created_at: string;
		updated_at: string;
		archived_at: string | null;
	};

	const list = new ApiList<PollRow>('/api/admin/polls', page.url.searchParams, { q: '', status: 'all' });
	let deletingId = $state<number | null>(null);
	let notice = $state<string | null>(null);

	onMount(() => list.load());

	// fixed time zone, so every browser shows the same date
	const formatDate = (date: string) =>
		new Date(date).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Berlin' });

	const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

	async function remove(poll: PollRow) {
		const details =
			poll.session_count > 0
				? `This also deletes ${plural(poll.session_count, 'session')} with ${plural(poll.answer_count, 'answer')}; running sessions end at once. `
				: '';
		if (
			!confirm(`Delete “${poll.title}” by ${poll.owner_name}?\n\n${details}This cannot be undone.`)
		) {
			return;
		}

		deletingId = poll.id;
		const response = await callApi('DELETE', `/api/admin/polls/${poll.id}`);
		deletingId = null;
		if (!response.ok) {
			list.error = response.error.message;
			return;
		}
		notice = `“${poll.title}” was deleted.`;
		// the last row of a page is gone: show the page before
		if (list.result?.items.length === 1 && list.page > 1) list.page -= 1;
		await list.load();
	}

	function applyFilters(event: SubmitEvent) {
		event.preventDefault();
		notice = null;
		list.search();
	}
</script>

<svelte:head>
	<title>Polls · Admin · x-poll</title>
</svelte:head>

<div class="list-head">
	<h1>
		Polls {#if list.result}<span class="count">{list.result.total}</span>{/if}
	</h1>
	<form class="filters" role="search" onsubmit={applyFilters}>
		<label for="poll-search" class="sr-only">Search polls</label>
		<input
			id="poll-search"
			type="search"
			bind:value={list.filters.q}
			placeholder="Title, description or owner"
		/>
		<label for="poll-status" class="sr-only">Status</label>
		<select
			id="poll-status"
			bind:value={list.filters.status}
			onchange={() => {
				notice = null;
				list.search();
			}}
		>
			<option value="all">All polls</option>
			<option value="active">Active</option>
			<option value="archived">Archived</option>
		</select>
		<button>Search</button>
	</form>
</div>

{#if list.error}
	<p class="message error" role="alert">{list.error}</p>
{:else if notice}
	<p class="message" role="status">{notice}</p>
{/if}

<div class="table-wrap" aria-busy={list.loading}>
	{#if !list.result}
		<p class="empty">{list.error ? 'The polls could not be loaded.' : 'Loading…'}</p>
	{:else if list.result.items.length === 0}
		<p class="empty">No polls match the filter.</p>
	{:else}
		<table>
			<thead>
				<tr>
					<th scope="col">Poll</th>
					<th scope="col">Owner</th>
					<th scope="col" class="num">Questions</th>
					<th scope="col" class="num">Sessions</th>
					<th scope="col" class="num">Answers</th>
					<th scope="col">Last change</th>
					<th scope="col">Status</th>
					<th scope="col"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each list.result.items as poll (poll.id)}
					<tr>
						<td class="wide">
							<strong>{poll.title}</strong>
							{#if poll.description}<span class="sub">{poll.description}</span>{/if}
						</td>
						<td>
							{poll.owner_name}
							{#if poll.owner_username}<span class="sub">@{poll.owner_username}</span>{/if}
						</td>
						<td class="num">{poll.question_count}</td>
						<td class="num">{poll.session_count}</td>
						<td class="num">{poll.answer_count}</td>
						<td>
							{formatDate(poll.updated_at)}
							<span class="sub">created {formatDate(poll.created_at)}</span>
						</td>
						<td>
							{#if poll.archived_at}
								<span class="tag">Archived</span>
							{:else}
								<span class="tag accent">Active</span>
							{/if}
						</td>
						<td class="actions">
							<button
								type="button"
								class="danger"
								disabled={deletingId !== null}
								onclick={() => remove(poll)}
								aria-label="Delete {poll.title}"
							>
								{deletingId === poll.id ? 'Deleting…' : 'Delete'}
							</button>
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
