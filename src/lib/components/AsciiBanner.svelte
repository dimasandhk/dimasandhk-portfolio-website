<script lang="ts">
	import type { Action } from 'svelte/action';
	import { prefersReducedMotion } from '$lib/motion.js';
	import {
		CELL_ASPECT,
		clamp,
		createRenderer,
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
	/** Cells the cursor travels before it leaves another small ripple behind. */
	const WAKE_SPACING = 7;
	const MAX_RIPPLES = 8;
	/** Seconds the scene takes to assemble itself when the banner appears. */
	const INTRO = 0.95;
	const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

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
		// What is on the canvas right now, so only cells that changed are repainted.
		let paintedChars = new Uint16Array(0);
		let paintedColors = new Uint8Array(0);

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

			context!.font = `500 ${cellHeight * 0.96}px ${FONT}`;
			context!.textAlign = 'center';
			context!.textBaseline = 'middle';

			renderer = createRenderer(scene, cols, rows);
			ripples = [];
			pointer = null;
			repaint();
		}

		function draw() {
			if (!renderer) return;
			renderer.render({ time, dark, pointer, ripples, level: shownLevel, intro });
			const { chars, colors } = renderer;
			// Any leftover sliver of height goes to the sky, so the ground meets the bottom edge.
			const top = canvas.height - rows * cellHeight;

			for (let i = 0; i < chars.length; i++) {
				if (chars[i] === paintedChars[i] && colors[i] === paintedColors[i]) continue;
				paintedChars[i] = chars[i];
				paintedColors[i] = colors[i];
				const x = (i % cols) * cellWidth;
				const y = top + Math.floor(i / cols) * cellHeight;
				context!.clearRect(x, y, cellWidth, cellHeight);
				if (chars[i] === 32) continue;
				context!.fillStyle = palette[colors[i]];
				context!.fillText(String.fromCharCode(chars[i]), x + cellWidth / 2, y + cellHeight / 2);
			}
		}

		function repaint() {
			context!.clearRect(0, 0, canvas.width, canvas.height);
			paintedChars = new Uint16Array(cols * rows).fill(32);
			paintedColors = new Uint8Array(cols * rows);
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

<div class="h-full w-full" role="img" aria-label={scene.label}>
	<canvas use:banner={level} class="block h-full w-full"></canvas>
</div>
