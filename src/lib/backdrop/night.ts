import { createRandom, hash } from '$lib/ascii/engine.js';
import { INK, toPixels, type FieldDefinition } from './field.js';

/** Share of the dots that are stars. */
const DENSITY = 0.05;
/** Dots per second. */
const COMET_SPEED = 40;
const COMET_TAIL = 20;

interface Comet {
	x: number;
	y: number;
	dx: number;
	dy: number;
	born: number;
	reach: number;
}

/** The night sky of the skyline banner: dots twinkle, and now and then one shoots past. */
export const night: FieldDefinition = {
	create({ cols, rows, margin, presence }) {
		const random = createRandom(29);
		const stars: { i: number; phase: number; speed: number; peak: number }[] = [];
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				if (hash(x + 11, y + 5) > DENSITY) continue;
				stars.push({
					i: y * cols + x,
					phase: hash(x, y + 91) * Math.PI * 2,
					speed: 0.35 + hash(x + 37, y) * 0.9,
					peak: 0.35 + hash(x + 71, y + 3) ** 3 * 0.65
				});
			}
		}

		let comet: Comet | null = null;
		let nextComet = -1;
		/** How far the comet has flown, in dots. */
		let head = 0;

		function launch(time: number): Comet {
			// Crosses one of the margins; without any, the whole (much fainter) page.
			const width = margin > 12 ? margin : cols;
			const left = margin > 12 && random(0, 1) < 0.5 ? cols - margin : 0;
			const direction = random(0, 1) < 0.5 ? 1 : -1;
			const angle = random(0.75, 1.05);
			const inset = random(0, width * 0.25);
			return {
				x: left + (direction > 0 ? inset : width - inset),
				y: random(0.1, 0.5) * rows,
				dx: Math.cos(angle) * direction,
				dy: Math.sin(angle),
				born: time,
				reach: (width - inset) / Math.cos(angle)
			};
		}

		return {
			accent: INK.star,
			update({ glow, ink }, { time }) {
				for (const star of stars) {
					const wave = 0.5 + 0.5 * Math.sin(time * star.speed + star.phase);
					glow[star.i] = star.peak * (0.18 + 0.82 * wave ** 3);
					ink[star.i] = INK.star;
				}

				if (nextComet < 0) nextComet = time + 2.5;
				if (time >= nextComet) {
					comet = launch(time);
					nextComet = time + random(7, 13);
				}
				if (!comet) return;

				head = (time - comet.born) * COMET_SPEED;
				if (head > comet.reach + COMET_TAIL) {
					comet = null;
					return;
				}
				for (let back = 0; back < COMET_TAIL; back += 0.5) {
					const at = head - back;
					if (at < 0 || at > comet.reach) continue;
					const x = Math.round(comet.x + comet.dx * at);
					const y = Math.round(comet.y + comet.dy * at);
					if (x < 0 || x >= cols || y < 0 || y >= rows) continue;
					const i = y * cols + x;
					glow[i] = Math.max(glow[i], (1 - back / COMET_TAIL) ** 1.5);
					ink[i] = INK.comet;
				}
			},
			paint(context, inks) {
				if (!comet) return;
				const from = Math.max(0, head - COMET_TAIL);
				const to = Math.min(head, comet.reach);
				if (to <= from) return;
				const point = (at: number) =>
					[toPixels(comet!.x + comet!.dx * at), toPixels(comet!.y + comet!.dy * at)] as const;

				const streak = context.createLinearGradient(...point(head - COMET_TAIL), ...point(head));
				streak.addColorStop(0, `${inks[INK.comet]}00`);
				streak.addColorStop(1, inks[INK.comet]);
				const col = Math.round(comet.x + comet.dx * to);
				context.globalAlpha = 0.75 * (presence[Math.max(0, Math.min(cols - 1, col))] ?? 0);
				context.strokeStyle = streak;
				context.lineWidth = 1.25;
				context.beginPath();
				context.moveTo(...point(from));
				context.lineTo(...point(to));
				context.stroke();
			}
		};
	}
};
