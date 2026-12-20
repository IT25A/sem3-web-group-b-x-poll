<script lang="ts">
	/** The right answer of slider, number, date and time questions: an optional range. */
	import { defaultSolution, type DraftQuestion } from '#lib/editor-draft.ts';

	let { question = $bindable() }: { question: DraftQuestion } = $props();

	function toggle(on: boolean) {
		question.solution = on ? defaultSolution(question.type, question.config) : null;
	}
</script>

<fieldset>
	<legend>Richtige Antwort</legend>
	<label>
		<input
			type="checkbox"
			checked={question.solution !== null}
			onchange={(event) => toggle(event.currentTarget.checked)}
		/>
		Richtigen Bereich festlegen
	</label>

	{#if question.solution}
		{@const solution = question.solution}
		{#if question.type === 'slider' || question.type === 'number'}
			<label>von <input type="number" step="any" bind:value={solution.min} /></label>
			<label>bis <input type="number" step="any" bind:value={solution.max} /></label>
		{:else if question.type === 'date'}
			<label>von <input type="date" bind:value={solution.from} /></label>
			<label>bis <input type="date" bind:value={solution.to} /></label>
		{:else if question.type === 'time'}
			<label>von <input type="time" bind:value={solution.from} /></label>
			<label>bis <input type="time" bind:value={solution.to} /></label>
		{/if}
	{/if}
</fieldset>

<style>
	label {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		margin-inline-end: 1rem;
	}
</style>
