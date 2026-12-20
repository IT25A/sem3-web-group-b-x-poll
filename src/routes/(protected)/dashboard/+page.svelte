<script lang="ts">
	import LiveShell from '#lib/components/LiveShell.svelte';
	import LogoutButton from '#lib/components/LogoutButton.svelte';
	import Preview from '#lib/components/Preview.svelte';
	import type { PollRole, PollWithQuestionsListItem } from '#lib/server/db/types.ts';

	const { data } = $props();

	let selectedPoll: PollWithQuestionsListItem | null = $state(null);
	let previewDialog = $state<HTMLDialogElement>();

	function showDialog(poll: PollWithQuestionsListItem) {
		selectedPoll = poll;
		previewDialog?.showModal();
	}

	// fixed time zone, so server and browser render the same text
	function formatDate(date: Date) {
		return date.toLocaleString('en-GB', {
			dateStyle: 'short',
			timeStyle: 'short',
			timeZone: 'Europe/Berlin'
		});
	}

	const ROLE_LABELS: Record<PollRole, string> = {
		owner: 'Owner',
		editor: 'Editor',
		viewer: 'Viewer'
	};

	const questionCount = (count: number) => (count === 1 ? '1 question' : `${count} questions`);
	const participantCount = (count: number) =>
		count === 1 ? '1 participant' : `${count} participants`;
</script>

<svelte:head>
	<title>Dashboard · x-poll</title>
</svelte:head>

