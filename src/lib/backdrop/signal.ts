import { mod } from '$lib/ascii/engine.js';
import { INK, type FieldDefinition } from './field.js';

/** Dots between one ring and the next. */
const SPACING = 17;
const BEATS_PER_SECOND = 1.8;

/** Rings spreading down the page from the banner's radio tower, to a beat while on the air. */
export const signal: FieldDefinition = {
	create({ cols, rows }) {
		// Matches the top of the mast in the banner.
		const towerX = cols * 0.64;
		const towerY = 4.4 + rows * 0.03;
		let phase = 0;

		return {
			accent: INK.signal,
			update({ glow, ink }, { time, elapsed, scroll, level }) {
				phase += elapsed * (0.16 + level * 0.3);
				const beat = (1 - ((time * BEATS_PER_SECOND) % 1)) ** 2;
				const strength = 0.32 + level * (0.2 + beat * 0.34);
				const width = 1.1 + level * beat * 0.7;

				for (let y = 0; y < rows; y++) {
					const dy = y + scroll - towerY;
					for (let x = 0; x < cols; x++) {
						const distance = Math.sqrt((x - towerX) ** 2 + dy * dy);
						// Sharp leading edge with a soft wake behind it.
						const behind = mod(phase - distance / SPACING, 1) * SPACING;
						const shape = behind < width ? 1 : Math.max(0, 1 - (behind - width) / 5) ** 2 * 0.5;
						if (shape < 0.04) continue;
						const i = y * cols + x;
						glow[i] = shape * strength;
						ink[i] = INK.signal;
					}
				}
			}
		};
	}
};
