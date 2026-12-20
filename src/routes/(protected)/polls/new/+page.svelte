<script lang="ts">
	/** Creates a poll with title and description (`POST /api/polls`) and opens it in the editor. */
	import { goto } from '$app/navigation';
	import { callApi } from '#lib/api-client.ts';
	import AppShell from '#lib/components/AppShell.svelte';

	let title = $state('');
	let description = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);

	async function create() {
		busy = true;
		error = null;
		const result = await callApi<{ id: number }>('POST', '/api/polls', { title, description });
		if (result.ok) {
			await goto(`/polls/${result.data.id}/edit`);
		} else {
			error = result.error.issues?.[0]?.message ?? result.error.message;
		}
		busy = false;
	}
</script>

<svelte:head>
	<title>New poll · x-poll</title>
</svelte:head>

<AppShell view="New poll" width="narrow">
	<form
		class="card new"
		onsubmit={(event) => {
			event.preventDefault();
			create();
		}}
	>
		<p class="eyebrow">New poll</p>
		<h1>What do you want to ask?</h1>
		<p class="lead">Give your poll a title. You add the questions in the next step.</p>

		<label class="field">
			Title
			<input
				type="text"
				bind:value={title}
				maxlength="200"
				required
				placeholder="e.g. Lecture 5 – Recap"
			/>
		</label>
		<label class="field">
			<span>Description <span class="optional">(optional)</span></span>
			<textarea
				bind:value={description}
				rows="3"
				maxlength="2000"
				placeholder="What is this poll about?"></textarea>
		</label>

		{#if error}
			<p class="message error" role="alert">{error}</p>
		{/if}

		<div class="actions">
			<a class="button" href="/dashboard">Cancel</a>
			<button class="button primary" type="submit" disabled={busy}>
				{busy ? 'Creating…' : 'Create poll →'}
			</button>
		</div>
	</form>
</AppShell>

<style>
	.new {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		border-top: 4px solid var(--color-stroke-accent);
	}

	.new h1 {
		margin-top: calc(-1 * var(--space-3));
	}

	.new .lead {
		margin-top: calc(-1 * var(--space-3));
	}

	.message {
		margin: 0;
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--space-2);
		padding-top: var(--space-2);
	}
</style>
