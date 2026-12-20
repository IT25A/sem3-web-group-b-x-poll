import { error } from '@sveltejs/kit';
import { getSessionByCode } from '#lib/server/db/queries/poll-sessions.ts';
import { eventStream } from '#lib/server/live/hub.ts';

export async function GET({ params }) {
	const session = await getSessionByCode(params.code);
	if (!session) error(404, 'This session has ended or does not exist.');
	return eventStream(session.id);
}
