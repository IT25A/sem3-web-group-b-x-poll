<script lang="ts">
	import { useLiveUpdates } from '#lib/live.ts';
	import { QUESTION_TYPE_INFO } from '#lib/question-types.ts';
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();

	// "https://host/poll/vote" → "host/poll/vote", easier to read from the back row
	const shortUrl = $derived(data.joinUrl.replace(/^https?:\/\//, ''));

	useLiveUpdates(['question', 'votes', 'results']);
</script>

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
						<li>
							<span class="letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
							{option.label}
						</li>
					{/each}
				</ol>
			{/if}
		</div>
	</section>

	<aside class="join">
		<p class="join-title">Join and vote</p>
		<!-- the SVG is generated on the server by the qrcode package -->
		<div class="qr">{@html data.qrSvg}</div>
		<p class="url">{shortUrl}</p>

		{#if data.question.type !== 'info'}
			<div class="counter">
				<span class="count">{data.totalVotes}</span>
				<span class="count-label">{data.totalVotes === 1 ? 'answer' : 'answers'}</span>
			</div>
		{/if}
	</aside>
</main>

<style>
	.present {
		flex: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) clamp(14rem, 22vw, 20rem);
		gap: var(--space-6);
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

	.join {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
		align-self: start;
		position: sticky;
		top: var(--space-6);
		padding: var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
		text-align: center;
	}

	.join-title {
		margin: 0;
		font-weight: 700;
		font-size: 1.125rem;
	}

	/* QR codes need dark modules on a light background, also in dark mode */
	.qr {
		width: 100%;
		padding: var(--space-3);
		box-sizing: border-box;
		border-radius: var(--radius-md);
		background: white;
	}

	.qr :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.url {
		margin: 0;
		font-weight: 600;
		color: var(--color-foreground-accent);
		overflow-wrap: anywhere;
	}

	.counter {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		margin-top: var(--space-2);
		padding-top: var(--space-4);
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.count {
		font-size: clamp(2.5rem, 4vw, 3.5rem);
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.count-label {
		color: var(--color-foreground-secondary);
	}

	@media (max-width: 48rem) {
		.present {
			grid-template-columns: 1fr;
			padding: var(--space-4);
			gap: var(--space-4);
		}

		.join {
			position: static;
		}

		.qr {
			max-width: 14rem;
		}
	}
</style>
