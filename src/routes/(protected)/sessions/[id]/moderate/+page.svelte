<script lang="ts">
	import { enhance } from '$app/forms';
	import { useLiveUpdates } from '#lib/live.ts';
	import { QUESTION_TYPE_INFO } from '#lib/question-types.ts';

	let { data } = $props();

	const isFirst = $derived(data.index === 0);
	const isLast = $derived(data.index === data.total - 1);
	const isInfo = $derived(data.question.type === 'info');
	const shortJoinUrl = $derived(data.joinUrl.replace(/^https?:\/\//, ''));

	const VIEW_STATUS = {
		question: 'Question only',
		results: 'Results visible',
		solution: 'Solution revealed'
	} as const;

	useLiveUpdates(['question', 'votes', 'results']);
</script>

<main class="moderate">
	<div class="main-column">
		<section class="panel current" aria-labelledby="current-title">
			<div class="meta">
				<span class="progress">Question {data.index + 1} of {data.total}</span>
				<span class="badge">{QUESTION_TYPE_INFO[data.question.type].label}</span>
			</div>

			<h1 id="current-title">{data.question.question_text}</h1>

			{#if !isInfo}
				<div class="stats">
					<div class="stat">
						<span class="stat-value">{data.totalVotes}</span>
						<span class="stat-label">{data.totalVotes === 1 ? 'answer' : 'answers'}</span>
					</div>
					<div class="stat">
						<span class="stat-value word" class:on={data.view !== 'question'}>
							{VIEW_STATUS[data.view]}
						</span>
						<span class="stat-label">
							{data.view === 'solution' ? 'voting is closed' : 'on the presenter screen'}
						</span>
					</div>
				</div>

				<form class="screen" method="POST" action="?/setView" use:enhance>
					<span class="screen-label" id="screen-label">Presenter screen shows</span>
					<div class="segmented" role="group" aria-labelledby="screen-label">
						<button name="view" value="question" aria-pressed={data.view === 'question'}>
							Question
						</button>
						<button name="view" value="results" aria-pressed={data.view === 'results'}>
							Results
						</button>
						{#if data.hasSolution}
							<button name="view" value="solution" aria-pressed={data.view === 'solution'}>
								Solution
							</button>
						{/if}
					</div>
				</form>
			{/if}

			<div class="controls">
				<form method="POST" action="?/previous" use:enhance>
					<button class="secondary" disabled={isFirst}>← Previous</button>
				</form>
				<form method="POST" action="?/next" use:enhance>
					<button class="primary" disabled={isLast}>Next →</button>
				</form>
			</div>

			<div class="danger">
				<form
					method="POST"
					action="?/reset"
					use:enhance={({ cancel }) => {
						if (!confirm('Delete ALL votes and go back to question 1?')) cancel();
					}}
				>
					<button class="ghost-danger">Reset all votes</button>
				</form>
				<form
					method="POST"
					action="?/end"
					use:enhance={({ cancel }) => {
						if (!confirm('End this session? The code stops working, the results stay.')) cancel();
					}}
				>
					<button class="end">End session</button>
				</form>
			</div>
		</section>

		<section class="panel share" aria-label="Join information">
			<div class="share-item">
				<span class="share-label">Code</span>
				<strong class="code">{data.code}</strong>
			</div>
			<div class="share-item grow">
				<span class="share-label">Join link</span>
				<span class="url">{shortJoinUrl}</span>
			</div>
			<a class="open-present" href="/sessions/{data.sessionId}/present" target="_blank">
				Open presenter screen ↗
			</a>
		</section>
	</div>

	<nav class="panel questions" aria-labelledby="list-title">
		<h2 id="list-title">Questions</h2>
		<form method="POST" action="?/goTo" use:enhance>
			<ol>
				{#each data.questions as question, index (question.id)}
					<!-- "done": already shown and answered; the current question is never marked -->
					{@const done = question.votes > 0 && index !== data.index}
					<li>
						<button
							name="index"
							value={index}
							class:done
							aria-current={index === data.index ? 'step' : undefined}
						>
							<span class="number">
								{#if done}
									<span aria-hidden="true">✓</span>
									<span class="sr-only">Question {index + 1}, answered</span>
								{:else}
									{index + 1}
								{/if}
							</span>
							<span class="text">
								<span class="q">{question.text}</span>
								<span class="type">
									{QUESTION_TYPE_INFO[question.type].label}
									{#if question.votes > 0}
										- {question.votes} {question.votes === 1 ? 'answer' : 'answers'}
									{/if}
								</span>
							</span>
						</button>
					</li>
				{/each}
			</ol>
		</form>
	</nav>
</main>

<style>
	.moderate {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(16rem, 24rem);
		align-items: start;
		gap: var(--space-5);
		width: min(100%, 72rem);
		box-sizing: border-box;
		margin: 0 auto;
		padding: var(--space-5);
	}

	.main-column {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		min-width: 0;
	}

	.panel {
		padding: var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		border: 1px solid var(--color-stroke-subtle);
		box-shadow: var(--shadow-card);
	}

	form {
		margin: 0;
	}

	button {
		font: inherit;
	}

	/* ---------- current question ---------- */
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.progress {
		color: var(--color-foreground-secondary);
		font-weight: 600;
	}

	.badge {
		padding: 0.125rem var(--space-3);
		border-radius: var(--radius-full);
		background: var(--color-background-accent-subtle);
		color: var(--color-foreground-accent);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	h1 {
		margin: var(--space-3) 0 var(--space-5);
		font-size: clamp(1.5rem, 3vw, 2rem);
		line-height: 1.25;
		text-wrap: balance;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: var(--space-3);
		margin-bottom: var(--space-5);
	}

	.stat {
		display: flex;
		flex-direction: column;
		padding: var(--space-4);
		border-radius: var(--radius-md);
		background: var(--color-background-secondary);
	}

	.stat-value {
		font-size: 1.75rem;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	/* a word instead of a number: smaller, but on the same baseline */
	.stat-value.word {
		font-size: 1.25rem;
		padding-block: 0.25rem;
	}

	.stat-value.on {
		color: var(--color-foreground-success);
	}

	.stat-label {
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	/* ---------- presenter screen switch ---------- */
	.screen {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin-bottom: var(--space-4);
	}

	.screen-label {
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
		font-weight: 600;
	}

	.segmented {
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
		border: 1px solid var(--color-stroke-default);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.segmented button {
		padding: var(--space-3);
		border-radius: 0;
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font-weight: 600;
	}

	.segmented button + button {
		border-left: 1px solid var(--color-stroke-default);
	}

	.segmented button:hover:not([aria-pressed='true']) {
		background: var(--color-state-secondary-hover);
	}

	.segmented button[aria-pressed='true'] {
		background: var(--color-background-accent-subtle);
		color: var(--color-foreground-accent);
		box-shadow: inset 0 -3px 0 var(--color-stroke-accent);
	}

	/* ---------- navigation ---------- */
	.controls {
		display: grid;
		grid-template-columns: 1fr 1.4fr;
		gap: var(--space-3);
	}

	.controls button {
		width: 100%;
		height: 100%;
		padding: var(--space-4);
		border-radius: var(--radius-md);
		font-weight: 600;
	}

	.primary {
		font-size: 1.0625rem;
	}

	.secondary {
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		border: 1px solid var(--color-stroke-default);
	}

	.secondary:hover:not(:disabled) {
		background: var(--color-state-secondary-hover);
	}

	.secondary:active:not(:disabled) {
		background: var(--color-state-secondary-press);
	}

	.danger {
		margin-top: var(--space-5);
		padding-top: var(--space-4);
		border-top: 1px solid var(--color-stroke-subtle);
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-3);
	}

	.ghost-danger,
	.end {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
		font-size: 0.9375rem;
		font-weight: 600;
	}

	.ghost-danger {
		background: transparent;
		color: var(--color-foreground-attention);
	}

	.ghost-danger:hover {
		background: var(--color-background-attention-subtle);
	}

	.end {
		background: transparent;
		color: var(--color-foreground-attention);
		border: 1px solid var(--color-stroke-attention);
	}

	.end:hover {
		background: var(--color-background-attention);
		color: var(--color-foreground-on-attention);
	}

	/* ---------- join info ---------- */
	.share {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-4) var(--space-6);
		padding-block: var(--space-4);
	}

	.share-item {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.share-item.grow {
		flex: 1;
	}

	.share-label {
		color: var(--color-foreground-secondary);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.code {
		font-size: 1.375rem;
		letter-spacing: 0.1em;
		font-variant-numeric: tabular-nums;
	}

	.url {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 500;
	}

	.open-present {
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--color-stroke-default);
		border-radius: var(--radius-md);
		color: var(--color-foreground-primary);
		font-weight: 600;
		text-decoration: none;
	}

	.open-present:hover {
		background: var(--color-state-secondary-hover);
	}

	/* ---------- question list ---------- */
	.questions {
		position: sticky;
		top: var(--space-5);
		max-height: calc(100dvh - 7rem);
		overflow-y: auto;
		padding: var(--space-4);
	}

	h2 {
		margin: 0 0 var(--space-3);
		padding: 0 var(--space-2);
		font-size: 1rem;
		color: var(--color-foreground-secondary);
	}

	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	ol button {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--color-foreground-primary);
		text-align: start;
	}

	ol button:hover {
		background: var(--color-state-secondary-hover);
	}

	ol button[aria-current='step'] {
		background: var(--color-background-accent-subtle);
	}

	.number {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: var(--color-background-tertiary);
		font-size: 0.8125rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	[aria-current='step'] .number {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	/* questions that were already answered */
	.done .number {
		background: var(--color-background-success);
		color: var(--color-foreground-on-success);
	}

	.done .q {
		color: var(--color-foreground-secondary);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.q {
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.type {
		color: var(--color-foreground-secondary);
		font-size: 0.8125rem;
	}

	@media (max-width: 52rem) {
		.moderate {
			grid-template-columns: 1fr;
			padding: var(--space-4);
		}

		.questions {
			position: static;
			max-height: none;
		}
	}
</style>
