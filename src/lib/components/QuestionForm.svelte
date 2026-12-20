<script lang="ts">
	/**
	 * The answer fields of a question, without form tag and submit button.
	 * The field names are the ones `answerFromFormData` (answer-validation.ts) expects.
	 */
	import type { PublicQuestionWithOptions } from '#lib/server/db/types.ts';

	let { question }: { question: PublicQuestionWithOptions } = $props();

	// shows the current value of the slider
	let sliderValue = $state('');
</script>

{#if question.type === 'info'}
	<p>There is nothing to answer here.</p>
{:else if question.type === 'single'}
	{#each question.options as option (option.id)}
		<label><input type="radio" name="option" value={option.id} required /> {option.label}</label>
	{/each}
{:else if question.type === 'multiple'}
	{#each question.options as option (option.id)}
		<label><input type="checkbox" name="option" value={option.id} /> {option.label}</label>
	{/each}
	<p class="hint">
		Choose at least {question.config.min}{question.config.max
			? ` and at most ${question.config.max}`
			: ''}.
	</p>
{:else if question.type === 'ranking'}
	<!-- one select per place, the first select is place 1 -->
	{#each question.options as _, place (place)}
		<label>
			Place {place + 1}
			<select name="order">
				{#each question.options as option, index (option.id)}
					<option value={option.id} selected={index === place}>{option.label}</option>
				{/each}
			</select>
		</label>
	{/each}
	<p class="hint">Use every option exactly once.</p>
{:else if question.type === 'points'}
	{#each question.options as option (option.id)}
		<label>
			{option.label}
			<input type="number" name="value:{option.id}" min="0" max={question.config.total} step="1" />
		</label>
	{/each}
	<p class="hint">Distribute exactly {question.config.total} points.</p>
{:else if question.type === 'matrix'}
	{@const scale = Array.from(
		{ length: question.config.scale_max - question.config.scale_min + 1 },
		(_, index) => question.config.scale_min + index
	)}
	{#each question.options as option (option.id)}
		<fieldset>
			<legend>{option.label}</legend>
			{#each scale as value (value)}
				<label><input type="radio" name="value:{option.id}" {value} required /> {value}</label>
			{/each}
		</fieldset>
	{/each}
{:else if question.type === 'slider'}
	{@const { min, max, step } = question.config}
	<label>
		<input
			type="range"
			name="number"
			{min}
			{max}
			{step}
			value={(min + max) / 2}
			oninput={(event) => (sliderValue = event.currentTarget.value)}
		/>
		<output>{sliderValue || (min + max) / 2}</output>
	</label>
{:else if question.type === 'rating'}
	{#each { length: question.config.max } as _, index (index)}
		<label><input type="radio" name="number" value={index + 1} required /> {index + 1}</label>
	{/each}
{:else if question.type === 'number'}
	<label>
		<input
			type="number"
			name="number"
			min={question.config.min ?? undefined}
			max={question.config.max ?? undefined}
			step={question.config.decimals === 0 ? 1 : 1 / 10 ** question.config.decimals}
			required
		/>
		{question.config.unit ?? ''}
	</label>
{:else if question.type === 'text'}
	{#if question.config.multiline}
		<textarea name="text" maxlength={question.config.max_length} required></textarea>
	{:else}
		<input type="text" name="text" maxlength={question.config.max_length} required />
	{/if}
{:else if question.type === 'wordcloud'}
	{#each { length: question.config.max_entries } as _, index (index)}
		<input
			type="text"
			name="texts"
			maxlength={question.config.max_length}
			required={index === 0}
			aria-label="Word {index + 1}"
		/>
	{/each}
	<p class="hint">Up to {question.config.max_entries} words.</p>
{:else if question.type === 'date'}
	<input
		type="date"
		name="date"
		min={question.config.min ?? undefined}
		max={question.config.max ?? undefined}
		required
	/>
{:else if question.type === 'time'}
	<input type="time" name="time" step={question.config.step_minutes * 60} required />
{/if}

<style>
	label {
		display: block;
		margin: 0.5rem 0;
	}
	.hint {
		font-size: 0.9em;
		opacity: 0.7;
	}
</style>
