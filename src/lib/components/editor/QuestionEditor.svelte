<script lang="ts">
	/**
	 * One question in the editor: type, texts, settings, options and solution.
	 * With `locked` (the poll was already run in a session) only texts, correct options and
	 * solutions can be changed, everything that defines the structure is disabled.
	 */
	import {
		QUESTION_TYPES,
		QUESTION_TYPE_INFO,
		type Issue,
		type QuestionType
	} from '#lib/question-types.ts';
	import {
		changeType,
		losesDataOnChange,
		moveItem,
		newOption,
		type DraftQuestion
	} from '#lib/editor-draft.ts';
	import ConfigFields from './ConfigFields.svelte';
	import SolutionFields from './SolutionFields.svelte';

	interface Props {
		question: DraftQuestion;
		index: number;
		total: number;
		locked: boolean;
		/** the issues of this question, paths relative to the question (`config.max`) */
		issues: Issue[];
		onmove: (delta: number) => void;
		onremove: () => void;
		onduplicate: () => void;
	}

	let { question = $bindable(), index, total, locked, issues, onmove, onremove, onduplicate }: Props =
		$props();

	const info = $derived(QUESTION_TYPE_INFO[question.type]);

	/** Changes the type; asks first if something the user entered would be lost. */
	function onTypeChange(select: HTMLSelectElement) {
		const type = select.value as QuestionType;
		if (
			losesDataOnChange(question, type) &&
			!confirm('Beim Wechsel des Typs gehen Einstellungen, Lösung oder Optionen verloren. Fortfahren?')
		) {
			select.value = question.type;
			return;
		}
		question = changeType(question, type);
	}

	/** Marks an option as correct (for single choice all others are unmarked) or unmarks it. */
	function toggleCorrect(optionIndex: number) {
		const wasCorrect = question.options[optionIndex].is_correct;
		if (question.type === 'single') question.options.forEach((option) => (option.is_correct = false));
		question.options[optionIndex].is_correct = !wasCorrect;
	}
</script>

<details open class="question" class:invalid={issues.length > 0}>
	<summary>
		<strong>{index + 1}. {info.label}</strong>
		{question.question_text}
	</summary>

	<div class="actions">
		{#if !locked}
			<button type="button" onclick={() => onmove(-1)} disabled={index === 0}>↑ Hoch</button>
			<button type="button" onclick={() => onmove(1)} disabled={index === total - 1}>↓ Runter</button>
			<button type="button" onclick={onduplicate}>Duplizieren</button>
			<button type="button" onclick={onremove}>Löschen</button>
		{/if}
	</div>

	<label class="block">
		Typ
		<select
			value={question.type}
			disabled={locked}
			onchange={(event) => onTypeChange(event.currentTarget)}
		>
			{#each QUESTION_TYPES as type (type)}
				<option value={type}>{QUESTION_TYPE_INFO[type].label}</option>
			{/each}
		</select>
	</label>

	<label class="block">
		{question.type === 'info' ? 'Titel der Folie' : 'Frage'}
		<input type="text" maxlength="500" bind:value={question.question_text} />
	</label>

	<label class="block">
		{question.type === 'info' ? 'Text der Folie' : 'Hinweis (optional)'}
		<textarea rows="2" maxlength="2000" bind:value={question.description}></textarea>
	</label>

	<ConfigFields type={question.type} bind:config={question.config} disabled={locked} />

	{#if info.options.max > 0}
		<fieldset>
			<legend>
				Optionen ({info.options.min}{info.options.max > info.options.min
					? ` bis ${info.options.max}`
					: ''})
			</legend>
			{#each question.options as option, i (option.key)}
				<div class="option">
					{#if info.solution === 'options'}
						<input
							type="checkbox"
							checked={option.is_correct}
							onchange={() => toggleCorrect(i)}
							aria-label="Option {i + 1} ist richtig"
							title="richtige Antwort"
						/>
					{/if}
					<input
						type="text"
						maxlength="200"
						placeholder="Option {i + 1}"
						aria-label="Option {i + 1}"
						bind:value={option.label}
					/>
					{#if !locked}
						<button
							type="button"
							aria-label="Option nach oben"
							disabled={i === 0}
							onclick={() => moveItem(question.options, i, i - 1)}>↑</button
						>
						<button
							type="button"
							aria-label="Option nach unten"
							disabled={i === question.options.length - 1}
							onclick={() => moveItem(question.options, i, i + 1)}>↓</button
						>
						<button
							type="button"
							aria-label="Option entfernen"
							disabled={question.options.length <= info.options.min}
							onclick={() => question.options.splice(i, 1)}>✕</button
						>
					{/if}
				</div>
			{/each}
			{#if !locked}
				<button
					type="button"
					disabled={question.options.length >= info.options.max}
					onclick={() => question.options.push(newOption())}
				>
					Option hinzufügen
				</button>
			{/if}
		</fieldset>
	{/if}

	{#if info.solution === 'range'}
		<SolutionFields bind:question />
	{/if}

	{#if issues.length > 0}
		<ul class="errors">
			{#each issues as issue (issue.path + issue.message)}
				<li>{issue.path ? `${issue.path}: ` : ''}{issue.message}</li>
			{/each}
		</ul>
	{/if}
</details>

<style>
	.question {
		padding: 0.75rem 1rem;
		margin-block-end: 1rem;
		border: 1px solid var(--color-stroke-subtle);
		border-radius: 0.5rem;
		background: var(--color-background-secondary);
	}
	.question.invalid {
		border-color: var(--color-stroke-attention);
	}
	summary {
		cursor: pointer;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-block: 0.5rem;
	}
	.block {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin-block: 0.5rem;
	}
	.option {
		display: flex;
		gap: 0.5rem;
		margin-block-end: 0.25rem;
	}
	.option input[type='text'] {
		flex: 1;
	}
	fieldset {
		margin-block: 0.5rem;
	}
	.errors {
		color: var(--color-foreground-attention);
		margin: 0.5rem 0 0;
		padding-inline-start: 1.25rem;
	}
</style>
