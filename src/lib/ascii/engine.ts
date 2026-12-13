/**
 * Shared core of the ASCII banners.
 *
 * A scene composes each frame into a grid of characters and palette indexes; the renderer
 * then bends that grid around any ripples. Nothing here touches the DOM, so the canvas
 * side (see `AsciiBanner.svelte`) only has to paint the cells that changed.
 */

/** [dark theme, light theme] for every colour a cell can have. */
const PALETTE = {
	none: ['transparent', 'transparent'],
	starDim: ['#4b4f58', '#e4e4e1'],
	star: ['#a9afbd', '#d6d6d2'],
	moon: ['#e9dfbd', '#e9a23b'],
	moonDim: ['#9c9478', '#f0c47c'],
	cloud: ['#3a3f49', '#c3ccd4'],
	cloudBright: ['#555c69', '#a3b1bd'],
	far: ['#2f3540', '#d3d7db'],
	farLit: ['#6b5f43', '#b9c3cc'],
	edge: ['#5d6675', '#8a919b'],
	body: ['#363c47', '#c9cdd2'],
	lit: ['#e8b95c', '#c07a1c'],
	litDim: ['#8f7541', '#d9ab68'],
	litCool: ['#83b4cf', '#3f7fa3'],
	stone: ['#d5d3cc', '#5b5a56'],
	stoneDim: ['#85837c', '#97958f'],
	flame: ['#ffd25e', '#d99000'],
	flameHot: ['#ff9b3d', '#d9600f'],
	tree: ['#3f6b4c', '#5f9270'],
	moss: ['#7d9457', '#7c9440'],
	water: ['#3d6784', '#7fb0cc'],
	road: ['#3b3f47', '#c4c6c9'],
	head: ['#f4ecd0', '#6d6a60'],
	tail: ['#df4a3f', '#cf3b30'],
	train: ['#7f97b8', '#4b6a93'],
	beacon: ['#ff5347', '#d8392d'],
	scan: ['#7fe0e8', '#1391a0'],
	scanDim: ['#356a70', '#9bd0d6'],
	signal: ['#45d483', '#1d9c57'],
	signalDim: ['#2b7a4e', '#7cc79d'],
	ripple: ['#6f93ad', '#8fb0c6']
} as const satisfies Record<string, readonly [string, string]>;

type ColorName = keyof typeof PALETTE;
const names = Object.keys(PALETTE) as ColorName[];
/** Palette index of each colour. */
export const C = Object.fromEntries(names.map((name, i) => [name, i])) as Record<ColorName, number>;

export function paletteFor(dark: boolean): string[] {
	return names.map((name) => PALETTE[name][dark ? 0 : 1]);
}

/** Width of a character cell relative to its height; keeps circles round. */
export const CELL_ASPECT = 0.56;

export const SPACE = 32;
export const code = (char: string) => char.charCodeAt(0);

export interface Point {
	x: number;
	y: number;
}

export interface Ripple extends Point {
	/** Seconds, on the same clock as `Frame.time`. */
	born: number;
	/** 1 for a click, less for the wake left by a moving cursor. */
	strength: number;
}

export interface Frame {
	/** Seconds of playback; never jumps, even after the banner was paused. */
	time: number;
	dark: boolean;
	pointer: Point | null;
	ripples: readonly Ripple[];
	/** 0 to 1, how "on" the scene is. Only scenes tied to live data use it. */
	level: number;
	/** 0 to 1, how far the scene has assembled itself out of random characters. */
	intro: number;
}

export interface Grid {
	cols: number;
	rows: number;
	chars: Uint16Array;
	colors: Uint8Array;
	set(x: number, y: number, char: string, color: number): void;
	/** Writes a line of text centred on x; spaces leave what is behind them. */
	text(x: number, y: number, line: string, color: number): void;
}

export interface SceneDefinition {
	/** Text alternative for the banner. */
	label: string;
	/** Lays the scene out for a grid size and returns the function that draws a frame. */
	create(cols: number, rows: number): (grid: Grid, frame: Frame) => void;
}

// ---------------------------------------------------------------------------
// Deterministic randomness: scenes must look the same on every visit and resize
// ---------------------------------------------------------------------------

