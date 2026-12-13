import {
	C,
	CELL_ASPECT,
	code,
	createRandom,
	hash,
	mod,
	type Frame,
	type Grid,
	type SceneDefinition
} from './engine.js';
import { createSky } from './sky.js';

const TRAIN = '<[o o o o]=[o o o o]=[o o o o]=[o o o o]>';
const TRAIN_PERIOD = 26;

function createSkyline(cols: number, rows: number) {
	const size = cols * rows;

	// Static city. A zero character is see-through; a space is a solid, empty wall.
	const cityChars = new Uint16Array(size);
	const cityColors = new Uint8Array(size);
	const windows = new Uint8Array(size);

	const railRow = rows - 5;
	const groundRow = railRow - 1;
	const skyHeight = groundRow + 1;
	const monasX = Math.round(cols * 0.64);
	// Moon by night, sun by day.
	const moonX = Math.round(cols * (cols < 100 ? 0.42 : 0.3));
	const moonY = Math.max(3, Math.round(skyHeight * 0.24));
	const moonRadius = Math.max(2.4, Math.min(3.6, skyHeight * 0.16));
	const beacons: { x: number; y: number; phase: number }[] = [];

	function put(x: number, y: number, char: string, color: number) {
		if (x < 0 || x >= cols || y < 0 || y >= rows) return;
		const i = y * cols + x;
		cityChars[i] = code(char);
		cityColors[i] = color;
		windows[i] = 0;
	}

	/** Writes a sprite row centred on x; spaces stay see-through. */
	function sprite(x: number, y: number, text: string, color: number) {
		const left = x - (text.length >> 1);
		for (let i = 0; i < text.length; i++) {
			if (text[i] !== ' ') put(left + i, y, text[i], color);
		}
	}

	function putWindow(x: number, y: number) {
		if (x < 0 || x >= cols || y < 0 || y >= rows) return;
		windows[y * cols + x] = 1 + Math.floor(hash(x - monasX, y - rows) * 255);
	}

	/** One storey of a tower: walls on both sides and windows laid out by `style`. */
	function storey(left: number, right: number, y: number, style: number) {
		for (let x = left; x <= right; x++) {
			const isWall = x === left || x === right;
			put(x, y, isWall ? '|' : ' ', C.edge);
			if (isWall) continue;
			const inner = x - left - 1;
			const fromGround = groundRow - y;
			if (style === 0 && inner % 2 === 0) putWindow(x, y);
			if (style === 1 && fromGround % 2 === 0) putWindow(x, y);
			if (style === 2 && inner % 3 !== 2) putWindow(x, y);
		}
	}

	function tower(left: number, width: number, height: number, style: number, roof: number) {
		const right = left + width - 1;
		const top = groundRow - height + 1;
		const middle = left + (width >> 1);
		for (let y = top; y <= groundRow; y++) storey(left, right, y, style);

		if (roof === 1 && width >= 9) {
			// Setback crown with a mast.
			for (let x = left + 2; x <= right - 2; x++) put(x, top - 2, '_', C.edge);
			storey(left + 2, right - 2, top - 1, style);
			put(left + 1, top - 1, '_', C.edge);
			put(right - 1, top - 1, '_', C.edge);
			put(middle, top - 3, '|', C.edge);
			beacons.push({ x: middle, y: top - 4, phase: hash(width, height) });
		} else {
			for (let x = left + 1; x < right; x++) put(x, top - 1, '_', C.edge);
			if (roof === 2) {
				put(middle, top - 2, '|', C.edge);
				beacons.push({ x: middle, y: top - 3, phase: hash(width, height) });
			}
		}
	}

	/** Knocks down whatever stands on a plot so a landmark gets a clean outline. */
	function clearPlot(left: number, width: number) {
		for (let x = Math.max(0, left); x < Math.min(cols, left + width); x++) {
			for (let y = 0; y <= groundRow; y++) {
				cityChars[y * cols + x] = 0;
				windows[y * cols + x] = 0;
			}
		}
		for (let i = beacons.length - 1; i >= 0; i--) {
			if (beacons[i].x >= left && beacons[i].x < left + width) beacons.splice(i, 1);
		}
	}

	/** Wisma 46: a slab whose crown sweeps up to a pen-nib spire. */
	function wisma46(left: number, height: number) {
		const width = 11;
		clearPlot(left, width);
		const top = groundRow - height + 1;
		for (let y = top; y <= groundRow; y++) storey(left, left + width - 1, y, 2);
		for (let step = 0; step < 4; step++) {
			const y = top - 1 - step;
			const from = left + 1 + step * 2;
			for (let x = from; x < left + width - 1; x++) put(x, y, ' ', C.edge);
			for (let x = from + 2; x < left + width - 1; x++) putWindow(x, y);
			put(from, y, '/', C.edge);
			put(left + width - 1, y, '|', C.edge);
		}
		put(left + width - 1, top - 5, '|', C.edge);
		beacons.push({ x: left + width - 1, y: top - 6, phase: 0.3 });
	}

	/** Autograph Tower: the tallest of the lot, narrowing in steps. */
	function autographTower(left: number, height: number) {
		const width = 13;
		clearPlot(left, width);
		const top = groundRow - height + 1;
		for (let y = top; y <= groundRow; y++) {
			const progress = (y - top) / height;
			const inset = progress < 0.2 ? 3 : progress < 0.5 ? 1 : 0;
			storey(left + inset, left + width - 1 - inset, y, 0);
		}
		for (let x = left + 4; x < left + width - 4; x++) put(x, top - 1, '_', C.edge);
		beacons.push({ x: left + 4, y: top - 2, phase: 0.1 });
		beacons.push({ x: left + width - 5, y: top - 2, phase: 0.6 });
	}

	function trees(from: number, to: number) {
		for (let x = from; x <= to; x++) {
			const h = hash(x - monasX, 77);
			put(x, groundRow, h > 0.5 ? '&' : h > 0.2 ? '%' : '@', C.tree);
			if (h > 0.55) put(x, groundRow - 1, h > 0.8 ? '&' : '*', C.tree);
		}
	}

	// Monas: the flame sits on a deck, on an obelisk, rising out of a wide cup.
	const monasTop = Math.max(3, Math.round(skyHeight * 0.16));
	function monas() {
		const cupTop = groundRow - 4;
		sprite(monasX, monasTop + 1, '[===]', C.stone);
		for (let y = monasTop + 2; y < cupTop; y++) {
			const isLower = y > monasTop + (cupTop - monasTop) * 0.6;
			sprite(monasX, y, isLower ? '/|:|\\' : '|:|', C.stone);
			put(monasX, y, ':', C.stoneDim);
		}
		sprite(monasX, cupTop, '\\=====/|:|\\=====/', C.stone);
		sprite(monasX, cupTop + 1, '\\____|:|____/', C.stone);
		sprite(monasX, cupTop + 2, '|#|#|', C.stoneDim);
		sprite(monasX, cupTop + 3, '___|#|#|___', C.stone);
	}

	// Ordinary towers grow outwards from the open square around Monas.
	const square = 13;
	function district(direction: 1 | -1, seed: number) {
		const random = createRandom(seed);
		let cursor = monasX + direction * square;
		while (cursor > -16 && cursor < cols + 16) {
			const width = Math.round(random(3, 7)) * 2 + 1;
			const left = direction === 1 ? cursor : cursor - width + 1;
			const wanted = Math.round(skyHeight * random(0.26, 0.66));
			// Keep rooftops (and their masts) out of the moon.
			const isUnderMoon = left - 6 < moonX && left + width + 6 > moonX;
			const headroom = groundRow - Math.ceil(moonY + moonRadius) - 3;
			const height = Math.max(3, isUnderMoon ? Math.min(wanted, headroom) : wanted);
			tower(left, width, height, Math.floor(random(0, 3)), Math.floor(random(0, 4)));
			cursor += direction * (width + Math.round(random(0, 3)));
		}
	}

	district(1, 46);
	district(-1, 19);
	wisma46(monasX - 34, Math.round(skyHeight * 0.58));
	autographTower(monasX + 22, Math.round(skyHeight * 0.82));
	trees(monasX - square + 1, monasX + square - 1);
	monas();

	// Elevated MRT track in front of it all.
	for (let x = 0; x < cols; x++) {
		put(x, railRow, '=', C.body);
		if (mod(x - monasX, 16) === 8) {
			put(x, railRow + 1, 'H', C.body);
		}
	}

	// Hazy second row of buildings behind the first.
	const farTop = new Int16Array(cols);
	for (let x = 0; x < cols; x++) {
		const block = Math.floor((x - monasX) / 6);
		const nearMonas = Math.abs(x - monasX) < square ? 0.45 : 1;
		farTop[x] = groundRow - Math.round(skyHeight * (0.2 + hash(block, 5) * 0.42) * nearMonas);
	}

	const drawSky = createSky({
		height: skyHeight,
		moon: { x: moonX, y: moonY, radius: moonRadius },
		anchor: monasX
	});

	let grid: Grid;
	let time = 0;
	let dark = true;

	function drawWindow(i: number, seed: number, glow: number) {
		// Each window re-rolls on its own slow schedule, so lights blink on one at a time.
		const roll = hash(seed * 131 + i, Math.floor(time / (7 + (seed % 11)) + seed / 255));
		if (glow > 0 && hash(i, seed) < glow) {
			grid.chars[i] = code('#');
			grid.colors[i] = C.lit;
		} else if (roll < (dark ? 0.34 : 0.2)) {
			grid.chars[i] = code(seed % 3 === 0 ? 'o' : '#');
			grid.colors[i] = seed % 7 === 0 ? C.litCool : seed % 3 === 0 ? C.litDim : C.lit;
		} else {
			grid.chars[i] = code(seed % 5 === 0 ? ':' : '.');
			grid.colors[i] = C.body;
		}
	}

	function drawFlame() {
		const flicker = Math.floor(time * 7);
		const tips = [')', '(', ',', "'"];
		grid.set(monasX, monasTop - 2, tips[Math.floor(hash(flicker, 1) * 4)], C.flameHot);
		grid.set(monasX - 1, monasTop - 1, hash(flicker, 2) > 0.5 ? '(' : '{', C.flameHot);
		grid.set(monasX, monasTop - 1, hash(flicker, 3) > 0.5 ? '%' : '&', C.flame);
		grid.set(monasX + 1, monasTop - 1, hash(flicker, 4) > 0.5 ? ')' : '}', C.flameHot);
		for (let dx = -2; dx <= 2; dx++) {
			const char = Math.abs(dx) === 2 ? (dx < 0 ? '(' : ')') : '@';
			grid.set(monasX + dx, monasTop, char, hash(flicker + dx, 6) > 0.3 ? C.flame : C.flameHot);
		}
	}

	function drawTrain() {
		const run = Math.floor(time / TRAIN_PERIOD);
		const progress = (time % TRAIN_PERIOD) / TRAIN_PERIOD;
		const distance = Math.floor(progress * TRAIN_PERIOD * 34) - 60;
		const head = run % 2 === 0 ? distance - TRAIN.length : cols - distance;
		for (let i = 0; i < TRAIN.length; i++) {
			const char = TRAIN[i];
			grid.set(head + i, groundRow, char, char === 'o' ? C.lit : C.train);
		}
	}

	/** Endless lane of cars; gaps come from hashing each slot of a moving tape. */
	function drawLane(y: number, direction: 1 | -1, speed: number, seed: number) {
		const slot = 11;
		const offset = Math.floor(time * speed) * direction;
		for (let x = 0; x < cols; x++) {
			const tape = x - offset;
			const index = Math.floor(tape / slot);
			const position = mod(tape, slot) - Math.floor(hash(index, seed) * 5);
			const isCar = hash(index, seed + 1) < 0.72 && position >= 0 && position < 5;
			if (isCar) {
				const fromFront = direction === 1 ? 4 - position : position;
				const char = fromFront === 0 ? (direction === 1 ? '>' : '<') : fromFront === 4 ? '*' : '=';
				const color = fromFront === 0 ? C.head : fromFront === 4 ? C.tail : C.edge;
				grid.set(x, y, char, color);
			} else if (mod(x, 6) < 2 && y === railRow + 2) {
				grid.set(x, y, '-', C.road);
			}
		}
	}

	/** Wet asphalt: smeared, broken copies of the lights above. */
	function drawReflections() {
		const y = rows - 1;
		const shimmer = Math.floor(time * 5);
		for (let x = 0; x < cols; x++) {
			const above = grid.colors[(y - 1) * cols + x];
			if (above === C.head || above === C.tail) {
				grid.set(x, y, ':', above);
			} else {
				const h = hash(x, Math.floor(shimmer / 3 + hash(x, 8) * 9));
				if (h < 0.3) grid.set(x, y, h < 0.12 ? '~' : '.', C.road);
			}
		}
	}

	function compose(frame: Frame) {
		const { pointer } = frame;
		for (let y = 0; y <= railRow + 1; y++) {
			for (let x = 0; x < cols; x++) {
				const i = y * cols + x;
				if (windows[i]) {
					const reach = pointer
						? 1 - Math.hypot((x - pointer.x) * CELL_ASPECT, y - pointer.y) / 6
						: 0;
					drawWindow(i, windows[i], reach * 1.4);
				} else if (cityChars[i]) {
					grid.chars[i] = cityChars[i];
					grid.colors[i] = cityColors[i];
				} else if (y <= groundRow && y >= farTop[x]) {
					const h = hash(x - monasX, y - rows + 900);
					grid.chars[i] = code(y === farTop[x] ? '_' : h < 0.07 ? "'" : ':');
					grid.colors[i] = h < 0.07 ? C.farLit : C.far;
				} else if (y <= groundRow) {
					drawSky(grid, frame, x, y);
				}
			}
		}

		for (const { x, y, phase } of beacons) {
			const isOn = (time * 0.6 + phase) % 1 < 0.5;
			grid.set(x, y, isOn ? '*' : '.', isOn ? C.beacon : C.edge);
		}
		drawFlame();
		drawTrain();
		drawLane(railRow + 2, -1, 13, 11);
		drawLane(railRow + 3, 1, 17, 23);
		drawReflections();
	}

	return (target: Grid, frame: Frame) => {
		grid = target;
		time = frame.time;
		dark = frame.dark;
		compose(frame);
	};
}

/** Jakarta from the elevated MRT line: Monas, Wisma 46, Autograph Tower and the traffic below. */
export const skyline: SceneDefinition = {
	label: 'Animated ASCII art of the Jakarta skyline and Monas',
	create: createSkyline
};
