<script lang="ts">
	import { enhance } from '$app/forms';
	import { useLiveUpdates } from '#lib/live.ts';
	import { QUESTION_TYPE_INFO } from '#lib/question-types.ts';
	import QuestionForm from '#lib/components/QuestionForm.svelte';

	let { data, form } = $props();

	let submitting = $state(false);

	useLiveUpdates(['question']); // participants only care about question changes
</script>

<main class="vote">
	<article class="card">
		<p class="eyebrow">{QUESTION_TYPE_INFO[data.question.type].label}</p>
		<h1>{data.question.question_text}</h1>
		{#if data.question.description}
			<p class="description">{data.question.description}</p>
		{/if}

		{#if data.question.type === 'info'}
			<p class="status">
				<span class="spinner" aria-hidden="true"></span>
				Waiting for the next question…
			</p>
		{:else if data.hasVoted}
			<div class="status done" role="status">
				<span class="check" aria-hidden="true">✓</span>
				<div>
					<strong>Your answer is in.</strong>
					<span>Waiting for the next question…</span>
				</div>
			</div>
		{:else}
			<!-- the key resets the fields when the question changes -->
			{#key data.question.id}
				<form
					method="POST"
					use:enhance={() => {
						submitting = true;
						return async ({ update }) => {
							await update();
							submitting = false;
						};
					}}
				>
					<input type="hidden" name="questionId" value={data.question.id} />
					<div class="fields">
						<QuestionForm question={data.question} />
					</div>

					{#if form?.message}
						<p class="error" role="alert">{form.message}</p>
					{/if}

					<button class="submit" disabled={submitting}>
						{submitting ? 'Sending…' : 'Send answer'}
					</button>
				</form>
			{/key}
		{/if}
	</article>
</main>

<style>
	.vote {
		flex: 1;
		display: flex;
		justify-content: center;
		align-items: flex-start;
		padding: var(--space-5) var(--space-4) var(--space-8);
	}

	.card {
		width: 100%;
		max-width: 34rem;
		box-sizing: border-box;
		padding: var(--space-6) var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		border: 1px solid var(--color-stroke-subtle);
		box-shadow: var(--shadow-card);
	}

	.eyebrow {
		margin: 0 0 var(--space-2);
		color: var(--color-foreground-accent);
		font-size: 0.8125rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0;
		font-size: clamp(1.375rem, 5vw, 1.75rem);
		line-height: 1.25;
		text-wrap: balance;
	}

	.description {
		margin: var(--space-3) 0 0;
		color: var(--color-foreground-secondary);
	}

	form {
		margin-top: var(--space-5);
	}

	.fields {
		margin-bottom: var(--space-5);
	}

	.submit {
		width: 100%;
		padding: var(--space-4);
		border-radius: var(--radius-md);
		font: inherit;
		font-size: 1.0625rem;
		font-weight: 600;
		transition: background-color 0.15s;
	}

	.error {
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
		background: var(--color-background-attention-subtle);
		color: var(--color-foreground-attention);
		font-size: 0.9375rem;
	}

	.status {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: var(--space-5) 0 0;
		padding: var(--space-4);
		border-radius: var(--radius-md);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-secondary);
	}

	.status.done {
		background: var(--color-background-success-subtle);
		color: var(--color-foreground-primary);
	}

	.status.done div {
		display: flex;
		flex-direction: column;
	}

	.status.done span:not(.check) {
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.check {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 50%;
		background: var(--color-background-success);
		color: var(--color-foreground-on-success);
		font-weight: 700;
	}

	.spinner {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		border: 2px solid var(--color-stroke-default);
		border-top-color: var(--color-foreground-accent);
		animation: spin 0.9s linear infinite;
	}

	@keyframes spin {
		to {
			rotate: 1turn;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.spinner {
			animation-duration: 3s;
		}
	}
</style>
