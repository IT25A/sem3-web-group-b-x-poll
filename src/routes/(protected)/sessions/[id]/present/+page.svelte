<script lang="ts">
	import { useLiveUpdates } from '#lib/live.ts';
	import { QUESTION_TYPE_INFO } from '#lib/question-types.ts';
	import JoinPanel from '#lib/components/JoinPanel.svelte';
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();

	useLiveUpdates(['question', 'votes', 'results']);

	const correctLabels = $derived(
		!data.ended && data.solution
			? data.question.options
					.filter((option) => data.solution?.optionIds.includes(option.id))
					.map((option) => option.label)
			: []
	);
	const correctIds = $derived(new Set(data.ended ? [] : (data.solution?.optionIds ?? [])));
</script>

{#if data.ended}
	<main class="ended">
		<section class="stage centered">
			<p class="eyebrow">Session ended</p>
			<h1>Thank you for participating!</h1>
			<p class="description">The poll “{data.pollTitle}” is over.</p>
		</section>
	</main>
{:else}
	<main class="present">
		<section class="stage">
			<p class="eyebrow">{QUESTION_TYPE_INFO[data.question.type].label}</p>
			<h1>{data.question.question_text}</h1>
			{#if data.question.description}
				<p class="description">{data.question.description}</p>
			{/if}

			<div class="content">
				{#if data.results}
					<QuestionResults question={data.question} results={data.results} />
				{:else if data.question.options.length > 0}
					<ol class="options">
						{#each data.question.options as option, index (option.id)}
							<li class:correct={correctIds.has(option.id)}>
								<span class="letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
								{option.label}
							</li>
						{/each}
					</ol>
				{/if}

				{#if data.solution}
					{@const range = data.solution.range}
					<div class="solution" role="status">
						<span class="solution-label">Correct answer</span>
						{#if correctLabels.length > 0}
							<strong>{correctLabels.join(', ')}</strong>
						{/if}
						{#if range}
							<strong>
								{'min' in range ? `${range.min} – ${range.max}` : `${range.from} – ${range.to}`}
							</strong>
						{/if}
					</div>
				{/if}
			</div>
		</section>

		<JoinPanel
			qrSvg={data.qrSvg}
			joinUrl={data.joinUrl}
			code={data.code}
			answers={data.question.type === 'info' ? null : data.totalVotes}
		/>
	</main>
{/if}

<style>
	.present {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) clamp(14rem, 22vw, 20rem);
		gap: var(--space-6);
		padding: var(--space-6);
	}

	.ended {
		flex: 1;
		display: grid;
		padding: var(--space-6);
	}

	.stage {
		display: flex;
		flex-direction: column;
		min-width: 0;
		padding: clamp(var(--space-5), 4vw, var(--space-8));
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.stage.centered {
		justify-content: center;
		align-items: center;
		text-align: center;
	}

	.eyebrow {
		margin: 0 0 var(--space-3);
		color: var(--color-foreground-accent);
		font-size: clamp(0.875rem, 1.2vw, 1.125rem);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		font-size: clamp(2rem, 4vw, 3.75rem);
		line-height: 1.15;
		letter-spacing: -0.01em;
		text-wrap: balance;
	}

	.description {
		margin: var(--space-4) 0 0;
		max-width: 60ch;
		color: var(--color-foreground-secondary);
		font-size: clamp(1.125rem, 1.6vw, 1.5rem);
	}

	.content {
		margin-top: clamp(var(--space-5), 4vh, var(--space-8));
		font-size: clamp(1rem, 1.5vw, 1.375rem);
	}

	.options {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: var(--space-4);
	}

	.options li {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-4) var(--space-5);
		border-radius: var(--radius-md);
		background: var(--color-background-secondary);
		border: 1px solid var(--color-stroke-subtle);
		font-weight: 500;
	}

	.options li.correct {
		border-color: var(--color-stroke-success);
		background: var(--color-background-success-subtle);
	}

	.letter {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.25em;
		height: 2.25em;
		border-radius: var(--radius-sm);
		background: var(--color-background-accent-subtle);
		color: var(--color-foreground-accent);
		font-weight: 700;
	}

	.correct .letter {
		background: var(--color-background-success);
		color: var(--color-foreground-on-success);
	}

	/* the revealed solution, under the options or results */
	.solution {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.4em 1em;
		margin-top: 1.4em;
		padding: 0.8em 1.1em;
		border-left: 0.3em solid var(--color-stroke-success);
		background: var(--color-background-success-subtle);
	}

	.solution-label {
		color: var(--color-foreground-success);
		font-size: 0.8em;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.solution strong {
		font-size: 1.15em;
	}

	@media (max-width: 48rem) {
		.present {
			grid-template-columns: 1fr;
			padding: var(--space-4);
			gap: var(--space-4);
		}

		.ended {
			padding: var(--space-4);
		}
	}
</style>
