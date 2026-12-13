import {
	C,
	CELL_ASPECT,
	clamp,
	hash,
	mod,
	noise,
	smooth,
	type Frame,
	type Grid,
	type SceneDefinition
} from './engine.js';
import { createSky } from './sky.js';

/** Columns per equalizer bar, including the gap after it. */
const PITCH = 4;
const BEATS_PER_SECOND = 1.8;

/**
 * A radio tower behind a wall of equalizer bars. `level` switches it on the air: the bars
 * jump to a beat and the mast sends out rings. Off the air everything just breathes.
 */
function createRadio(cols: number, rows: number) {
	const floor = rows - 4;
	const towerX = Math.round(cols * 0.64);
	const mastTop = Math.max(2, Math.round(rows * 0.1));
	const maxHeight = floor * 0.66;

	const drawSky = createSky({
		height: floor,
		moon: {
			x: Math.round(cols * (cols < 100 ? 0.24 : 0.3)),
			y: Math.max(3, Math.round(rows * 0.2)),
			radius: clamp(rows * 0.13, 2.4, 3.4)
		},
		anchor: towerX
	});

	// Bars are counted outwards from the tower, so they keep their place when resizing.
	const first = Math.floor(-towerX / PITCH) - 1;
	const count = Math.ceil(cols / PITCH) + 3;
	const heights = new Float32Array(count);
	const peaks = new Float32Array(count);

	let lastTime = -1;
	let ringPhase = 0;

	function drawRings(grid: Grid, level: number) {
		const spacing = 8 - level * 1.5;
		for (let y = 0; y < floor; y++) {
			for (let x = 0; x < cols; x++) {
				const dx = (x - towerX) * CELL_ASPECT;
				const dy = y - mastTop;
				const distance = Math.hypot(dx, dy);
				const reach = 13 + level * 30;
				// Two lobes, left and right of the mast.
				if (distance < 2.5 || distance > reach || Math.abs(dy) > Math.abs(dx) * 0.8) continue;
				if (mod(distance / spacing - ringPhase, 1) > 0.95 / spacing) continue;
				const strength = 1 - distance / reach;
				const char = strength > 0.35 ? (dx < 0 ? '(' : ')') : dx < 0 ? '{' : '}';
				const on = strength > 0.5 ? C.signal : C.signalDim;
				grid.set(x, y, strength < 0.15 ? '.' : char, level > 0.5 ? on : C.cloudBright);
			}
		}
	}

	function drawTower(grid: Grid, time: number, level: number) {
		const isOn = (time * (0.6 + Math.round(level) * 1.2)) % 1 < 0.5;
		grid.set(towerX, mastTop, isOn ? '@' : 'o', isOn ? C.beacon : C.edge);
		const neck = mastTop + 4;
		for (let y = mastTop + 1; y < neck; y++) grid.set(towerX, y, '|', C.stone);
		const halfAt = (y: number) => Math.round(((y - neck) / (floor - neck)) ** 1.35 * 6) + 1;
		for (let y = neck; y <= floor; y++) {
			const half = halfAt(y);
			const isFlaring = y === floor || halfAt(y + 1) > half;
			const isDeck = (y - neck) % 5 === 4;
			for (let dx = 1 - half; dx < half; dx++) {
				const isBrace = Math.abs(dx) === mod(y - neck, half);
				grid.set(towerX + dx, y, isDeck ? '=' : isBrace ? 'X' : ' ', C.stoneDim);
			}
			grid.set(towerX - half, y, isFlaring ? '/' : '|', C.stone);
			grid.set(towerX + half, y, isFlaring ? '\\' : '|', C.stone);
		}
	}

	/** Simulated spectrum: bass around the tower, treble towards the edges. */
	function updateBars({ time, pointer, level }: Frame, elapsed: number) {
		const beat = (time * BEATS_PER_SECOND) % 1;
		const kick = Math.exp(-beat * 4);
		for (let i = 0; i < count; i++) {
			const bar = first + i;
			const away = Math.min(1, Math.abs(bar * PITCH) / Math.max(40, cols * 0.6));
			const idle = 0.24 + 0.12 * Math.sin(time * 0.9 + bar * 0.45) + hash(bar, 3) * 0.1;
			const voice = noise(bar * 0.8, time * 3.2) * 0.65 + noise(bar * 2.3, time * 6 + 40) * 0.35;
			const playing = (0.2 + voice * 0.95) * (1 - away * 0.35) * (0.72 + kick * 0.5 * (1 - away));
			let value = idle + (playing - idle) * smooth(level);
			if (pointer) {
				const gap = (towerX + bar * PITCH + 1 - pointer.x) / 11;
				value += Math.exp(-gap * gap) * 0.35;
			}
			const target = clamp(value, 0.06, 1) * maxHeight;
			// Quick to rise and slower to fall, like a real meter.
			const rate = target > heights[i] ? 22 : 8;
			heights[i] += (target - heights[i]) * (1 - Math.exp(-elapsed * rate));
			peaks[i] = Math.max(heights[i], peaks[i] - elapsed * 3.5);
		}
	}

	function drawBars(grid: Grid, level: number) {
		for (let i = 0; i < count; i++) {
			const bar = first + i;
			const left = towerX + bar * PITCH;
			// The tower stands in a gap of its own.
			if (Math.abs(bar) <= 2) continue;
			// Bars come on one by one when the music starts.
			const isOn = hash(bar, 9) < level;
			const height = Math.max(1, Math.round(heights[i]));
			const peak = Math.round(peaks[i]);
			for (let dx = 0; dx < PITCH - 1; dx++) {
				const x = left + dx;
				for (let step = 0; step < height; step++) {
					const share = step / maxHeight;
					const color = !isOn
						? step === height - 1
							? C.train
							: C.edge
						: share > 0.68
							? C.flameHot
							: share > 0.46
								? C.lit
								: share > 0.2
									? C.signal
									: C.signalDim;
					grid.set(x, floor - step, isOn ? '#' : ':', color);
				}
				if (peak > height) grid.set(x, floor - peak, '_', isOn ? C.head : C.edge);
				// Reflection on the floor, fading with depth.
				for (let step = 0; step < Math.min(2, height); step++) {
					grid.set(x, floor + 2 + step, step ? '.' : ':', isOn ? C.signalDim : C.road);
				}
			}
		}
	}

	return (grid: Grid, frame: Frame) => {
		const { time, level } = frame;
		// The first frame settles straight away instead of growing from nothing.
		const elapsed = lastTime < 0 ? 10 : time - lastTime;
		if (lastTime >= 0) ringPhase += elapsed * (0.22 + level * 0.75);
		lastTime = time;

		for (let y = 0; y <= floor; y++) {
			for (let x = 0; x < cols; x++) drawSky(grid, frame, x, y);
		}
		drawRings(grid, level);
		drawTower(grid, time, level);
		updateBars(frame, elapsed);
		drawBars(grid, level);
		for (let x = 0; x < cols; x++) grid.set(x, floor + 1, '=', C.body);
	};
}

export const radio: SceneDefinition = {
	label: 'Animated ASCII art of a radio tower behind a row of equalizer bars',
	create: createRadio
};
