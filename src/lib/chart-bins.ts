/**
 * Groups result distributions into the columns of a column chart.
 *
 * The x axis always covers the whole allowed range of a question (e.g. every rating from 1 to 5,
 * every week between the min and max date), not only the values somebody picked, so empty
 * columns are visible too. Long ranges are merged into wider columns (at most `maxBins`).
 */

/** One column of a column chart. */
export interface Bin {
	/** Short text under the column */
	label: string;
	/** Longer description, e.g. a range, for tooltips and screen readers */
	title: string;
	count: number;
}

export interface ValueCount<T> {
	value: T;
	count: number;
}

const DEFAULT_MAX_BINS = 30;

// rounds away floating point noise like 0.30000000000000004
function formatNumber(value: number): string {
	return String(Number(value.toFixed(6)));
}

/**
 * Columns for numeric answers (slider, rating, number).
 * `min` / `max` are the allowed range; `null` falls back to the smallest / largest answer.
 * `step` is the distance between two possible answers (e.g. 0.5 for a slider, 1 for a rating).
 */
export function numberBins(
	distribution: ValueCount<number>[],
	range: { min: number | null; max: number | null; step: number },
	maxBins = DEFAULT_MAX_BINS
): Bin[] {
	const values = distribution.map((entry) => entry.value);
	const lo = range.min ?? (values.length ? Math.min(...values) : null);
	const hi = range.max ?? (values.length ? Math.max(...values) : null);
	if (lo === null || hi === null || hi < lo || !(range.step > 0)) return [];

	const possibleValues = Math.round((hi - lo) / range.step) + 1;
	const stepsPerBin = Math.ceil(possibleValues / maxBins);
	const width = stepsPerBin * range.step;
	const binCount = Math.ceil(possibleValues / stepsPerBin);

	const bins: Bin[] = Array.from({ length: binCount }, (_, index) => {
		const from = lo + index * width;
		const to = Math.min(from + width - range.step, hi);
		const single = stepsPerBin === 1 || from === to;
		const label = single ? formatNumber(from) : `${formatNumber(from)}–${formatNumber(to)}`;
		return { label, title: label, count: 0 };
	});

	for (const { value, count } of distribution) {
		if (value < lo || value > hi) continue;
		// the small epsilon keeps 0.3 / 0.1 from landing in bin 2.9999…
		const index = Math.min(Math.floor((value - lo) / width + 1e-9), binCount - 1);
		bins[index].count += count;
	}
	return bins;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

// dates are calendar days without a time zone, so everything is calculated in UTC
function parseDay(iso: string): number {
	return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

const dayFormat = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});
const monthFormat = new Intl.DateTimeFormat('en-GB', {
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});

const fullDayFormat = new Intl.DateTimeFormat('en-GB', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});

/** A date answer ("YYYY-MM-DD") for display, e.g. "Tue, 12 Jan 2027". */
export function formatDate(iso: string): string {
	return fullDayFormat.format(parseDay(iso));
}

/**
 * Columns for date answers. The x axis runs from `min` to `max` (the allowed range of the
 * question; `null` falls back to the earliest / latest answer). Up to a month it has one column
 * per day, up to `maxBins` weeks one per week, otherwise one per calendar month.
 */
export function dateBins(
	distribution: ValueCount<string>[],
	range: { min: string | null; max: string | null },
	maxBins = DEFAULT_MAX_BINS
): Bin[] {
	const days = distribution.map((entry) => parseDay(entry.value));
	const lo = range.min ? parseDay(range.min) : days.length ? Math.min(...days) : null;
	const hi = range.max ? parseDay(range.max) : days.length ? Math.max(...days) : null;
	if (lo === null || hi === null || hi < lo) return [];

	const dayCount = Math.round((hi - lo) / DAY_MS) + 1;

	// ---- one column per day or per week ----
	if (dayCount <= 31 || Math.ceil(dayCount / 7) <= maxBins) {
		const daysPerBin = dayCount <= 31 ? 1 : 7;
		const bins: Bin[] = Array.from({ length: Math.ceil(dayCount / daysPerBin) }, (_, index) => {
			const from = lo + index * daysPerBin * DAY_MS;
			const to = Math.min(from + (daysPerBin - 1) * DAY_MS, hi);
			const label = dayFormat.format(from);
			const title = from === to ? label : `${label} – ${dayFormat.format(to)}`;
			return { label, title, count: 0 };
		});
		for (const { value, count } of distribution) {
			const day = parseDay(value);
			if (day < lo || day > hi) continue;
			bins[Math.floor((day - lo) / DAY_MS / daysPerBin)].count += count;
		}
		return bins;
	}

	// ---- one column per calendar month ----
	const monthIndex = (time: number) => {
		const date = new Date(time);
		return date.getUTCFullYear() * 12 + date.getUTCMonth();
	};
	const firstMonth = monthIndex(lo);
	const bins: Bin[] = Array.from({ length: monthIndex(hi) - firstMonth + 1 }, (_, index) => {
		const month = firstMonth + index;
		const label = monthFormat.format(Date.UTC(Math.floor(month / 12), month % 12, 1));
		return { label, title: label, count: 0 };
	});
	for (const { value, count } of distribution) {
		const day = parseDay(value);
		if (day < lo || day > hi) continue;
		bins[monthIndex(day) - firstMonth].count += count;
	}
	return bins;
}

// ---------------------------------------------------------------------------
// Times
// ---------------------------------------------------------------------------

const BIN_MINUTES = [1, 5, 10, 15, 20, 30, 60, 120, 180, 240] as const;

function toMinutes(time: string): number {
	return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

function formatTime(minutes: number): string {
	const h = Math.floor(minutes / 60) % 24;
	const m = minutes % 60;
	return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Columns for time answers ("HH:MM"). Time questions have no allowed range, so the x axis spans
 * the full hours around the earliest and latest answer. A column is `stepMinutes` wide (the
 * step of the question), or wider when that would give more than `maxBins` columns.
 */
export function timeBins(
	distribution: ValueCount<string>[],
	stepMinutes: number,
	maxBins = 24
): Bin[] {
	if (distribution.length === 0) return [];
	const minutes = distribution.map((entry) => toMinutes(entry.value));
	const lo = Math.floor(Math.min(...minutes) / 60) * 60;
	const hi = Math.min(Math.floor(Math.max(...minutes) / 60) * 60 + 60, 24 * 60); // exclusive

	const width =
		BIN_MINUTES.find((size) => size >= stepMinutes && (hi - lo) / size <= maxBins) ?? 240;
	const bins: Bin[] = Array.from({ length: Math.ceil((hi - lo) / width) }, (_, index) => {
		const from = lo + index * width;
		const label = formatTime(from);
		const title = width === 1 ? label : `${label} – ${formatTime(from + width - 1)}`;
		return { label, title, count: 0 };
	});
	for (const { value, count } of distribution) {
		bins[Math.floor((toMinutes(value) - lo) / width)].count += count;
	}
	return bins;
}
