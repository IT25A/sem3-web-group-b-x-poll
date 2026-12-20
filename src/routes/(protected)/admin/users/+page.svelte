<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// fixed time zone, so server and browser render the same text
	const formatDate = (date: Date) =>
		date.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Berlin' });
</script>

<svelte:head>
	<title>Users · Admin · x-poll</title>
</svelte:head>

<div class="list-head">
	<h1>Users <span class="count">{data.total}</span></h1>
	<form class="filters" method="GET" role="search">
		<label for="user-search" class="sr-only">Search users</label>
		<input
			id="user-search"
			type="search"
			name="q"
			value={data.search}
			placeholder="Name, username or e-mail"
		/>
		<button>Search</button>
	</form>
</div>

<div class="table-wrap">
	{#if data.items.length === 0}
		<p class="empty">
			{data.search ? `No users match “${data.search}”.` : 'No users have logged in yet.'}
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
				</tr>
			</thead>
			<tbody>
				{#each data.items as user (user.id)}
					<tr>
						<td>
							<strong>{user.name}</strong>
							{#if user.username}<span class="sub">@{user.username}</span>{/if}
						</td>
						<td>{user.email ?? '–'}</td>
						<td class="num">{user.poll_count}</td>
						<td class="num">{user.session_count}</td>
						<td>{formatDate(user.created_at)}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</div>

<Pager page={data.page} pageSize={data.pageSize} total={data.total} />
