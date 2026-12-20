<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// fixed time zone, so server and browser render the same text
	const formatDate = (date: Date) =>
		date.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'Europe/Berlin' });
</script>

<svelte:head>
	<title>Polls · Admin · x-poll</title>
</svelte:head>

<div class="list-head">
	<h1>Polls <span class="count">{data.total}</span></h1>
	<form class="filters" method="GET" role="search">
		<label for="poll-search" class="sr-only">Search polls</label>
		<input
			id="poll-search"
			type="search"
			name="q"
			value={data.search}
			placeholder="Title, description or owner"
		/>
		<label for="poll-status" class="sr-only">Status</label>
		<select id="poll-status" name="status" value={data.status}>
			<option value="all">All polls</option>
			<option value="active">Active</option>
			<option value="archived">Archived</option>
		</select>
		<button>Filter</button>
	</form>
</div>

<div class="table-wrap">
	{#if data.items.length === 0}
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
				</tr>
			</thead>
			<tbody>
				{#each data.items as poll (poll.id)}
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
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}
</div>

<Pager page={data.page} pageSize={data.pageSize} total={data.total} />
