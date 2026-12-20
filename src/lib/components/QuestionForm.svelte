<script lang="ts">
	/**
	 * The answer fields of a question, without form tag and submit button.
	 * The field names are the ones `answerFromFormData` (answer-validation.ts) expects.
	 */
	import type { PublicQuestionWithOptions } from '#lib/server/db/types.ts';
	import RankingInput from './RankingInput.svelte';

	let { question }: { question: PublicQuestionWithOptions } = $props();

	// shows the current value of the slider
	let sliderValue = $state('');

	// multiple choice: the checked option ids; once `max` are checked the others are locked
	let selected = $state<number[]>([]);
	const maxReached = $derived(
		question.type === 'multiple' &&
			question.config.max !== null &&
			selected.length >= question.config.max
	);
</script>

{#if question.type === 'info'}
	<p class="hint">There is nothing to answer here.</p>
{:else if question.type === 'single'}
	<div class="choices">
		{#each question.options as option (option.id)}
			<label class="choice">
				<input type="radio" name="option" value={option.id} required />
				<span>{option.label}</span>
			</label>
		{/each}
	</div>
{:else if question.type === 'multiple'}
	{@const { min, max } = question.config}
	<p class="hint" aria-live="polite">
		{#if max === null}
			Choose at least {min}.
		{:else if min === max}
			Choose {max}.
		{:else}
			Choose {min === 0 ? 'up to' : `${min} to`} {max}.
		{/if}
		{#if max !== null}<span class="counter" class:full={maxReached}
				>{selected.length} / {max} selected</span
			>{/if}
	</p>
	<div class="choices">
		{#each question.options as option (option.id)}
			<label class="choice">
				<input
					type="checkbox"
					name="option"
					value={option.id}
					bind:group={selected}
					disabled={maxReached && !selected.includes(option.id)}
				/>
				<span>{option.label}</span>
			</label>
		{/each}
	</div>
{:else if question.type === 'ranking'}
	<p class="hint">Drag the options into your order, your favourite at the top.</p>
	<RankingInput options={question.options} />
{:else if question.type === 'points'}
	<p class="hint">Distribute exactly {question.config.total} points.</p>
	<div class="stack">
		{#each question.options as option (option.id)}
			<label class="row">
				<span class="row-label">{option.label}</span>
				<input
					class="control narrow"
					type="number"
					name="value:{option.id}"
					min="0"
					max={question.config.total}
					step="1"
					inputmode="numeric"
				/>
			</label>
		{/each}
	</div>
{:else if question.type === 'matrix'}
	{@const scale = Array.from(
		{ length: question.config.scale_max - question.config.scale_min + 1 },
		(_, index) => question.config.scale_min + index
	)}
	<div class="stack">
		{#each question.options as option (option.id)}
			<fieldset class="matrix-row">
				<legend>{option.label}</legend>
				<div class="scale">
					{#each scale as value (value)}
						<label class="pill">
							<input type="radio" name="value:{option.id}" {value} required />
							<span>{value}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/each}
	</div>
{:else if question.type === 'slider'}
	{@const { min, max, step } = question.config}
	<label class="slider">
		<output>{sliderValue || (min + max) / 2}</output>
		<input
			type="range"
			name="number"
			{min}
			{max}
			{step}
			value={(min + max) / 2}
			oninput={(event) => (sliderValue = event.currentTarget.value)}
		/>
		<span class="range-ends" aria-hidden="true"><span>{min}</span><span>{max}</span></span>
	</label>
{:else if question.type === 'rating'}
	<div class="scale">
		{#each { length: question.config.max } as _, index (index)}
			<label class="pill">
				<input type="radio" name="number" value={index + 1} required />
				<span>{index + 1}</span>
			</label>
		{/each}
	</div>
{:else if question.type === 'number'}
	<label class="row">
		<input
			class="control"
			type="number"
			name="number"
			min={question.config.min ?? undefined}
			max={question.config.max ?? undefined}
			step={question.config.decimals === 0 ? 1 : 1 / 10 ** question.config.decimals}
			inputmode="decimal"
			required
		/>
		{#if question.config.unit}<span class="unit">{question.config.unit}</span>{/if}
	</label>
{:else if question.type === 'text'}
	{#if question.config.multiline}
		<textarea
			class="control"
			name="text"
			rows="4"
			maxlength={question.config.max_length}
			aria-label="Your answer"
			required></textarea>
	{:else}
		<input
			class="control"
			type="text"
			name="text"
			maxlength={question.config.max_length}
			aria-label="Your answer"
			required
		/>
	{/if}
{:else if question.type === 'wordcloud'}
	<p class="hint">Up to {question.config.max_entries} words.</p>
	<div class="stack">
		{#each { length: question.config.max_entries } as _, index (index)}
			<input
				class="control"
				type="text"
				name="texts"
				maxlength={question.config.max_length}
				required={index === 0}
				aria-label="Word {index + 1}"
				placeholder="Word {index + 1}"
			/>
		{/each}
	</div>
{:else if question.type === 'date'}
	<input
		class="control"
		type="date"
		name="date"
		min={question.config.min ?? undefined}
		max={question.config.max ?? undefined}
		aria-label="Date"
		required
	/>
{:else if question.type === 'time'}
	<input
		class="control"
		type="time"
		name="time"
		step={question.config.step_minutes * 60}
		aria-label="Time"
		required
	/>
{/if}

<style>
	.hint {
		margin: 0 0 var(--space-3, 0.75rem);
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.counter {
		float: right;
		padding: 0 var(--space-2, 0.5rem);
		border-radius: var(--radius-full, 999px);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-primary);
		font-size: 0.8125rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		transition: background-color 0.15s;
	}

	.counter.full {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.stack,
	.choices {
		display: flex;
		flex-direction: column;
		gap: var(--space-2, 0.5rem);
	}

	/* ---------- text-like inputs ---------- */
	.control {
		width: 100%;
		box-sizing: border-box;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		border-radius: var(--radius-md, 0.75rem);
		font: inherit;
		font-size: 1.0625rem;
	}

	.control.narrow {
		width: 6.5rem;
		flex: none;
		text-align: end;
	}

	textarea.control {
		resize: vertical;
	}

	/* ---------- single / multiple choice: whole row is the target ---------- */
	.choice {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-4, 1rem);
		border-radius: var(--radius-md, 0.75rem);
		border: 1.5px solid var(--color-stroke-default);
		background: var(--color-background-primary);
		cursor: pointer;
		font-weight: 500;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}

	.choice:hover {
		border-color: var(--color-stroke-strong);
	}

	.choice:has(input:checked) {
		border-color: var(--color-stroke-accent);
		background: var(--color-background-accent-subtle);
	}

	/* multiple choice with the maximum already checked: the rest is locked */
	.choice:has(input:disabled) {
		cursor: not-allowed;
		opacity: 0.45;
		border-color: var(--color-stroke-subtle);
	}

	.choice:has(input:focus-visible) {
		outline: 2px solid var(--color-stroke-focus);
		outline-offset: 2px;
	}

	.choice input {
		flex: none;
		width: 1.25rem;
		height: 1.25rem;
		margin: 0;
	}

	/* ---------- label + field rows (ranking, points, number) ---------- */
	.row {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
	}

	.row-label {
		flex: 1;
		font-weight: 500;
	}

	.unit {
		color: var(--color-foreground-secondary);
		font-weight: 600;
	}

	/* ---------- rating / matrix: row of numbered pills ---------- */
	.scale {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2, 0.5rem);
	}

	.pill {
		flex: 1 1 2.75rem;
		position: relative;
	}

	/* the radio stays in the DOM for forms and screen readers, the span is the visual */
	.pill input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.pill span {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: var(--radius-sm, 0.5rem);
		border: 1.5px solid var(--color-stroke-default);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}

	.pill:hover span {
		border-color: var(--color-stroke-strong);
	}

	.pill input:checked + span {
		background: var(--color-background-accent);
		border-color: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.pill input:focus-visible + span {
		outline: 2px solid var(--color-stroke-focus);
		outline-offset: 2px;
	}

	.matrix-row {
		margin: 0;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem) var(--space-4, 1rem);
		border-radius: var(--radius-md, 0.75rem);
	}

	.matrix-row legend {
		/* a legend sits in the top border, auto margins centre it there */
		margin-inline: auto;
		padding: 0 var(--space-2, 0.5rem);
		color: var(--color-foreground-primary);
		font-weight: 600;
	}

	/* ---------- slider ---------- */
	.slider {
		display: flex;
		flex-direction: column;
		gap: var(--space-2, 0.5rem);
	}

	.slider output {
		align-self: center;
		font-size: 2.5rem;
		font-weight: 800;
		line-height: 1;
		color: var(--color-foreground-accent);
		font-variant-numeric: tabular-nums;
	}

	.slider input {
		width: 100%;
		height: 2rem;
		margin: 0;
	}

	.range-ends {
		display: flex;
		justify-content: space-between;
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}
</style>
