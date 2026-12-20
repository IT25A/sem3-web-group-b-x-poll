<script lang="ts">
	/** The right answer of slider, number, date and time questions: an optional range. */
	import { defaultSolution, type DraftQuestion } from '#lib/editor-draft.ts';

	let { question = $bindable() }: { question: DraftQuestion } = $props();

	function toggle(on: boolean) {
		question.solution = on ? defaultSolution(question.type, question.config) : null;
	}
</script>

<fieldset class="group">
	<legend>Correct answer</legend>
	<label class="check">
		<input
			type="checkbox"
			checked={question.solution !== null}
			onchange={(event) => toggle(event.currentTarget.checked)}
		/>
		Set a correct range
	</label>

	{#if question.solution}
		{@const solution = question.solution}
		<div class="range">
			{#if question.type === 'slider' || question.type === 'number'}
				<label>From <input type="number" step="any" bind:value={solution.min} /></label>
				<label>To <input type="number" step="any" bind:value={solution.max} /></label>
			{:else if question.type === 'date'}
				<label>From <input type="date" bind:value={solution.from} /></label>
				<label>To <input type="date" bind:value={solution.to} /></label>
			{:else if question.type === 'time'}
				<label>From <input type="time" bind:value={solution.from} /></label>
				<label>To <input type="time" bind:value={solution.to} /></label>
			{/if}
		</div>
	{/if}
</fieldset>

<style>
	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: 0.9375rem;
	}

	.range {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 12rem));
		gap: var(--space-3);
		margin-top: var(--space-3);
	}

	.range label {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: 0.875rem;
		font-weight: 600;
	}
</style>
