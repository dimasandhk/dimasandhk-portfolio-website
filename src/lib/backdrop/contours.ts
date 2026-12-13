import { hash, noise } from '$lib/ascii/engine.js';
import { INK, PITCH, toPixels, type FieldDefinition } from './field.js';

/** Dots the drone covers per second. */
const SPEED = 9;
/** Radius of the strip it maps, in dots. */
const SWATH = 5;
/** Seconds until freshly mapped ground has cooled down. */
const COOLING = 7;
const LEVELS = 11;

const elevation = (x: number, y: number) =>
	noise(x * 0.05 + 3, y * 0.05) * 0.78 + noise(x * 0.13, y * 0.13 + 50) * 0.22;

interface MapRow {
	/** Contour lines between this row of dots and the next, relative to its first dot. */
	lines: Path2D;
	/** Every third one, drawn heavier like on a printed map. */
	heavy: Path2D;
	/** Dots that have a line running past them. */
	onLine: Uint8Array;
}

/** Traces the contour lines through one row of dots (marching squares). */
function surveyRow(cols: number, y: number): MapRow {
	const row = { lines: new Path2D(), heavy: new Path2D(), onLine: new Uint8Array(cols) };
	const height = (x: number, y: number) => elevation(x, y) * LEVELS;

	// A little past both sides, so the lines run off the window instead of stopping short.
	for (let x = -1; x <= cols; x++) {
		const corners = [height(x, y), height(x + 1, y), height(x + 1, y + 1), height(x, y + 1)];
		const highest = Math.floor(Math.max(...corners));
		for (let level = Math.ceil(Math.min(...corners)); level <= highest; level++) {
			// Where the line at this height crosses the edges of the square between four dots.
			const points: [number, number][] = [];
			for (let edge = 0; edge < 4; edge++) {
				const from = corners[edge];
				const to = corners[(edge + 1) % 4];
				if (from < level === to < level) continue;
				const t = (level - from) / (to - from);
				if (edge === 0) points.push([x + t, 0]);
				else if (edge === 1) points.push([x + 1, t]);
				else if (edge === 2) points.push([x + 1 - t, 1]);
				else points.push([x, 1 - t]);
			}
			const path = level % 3 === 0 ? row.heavy : row.lines;
			for (let i = 0; i + 1 < points.length; i += 2) {
				path.moveTo(points[i][0] * PITCH, points[i][1] * PITCH);
				path.lineTo(points[i + 1][0] * PITCH, points[i + 1][1] * PITCH);
			}
			if (points.length && x >= 0 && x < cols) row.onLine[x] = 1;
		}
	}
	return row;
}

/** A contour map that scrolls with the page while a drone flies mapping lines over it. */
export const contours: FieldDefinition = {
	create({ cols, rows, margin, presence }) {
		const map = new Map<number, MapRow>();
		function rowAt(y: number) {
			let row = map.get(y);
			if (!row) map.set(y, (row = surveyRow(cols, y)));
			return row;
		}

		const heat = new Float32Array(cols * rows);

		// Down one margin and up the other, crossing behind the text at the turns.
		const near = margin * 0.3;
		const far = margin * 0.74;
		const top = 10;
		const bottom = rows - 8;
		const legs = [near, far, cols - far, cols - near];
		const route = legs.flatMap((x, i) =>
			i % 2
				? [
						{ x, y: top },
						{ x, y: bottom }
					]
				: [
						{ x, y: bottom },
						{ x, y: top }
					]
		);
		const lengths = route.map((from, i) => {
			const to = route[(i + 1) % route.length];
			return Math.hypot(to.x - from.x, to.y - from.y);
		});
		const total = lengths.reduce((sum, length) => sum + length, 0);
		const hasDrone = margin > 12 && bottom - top > 12;
		const drone = { x: -100, y: -100, time: 0 };

		function fly(time: number) {
			let along = (time * SPEED) % total;
			let leg = 0;
			while (along > lengths[leg]) along -= lengths[leg++];
			const from = route[leg];
			const to = route[(leg + 1) % route.length];
			const t = lengths[leg] ? along / lengths[leg] : 0;
			drone.x = from.x + (to.x - from.x) * t;
			drone.y = from.y + (to.y - from.y) * t;
			drone.time = time;

			for (let y = Math.ceil(drone.y - SWATH); y <= drone.y + SWATH; y++) {
				for (let x = Math.ceil(drone.x - SWATH); x <= drone.x + SWATH; x++) {
					if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
					const reach = 1 - Math.hypot(x - drone.x, y - drone.y) / SWATH;
					if (reach <= 0) continue;
					const i = y * cols + x;
					heat[i] = Math.max(heat[i], Math.min(1, reach * 1.8));
				}
			}
		}

		return {
			accent: INK.scan,
			update({ glow, ink }, { time, elapsed, scroll }) {
				if (hasDrone) fly(time);
				const cooled = elapsed / COOLING;
				const offset = Math.round(scroll);
				if (map.size > rows * 6) map.clear();

				for (let y = 0; y < rows; y++) {
					const { onLine } = rowAt(y + offset);
					for (let x = 0; x < cols; x++) {
						const i = y * cols + x;
						const warmth = heat[i];
						if (warmth <= 0) continue;
						heat[i] = Math.max(0, warmth - cooled);
						if (onLine[x]) glow[i] = 0.15 + warmth * 0.75;
						else if (hash(x, y + offset) < 0.4) glow[i] = warmth ** 2 * 0.4;
						ink[i] = INK.scan;
					}
				}
			},
			paint(context, inks, { scroll }) {
				// Fades out behind the text like the dots do.
				const width = cols * PITCH;
				const fade = context.createLinearGradient(0, 0, width, 0);
				for (let x = 0; x < cols; x += 2) {
					const alpha = Math.round(presence[x] * 255);
					fade.addColorStop(x / cols, inks[INK.contour] + alpha.toString(16).padStart(2, '0'));
				}
				context.strokeStyle = fade;
				context.lineWidth = 1;

				const first = Math.floor(scroll);
				context.save();
				context.translate(toPixels(0), toPixels(first - scroll - 1));
				for (let y = first - 1; y <= first + rows + 1; y++) {
					const { lines, heavy } = rowAt(y);
					context.globalAlpha = 0.2;
					context.stroke(lines);
					context.globalAlpha = 0.38;
					context.stroke(heavy);
					context.translate(0, PITCH);
				}
				context.restore();
				if (!hasDrone) return;

				// The drone from the banner, a little further away.
				const x = toPixels(drone.x);
				const y = toPixels(drone.y) + Math.sin(drone.time * 2) * 2;
				const blades = ['-=-', '=-=', '-o-'][Math.floor(drone.time * 14) % 3];
				context.fillStyle = inks[INK.glow];
				context.fillText(`${blades}   ${blades}`, x, y - PITCH);
				context.fillText('|=[#]=|', x, y);
				context.fillStyle = inks[INK.scan];
				context.fillText('(o)', x, y + PITCH);
			}
		};
	}
};
