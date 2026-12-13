import {
	C,
	CELL_ASPECT,
	clamp,
	code,
	hash,
	mod,
	noise,
	smooth,
	type Frame,
	type Grid,
	type SceneDefinition
} from './engine.js';
import { createSky } from './sky.js';

/** Ground distance covered per second. */
const SPEED = 0.3;
/** Depth slices the terrain is sampled at, nearest first. */
const DEPTHS = Array.from({ length: 44 }, (_, i) => 1.02 ** i + i * 0.16);
const SHADES = ['.', ':', '-', '=', '+', '*', '#', '%'].map(code);

/** Ground height at a world position: 0 is water level, peaks reach about 2. */
function elevation(x: number, z: number) {
	const n = noise(x * 0.42 + 7, z * 0.55) * 0.7 + noise(x * 1.1, z * 1.3 + 50) * 0.3;
	// Flattened up close so a hill never blocks the view of everything behind it.
	return Math.max(0, n - 0.34) ** 1.4 * 7 * smooth(clamp((z - 0.4) / 3, 0.3, 1));
}

/**
 * Follows a survey drone over a landscape. Ahead of it there is only an empty grid; the
 * terrain rises out of that grid as the scan line passes over.
 */
function createSurvey(cols: number, rows: number) {
	const horizon = Math.round(rows * 0.44);
	const homeX = Math.round(cols * 0.64);
	const homeY = Math.max(3, Math.round(rows * 0.17));
	/** Rows between the horizon and flat ground at depth 1. */
	const focal = rows - horizon;
	const worldPerCell = CELL_ASPECT / focal;

	const drawSky = createSky({
		height: horizon + 2,
		moon: {
			x: Math.round(cols * (cols < 100 ? 0.24 : 0.3)),
			y: Math.max(3, Math.round(horizon * 0.42)),
			radius: clamp(horizon * 0.28, 2.2, 3.2)
		},
		anchor: homeX
	});

	let lastTime = -1;
	let droneX = homeX;
	let droneY = homeY;
	let tilt = 0;
	/** World position the survey has reached; flying back never un-maps anything. */
	let scanned = -Infinity;

	/** Lets the drone drift towards the cursor, within reach of its flight path. */
	function fly({ time, pointer }: Frame) {
		const elapsed = lastTime < 0 ? 0 : time - lastTime;
		lastTime = time;
		const reach = Math.min(34, cols * 0.2);
		const targetX = pointer ? clamp(pointer.x, homeX - reach, homeX + reach) : homeX;
		const targetY = pointer ? clamp(pointer.y - 3, 2, horizon - 1) : homeY;
		const ease = 1 - Math.exp(-elapsed * 1.6);
		tilt = targetX - droneX;
		droneX += (targetX - droneX) * ease;
		droneY += (targetY - droneY) * ease;
	}

	/** Rows that carry a horizontal grid line, closer together towards the horizon. */
	const gridRows = new Set([0.14, 0.27, 0.5, 0.86].map((at) => horizon + Math.round(focal * at)));

	/** Ground that has not been surveyed yet: a bare reference grid in perspective. */
	function drawGridCell(grid: Grid, x: number, row: number, offset: number) {
		const depth = focal / Math.max(0.5, row - horizon);
		const step = worldPerCell * depth;
		const onColumn = mod(offset + (x - homeX) * step, 0.8) < step;
		const onRow = gridRows.has(row);
		if (!onColumn && !onRow) return;
		// Columns run towards the vanishing point under the drone's home position.
		const lean = (x - homeX) / Math.max(1, row - horizon);
		const line = Math.abs(lean) < 0.6 ? '|' : lean > 0 ? '\\' : '/';
		const char = onColumn && onRow ? '+' : onRow ? '-' : Math.abs(lean) > 5 ? '.' : line;
		grid.set(x, row, char, onColumn && depth < 4 ? C.edge : C.body);
	}

	function drawGround(grid: Grid, offset: number) {
		const { chars, colors } = grid;
		for (let x = 0; x < cols; x++) {
			let top = rows;
			for (let d = 0; d < DEPTHS.length && top > 0; d++) {
				const z = DEPTHS[d];
				const step = worldPerCell * z;
				const worldX = offset + (x - homeX) * step;
				const behind = scanned - worldX;
				const rise = smooth(clamp(behind / 1.1, 0, 1));
				const height = rise > 0 ? elevation(worldX, z) * rise : 0;
				const y = Math.max(0, Math.round(horizon + (focal * (1 - height)) / z));
				if (y >= top) continue;

				let char = 32;
				let color: number = C.none;
				if (rise === 0) {
					for (let row = y; row < Math.min(top, rows); row++) drawGridCell(grid, x, row, offset);
					top = y;
					continue;
				}
				if (behind < 0.75 && hash(x, d) < 0.8 - behind * 0.7) {
					// Fresh returns from the scanner, before they settle into terrain.
					char = code(hash(d, x) > 0.5 ? '*' : '+');
					color = behind < 0.3 ? C.scan : C.scanDim;
				} else if (height < 0.015) {
					char = code(noise(worldX * 3 + lastTime * 0.7, z * 5) > 0.5 ? '~' : ' ');
					color = C.water;
				} else {
					// Lit from the left, so slopes facing the moon are denser.
					const slope = elevation(worldX + 0.18, z) - elevation(worldX - 0.18, z);
					const light = clamp(0.36 + slope * 1.1 + height * 0.14, 0, 0.99);
					char = SHADES[Math.floor(light * SHADES.length)];
					if (Math.abs(slope) > 0.16 && hash(Math.floor(worldX * 9), d) < 0.45) {
						char = code(slope > 0 ? '/' : '\\');
					}
					if (z > 7.2) color = C.edge;
					else if (height > 1.15) color = C.stone;
					else if (height > 0.8) color = C.stoneDim;
					else if (height > 0.34) color = C.moss;
					else color = C.tree;
				}

				for (let row = y; row < top; row++) {
					if (row >= rows) continue;
					chars[row * cols + x] = char;
					colors[row * cols + x] = color;
				}
				top = y;
			}
		}
	}

	/** Fan of light from the camera gimbal down to the strip being scanned. */
	function drawBeam(grid: Grid, x: number, y: number, time: number) {
		const height = rows - y;
		const sweep = Math.sin(time * 2.4);
		for (let row = y; row < rows; row++) {
			const progress = (row - y) / height;
			const half = 1 + progress * 9;
			const edge = Math.round(half);
			grid.set(x - edge, row, '/', C.scanDim);
			grid.set(x + edge, row, '\\', C.scanDim);
			grid.set(x + Math.round(half * sweep * 0.9), row, '|', C.scan);
			for (let dx = 1 - edge; dx < edge; dx++) {
				// Pulses travel down the beam.
				if (hash(x + dx, row - Math.floor(time * 12)) < 0.1) grid.set(x + dx, row, "'", C.scan);
			}
		}
	}

	function drawDrone(grid: Grid, x: number, y: number, time: number) {
		// Keeps clouds and stars from showing through the airframe.
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -10; dx <= 10; dx++) {
				if (dy < 1 || Math.abs(dx) < 4) grid.set(x + dx, y + dy, ' ', C.none);
			}
		}
		const spin = Math.floor(time * 16) % 3;
		const blades = ['--=--', '-===-', '=-o-='][spin];
		// Leaning into a turn drops the rotor on the side it is heading for.
		const lean = Math.abs(tilt) < 5 ? 0 : Math.sign(tilt);
		grid.text(x - 7, y - 1 + (lean < 0 ? 1 : 0), blades, C.stone);
		grid.text(x + 7, y - 1 + (lean > 0 ? 1 : 0), blades, C.stone);
		for (let dx = -6; dx <= 6; dx++) grid.set(x + dx, y, '=', C.stoneDim);
		grid.text(x, y, '[#####]', C.stone);
		grid.text(x, y + 1, '/ (o) \\', C.stoneDim);
		grid.set(x, y + 1, 'o', C.scan);

		const isOn = (time * 1.2) % 1 < 0.5;
		grid.set(x - 7, y, isOn ? '*' : '|', isOn ? C.beacon : C.edge);
		grid.set(x + 7, y, isOn ? '*' : '|', isOn ? C.signal : C.edge);
	}

	return (grid: Grid, frame: Frame) => {
		const { time } = frame;
		fly(frame);
		const offset = time * SPEED;
		const middle = DEPTHS[14];
		scanned = Math.max(scanned, offset + (droneX - homeX) * worldPerCell * middle);

		for (let y = 0; y < horizon + 2; y++) {
			for (let x = 0; x < cols; x++) drawSky(grid, frame, x, y);
		}
		drawGround(grid, offset);

		const x = Math.round(droneX);
		const y = Math.round(droneY + Math.sin(time * 1.1) * 0.6);
		drawBeam(grid, x, y + 2, time);
		drawDrone(grid, x, y, time);
	};
}

export const survey: SceneDefinition = {
	label: 'Animated ASCII art of a drone scanning the ground, with terrain appearing behind it',
	create: createSurvey
};
