import QRCode from 'qrcode';
import { isSessionActive } from '#lib/server/db/queries/poll-sessions.ts';
import { requireModerator } from '#lib/server/live/access.ts';
import {
	currentQuestion,
	getCurrentResults,
	getLive,
	getSolution,
	getTotalVotes,
	isShowingResults
} from '#lib/server/live/state.ts';

/** Loads the presentation view of a session (moderators only). */
export async function load(event) {
	event.depends('app:poll');
	const { session } = await requireModerator(event);
	const eventsUrl = `/s/${session.join_code}/events`;

	// the presenter screen is only controlled from the moderator view, so it stays here
	if (!isSessionActive(session)) {
		return { ended: true as const, pollTitle: session.poll_title, eventsUrl };
	}

	const live = await getLive(session);
	const joinUrl = new URL(`/s/${session.join_code}`, event.url.origin).toString();

	return {
		ended: false as const,
		question: currentQuestion(live),
		totalVotes: await getTotalVotes(live),
		results: isShowingResults(live) ? await getCurrentResults(live) : null,
		solution: getSolution(live), // null until the moderator reveals it
		joinUrl,
		qrSvg: await QRCode.toString(joinUrl, { type: 'svg', margin: 1 }),
		pollTitle: live.pollTitle,
		code: session.join_code,
		eventsUrl
	};
}
