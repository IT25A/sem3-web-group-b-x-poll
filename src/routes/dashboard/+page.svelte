<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import type { Attachment } from 'svelte/attachments';
	import type { PollWithQuestions } from '#lib/server/db/types.ts';
	const { data } = $props();

	function closePreview() {
		goto(page.url.pathname, { replaceState: true });
	}

	// Progressive Enhancement: Ohne JS bleibt der Dialog per `open`-Attribut sichtbar.
	// Mit JS machen wir daraus einen echten Modal (Fokus-Falle, inerter Hintergrund, ::backdrop).
	// showModal() wirft bei einem bereits offenen Dialog, deshalb vorher close().
	let dialog: HTMLDialogElement | null = null;
	let activePoll: PollWithQuestions | null = $state(null);
	$inspect(activePoll, 'activePoll');
</script>

<dialog
	bind:this={dialog}
	oncancel={(e) => {
		// Escape: URL-Parameter entfernen, statt nur den Dialog auszublenden
		e.preventDefault();
		closePreview();
	}}
>
	{#if activePoll}
		<h2>{activePoll.title}</h2>
		{#each activePoll.questions as question}
			<p>{question.question_text}</p>
			<ul>
				{#each question.answers as answer (answer.id)}
					<li>{answer.answer_text}</li>
				{/each}
			</ul>
			<hr />
		{/each}
		<button onclick={() => dialog?.close()}>Close </button>
	{:else}
		<p>No active poll selected.</p>
	{/if}
</dialog>

<h1>Dashboard</h1>
<p>Hier werden u.a. die eigenen Veranstaltungen aufgelistet.</p>
{#each data.polls as poll}
	<div class="poll-card">
		<button
			onclick={() => {
				activePoll = poll;
				if (activePoll) {
					dialog?.showModal();
				}
			}}
		>
			{poll.title}
		</button>
		<a href="/edit?poll={poll.id}">Edit</a>
	</div>
	<hr />
{/each}

<style>
	.poll-card {
		padding: 1rem;
		border: 1px solid #ccc;
		border-radius: 5px;
		margin-bottom: 1rem;
		display: flex;
	}
	dialog {
		position: fixed;
		inset: 0;
		margin: auto;
		max-height: 80vh;
		overflow: auto;
		z-index: 20;
	}
	/* Fallback-Backdrop für Nutzer ohne JS */
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgb(0 0 0 / 0.3);
		z-index: 10;
	}
	/* Mit JS ist der Dialog modal und bringt sein eigenes ::backdrop mit */
	.backdrop:has(+ dialog:modal) {
		display: none;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.3);
	}
</style>
