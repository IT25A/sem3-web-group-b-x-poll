<script lang="ts">
	/**
	 * The poll editor: title, description and all questions are edited as one draft in the
	 * browser and saved together with `PUT /api/polls/[id]`. Viewers only see the preview.
	 *
	 * The component reads `poll` once. The page re-creates it (`{#key}`) for another poll.
	 */
	import { beforeNavigate } from '$app/navigation';
	import { callApi } from '#lib/api-client.ts';
	import Preview from '#lib/components/Preview.svelte';
	import {
		copyQuestion,
		issuesOfPoll,
		issuesOfQuestion,
		moveItem,
		newQuestion,
		snapshot,
		toDraft,
		toInput,
		validateDraft
	} from '#lib/editor-draft.ts';
	import {
		QUESTION_TYPES,
		QUESTION_TYPE_INFO,
		type Issue,
		type QuestionType
	} from '#lib/question-types.ts';
	import type { PollRole, PollWithQuestions } from '#lib/server/db/types.ts';
	import QuestionEditor from './QuestionEditor.svelte';

	interface Props {
		poll: PollWithQuestions;
		role: PollRole;
		/** the poll has sessions: its structure cannot change any more */
		locked: boolean;
	}

	/** A saved poll as the API sends it (dates are text). */
	type SavedPoll = Pick<PollWithQuestions, 'id' | 'title' | 'description' | 'questions'> & {
		updated_at: string;
	};

	let { poll, role, locked }: Props = $props();

	const canEdit = $derived(role !== 'viewer');

	// svelte-ignore state_referenced_locally
	let draft = $state(toDraft(poll));
	// svelte-ignore state_referenced_locally
	let updatedAt = $state(poll.updated_at.toISOString());
	// svelte-ignore state_referenced_locally
	let savedSnapshot = $state(snapshot(draft));

	let saving = $state(false);
	/** Errors are only shown after the first attempt to save, so a new poll is not full of red. */
	let attempted = $state(false);
	let serverIssues = $state<Issue[]>([]);
	let conflict = $state(false);
	let message = $state<{ ok: boolean; text: string } | null>(null);
	let newType = $state<QuestionType>('single');

	const clientIssues = $derived(validateDraft(draft));
	const issues = $derived(attempted ? (clientIssues.length > 0 ? clientIssues : serverIssues) : []);
	const dirty = $derived(snapshot(draft) !== savedSnapshot);

	beforeNavigate(({ cancel, willUnload }) => {
		if (
			dirty &&
			!willUnload &&
			!confirm('Ungespeicherte Änderungen gehen verloren. Seite verlassen?')
		) {
			cancel();
		}
	});

	/** Replaces the draft with a saved version of the poll. */
	function adopt(saved: SavedPoll) {
		draft = toDraft(saved);
		updatedAt = saved.updated_at;
		savedSnapshot = snapshot(draft);
		serverIssues = [];
		conflict = false;
	}

	/** Saves the draft (`PUT /api/polls/[id]`). */
	async function save() {
		attempted = true;
		if (clientIssues.length > 0) {
			message = { ok: false, text: `Es gibt ${clientIssues.length} Fehler, bitte korrigieren.` };
			return;
		}

		saving = true;
		message = null;
		const result = await callApi<SavedPoll>('PUT', `/api/polls/${poll.id}`, {
			...toInput(draft),
			expected_updated_at: updatedAt
		});
		saving = false;

		if (result.ok) {
			adopt(result.data);
			message = { ok: true, text: 'Gespeichert.' };
		} else if (result.error.code === 'conflict') {
			conflict = true;
			message = {
				ok: false,
				text: 'Jemand anderes hat den Poll in der Zwischenzeit gespeichert. Lade den aktuellen Stand neu, deine Änderungen gehen dabei verloren.'
			};
		} else {
			serverIssues = result.error.issues ?? [];
			message = { ok: false, text: result.error.message };
		}
	}

	/** Throws away the draft and loads the saved poll (`GET /api/polls/[id]`). */
	async function reload() {
		if (dirty && !confirm('Deine ungespeicherten Änderungen gehen verloren. Neu laden?')) return;
		const result = await callApi<SavedPoll>('GET', `/api/polls/${poll.id}`);
		if (result.ok) {
			adopt(result.data);
			message = { ok: true, text: 'Aktueller Stand geladen.' };
		} else {
			message = { ok: false, text: result.error.message };
		}
	}

	function addQuestion() {
		draft.questions.push(newQuestion(newType));
	}

	function removeQuestion(index: number) {
		const question = draft.questions[index];
		if (question.question_text.trim() && !confirm(`Frage ${index + 1} wirklich löschen?`)) return;
		draft.questions.splice(index, 1);
	}
