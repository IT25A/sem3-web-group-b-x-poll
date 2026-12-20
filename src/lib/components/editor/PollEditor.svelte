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
			!confirm('Unsaved changes will be lost. Leave the page?')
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
			message = {
				ok: false,
				text: `Please fix ${clientIssues.length === 1 ? '1 problem' : `${clientIssues.length} problems`} first.`
			};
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
			message = { ok: true, text: 'Saved.' };
		} else if (result.error.code === 'conflict') {
			conflict = true;
			message = {
				ok: false,
				text: 'Someone else saved this poll in the meantime. Reload the current version; your changes will be lost.'
			};
		} else {
			serverIssues = result.error.issues ?? [];
			message = { ok: false, text: result.error.message };
		}
	}

	/** Throws away the draft and loads the saved poll (`GET /api/polls/[id]`). */
	async function reload() {
		if (dirty && !confirm('Your unsaved changes will be lost. Reload?')) return;
		const result = await callApi<SavedPoll>('GET', `/api/polls/${poll.id}`);
		if (result.ok) {
			adopt(result.data);
			message = { ok: true, text: 'Current version loaded.' };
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
		if (value && dirty && !confirm('Your unsaved changes will be lost. Archive anyway?')) {
			return;
		}
		const result = await callApi('PATCH', `/api/polls/${poll.id}`, { archived: value });
		if (!result.ok) return fail(result.error.message);

		archived = value;
		if (value) {
			leaving = true;
			await goto('/dashboard');
		} else {
			message = { ok: true, text: 'Poll restored.' };
		}
	}

	/** Deletes the poll for good (`DELETE /api/polls/[id]`), possible without sessions only. */
	async function remove() {
		if (!confirm('Delete this poll for good? This cannot be undone.')) return;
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
		if (question.question_text.trim() && !confirm(`Delete question ${index + 1}?`)) return;
		draft.questions.splice(index, 1);
	}

	const formatStored = (date: string) =>
		new Date(date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

	const startHint = $derived(
		archived
			? 'Restore the poll to start a session.'
			: savedQuestionCount === 0
				? 'Add and save at least one question to start a session.'
				: dirty
					? 'Save your changes to start a session.'
					: null
	);
</script>

<svelte:window onbeforeunload={(event) => dirty && event.preventDefault()} />

<header class="head">
	<a class="back" href="/dashboard">← All polls</a>
	<div class="head-row">
		<div class="head-title">
			<p class="eyebrow">{canEdit ? 'Editor' : 'Preview'}{archived ? ' · Archived' : ''}</p>
			<h1>{(canEdit ? draft.title : poll.title).trim() || 'Untitled poll'}</h1>
		</div>
		{#if canEdit}
			<div class="head-actions">
				<a class="button" href="/sessions?poll_id={poll.id}">Sessions</a>
				<!-- a separate form: forms cannot be nested -->
				<form method="POST" action="/polls/{poll.id}/start">
					<button class="button primary" type="submit" disabled={startHint !== null}>
						▶ Start session
					</button>
				</form>
			</div>
		{/if}
	</div>
	{#if canEdit && startHint}<p class="hint">{startHint}</p>{/if}
</header>

{#if !canEdit}
	<p class="message">You can only view this poll.</p>
	{#if poll.description}<p class="description">{poll.description}</p>{/if}
	<Preview poll={{ ...poll, role }} />
{:else}
	{#if storedDraft}
		<div class="message banner" role="status">
			<p>
				There is an unsaved draft from {formatStored(storedDraft.stored_at)}.
				{#if storedDraft.base !== updatedAt}
					The poll was changed since then; saving the draft overwrites the newer version.
				{/if}
			</p>
			<div class="banner-actions">
				<button class="button small primary" type="button" onclick={restoreDraft}>Restore</button>
				<button class="button small" type="button" onclick={discardDraft}>Discard</button>
			</div>
		</div>
	{/if}

	{#if archived}
		<div class="message banner">
			<p>This poll is archived: it is not on the dashboard and cannot be started.</p>
			<div class="banner-actions">
				<button class="button small" type="button" onclick={() => setArchived(false)}>
					Restore
				</button>
			</div>
		</div>
	{/if}

	{#if locked}
		<p class="message">
			This poll was already used in a session. Type, settings and the number and order of questions
			and options are locked. You can still change texts, correct answers and solutions.
		</p>
	{/if}

	<form
		onsubmit={(event) => {
			event.preventDefault();
			save();
		}}
	>
		<section class="card details" aria-label="Poll details">
			<label class="field">
				Title
				<input type="text" maxlength="200" bind:value={draft.title} placeholder="Untitled poll" />
			</label>
			<label class="field">
				<span>Description <span class="optional">(optional)</span></span>
				<textarea rows="2" maxlength="2000" bind:value={draft.description}></textarea>
			</label>
			{#if issuesOfPoll(issues).length > 0}
				<ul class="errors">
					{#each issuesOfPoll(issues) as issue (issue.path + issue.message)}
						<li>{issue.path}: {issue.message}</li>
					{/each}
				</ul>
			{/if}
		</section>

		<h2 class="section-title">
			Questions <span class="count">{draft.questions.length}</span>
		</h2>

		<div class="questions">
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
				<p class="empty">No questions yet. Pick a type below and add the first one.</p>
			{/each}
		</div>

		{#if !locked}
			<div class="add">
				<label for="new-type" class="add-label">Add a question</label>
				<select id="new-type" bind:value={newType}>
					{#each QUESTION_TYPES as type (type)}
						<option value={type}>{QUESTION_TYPE_INFO[type].label}</option>
					{/each}
				</select>
				<button class="button" type="button" onclick={addQuestion}>+ Add</button>
			</div>
		{/if}

		<div class="bar">
			<span
				role="status"
				class="status"
				class:error={message && !message.ok}
				class:ok={message?.ok}
			>
				{#if message}
					{message.text}
				{:else if dirty}
					● Unsaved changes
				{:else}
					✓ All changes saved
				{/if}
			</span>
			{#if conflict}
				<button class="button" type="button" onclick={reload}>Reload</button>
			{/if}
			<button class="button primary" type="submit" disabled={saving || !dirty}>
				{saving ? 'Saving…' : 'Save'}
			</button>
		</div>
	</form>

	<section class="more" aria-labelledby="more-title">
		<h2 id="more-title" class="section-title">More actions</h2>
		<div class="more-row">
			<div>
				<strong>Duplicate</strong>
				<p>Creates a copy of the saved poll{dirty ? ' – save first' : ''}.</p>
			</div>
			<button class="button" type="button" onclick={duplicate} disabled={dirty}>Duplicate</button>
		</div>
		{#if !archived}
			<div class="more-row">
				<div>
					<strong>Archive</strong>
					<p>Hides the poll from the dashboard; results stay. You can restore it any time.</p>
				</div>
				<button class="button" type="button" onclick={() => setArchived(true)}>Archive</button>
			</div>
		{/if}
		{#if role === 'owner'}
			<div class="more-row">
				<div>
					<strong>Delete</strong>
					<p>
						{locked
							? 'Not possible once the poll has sessions – archive it instead.'
							: 'Deletes the poll for good.'}
					</p>
				</div>
				<button class="button danger" type="button" onclick={remove} disabled={locked}>
					Delete
				</button>
			</div>
		{/if}
	</section>
{/if}

<style>
	.head {
		margin-bottom: var(--space-5);
	}

	.back {
		display: inline-block;
		margin-bottom: var(--space-3);
		color: var(--color-foreground-secondary);
		font-weight: 600;
		text-decoration: none;
	}

	.back:hover {
		color: var(--color-foreground-accent);
	}

	.head-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.head-title {
		min-width: 0;
	}

	.head-title h1 {
		overflow-wrap: anywhere;
	}

	.head-actions {
		display: flex;
		gap: var(--space-2);
	}

	.hint {
		margin: var(--space-2) 0 0;
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
		text-align: right;
	}

	.description {
		color: var(--color-foreground-secondary);
	}

	.banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.banner p {
		margin: 0;
		flex: 1 1 20rem;
	}

	.banner-actions {
		display: flex;
		gap: var(--space-2);
	}

	.details {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		border-top: 4px solid var(--color-stroke-accent);
	}

	.section-title {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin: var(--space-6) 0 var(--space-4);
		font-size: 1.25rem;
	}

	.count {
		padding: 0 var(--space-2);
		background: var(--color-background-tertiary);
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
	}

	.questions {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.questions .empty {
		border: 1px dashed var(--color-stroke-default);
		background: var(--color-background-primary);
	}

	.add {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		margin-top: var(--space-3);
		padding: var(--space-4);
		border: 1px dashed var(--color-stroke-default);
	}

	.add-label {
		margin-right: auto;
		font-weight: 600;
	}

	.errors {
		margin: 0;
		padding-left: 1.25rem;
		color: var(--color-foreground-attention);
		font-size: 0.9375rem;
	}

	/* save bar: always in reach at the bottom of the window */
	.bar {
		position: sticky;
		bottom: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		margin-top: var(--space-5);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--color-stroke-subtle);
		background: var(--color-background-primary);
		box-shadow: 0 -4px 16px light-dark(oklch(0% 0 0 / 0.06), oklch(0% 0 0 / 0.4));
	}

	.status {
		margin-right: auto;
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.status.ok {
		color: var(--color-foreground-success);
	}

	.status.error {
		color: var(--color-foreground-attention);
	}

	.more {
		margin-top: var(--space-8);
	}

	.more-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
		padding: var(--space-4) 0;
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.more-row p {
		margin: var(--space-1) 0 0;
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}
</style>
