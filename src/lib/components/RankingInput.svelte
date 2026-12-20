<script lang="ts">
	/**
	 * Sortable list for ranking questions. Items are reordered by dragging (mouse and touch, via
	 * pointer events, because HTML drag and drop does not work on phones) or with the up / down
	 * buttons (keyboard and screen readers). The order is submitted as hidden `order` fields,
	 * place 1 first, as `answerFromFormData` expects.
	 */
	import { flip } from 'svelte/animate';

	type Option = { id: number; label: string };

	let { options }: { options: Option[] } = $props();

	// the parent re-creates this component for every new question, so the initial value is enough
	// svelte-ignore state_referenced_locally
	let order = $state(options.map((option) => option.id));
	let dragging = $state<number | null>(null);
	let list = $state<HTMLOListElement>();

	const labelOf = (id: number) => options.find((option) => option.id === id)?.label ?? '';

	function move(from: number, to: number) {
		if (to < 0 || to >= order.length || from === to) return;
		const [id] = order.splice(from, 1);
		order.splice(to, 0, id);
	}

	function startDrag(event: PointerEvent, id: number) {
		// the arrow buttons have their own click handling
		if (event.button !== 0 || (event.target as Element).closest('button')) return;
		dragging = id;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function drag(event: PointerEvent) {
		if (dragging === null || !list) return;
		const index = order.indexOf(dragging);
		const items = [...list.children] as HTMLElement[];
		// swap with a neighbour as soon as the pointer passes its middle
		const previous = items[index - 1]?.getBoundingClientRect();
		const next = items[index + 1]?.getBoundingClientRect();
		if (previous && event.clientY < previous.top + previous.height / 2) move(index, index - 1);
		else if (next && event.clientY > next.top + next.height / 2) move(index, index + 1);
	}

	function endDrag() {
		dragging = null;
	}
</script>

<ol class="ranking" bind:this={list}>
	{#each order as id, index (id)}
		<li
			class:dragging={dragging === id}
			animate:flip={{ duration: 180 }}
			onpointerdown={(event) => startDrag(event, id)}
			onpointermove={drag}
			onpointerup={endDrag}
			onpointercancel={endDrag}
		>
			<input type="hidden" name="order" value={id} />
			<span class="place">{index + 1}</span>
			<span class="label">{labelOf(id)}</span>
			<span class="arrows">
				<button
					type="button"
					aria-label="Move {labelOf(id)} up"
					disabled={index === 0}
					onclick={() => move(index, index - 1)}>▲</button
				>
				<button
					type="button"
					aria-label="Move {labelOf(id)} down"
					disabled={index === order.length - 1}
					onclick={() => move(index, index + 1)}>▼</button
				>
			</span>
			<span class="grip" aria-hidden="true">⠿</span>
		</li>
	{/each}
</ol>

<style>
	.ranking {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-2, 0.5rem);
	}

	li {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
		border-radius: var(--radius-md, 0.75rem);
		border: 1.5px solid var(--color-stroke-default);
		background: var(--color-background-primary);
		cursor: grab;
		user-select: none;
		/* the finger drags the item instead of scrolling the page */
		touch-action: none;
		transition:
			box-shadow 0.15s,
			border-color 0.15s,
			scale 0.15s;
	}

	li:hover {
		border-color: var(--color-stroke-strong);
	}

	li.dragging {
		position: relative;
		z-index: 1;
		cursor: grabbing;
		scale: 1.02;
		border-color: var(--color-stroke-accent);
		box-shadow: 0 8px 24px oklch(0% 0 0 / 0.2);
	}

	.place {
		flex: none;
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: var(--color-background-accent-subtle);
		color: var(--color-foreground-accent);
		font-weight: 700;
	}

	.label {
		flex: 1;
		font-weight: 500;
	}

	.arrows {
		display: flex;
		gap: var(--space-1, 0.25rem);
	}

	.arrows button {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		padding: 0;
		border-radius: var(--radius-sm, 0.5rem);
		background: transparent;
		color: var(--color-foreground-secondary);
		font-size: 0.75rem;
	}

	.arrows button:hover:not(:disabled) {
		background: var(--color-state-secondary-hover);
		color: var(--color-foreground-primary);
	}

	.arrows button:disabled {
		background: transparent;
		opacity: 0.35;
	}

	.grip {
		color: var(--color-foreground-disabled);
		font-size: 1.25rem;
		line-height: 1;
	}

	@media (prefers-reduced-motion: reduce) {
		li {
			transition: none;
		}
	}
</style>
