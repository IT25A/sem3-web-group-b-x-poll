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

	let {
		question = $bindable(),
		index,
		total,
		locked,
		issues,
		onmove,
		onremove,
		onduplicate
	}: Props = $props();

	const info = $derived(QUESTION_TYPE_INFO[question.type]);

	/** Changes the type; asks first if something the user entered would be lost. */
	function onTypeChange(select: HTMLSelectElement) {
		const type = select.value as QuestionType;
		if (
			losesDataOnChange(question, type) &&
			!confirm('Changing the type loses settings, solution or options. Continue?')
		) {
			select.value = question.type;
			return;
		}
		question = changeType(question, type);
	}

	/** Marks an option as correct (for single choice all others are unmarked) or unmarks it. */
	function toggleCorrect(optionIndex: number) {
		const wasCorrect = question.options[optionIndex].is_correct;
		if (question.type === 'single')
			question.options.forEach((option) => (option.is_correct = false));
		question.options[optionIndex].is_correct = !wasCorrect;
	}
</script>

<details open class="question" class:invalid={issues.length > 0}>
	<summary>
		<span class="number" aria-hidden="true">{index + 1}</span>
		<span class="summary-text">
			<span class="type">{info.label}</span>
			<span class="text">{question.question_text.trim() || 'Untitled question'}</span>
		</span>
		{#if issues.length > 0}<span class="badge">{issues.length} to fix</span>{/if}
	</summary>

	<div class="body">
		<div class="top">
			<label class="field type-field">
				Type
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
			{#if !locked}
				<div class="tools" role="group" aria-label="Question {index + 1}">
					<button
						type="button"
						class="icon"
						onclick={() => onmove(-1)}
						disabled={index === 0}
						aria-label="Move up"
						title="Move up">↑</button
					>
					<button
						type="button"
						class="icon"
						onclick={() => onmove(1)}
						disabled={index === total - 1}
						aria-label="Move down"
						title="Move down">↓</button
					>
					<button type="button" class="tool" onclick={onduplicate}>Duplicate</button>
					<button type="button" class="tool danger" onclick={onremove}>Delete</button>
				</div>
			{/if}
		</div>

		<label class="field">
			{question.type === 'info' ? 'Slide title' : 'Question'}
			<input type="text" maxlength="500" bind:value={question.question_text} />
		</label>

		<label class="field">
			{#if question.type === 'info'}
				Slide text
			{:else}
				<span>Hint <span class="optional">(optional)</span></span>
			{/if}
			<textarea rows="2" maxlength="2000" bind:value={question.description}></textarea>
		</label>

		<ConfigFields type={question.type} bind:config={question.config} disabled={locked} />

		{#if info.options.max > 0}
			<fieldset class="group">
				<legend>
					Options
					<span class="optional">
						({info.options.min}{info.options.max > info.options.min
							? `–${info.options.max}`
							: ''}{info.solution === 'options' ? ', tick the correct ones' : ''})
					</span>
				</legend>
				<div class="options">
					{#each question.options as option, i (option.key)}
						<div class="option" class:correct={option.is_correct}>
							{#if info.solution === 'options'}
								<input
									type="checkbox"
									checked={option.is_correct}
									onchange={() => toggleCorrect(i)}
									aria-label="Option {i + 1} is correct"
									title="Correct answer"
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
									class="icon"
									aria-label="Move option {i + 1} up"
									disabled={i === 0}
									onclick={() => moveItem(question.options, i, i - 1)}>↑</button
								>
								<button
									type="button"
									class="icon"
									aria-label="Move option {i + 1} down"
									disabled={i === question.options.length - 1}
									onclick={() => moveItem(question.options, i, i + 1)}>↓</button
								>
								<button
									type="button"
									class="icon"
									aria-label="Remove option {i + 1}"
									disabled={question.options.length <= info.options.min}
									onclick={() => question.options.splice(i, 1)}>✕</button
								>
							{/if}
						</div>
					{/each}
				</div>
				{#if !locked}
					<button
						type="button"
						class="add-option"
						disabled={question.options.length >= info.options.max}
						onclick={() => question.options.push(newOption())}
					>
						+ Add option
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
	</div>
</details>

<style>
	.question {
		border: 1px solid var(--color-stroke-subtle);
		border-left: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.question.invalid {
		border-color: var(--color-stroke-attention);
	}

	summary {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		cursor: pointer;
		list-style: none;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary::after {
		content: '▾';
		margin-left: auto;
		color: var(--color-foreground-secondary);
		transition: transform 0.15s;
	}

	.question:not([open]) summary::after {
		transform: rotate(-90deg);
	}

	.question[open] summary {
		border-bottom: 1px solid var(--color-stroke-subtle);
	}

	.number {
		display: grid;
		flex: none;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 50%;
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font-size: 0.875rem;
		font-weight: 700;
	}

	.summary-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.type {
		color: var(--color-foreground-accent);
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.text {
		overflow: hidden;
		font-weight: 600;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.badge {
		flex: none;
		padding: 0 var(--space-2);
		background: var(--color-background-attention-subtle);
		color: var(--color-foreground-attention);
		font-size: 0.8125rem;
		font-weight: 600;
	}

	.body {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-4);
	}

	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.type-field {
		flex: 0 1 16rem;
	}

	.tools {
		display: flex;
		gap: var(--space-1);
	}

	.icon,
	.tool,
	.add-option {
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-stroke-default);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font: inherit;
		font-size: 0.875rem;
		font-weight: 600;
		cursor: pointer;
	}

	.icon {
		width: 2.25rem;
		padding-inline: 0;
	}

	.icon:hover:not(:disabled),
	.tool:hover:not(:disabled),
	.add-option:hover:not(:disabled) {
		background: var(--color-state-secondary-hover);
	}

	.tool.danger {
		color: var(--color-foreground-attention);
	}

	.tool.danger:hover {
		background: var(--color-background-attention-subtle);
	}

	:is(.icon, .tool, .add-option):disabled {
		cursor: default;
		opacity: 0.4;
	}

	.optional {
		color: var(--color-foreground-secondary);
		font-weight: 400;
	}

	/* fieldsets of this card and of ConfigFields / SolutionFields */
	.body :global(fieldset.group) {
		margin: 0;
		padding: var(--space-3) var(--space-4) var(--space-4);
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-secondary);
	}

	.body :global(fieldset.group legend) {
		padding: 0 var(--space-2);
		font-size: 0.9375rem;
		font-weight: 600;
	}

	.options {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.option {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.option input[type='text'] {
		flex: 1;
	}

	.option.correct input[type='text'] {
		border-color: var(--color-stroke-success);
	}

	.option .icon {
		align-self: stretch;
	}

	.add-option {
		margin-top: var(--space-3);
	}

	.errors {
		margin: 0;
		padding: var(--space-3) var(--space-3) var(--space-3) var(--space-6);
		background: var(--color-background-attention-subtle);
		color: var(--color-foreground-attention);
		font-size: 0.9375rem;
	}
</style>
