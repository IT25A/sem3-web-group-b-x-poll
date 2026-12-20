<script lang="ts">
	import LogoutButton from '#lib/components/LogoutButton.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import type { PollWithQuestionsListItem } from '#lib/server/db/types.ts';

	const { data } = $props();

	let selectedPoll: PollWithQuestionsListItem | null = $state(null);
	let previewDialog = $state<HTMLDialogElement>();

	function showDialog(poll: PollWithQuestionsListItem) {
		selectedPoll = poll;
		previewDialog?.showModal();
	}

	// fixed time zone, so server and browser render the same text
	function formatDate(date: Date) {
		return date.toLocaleString('de-DE', {
			dateStyle: 'short',
			timeStyle: 'short',
			timeZone: 'Europe/Berlin'
		});
	}
</script>

<header class="account">
	<a href="/" class="home">x-poll</a>
	<span class="user">{data.user.name}</span>
	<LogoutButton label="Abmelden" class="logout-btn" />
</header>

<div class="dashboard">
	{#if data.runningSessions.length > 0}
		<section class="sessions">
			<h2>Laufende Sessions</h2>
			<ul>
				{#each data.runningSessions as session (session.id)}
					<li>
						<strong>{session.poll_title}</strong>
						· Code {session.join_code} · {session.participants} Teilnehmer
						{#if session.is_moderator}
							<a href="/sessions/{session.id}/moderate">Moderieren</a>
							<a href="/sessions/{session.id}/present" target="_blank">Präsentieren</a>
						{/if}
						<a href="/sessions/{session.id}/results">Ergebnisse</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.polls.length > 0}
		<h1>Meine Umfragen</h1>
		<a href="/polls/new" class="link-btn create">Neue Umfrage</a>
		<ul class="poll-list">
			{#each data.polls as poll}
				<li class="poll-item">
					<div class="item-content">
						<button type="button" class="poll-preview-btn" onclick={() => showDialog(poll)}>
							{poll.title}
						</button>
						<p class="poll-description">{poll.description}</p>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<div>
			<p>Du hast noch keine Umfragen</p>
			<a href="/polls/new" class="create-btn">Umfrage erstellen</a>
		</div>
	{/if}

	{#if data.pastSessions.length > 0}
		<section class="sessions">
			<h2>Vergangene Sessions</h2>
			<ul>
				{#each data.pastSessions as session (session.id)}
					<li>
						<strong>{session.poll_title}</strong>
						· {formatDate(session.created_at)} · {session.participants} Teilnehmer
						<a href="/sessions/{session.id}/results">Ergebnisse</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<dialog bind:this={previewDialog} closedby="any" aria-labelledby="preview-title">
	{#if selectedPoll}
		<div class="dialog-content">
			<header class="dialog-header">
				<h2 id="preview-title">{selectedPoll.title}</h2>
				<form method="dialog">
					<button aria-label="Schließen">✕</button>
				</form>
			</header>
			<div>
				<a href="/polls/{selectedPoll.id}/edit" class="link-btn">Bearbeiten</a>
				<form method="POST" action="/polls/{selectedPoll.id}/start" class="start-form">
					<button class="link-btn" disabled={selectedPoll.questions.length === 0}>
						Session starten
					</button>
				</form>
			</div>
			<Preview poll={selectedPoll} />
		</div>
	{/if}
</dialog>

<style>
	.account {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 2rem;
		border-bottom: 1px solid var(--color-stroke-subtle);
	}
	.home {
		margin-right: auto;
		font-weight: 700;
		color: inherit;
		text-decoration: none;
	}
	.user {
		color: var(--color-foreground-secondary);
	}
	.account :global(.logout-btn) {
		padding: 0.25em 0.75em;
		border: 1px solid var(--color-stroke-subtle);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.account :global(.logout-btn:hover) {
		border-color: currentColor;
	}
	.dashboard {
		padding: 2rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}
	.sessions {
		width: 100%;
	}
	.sessions ul {
		list-style: none;
		padding: 0;
	}
	.sessions li {
		padding: 0.25rem 0;
	}
	.link-btn {
		text-decoration: none;
		color: white;
		background-color: var(--color-background-accent);
		padding: 0.25em;
		border-radius: 0.25em;
		cursor: pointer;
	}
	button.link-btn {
		border: none;
		font: inherit;
	}
	.start-form {
		display: inline;
	}
	.link-btn:hover {
		transform: scale(102%);
	}
	.poll-list {
		list-style: none;
		padding: 0;
		width: 100%;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		grid-auto-rows: 8em;
		gap: 16px;
	}
	.poll-item {
		background-color: var(--color-background-primary);
		padding: 0.5rem;
		border-radius: 0.5rem;
		position: relative;
		cursor: pointer;
		transition: transform 0.1s ease-out;
	}
	.item-content {
		overflow: hidden;
		width: 100%;
		height: 100%;
		mask-image: linear-gradient(to bottom, black 70%, transparent 100%);
	}
	.poll-item:hover {
		transform: scale(102%);
	}
	.poll-preview-btn {
		padding: 0;
		border: none;
		background: none;
		font-family: inherit;
		text-align: start;
		cursor: pointer;
		text-decoration: none;
		font-size: 1.2em;
		font-weight: bold;
		color: var(--color-foreground-primary);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		max-height: 3lh;
		overflow: hidden;
	}
	.poll-preview-btn:hover {
		text-decoration: underline;
	}
	.poll-description {
		color: var(--color-foreground-secondary);
		margin: 0;
	}
	.poll-preview-btn::after {
		content: '';
		position: absolute;
		inset: 0;
	}
	dialog {
		width: min(40rem, 100% - 2rem);
		max-height: 85dvh;
		padding: 0;
		border: 1px solid var(--color-stroke-default);
		border-radius: 0.5rem;
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		overscroll-behavior: contain;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.5);
		overflow: hidden;
		overscroll-behavior: contain;
	}
	.dialog-content {
		padding: 1rem;
	}
	.dialog-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
	}
	/* :has, weil es sonst bei Seitenwechsel spillt.*/
	:global(html:has(.dashboard)) {
		background-color: var(--color-background-secondary);
	}
</style>
