// Run with: node --test src/lib/chart-bins.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dateBins, numberBins, timeBins } from './chart-bins.ts';

const counts = (bins: { count: number }[]) => bins.map((bin) => bin.count);
const labels = (bins: { label: string }[]) => bins.map((bin) => bin.label);

describe('numberBins', () => {
	it('has one column per possible rating, also for empty ones', () => {
		const bins = numberBins(
			[
				{ value: 2, count: 1 },
				{ value: 5, count: 3 }
			],
			{ min: 1, max: 5, step: 1 }
		);
		assert.deepEqual(labels(bins), ['1', '2', '3', '4', '5']);
		assert.deepEqual(counts(bins), [0, 1, 0, 0, 3]);
	});

	it('handles decimal steps without floating point noise', () => {
		const bins = numberBins([{ value: 0.3, count: 2 }], { min: 0, max: 0.5, step: 0.1 });
		assert.deepEqual(labels(bins), ['0', '0.1', '0.2', '0.3', '0.4', '0.5']);
		assert.deepEqual(counts(bins), [0, 0, 0, 2, 0, 0]);
	});

	it('merges values into ranges when there would be too many columns', () => {
		const bins = numberBins([{ value: 12, count: 1 }], { min: 0, max: 12, step: 0.5 }, 10);
		assert.ok(bins.length <= 10);
		assert.equal(bins[0].label, '0–1');
		assert.equal(
			counts(bins).reduce((a, b) => a + b),
			1
		);
		assert.equal(bins.at(-1)!.count, 1);
	});

	it('falls back to the answers when there is no range', () => {
		const bins = numberBins(
			[
				{ value: 3, count: 1 },
				{ value: 6, count: 1 }
			],
			{ min: null, max: null, step: 1 }
		);
		assert.deepEqual(labels(bins), ['3', '4', '5', '6']);
	});

	it('returns no columns without range and answers', () => {
		assert.deepEqual(numberBins([], { min: null, max: null, step: 1 }), []);
	});
});

describe('dateBins', () => {
	it('uses days for short ranges', () => {
		const bins = dateBins([{ value: '2027-01-03', count: 2 }], {
			min: '2027-01-01',
			max: '2027-01-05'
		});
		assert.equal(bins.length, 5);
		assert.deepEqual(counts(bins), [0, 0, 2, 0, 0]);
		assert.equal(bins[0].label, '1 Jan');
	});

	it('uses weeks across the whole allowed range', () => {
		const bins = dateBins(
			[
				{ value: '2027-01-01', count: 1 },
				{ value: '2027-03-31', count: 1 }
			],
			{ min: '2027-01-01', max: '2027-03-31' }
		);
		assert.equal(bins.length, 13); // 90 days
		assert.equal(bins[0].count, 1);
		assert.equal(bins.at(-1)!.count, 1);
		assert.equal(bins[1].title, '8 Jan – 14 Jan');
	});

	it('uses months for long ranges', () => {
		const bins = dateBins([{ value: '2027-06-15', count: 4 }], {
			min: '2027-01-01',
			max: '2028-12-31'
		});
		assert.equal(bins.length, 24);
		assert.equal(bins[5].label, 'Jun 2027');
		assert.equal(bins[5].count, 4);
	});
});

describe('timeBins', () => {
	it('spans the full hours around the answers in steps of the question', () => {
		const bins = timeBins(
			[
				{ value: '07:15', count: 1 },
				{ value: '08:45', count: 2 }
			],
			15
		);
		assert.equal(bins[0].label, '07:00');
		assert.equal(bins.length, 8); // 07:00 – 08:45
		assert.equal(bins[1].count, 1);
		assert.equal(bins[7].count, 2);
	});

	it('uses wider columns for a long range', () => {
		const bins = timeBins(
			[
				{ value: '00:00', count: 1 },
				{ value: '23:59', count: 1 }
			],
			1
		);
		assert.ok(bins.length <= 24);
		assert.equal(bins[0].count, 1);
		assert.equal(bins.at(-1)!.count, 1);
	});
});
