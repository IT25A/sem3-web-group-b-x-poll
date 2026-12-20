<script lang="ts">
	import type { PollWithQuestionsListItem } from '#lib/server/db/types.ts';

	let { poll }: { poll: PollWithQuestionsListItem } = $props();

	const uid = $props.id();

	/** All whole numbers from `from` to `to`, both included. */
	const range = (from: number, to: number) =>
		Array.from({ length: to - from + 1 }, (_, i) => from + i);
</script>

{#each poll.questions as question (question.id)}
	{@const titleId = `${uid}-question-${question.id}`}
	<section class="question" aria-labelledby={titleId}>
		<h3 id={titleId}>{question.question_text}</h3>
		{#if question.description}
			<p class="hint">{question.description}</p>
		{/if}

		{#if question.type === 'single' || question.type === 'multiple'}
			<ul role="group" aria-labelledby={titleId}>
				{#each question.options as option (option.id)}
					<li>
						<label>
							<input type={question.type === 'single' ? 'radio' : 'checkbox'} disabled />
							{option.label}
						</label>
					</li>
				{/each}
			</ul>
		{:else if question.type === 'ranking'}
			<ol>
				{#each question.options as option (option.id)}
					<li>{option.label}</li>
				{/each}
			</ol>
		{:else if question.type === 'points'}
			<p class="hint">Distribute {question.config.total} points</p>
			<ul>
				{#each question.options as option (option.id)}
					<li>
						<label class="row">
							<span>{option.label}</span>
							<input type="number" placeholder="0" disabled />
						</label>
					</li>
				{/each}
			</ul>
		{:else if question.type === 'matrix'}
			{@const scale = range(question.config.scale_min, question.config.scale_max)}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (keyboard users need to scroll) -->
			<div class="scroll" role="region" aria-labelledby={titleId} tabindex="0">
				<table aria-labelledby={titleId}>
					<thead>
						<tr>
							<td></td>
							{#each scale as value (value)}
								<th scope="col">{value}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each question.options as option (option.id)}
							<tr>
								<th scope="row">{option.label}</th>
								{#each scale as value (value)}
									<td><input type="radio" aria-label="{option.label}: {value}" disabled /></td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else if question.type === 'slider'}
			<div class="row">
				<span>{question.config.min}</span>
				<input
					type="range"
					min={question.config.min}
					max={question.config.max}
					step={question.config.step}
					aria-labelledby={titleId}
					disabled
				/>
				<span>{question.config.max}</span>
			</div>
		{:else if question.type === 'rating'}
			<p class="stars" role="img" aria-label="Rating from 1 to {question.config.max} stars">
				{'☆'.repeat(question.config.max)}
			</p>
		{:else if question.type === 'number'}
			<div class="row">
				<input type="number" placeholder="Number" aria-labelledby={titleId} disabled />
				{#if question.config.unit}
					<span>{question.config.unit}</span>
				{/if}
			</div>
		{:else if question.type === 'text'}
			{#if question.config.multiline}
				<textarea rows="3" placeholder="Your answer" aria-labelledby={titleId} disabled></textarea>
			{:else}
				<input type="text" placeholder="Your answer" aria-labelledby={titleId} disabled />
			{/if}
		{:else if question.type === 'wordcloud'}
			<div class="row" role="group" aria-labelledby={titleId}>
				{#each range(1, question.config.max_entries) as entry (entry)}
					<input type="text" placeholder="Word {entry}" aria-label="Word {entry}" disabled />
				{/each}
			</div>
		{:else if question.type === 'date'}
			<input type="date" aria-labelledby={titleId} disabled />
		{:else if question.type === 'time'}
			<input type="time" aria-labelledby={titleId} disabled />
		{/if}
		<!-- 'info' slides only have the title and description above -->
	</section>
{/each}

<style>
	.question {
		padding: 1rem;
		margin-block-end: 1rem;
		border: 1px solid var(--color-stroke-subtle);
		border-radius: var(--radius-md, 0.5rem);
		background: var(--color-background-secondary);
	}

	.hint {
		color: var(--color-foreground-secondary);
	}

	ul {
		list-style: none;
		padding: 0;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.scroll {
		overflow-x: auto;
	}

	th,
	td {
		padding: 0.25rem 0.5rem;
		text-align: center;
	}

	th[scope='row'] {
		text-align: start;
	}

	.stars {
		font-size: 1.5rem;
		color: var(--color-foreground-warning);
	}
</style>