<LiveShell view="Dashboard" homeHref="/">
	{#snippet meta()}
		{#if data.isAdmin}<a class="admin-link" href="/admin/users">Admin</a>{/if}
		<span class="user">{data.user.name}</span>
		<LogoutButton label="Log out" class="logout-btn" />
	{/snippet}

	<main class="dashboard">
		{#if data.runningSessions.length > 0}
			<section aria-labelledby="running-title">
				<h2 id="running-title" class="section-title">Running sessions</h2>
				<ul class="running">
					{#each data.runningSessions as session (session.id)}
						<li class="session-card">
							<div class="session-info">
								<strong class="session-title">{session.poll_title}</strong>
								<span class="session-meta">{participantCount(session.participants)}</span>
							</div>
							<span class="session-code" aria-label="Code {session.join_code}">
								{session.join_code}
							</span>
							<div class="session-actions">
								{#if session.is_moderator}
									<a class="button primary" href="/sessions/{session.id}/moderate">Moderate</a>
									<a class="button" href="/sessions/{session.id}/present" target="_blank">
										Present ↗
									</a>
								{/if}
								<a class="button" href="/sessions/{session.id}/results">Results</a>
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section aria-labelledby="polls-title">
			<div class="section-head">
				<h1 id="polls-title">
					My polls
					{#if data.polls.length > 0}<span class="count">{data.polls.length}</span>{/if}
				</h1>
				{#if data.polls.length > 0}
					<a href="/polls/new" class="button primary">+ New poll</a>
				{/if}
			</div>

			{#if data.polls.length > 0}
				<ul class="poll-list">
					{#each data.polls as poll (poll.id)}
						<li class="poll-item">
							<button type="button" class="poll-preview-btn" onclick={() => showDialog(poll)}>
								{poll.title}
							</button>
							{#if poll.description}
								<p class="poll-description">{poll.description}</p>
							{/if}
							<p class="poll-meta">
								<span>{questionCount(poll.questions.length)}</span>
								{#if poll.role !== 'owner'}
									<span class="role">{ROLE_LABELS[poll.role]}</span>
								{/if}
							</p>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="empty">
					<p class="empty-title">You don't have any polls yet</p>
					<p class="empty-text">Create your first poll and start a live session.</p>
					<a href="/polls/new" class="button primary">Create a poll</a>
				</div>
			{/if}
		</section>

		{#if data.pastSessions.length > 0}
			<section aria-labelledby="past-title">
				<h2 id="past-title" class="section-title">Past sessions</h2>
				<ul class="past">
					{#each data.pastSessions as session (session.id)}
						<li>
							<strong class="past-title">{session.poll_title}</strong>
							<span class="past-meta">
								{formatDate(session.created_at)} · {participantCount(session.participants)}
							</span>
							<a class="past-link" href="/sessions/{session.id}/results">Results →</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</main>

	<dialog bind:this={previewDialog} closedby="any" aria-labelledby="preview-title">
		{#if selectedPoll}
			<header class="dialog-header">
				<div>
					<p class="eyebrow">Preview · {questionCount(selectedPoll.questions.length)}</p>
					<h2 id="preview-title">{selectedPoll.title}</h2>
				</div>
				<form method="dialog">
					<button class="close" aria-label="Close">✕</button>
				</form>
			</header>
			<div class="dialog-actions">
				<form method="POST" action="/polls/{selectedPoll.id}/start">
					<button class="button primary" disabled={selectedPoll.questions.length === 0}>
						Start session
					</button>
				</form>
				<a href="/polls/{selectedPoll.id}/edit" class="button">Edit</a>
				{#if selectedPoll.questions.length === 0}
					<p class="dialog-hint">Add questions first to start a session.</p>
				{/if}
			</div>
			<div class="dialog-body">
				<Preview poll={selectedPoll} />
			</div>
		{/if}
	</dialog>
</LiveShell>

<style>
	/* ---------- bar ---------- */
	.admin-link {
		color: var(--color-foreground-primary);
		font-weight: 600;
		text-decoration: none;
	}

	.admin-link:hover {
		color: var(--color-foreground-accent);
	}

	.user {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	:global(.logout-btn) {
		flex: none;
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		background: none;
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	:global(.logout-btn:hover) {
		background: var(--color-state-secondary-hover);
	}

	/* ---------- layout ---------- */
	.dashboard {
		box-sizing: border-box;
		width: 100%;
		max-width: 72rem;
		margin: 0 auto;
		padding: var(--space-6) var(--space-5) var(--space-8);
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
	}

	h1 {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: 0;
		font-size: clamp(1.75rem, 4vw, 2.25rem);
		line-height: 1.15;
	}

	.count {
		padding: var(--space-1) var(--space-3);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-secondary);
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
	}

	.section-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		margin-bottom: var(--space-5);
	}

	.section-title,
	.eyebrow {
		margin: 0 0 var(--space-4);
		color: var(--color-foreground-accent);
		font-size: 0.875rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* ---------- buttons ---------- */
	.button {
		display: inline-block;
		padding: var(--space-2) var(--space-4);
		border: 1px solid var(--color-stroke-default);
		border-radius: var(--radius-md);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font: inherit;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		transition: background-color 0.15s;
	}

	.button:hover {
		background: var(--color-state-secondary-hover);
	}

	.button.primary {
		border-color: transparent;
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.button.primary:hover {
		background: var(--color-state-accent-hover);
	}

	.button:disabled {
		cursor: not-allowed;
		opacity: 0.5;
	}

	/* ---------- running sessions ---------- */
	.running {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.session-card {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: var(--space-5);
		padding: var(--space-4) var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		border-left: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.session-info {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		min-width: 0;
	}

	.session-title {
		overflow: hidden;
		font-size: 1.125rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.session-meta {
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.session-code {
		padding: var(--space-2) var(--space-3);
		background: var(--color-background-tertiary);
		font-size: 1.25rem;
		font-weight: 700;
		letter-spacing: 0.12em;
		font-variant-numeric: tabular-nums;
	}

	.session-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	@media (max-width: 48rem) {
		.session-card {
			grid-template-columns: minmax(0, 1fr) auto;
		}

		.session-actions {
			grid-column: 1 / -1;
		}
	}

	/* ---------- polls ---------- */
	.poll-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
		gap: var(--space-4);
	}

	.poll-item {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		min-height: 9rem;
		padding: var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
		transition:
			border-color 0.15s,
			transform 0.15s var(--ease-out);
	}

	.poll-item:hover {
		border-color: var(--color-stroke-accent);
		transform: translateY(-2px);
	}

	.poll-item:focus-within {
		border-color: var(--color-stroke-accent);
	}

	.poll-preview-btn {
		display: -webkit-box;
		padding: 0;
		border: none;
		background: none;
		color: var(--color-foreground-primary);
		font: inherit;
		font-size: 1.1875rem;
		font-weight: 700;
		line-height: 1.3;
		text-align: start;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		cursor: pointer;
	}

	.poll-preview-btn:focus-visible {
		outline: none;
	}

	/* the whole card is clickable */
	.poll-preview-btn::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.poll-preview-btn:focus-visible::after {
		outline: 2px solid var(--color-stroke-accent);
		outline-offset: 2px;
	}

	.poll-description {
		display: -webkit-box;
		margin: 0;
		overflow: hidden;
		color: var(--color-foreground-secondary);
		line-height: 1.45;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	.poll-meta {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: auto 0 0;
		padding-top: var(--space-3);
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	.role {
		padding: 0 var(--space-2);
		border: 1px solid var(--color-stroke-default);
	}

	.empty {
		padding: var(--space-8) var(--space-5);
		border: 1px dashed var(--color-stroke-default);
		background: var(--color-background-primary);
		text-align: center;
	}

	.empty-title {
		margin: 0 0 var(--space-2);
		font-size: 1.25rem;
		font-weight: 700;
	}

	.empty-text {
		margin: 0 0 var(--space-5);
		color: var(--color-foreground-secondary);
	}

	/* ---------- past sessions ---------- */
	.past {
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
	}

	.past li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		align-items: center;
		gap: var(--space-5);
		padding: var(--space-3) var(--space-5);
	}

	.past li + li {
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.past-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.past-meta {
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
	}

	.past-link {
		color: var(--color-foreground-accent);
		font-weight: 600;
		text-decoration: none;
	}

	.past-link:hover {
		text-decoration: underline;
	}

	@media (max-width: 40rem) {
		.past li {
			grid-template-columns: minmax(0, 1fr) auto;
			gap: var(--space-1) var(--space-4);
		}

		.past-meta {
			grid-row: 2;
		}

		.past-link {
			grid-row: 1 / 3;
			grid-column: 2;
		}
	}

	/* ---------- preview dialog ---------- */
	dialog {
		width: min(44rem, 100% - 2rem);
		max-height: 85dvh;
		padding: 0;
		border: 1px solid var(--color-stroke-default);
		border-top: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		box-shadow: var(--shadow-card);
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		background: oklch(0% 0 0 / 0.55);
		overscroll-behavior: contain;
	}

	.dialog-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-5) var(--space-5) 0;
	}

	.dialog-header .eyebrow {
		margin-bottom: var(--space-2);
	}

	.dialog-header h2 {
		margin: 0;
		font-size: 1.5rem;
		line-height: 1.2;
	}

	.close {
		flex: none;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border: 1px solid var(--color-stroke-subtle);
		background: none;
		color: var(--color-foreground-primary);
		font: inherit;
		cursor: pointer;
	}

	.close:hover {
		background: var(--color-state-secondary-hover);
	}

	.dialog-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-5);
		border-bottom: 1px solid var(--color-stroke-subtle);
	}

	.dialog-hint {
		flex-basis: 100%;
		margin: 0;
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	.dialog-body {
		padding: var(--space-5);
	}
</style>
