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
	<fieldset {disabled}>
		<legend>Einstellungen</legend>

		{#if type === 'multiple'}
			<label>Mindestens <input type="number" min="0" max="100" bind:value={config.min} /></label>
			<label>
				Höchstens
				<input type="number" min="1" max="100" placeholder="kein Limit" bind:value={config.max} />
			</label>
		{:else if type === 'points'}
			<label>
				Punkte insgesamt
				<input type="number" min="1" max="100000" bind:value={config.total} />
			</label>
		{:else if type === 'matrix'}
			<label>Skala von <input type="number" min="0" max="100" bind:value={config.scale_min} /></label>
			<label>bis <input type="number" min="1" max="100" bind:value={config.scale_max} /></label>
		{:else if type === 'slider'}
			<label>Minimum <input type="number" step="any" bind:value={config.min} /></label>
			<label>Maximum <input type="number" step="any" bind:value={config.max} /></label>
			<label>Schrittweite <input type="number" step="any" min="0" bind:value={config.step} /></label>
		{:else if type === 'rating'}
			<label>Sterne <input type="number" min="2" max="10" bind:value={config.max} /></label>
		{:else if type === 'number'}
			<label>
				Minimum
				<input type="number" step="any" placeholder="kein Limit" bind:value={config.min} />
			</label>
			<label>
				Maximum
				<input type="number" step="any" placeholder="kein Limit" bind:value={config.max} />
			</label>
			<label>
				Nachkommastellen
				<input type="number" min="0" max="6" bind:value={config.decimals} />
			</label>
			<label>
				Einheit
				<input type="text" maxlength="20" placeholder="z. B. kg" bind:value={config.unit} />
			</label>
		{:else if type === 'text'}
			<label><input type="checkbox" bind:checked={config.multiline} /> Mehrzeilig</label>
			<label>
				Maximale Länge
				<input type="number" min="1" max="5000" bind:value={config.max_length} />
			</label>
		{:else if type === 'wordcloud'}
			<label>
				Wörter pro Person
				<input type="number" min="1" max="10" bind:value={config.max_entries} />
			</label>
			<label>
				Maximale Länge eines Worts
				<input type="number" min="1" max="100" bind:value={config.max_length} />
			</label>
		{:else if type === 'date'}
			<label>Frühestens <input type="date" bind:value={config.min} /></label>
			<label>Spätestens <input type="date" bind:value={config.max} /></label>
		{:else if type === 'time'}
			<label>
				Schrittweite
				<select bind:value={config.step_minutes}>
					{#each TIME_STEPS as step (step)}
						<option value={step}>{step} Minuten</option>
					{/each}
				</select>
			</label>
		{/if}
	</fieldset>
{/if}

<style>
	label {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		margin-inline-end: 1rem;
	}
</style>
