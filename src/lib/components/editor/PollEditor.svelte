<script lang="ts">
	/**
	 * The poll editor: title, description and all questions are edited as one draft in the
	 * browser and saved together with `PUT /api/polls/[id]`. Viewers only see the preview.
	 *
	 * The component reads `poll` once. The page re-creates it (`{#key}`) for another poll.
	 */
	import { onMount } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { callApi } from '#lib/api-client.ts';
	import Preview from '#lib/components/Preview.svelte';
	import ThemeToggle from '#lib/components/ThemeToggle.svelte';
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
		clearStoredDraft,
		readStoredDraft,
		writeStoredDraft,
		type StoredDraft
	} from '#lib/editor-storage.ts';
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

	// svelte-ignore state_referenced_locally
	let archived = $state(poll.archived_at !== null);
	// svelte-ignore state_referenced_locally
	let savedQuestionCount = $state(poll.questions.length);
	/** The page is left on purpose (poll deleted or archived): no question about unsaved changes. */
	let leaving = false;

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

	/** A draft from an earlier visit that was never saved; the banner offers to restore it. */
	let storedDraft = $state<StoredDraft | null>(null);

	onMount(() => {
		if (!canEdit) return;
		const found = readStoredDraft(localStorage, poll.id);
		if (found && snapshot(found.draft) !== savedSnapshot) storedDraft = found;
		else clearStoredDraft(localStorage, poll.id);
	});

	// Keeps the unsaved draft in LocalStorage (shortly after the last change) and removes it
	// when nothing is unsaved any more. Waits while the restore banner is open.
	$effect(() => {
		if (!canEdit || storedDraft) return;
		const current = $state.snapshot(draft);
		const unsaved = dirty;
		const timer = setTimeout(() => {
			if (unsaved) writeStoredDraft(localStorage, poll.id, current, updatedAt);
			else clearStoredDraft(localStorage, poll.id);
		}, 500);
		return () => clearTimeout(timer);
	});

	function restoreDraft() {
		if (!storedDraft) return;
		draft = storedDraft.draft;
		storedDraft = null;
	}

	function discardDraft() {
		clearStoredDraft(localStorage, poll.id);
		storedDraft = null;
	}

	beforeNavigate(({ cancel, willUnload }) => {
		if (
			dirty &&
			!leaving &&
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
		savedQuestionCount = saved.questions.length;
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

	function fail(text: string) {
		message = { ok: false, text };
	}

	/** Copies the saved poll (`POST /api/polls/[id]/duplicates`) and opens the copy. */
	async function duplicate() {
		const result = await callApi<{ id: number }>('POST', `/api/polls/${poll.id}/duplicates`);
		if (result.ok) await goto(`/polls/${result.data.id}/edit`);
		else fail(result.error.message);
	}

	/** Archives (`true`) or restores (`false`) the poll (`PATCH /api/polls/[id]`). */
	async function setArchived(value: boolean) {
		if (
			value &&
			dirty &&
			!confirm('Deine ungespeicherten Änderungen gehen verloren. Archivieren?')
		) {
			return;
		}
		const result = await callApi('PATCH', `/api/polls/${poll.id}`, { archived: value });
		if (!result.ok) return fail(result.error.message);

		archived = value;
		if (value) {
			leaving = true;
			await goto('/dashboard');
		} else {
			message = { ok: true, text: 'Poll wiederhergestellt.' };
		}
	}

	/** Deletes the poll for good (`DELETE /api/polls/[id]`), possible without sessions only. */
	async function remove() {
		if (!confirm('Diesen Poll endgültig löschen? Das kann nicht rückgängig gemacht werden.'))
			return;
		const result = await callApi('DELETE', `/api/polls/${poll.id}`);
		if (!result.ok) return fail(result.error.message);

		clearStoredDraft(localStorage, poll.id);
		leaving = true;
		await goto('/dashboard');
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

	<ThemeToggle />

	{#if storedDraft}
		<p class="notice" role="status">
			Es gibt einen ungespeicherten Entwurf von {new Date(storedDraft.stored_at).toLocaleString(
				'de-DE',
				{ dateStyle: 'short', timeStyle: 'short' }
			)}.
			{#if storedDraft.base !== updatedAt}
				Der Poll wurde seitdem geändert, Speichern überschreibt die neuere Version.
			{/if}
			<button type="button" onclick={restoreDraft}>Wiederherstellen</button>
			<button type="button" onclick={discardDraft}>Verwerfen</button>
		</p>
	{/if}

	<nav class="links">
		<a href="/sessions?poll_id={poll.id}">Sessions dieses Polls</a>
		<a href="/polls/archive">Archivierte Umfragen</a>
		<!-- a separate form: forms cannot be nested -->
		<form method="POST" action="/polls/{poll.id}/start">
			<button type="submit" disabled={dirty || savedQuestionCount === 0 || archived}>
				Session starten
			</button>
		</form>
		{#if dirty}<small>Zum Starten zuerst speichern.</small>{/if}
	</nav>

	{#if archived}
		<p class="notice">
			Dieser Poll ist archiviert: Er steht nicht im Dashboard und kann nicht gestartet werden.
			<button type="button" onclick={() => setArchived(false)}>Wiederherstellen</button>
		</p>
	{/if}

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

	<details class="menu">
		<summary>Weitere Aktionen</summary>
		<button type="button" onclick={duplicate} disabled={dirty}>Poll duplizieren</button>
		{#if dirty}<small>Zum Duplizieren zuerst speichern.</small>{/if}
		{#if !archived}
			<button type="button" onclick={() => setArchived(true)}>Archivieren</button>
		{/if}
		{#if role === 'owner'}
			<button type="button" onclick={remove} disabled={locked}>Löschen</button>
			{#if locked}<small>Mit Sessions nicht möglich, archiviere den Poll stattdessen.</small>{/if}
		{/if}
	</details>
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
	.links {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
	}
	.menu {
		margin-block: 2rem;
	}
	.menu button {
		margin-inline-end: 0.5rem;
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