</script>

<svelte:window onbeforeunload={(event) => dirty && event.preventDefault()} />

<p><a href="/dashboard">← Zurück zum Dashboard</a></p>

{#if !canEdit}
	<h1>{poll.title}</h1>
	<p>Du hast nur Leserechte für diesen Poll.</p>
	{#if poll.description}<p>{poll.description}</p>{/if}
	<Preview poll={{ ...poll, role }} />
{:else}
	<h1>Poll bearbeiten</h1>

	{#if locked}
		<p class="notice">
			Dieser Poll wurde schon in einer Session verwendet. Typ, Einstellungen sowie Anzahl und
			Reihenfolge von Fragen und Optionen sind gesperrt. Texte, richtige Antworten und Lösungen
			kannst du weiter ändern.
		</p>
	{/if}

	<form
		onsubmit={(event) => {
			event.preventDefault();
			save();
		}}
	>
		<label class="block">
			Titel
			<input type="text" maxlength="200" bind:value={draft.title} />
		</label>
		<label class="block">
			Beschreibung (optional)
			<textarea rows="2" maxlength="2000" bind:value={draft.description}></textarea>
		</label>
		{#if issuesOfPoll(issues).length > 0}
			<ul class="errors">
				{#each issuesOfPoll(issues) as issue (issue.path + issue.message)}
					<li>{issue.path}: {issue.message}</li>
				{/each}
			</ul>
		{/if}

		<h2>Fragen ({draft.questions.length})</h2>
		{#each draft.questions as question, index (question.key)}
			<QuestionEditor
				bind:question={draft.questions[index]}
				{index}
				total={draft.questions.length}
				{locked}
				issues={issuesOfQuestion(issues, index)}
				onmove={(delta) => moveItem(draft.questions, index, index + delta)}
				onremove={() => removeQuestion(index)}
				onduplicate={() => draft.questions.splice(index + 1, 0, copyQuestion(question))}
			/>
		{:else}
			<p>Noch keine Fragen.</p>
		{/each}

		{#if !locked}
			<div class="add">
				<select bind:value={newType} aria-label="Typ der neuen Frage">
					{#each QUESTION_TYPES as type (type)}
						<option value={type}>{QUESTION_TYPE_INFO[type].label}</option>
					{/each}
				</select>
				<button type="button" onclick={addQuestion}>+ Frage hinzufügen</button>
			</div>
		{/if}

		<div class="bar">
			<button type="submit" disabled={saving || !dirty}>
				{saving ? 'Speichern …' : 'Speichern'}
			</button>
			<span role="status" class:error={message && !message.ok}>
				{#if message}
					{message.text}
				{:else if dirty}
					Ungespeicherte Änderungen
				{:else}
					Alles gespeichert
				{/if}
			</span>
			{#if conflict}
				<button type="button" onclick={reload}>Neu laden</button>
			{/if}
		</div>
	</form>
{/if}

<style>
	.block {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin-block: 0.5rem;
	}
	.notice {
		padding: 0.75rem 1rem;
		border: 1px solid var(--color-stroke-information);
		border-radius: 0.5rem;
		background: var(--color-background-information-subtle);
	}
	.errors,
	.error {
		color: var(--color-foreground-attention);
	}
	.add {
		display: flex;
		gap: 0.5rem;
		margin-block: 1rem;
	}
	.bar {
		position: sticky;
		bottom: 0;
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 0;
		background: var(--color-background-primary);
	}
</style>
