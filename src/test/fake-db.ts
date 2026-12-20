/**
 * A stand-in for the `pg` pool: it records every SQL statement and answers with the rows that
 * the test returns from `fakeDb.respond`. Good enough to test the code around the SQL; the SQL
 * itself is checked against the real database while developing.
 */
export interface FakeQuery {
	sql: string;
	params: unknown[];
}

type Responder = (sql: string, params: unknown[]) => unknown[] | Promise<unknown[]>;

async function run(sql: string, params: unknown[] = []) {
	fakeDb.queries.push({ sql, params });
	if (/^(BEGIN|COMMIT|ROLLBACK)$/.test(sql)) return { rows: [] };
	return { rows: await fakeDb.respond(sql, params) };
}

export const fakeDb = {
	/** All statements since the last `reset()`, transaction commands included */
	queries: [] as FakeQuery[],
	/** Answers a statement; by default with no rows */
	respond: (() => []) as Responder,

	/** Forgets the recorded statements and sets the responder for the next test. */
	reset(respond: Responder = () => []) {
		this.queries = [];
		this.respond = respond;
	},

	/** The recorded statements without the transaction commands */
	statements(): FakeQuery[] {
		return this.queries.filter((q) => !/^(BEGIN|COMMIT|ROLLBACK)$/.test(q.sql));
	},

	query: run,
	async connect() {
		return { query: run, release() {} };
	}
};
