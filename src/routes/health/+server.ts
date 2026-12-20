import { pool } from '#lib/server/db/index.ts';

/** Status check for the hosting platform: `200` if the database answers, else `503`. */
export async function GET() {
	try {
		await pool.query('SELECT 1');
		return new Response('ok');
	} catch {
		return new Response('database unavailable', { status: 503 });
	}
}