/** Hash of a 2D integer position to [0, 1). */
export function hash(x: number, y: number): number {
	let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createRandom(seed: number) {
	let n = 0;
	return (min: number, max: number) => min + hash(seed, n++) * (max - min);
}

export const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Smooth value noise in [0, 1). */
export function noise(x: number, y: number): number {
	const x0 = Math.floor(x);
	const y0 = Math.floor(y);
	const tx = smooth(x - x0);
	const ty = smooth(y - y0);
	const top = hash(x0, y0) * (1 - tx) + hash(x0 + 1, y0) * tx;
	const bottom = hash(x0, y0 + 1) * (1 - tx) + hash(x0 + 1, y0 + 1) * tx;
	return top * (1 - ty) + bottom * ty;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function createGrid(cols: number, rows: number): Grid {
	const chars = new Uint16Array(cols * rows);
	const colors = new Uint8Array(cols * rows);
	function set(x: number, y: number, char: string, color: number) {
		if (x < 0 || x >= cols || y < 0 || y >= rows) return;
		chars[y * cols + x] = code(char);
		colors[y * cols + x] = color;
	}
	return {
		cols,
		rows,
		chars,
		colors,
		set,
		text(x, y, line, color) {
			const left = x - (line.length >> 1);
			for (let i = 0; i < line.length; i++) {
				if (line[i] !== ' ') set(left + i, y, line[i], color);
			}
		}
	};
}

/** Seconds until a ripple has faded out completely. */
export const rippleLife = (ripple: Ripple) => 0.7 + ripple.strength * 1.7;

/** Copies `from` to `to`, refracted around each expanding ring. */
function refract(from: Grid, to: Grid, { ripples, time }: Frame) {
	const { cols, rows } = from;
	to.chars.set(from.chars);
	to.colors.set(from.colors);
	if (!ripples.length) return;

	const rings = ripples.map((ripple) => {
		const age = time - ripple.born;
		const fade = Math.max(0, 1 - age / rippleLife(ripple));
		return { ...ripple, radius: age * 15, force: fade * ripple.strength };
	});
	const halfWidth = 2.4;

	for (let y = 0; y < rows; y++) {
		for (let x = 0; x < cols; x++) {
			let shiftX = 0;
			let shiftY = 0;
			let crest = 0;
			for (const ring of rings) {
				const dx = (x - ring.x) * CELL_ASPECT;
				const dy = y - ring.y;
				const distance = Math.hypot(dx, dy);
				const offset = distance - ring.radius;
				if (Math.abs(offset) > halfWidth || distance === 0) continue;
				const wave = Math.cos((offset / halfWidth) * (Math.PI / 2)) * ring.force;
				shiftX += (dx / distance) * wave * 4.5;
				shiftY += (dy / distance) * wave * 2;
				crest = Math.max(crest, Math.abs(offset) < 0.6 ? ring.force : 0);
			}
			if (!shiftX && !shiftY) continue;

			const i = y * cols + x;
			const fromX = clamp(Math.round(x - shiftX), 0, cols - 1);
			const fromY = clamp(Math.round(y - shiftY), 0, rows - 1);
			to.chars[i] = from.chars[fromY * cols + fromX];
			to.colors[i] = from.colors[fromY * cols + fromX];
			if (crest > 0.12 && to.chars[i] === SPACE) {
				to.chars[i] = code(crest > 0.5 ? '~' : '.');
				to.colors[i] = C.ripple;
			}
		}
	}
}

const NOISE = '#%*+=-:.<>/\\|[]{}01';

/** Replaces cells that have not settled yet with noise; the picture builds from the ground up. */
function scramble({ cols, rows, chars, colors }: Grid, { intro, time }: Frame) {
	if (intro >= 1) return;
	const tick = Math.floor(time * 20);
	for (let y = 0; y < rows; y++) {
		const rowDelay = 0.55 * (1 - y / rows);
		for (let x = 0; x < cols; x++) {
			const settlesAt = 0.1 + rowDelay + hash(x, y + 51) * 0.35;
			if (intro >= settlesAt) continue;
			const i = y * cols + x;
			const isForming = chars[i] !== SPACE && intro > settlesAt - 0.3;
			const roll = hash(x + tick * 31, y + tick * 17);
			if (isForming || roll < 0.14) {
				chars[i] = NOISE.charCodeAt(Math.floor(hash(x + tick, y * 7 + tick) * NOISE.length));
				if (!isForming) colors[i] = C.edge;
			} else {
				chars[i] = SPACE;
			}
		}
	}
}

/**
 * Breaks the bottom of a rendered scene up into the page below it: copies of its last rows
 * that get sparser and lighter with every row, slowly falling.
 *
 * @param bottom Row of the scene that is visible right above the edge.
 * @param reach How many rows the scene carries on for, per column.
 */
export function dissolve(
	scene: { chars: Uint16Array; colors: Uint8Array },
	into: { chars: Uint16Array; colors: Uint8Array },
	{ cols, bottom, reach, time }: { cols: number; bottom: number; reach: Float32Array; time: number }
) {
	const fallen = Math.floor(time * 3);
	for (let i = 0; i < into.chars.length; i++) {
		const x = i % cols;
		const y = Math.floor(i / cols);
		into.chars[i] = SPACE;
		const progress = (y + 0.5) / reach[x];
		if (progress >= 1 || hash(x, y - fallen) < progress ** 0.6) continue;

		// Taken from the last few rows, trying the others where one has a gap.
		for (let n = 0; n < 4; n++) {
			const from = Math.max(0, bottom - ((y + n) % 4)) * cols + x;
			if (scene.chars[from] === SPACE) continue;
			into.chars[i] = progress < 0.2 ? scene.chars[from] : code(progress < 0.5 ? ':' : '.');
			into.colors[i] = scene.colors[from];
			break;
		}
	}
}

export interface Renderer {
	chars: Uint16Array;
	colors: Uint8Array;
	render(frame: Frame): void;
}

export function createRenderer(scene: SceneDefinition, cols: number, rows: number): Renderer {
	const composed = createGrid(cols, rows);
	const output = createGrid(cols, rows);
	const compose = scene.create(cols, rows);
	return {
		chars: output.chars,
		colors: output.colors,
		render(frame) {
			composed.chars.fill(SPACE);
			composed.colors.fill(C.none);
			compose(composed, frame);
			refract(composed, output, frame);
			scramble(output, frame);
		}
	};
}
