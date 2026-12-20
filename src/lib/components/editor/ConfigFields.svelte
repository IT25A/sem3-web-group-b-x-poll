<script lang="ts">
	/** The settings of a question (`config`), one set of fields per question type. */
	import { TIME_STEPS, type QuestionType } from '#lib/question-types.ts';

	let {
		type,
		config = $bindable(),
		disabled = false
	}: { type: QuestionType; config: Record<string, any>; disabled?: boolean } = $props();
</script>

<!-- single, ranking and info have no settings -->
{#if type !== 'info' && type !== 'single' && type !== 'ranking'}
	<fieldset class="group" {disabled}>
		<legend>Settings</legend>
		<div class="grid">
			{#if type === 'multiple'}
				<label>At least <input type="number" min="0" max="100" bind:value={config.min} /></label>
				<label>
					At most
					<input type="number" min="1" max="100" placeholder="no limit" bind:value={config.max} />
				</label>
			{:else if type === 'points'}
				<label>
					Points in total
					<input type="number" min="1" max="100000" bind:value={config.total} />
				</label>
			{:else if type === 'matrix'}
				<label
					>Scale from <input type="number" min="0" max="100" bind:value={config.scale_min} /></label
				>
				<label>to <input type="number" min="1" max="100" bind:value={config.scale_max} /></label>
			{:else if type === 'slider'}
				<label>Minimum <input type="number" step="any" bind:value={config.min} /></label>
				<label>Maximum <input type="number" step="any" bind:value={config.max} /></label>
				<label>Step <input type="number" step="any" min="0" bind:value={config.step} /></label>
			{:else if type === 'rating'}
				<label>Stars <input type="number" min="2" max="10" bind:value={config.max} /></label>
			{:else if type === 'number'}
				<label>
					Minimum
					<input type="number" step="any" placeholder="no limit" bind:value={config.min} />
				</label>
				<label>
					Maximum
					<input type="number" step="any" placeholder="no limit" bind:value={config.max} />
				</label>
				<label>
					Decimal places
					<input type="number" min="0" max="6" bind:value={config.decimals} />
				</label>
				<label>
					Unit
					<input type="text" maxlength="20" placeholder="e.g. kg" bind:value={config.unit} />
				</label>
			{:else if type === 'text'}
				<label class="check"
					><input type="checkbox" bind:checked={config.multiline} /> Multi-line answer</label
				>
				<label>
					Maximum length
					<input type="number" min="1" max="5000" bind:value={config.max_length} />
				</label>
			{:else if type === 'wordcloud'}
				<label>
					Words per person
					<input type="number" min="1" max="10" bind:value={config.max_entries} />
				</label>
				<label>
					Maximum word length
					<input type="number" min="1" max="100" bind:value={config.max_length} />
				</label>
			{:else if type === 'date'}
				<label>Earliest <input type="date" bind:value={config.min} /></label>
				<label>Latest <input type="date" bind:value={config.max} /></label>
			{:else if type === 'time'}
				<label>
					Step
					<select bind:value={config.step_minutes}>
						{#each TIME_STEPS as step (step)}
							<option value={step}>{step} minutes</option>
						{/each}
					</select>
				</label>
			{/if}
		</div>
	</fieldset>
{/if}

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
		gap: var(--space-3);
	}

	label {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-size: 0.875rem;
		font-weight: 600;
	}

	label.check {
		flex-direction: row;
		align-items: center;
		gap: var(--space-2);
		align-self: end;
		padding-bottom: var(--space-2);
	}
</style>
