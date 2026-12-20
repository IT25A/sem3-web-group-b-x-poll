<script lang="ts">
	import { goto } from '$app/navigation';
	import { callApi } from '#lib/api-client.ts';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';

	let title = $state('');
	let description = $state('');
	let busy = $state(false);
	let error = $state<string | null>(null);

	/** Creates the poll (`POST /api/polls`) and opens it in the editor. */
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

<main>
	<ThemeToggle />
	<form
		onsubmit={(event) => {
			event.preventDefault();
			create();
		}}
	>
		<h1>Neue Umfrage</h1>
		<input
			type="text"
			bind:value={title}
			placeholder="Titel"
			aria-label="Titel"
			maxlength="200"
			required
		/>
		<textarea
			bind:value={description}
			placeholder="Beschreibung (optional)"
			aria-label="Beschreibung"
			maxlength="2000"></textarea>
		<button type="submit" disabled={busy}>Umfrage erstellen</button>
		{#if error}
			<p role="alert" class="error">{error}</p>
		{/if}
	</form>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 100vh;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		width: min(30rem, 100% - 2rem);
	}
	.error {
		color: var(--color-foreground-attention);
	}
</style>
