<script lang="ts">
	import { QUESTION_TYPE_INFO } from '#lib/question-types.ts';
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();

	const started = $derived(
		new Date(data.session.created_at).toLocaleString('en-GB', {
			dateStyle: 'medium',
			timeStyle: 'short'
		})
	);
</script>

<main class="results">
	<header class="head">
		<a href="/dashboard" class="back">← Zurück zum Dashboard</a>
		<p class="eyebrow">Results</p>
		<h1>{data.session.poll_title}</h1>

		<dl class="facts">
			<div>
				<dt>Participants</dt>
				<dd>{data.participants}</dd>
			</div>
			<div>
				<dt>Questions</dt>
				<dd>{data.questions.length}</dd>
			</div>
			<div>
				<dt>Started</dt>
				<dd class="word">{started}</dd>
			</div>
			<div>
				<dt>Status</dt>
				<dd class="word" class:live={data.isActive}>
					{data.isActive ? `Running · ${data.session.join_code}` : 'Ended'}
				</dd>
			</div>
		</dl>

		{#if data.isActive}
			<a class="to-moderate" href="/sessions/{data.session.id}/moderate">
				Back to the moderator view →
			</a>
		{/if}
	</header>

	<ol class="list">
		{#each data.questions as { question, results }, index (question.id)}
			<li class="card">
				<div class="meta">
					<span class="number">{index + 1}</span>
					<span class="type">{QUESTION_TYPE_INFO[question.type].label}</span>
					{#if results.kind !== 'none'}
						<span class="count">
							{results.total}
							{results.total === 1 ? 'answer' : 'answers'}
						</span>
					{/if}
				</div>
				<h2>{question.question_text}</h2>
				{#if question.description}
					<p class="description">{question.description}</p>
				{/if}

				{#if results.kind !== 'none'}
					<div class="chart">
						<QuestionResults {question} {results} />
					</div>
					{#if 'inSolution' in results && results.inSolution !== undefined}
						<p class="solution">
							<strong>{results.inSolution} of {results.total}</strong>
							{results.total === 1 ? 'answer is' : 'answers are'} in the correct range.
						</p>
					{/if}
				{/if}
			</li>
		{/each}
	</ol>
</main>

<style>
	.results {
		flex: 1;
		width: min(100%, 56rem);
		box-sizing: border-box;
		margin: 0 auto;
		padding: var(--space-5) var(--space-4) var(--space-8);
	}

	.back,
	.to-moderate {
		display: inline-block;
		color: var(--color-foreground-secondary);
		font-weight: 600;
		text-decoration: none;
	}

	.back:hover,
	.to-moderate:hover {
		color: var(--color-foreground-primary);
		text-decoration: underline;
	}

	.head {
		margin-bottom: var(--space-6);
	}

	.eyebrow {
		margin: var(--space-5) 0 var(--space-2);
		color: var(--color-foreground-accent);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		font-size: clamp(1.75rem, 4vw, 2.5rem);
		line-height: 1.2;
		text-wrap: balance;
	}

	.facts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: var(--space-3);
		margin: var(--space-5) 0 var(--space-4);
	}

	.facts div {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--color-background-primary);
		border: 1px solid var(--color-stroke-subtle);
	}

	dt {
		color: var(--color-foreground-secondary);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	dd {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	dd.word {
		font-size: 1rem;
		font-weight: 600;
		padding-block: 0.3rem;
	}

	dd.live {
		color: var(--color-foreground-success);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.card {
		padding: var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		border: 1px solid var(--color-stroke-subtle);
		box-shadow: var(--shadow-card);
	}

	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.number {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: var(--color-background-tertiary);
		font-size: 0.8125rem;
		font-weight: 700;
	}

	.type {
		color: var(--color-foreground-accent);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.count {
		margin-left: auto;
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	h2 {
		margin: var(--space-3) 0 0;
		font-size: 1.25rem;
		line-height: 1.3;
	}

	.description {
		margin: var(--space-2) 0 0;
		color: var(--color-foreground-secondary);
	}

	.chart {
		margin-top: var(--space-5);
	}

	.solution {
		margin: var(--space-4) 0 0;
		padding: var(--space-3) var(--space-4);
		border-left: 3px solid var(--color-stroke-success);
		background: var(--color-background-success-subtle);
	}
</style>
