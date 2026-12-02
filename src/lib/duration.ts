const MONTHS = [
	'january',
	'february',
	'march',
	'april',
	'may',
	'june',
	'july',
	'august',
	'september',
	'october',
	'november',
	'december'
];

function plural(count: number, unit: string): string {
	return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/**
 * For an ongoing role ("October 2026 - Present"), appends the length so far, e.g.
 * "October 2026 - Present (3 months)". Months are counted inclusively, the way LinkedIn
 * does, so the starting month counts as the first. Any other duration is returned as is.
 */
export function formatDuration(duration: string, now: Date = new Date()): string {
	const match = duration.match(/^([A-Za-z]+)\s+(\d{4})\s*-\s*Present\b/i);
	if (!match) return duration;

	const startMonth = MONTHS.indexOf(match[1].toLowerCase());
	if (startMonth === -1) return duration;

	const total = (now.getFullYear() - Number(match[2])) * 12 + (now.getMonth() - startMonth) + 1;
	if (total < 1) return duration;

	const years = Math.floor(total / 12);
	const months = total % 12;
	const parts = [];
	if (years) parts.push(plural(years, 'year'));
	if (months) parts.push(plural(months, 'month'));

	return `${match[1]} ${match[2]} - Present (${parts.join(' ')})`;
}
