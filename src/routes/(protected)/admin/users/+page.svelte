<script lang="ts">
	/** All users (`GET /api/admin/users`) with deletion (`DELETE /api/admin/users/[id]`). */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { callApi } from '#lib/api-client.ts';
	import { ApiList } from '#lib/api-list.svelte.ts';
	import Pager from '#lib/components/Pager.svelte';
	import type { AdminUserRow } from '#lib/server/db/queries/admin.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// JSON has no dates, `created_at` arrives as a string
	type UserRow = Omit<AdminUserRow, 'created_at'> & { created_at: string };

	const list = new ApiList<UserRow>('/api/admin/users', page.url.searchParams, { q: '' });
	let deletingId = $state<number | null>(null);
	let notice = $state<string | null>(null);

	onMount(() => list.load());

	// fixed time zone, so every browser shows the same date
	const formatDate = (date: string) =>
		new Date(date).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Berlin' });

	const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

	async function remove(user: UserRow) {
		const confirmed = confirm(
			`Delete ${user.name}?\n\n` +
				`This also deletes ${plural(user.poll_count, 'poll')} of this user with all their sessions and answers. ` +
				`Sessions they started on polls of other people are kept. This cannot be undone.`
		);
		if (!confirmed) return;

		deletingId = user.id;
		const response = await callApi('DELETE', `/api/admin/users/${user.id}`);
		deletingId = null;
		if (!response.ok) {
			list.error = response.error.message;
			return;
		}
		notice = `${user.name} was deleted.`;
		// the last row of a page is gone: show the page before
		if (list.result?.items.length === 1 && list.page > 1) list.page -= 1;
		await list.load();
	}
</script>

<svelte:head>
	<title>Users · Admin · x-poll</title>
</svelte:head>

<div class="list-head">
	<h1>
		Users {#if list.result}<span class="count">{list.result.total}</span>{/if}
	</h1>
	<form
		class="filters"
		role="search"
		onsubmit={(event) => {
			event.preventDefault();
			notice = null;
			list.search();
		}}
	>
		<label for="user-search" class="sr-only">Search users</label>
		<input
			id="user-search"
			type="search"
			bind:value={list.filters.q}
			placeholder="Name, username or e-mail"
		/>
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
		<p class="empty">{list.error ? 'The users could not be loaded.' : 'Loading…'}</p>
	{:else if list.result.items.length === 0}
		<p class="empty">
			{list.filters.q ? `No users match “${list.filters.q}”.` : 'No users have logged in yet.'}
		</p>
	{:else}
		<table>
			<thead>
				<tr>
					<th scope="col">Name</th>
					<th scope="col">E-mail</th>
					<th scope="col" class="num">Polls</th>
					<th scope="col" class="num">Sessions</th>
					<th scope="col">First login</th>
					<th scope="col"><span class="sr-only">Actions</span></th>
				</tr>
			</thead>
			<tbody>
				{#each list.result.items as user (user.id)}
					<tr>
						<td>
							<strong>{user.name}</strong>
							{#if user.username}<span class="sub">@{user.username}</span>{/if}
						</td>
						<td>{user.email ?? '–'}</td>
						<td class="num">{user.poll_count}</td>
						<td class="num">{user.session_count}</td>
						<td>{formatDate(user.created_at)}</td>
						<td class="actions">
							{#if user.id === data.adminId}
								<span class="tag">You</span>
							{:else}
								<button
									type="button"
									class="danger"
									disabled={deletingId !== null}
									onclick={() => remove(user)}
									aria-label="Delete {user.name}"
								>
									{deletingId === user.id ? 'Deleting…' : 'Delete'}
								</button>
							{/if}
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
