import { C, CELL_ASPECT, clamp, code, hash, noise, type Frame, type Grid } from './engine.js';

const CLOUD = ['.', '-', '~', '=', '~'].map(code);
const MOON = [':', '+', '*', '#', '%', '@'].map(code);

interface SkyOptions {
	/** Rows of sky above the ground. */
	height: number;
	moon: { x: number; y: number; radius: number };
	/** Column the stars are laid out from, so they stay put relative to the scenery. */
	anchor: number;
}

/** Moon, stars and clouds by night; sun and clouds by day. Draws one cell at a time. */
export function createSky({ height, moon, anchor }: SkyOptions) {
	return (grid: Grid, { time, dark }: Frame, x: number, y: number) => {
		const i = y * grid.cols + x;
		const dx = (x - moon.x) * CELL_ASPECT;
		const dy = y - moon.y;
		const distance = Math.hypot(dx, dy);

		const density = noise((x - time * 1.6) * 0.045, y * 0.42 + 9) * (1 - y / height);
		// Only the thickest cloud passes in front of the moon.
		if (density > (distance < moon.radius ? 0.68 : 0.5)) {
			const level = Math.min(CLOUD.length - 1, Math.floor((density - 0.5) * 22));
			grid.chars[i] = CLOUD[level];
			grid.colors[i] = level > 1 ? C.cloudBright : C.cloud;
			return;
		}

		if (distance < moon.radius) {
			const crater = noise(dx * 0.9 + 40, dy * 0.9 + 4);
			const shade = dark ? 1 - distance / (moon.radius * 2.6) - crater * 0.55 : 0.95;
			grid.chars[i] = MOON[clamp(Math.floor(shade * 6), 0, 5)];
			grid.colors[i] = shade > 0.42 ? C.moon : C.moonDim;
			return;
		}

		if (!dark) {
			// Slowly turning sun rays.
			const ray = Math.cos(Math.atan2(dy, dx) * 8 + time * 0.5);
			const reach = moon.radius + 1.6 + Math.sin(time * 1.3) * 0.4;
			if (distance > moon.radius + 0.5 && distance < reach && ray > 0.45) {
				grid.chars[i] = code('.');
				grid.colors[i] = C.moonDim;
			}
			return;
		}

		const star = hash(x - anchor, y + 300);
		if (star < 0.022) {
			const twinkle = Math.sin(time * (0.8 + star * 60) + star * 900);
			grid.chars[i] = code(star < 0.004 ? (twinkle > 0 ? '+' : '*') : '.');
			grid.colors[i] = twinkle > 0.3 ? C.star : C.starDim;
		}
	};
}
