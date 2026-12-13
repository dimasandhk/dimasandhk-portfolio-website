<script lang="ts">
	import type { Action } from 'svelte/action';
	import { openness } from '$lib/backdrop/field.js';
	import { parallax, prefersReducedMotion } from '$lib/motion.js';
	import {
		CELL_ASPECT,
		clamp,
		createRenderer,
		dissolve,
		hash,
		paletteFor,
		rippleLife,
		type Point,
		type Renderer,
		type Ripple,
		type SceneDefinition
	} from '$lib/ascii/engine.js';

	interface Props {
		scene: SceneDefinition;
		/** 0 to 1, for scenes that react to live data. Changes are eased in. */
		level?: number;
	}

	let { scene, level = 0 }: Props = $props();

	const CELL_HEIGHT = 10;
	const FRAME_MS = 1000 / 20;
	/** Speed of the banner relative to the page when scrolling. */
	const PARALLAX = 0.5;
	/** Rows the banner dissolves over: out in the margins, and above the page title. */
	const TAIL_ROWS = 13;
	const TAIL_ROWS_TEXT = 4;
	/** Cells the cursor travels before it leaves another small ripple behind. */
	const WAKE_SPACING = 7;
	const MAX_RIPPLES = 8;
	/** Seconds the scene takes to assemble itself when the banner appears. */
	const INTRO = 0.95;
	const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

	/** A canvas of character cells that only repaints the ones that changed. */
	interface Surface {
		context: CanvasRenderingContext2D;
		chars: Uint16Array;
		colors: Uint8Array;
		paintedChars: Uint16Array;
		paintedColors: Uint8Array;
		/** Pixels above the first row. */
		top: number;
	}

	/** Below the banner, where it breaks up into the page's dots. */
	let tailCanvas = $state<HTMLCanvasElement>();

	const banner: Action<HTMLCanvasElement, number> = (canvas, initialLevel) => {
		const context = canvas.getContext('2d');
		if (!context) return;

		const root = document.documentElement;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

		let renderer: Renderer | null = null;
		let cols = 0;
		let rows = 0;
		let cellWidth = 0;
		let cellHeight = 0;
		let scenery: Surface | null = null;
		let tail: Surface | null = null;
		/** Rows the tail reaches down, per column. */
		let reach = new Float32Array(0);

		let dark = root.classList.contains('dark');
		let palette = paletteFor(dark);
		let time = 8;
		let ripples: Ripple[] = [];
		let pointer: Point | null = null;
		let wakeFrom: Point | null = null;
		let targetLevel = initialLevel;
		let shownLevel = initialLevel;
		let intro = prefersReducedMotion() ? 1 : 0;

		let frame = 0;
		let lastFrame = 0;
		let isVisible = true;

		function layout() {
			const { clientWidth, clientHeight } = canvas;
			if (!clientWidth || !clientHeight) return;
			const ratio = Math.min(window.devicePixelRatio || 1, 2);

			// Whole device pixels per cell keep the text crisp and the partial repaints clean.
			cellHeight = Math.round(CELL_HEIGHT * ratio);
			cellWidth = Math.round(CELL_HEIGHT * CELL_ASPECT * ratio);
			canvas.width = Math.round(clientWidth * ratio);
			canvas.height = Math.round(clientHeight * ratio);
			cols = Math.ceil(canvas.width / cellWidth);
			rows = Math.max(14, Math.floor(canvas.height / cellHeight));

			renderer = createRenderer(scene, cols, rows);
			// Any leftover sliver of height goes to the sky, so the ground meets the bottom edge.
			scenery = createSurface(context!, renderer, canvas.height - rows * cellHeight);
			layoutTail(ratio);
			ripples = [];
			pointer = null;
			repaint();
		}

		function createSurface(
			context: CanvasRenderingContext2D,
			cells: { chars: Uint16Array; colors: Uint8Array },
			top: number
		): Surface {
			context.font = `500 ${cellHeight * 0.96}px ${FONT}`;
			context.textAlign = 'center';
			context.textBaseline = 'middle';
			return {
				context,
				chars: cells.chars,
				colors: cells.colors,
				paintedChars: new Uint16Array(cells.chars.length),
				paintedColors: new Uint8Array(cells.chars.length),
				top
			};
		}

		function layoutTail(ratio: number) {
			const tailContext = tailCanvas?.getContext('2d');
			if (!tailCanvas || !tailContext) return;
			tailCanvas.width = canvas.width;
			tailCanvas.height = TAIL_ROWS * cellHeight;
			tailCanvas.style.height = `${tailCanvas.height / ratio}px`;
			const size = cols * TAIL_ROWS;
			const cells = { chars: new Uint16Array(size), colors: new Uint8Array(size) };
			tail = createSurface(tailContext, cells, 0);
			reach = Float32Array.from({ length: cols }, (_, x) => {
				const open = openness((x * cellWidth) / ratio, canvas.clientWidth);
				const rows = TAIL_ROWS_TEXT + (TAIL_ROWS - TAIL_ROWS_TEXT) * open;
				return rows * (0.65 + hash(x, 7) * 0.35);
			});
		}

		function draw() {
			if (!renderer || !scenery) return;
			renderer.render({ time, dark, pointer, ripples, level: shownLevel, intro });
			paint(scenery);
			if (!tail) return;

			// The banner slides down behind its own edge, so the last visible row changes.
			const hidden = prefersReducedMotion() ? 0 : Math.min(window.scrollY, innerHeight) * PARALLAX;
			const bottom = rows - 1 - Math.floor(hidden / CELL_HEIGHT);
			dissolve(renderer, tail, { cols, bottom, reach, time });
			paint(tail);
		}

		function paint({ context, chars, colors, paintedChars, paintedColors, top }: Surface) {
			for (let i = 0; i < chars.length; i++) {
				if (chars[i] === paintedChars[i] && colors[i] === paintedColors[i]) continue;
				paintedChars[i] = chars[i];
				paintedColors[i] = colors[i];
				const x = (i % cols) * cellWidth;
				const y = top + Math.floor(i / cols) * cellHeight;
				context.clearRect(x, y, cellWidth, cellHeight);
				if (chars[i] === 32) continue;
				context.fillStyle = palette[colors[i]];
				context.fillText(String.fromCharCode(chars[i]), x + cellWidth / 2, y + cellHeight / 2);
			}
		}

		function repaint() {
			for (const surface of [scenery, tail]) {
				if (!surface) continue;
				surface.context.clearRect(0, 0, canvas.width, canvas.height);
				surface.paintedChars.fill(32);
				surface.paintedColors.fill(0);
			}
			draw();
		}

		function loop(now: number) {
			frame = requestAnimationFrame(loop);
			const elapsed = now - lastFrame;
			if (elapsed < FRAME_MS - 2) return;
			lastFrame = now;
			// Clamped so the scene resumes where it was after a pause instead of jumping ahead.
			const seconds = Math.min(elapsed, 100) / 1000;
			time += seconds;
			// Not clamped: a busy page must not leave the scene half assembled.
			intro = Math.min(1, intro + elapsed / 1000 / INTRO);
			shownLevel += clamp(targetLevel - shownLevel, -seconds, seconds);
			ripples = ripples.filter((ripple) => time - ripple.born < rippleLife(ripple));
			draw();
		}

		function updatePlayback() {
			cancelAnimationFrame(frame);
			if (!isVisible || prefersReducedMotion()) return;
			lastFrame = performance.now();
			frame = requestAnimationFrame(loop);
		}

		function toCell(event: MouseEvent) {
			const box = canvas.getBoundingClientRect();
			return {
				x: ((event.clientX - box.left) / box.width) * (canvas.width / cellWidth),
				y: rows - ((box.bottom - event.clientY) / box.height) * (canvas.height / cellHeight)
			};
		}

		function addRipple(at: Point, strength: number) {
			if (prefersReducedMotion()) return;
			ripples = [...ripples.slice(1 - MAX_RIPPLES), { ...at, born: time, strength }];
		}

		function onPointerMove(event: PointerEvent) {
			if (event.pointerType === 'touch') return;
			pointer = toCell(event);
			wakeFrom ??= pointer;
			const travelled = Math.hypot((pointer.x - wakeFrom.x) * CELL_ASPECT, pointer.y - wakeFrom.y);
			if (travelled < WAKE_SPACING) return;
			wakeFrom = pointer;
			addRipple(pointer, 0.3);
		}

		function onPointerLeave() {
			pointer = null;
			wakeFrom = null;
		}

		const onClick = (event: MouseEvent) => addRipple(toCell(event), 1);

		const resize = new ResizeObserver(layout);
		resize.observe(canvas);
		const visibility = new IntersectionObserver(([entry]) => {
			isVisible = entry.isIntersecting;
			updatePlayback();
		});
		visibility.observe(canvas);
		const theme = new MutationObserver(() => {
			const next = root.classList.contains('dark');
			if (next === dark) return;
			dark = next;
			palette = paletteFor(dark);
			repaint();
		});
		theme.observe(root, { attributes: true, attributeFilter: ['class'] });

		reducedMotion.addEventListener('change', updatePlayback);
		canvas.addEventListener('pointermove', onPointerMove);
		canvas.addEventListener('pointerleave', onPointerLeave);
		canvas.addEventListener('click', onClick);

		return {
			update(nextLevel) {
				targetLevel = nextLevel;
				if (!prefersReducedMotion()) return;
				shownLevel = nextLevel;
				draw();
			},
			destroy() {
				cancelAnimationFrame(frame);
				resize.disconnect();
				visibility.disconnect();
				theme.disconnect();
				reducedMotion.removeEventListener('change', updatePlayback);
			}
		};
	};
</script>

<div class="absolute inset-0 overflow-hidden bg-[var(--notion-bg)]">
	<div
		use:parallax={PARALLAX}
		class="absolute inset-0 will-change-transform"
		role="img"
		aria-label={scene.label}
	>
		<canvas use:banner={level} class="block h-full w-full"></canvas>
	</div>
</div>
<canvas
	bind:this={tailCanvas}
	class="tail pointer-events-none absolute top-full left-0 w-full"
	aria-hidden="true"
></canvas>

<style>
	.tail {
		mask-image: linear-gradient(rgb(0 0 0 / 0.85), rgb(0 0 0 / 0.3));
	}
</style>
