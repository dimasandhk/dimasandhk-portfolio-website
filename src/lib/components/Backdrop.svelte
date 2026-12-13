<script lang="ts">
	import type { Action } from 'svelte/action';
	import { clamp } from '$lib/ascii/engine.js';
	import {
		PITCH,
		inksFor,
		marginOf,
		openness,
		toCells,
		toPixels,
		type Dots,
		type FieldDefinition,
		type FieldInstance
	} from '$lib/backdrop/field.js';
	import { prefersReducedMotion } from '$lib/motion.js';

	interface Props {
		field: FieldDefinition;
		/** 0 to 1, for fields that react to live data. Changes are eased in. */
		level?: number;
	}

	let { field, level = 0 }: Props = $props();

	const FRAME_MS = 1000 / 30;
	/** How much of the glow is left behind the text. */
	const BEHIND_TEXT = 0.2;
	/** Radius of the light around the cursor, in dots. */
	const POINTER_REACH = 12;
	const RIPPLE_SPEED = 34;
	const RIPPLE_LIFE = 1.5;
	const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

	const backdrop: Action<HTMLCanvasElement, number> = (canvas, initialLevel) => {
		const context = canvas.getContext('2d');
		if (!context) return;

		const root = document.documentElement;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

		let instance: FieldInstance | null = null;
		let dots: Dots = { glow: new Float32Array(0), ink: new Uint8Array(0) };
		let cols = 0;
		let rows = 0;
		let ratio = 1;
		/** How visible each column is: full in the margins, faint behind the text. */
		let presence = new Float32Array(0);

		let inks = inksFor(root.classList.contains('dark'));
		let time = 4;
		let targetLevel = initialLevel;
		let shownLevel = initialLevel;
		let pointer: { x: number; y: number } | null = null;
		/** Fades the cursor light in and out instead of switching it. */
		let pointerGlow = 0;
		let ripples: { x: number; y: number; born: number }[] = [];
		let frame = 0;
		let lastFrame = 0;
		let drawnScroll = 0;

		function layout() {
			const { clientWidth, clientHeight } = canvas;
			if (!clientWidth || !clientHeight) return;
			ratio = Math.min(window.devicePixelRatio || 1, 2);
			canvas.width = Math.round(clientWidth * ratio);
			canvas.height = Math.round(clientHeight * ratio);
			cols = Math.floor(clientWidth / PITCH);
			rows = Math.floor(clientHeight / PITCH);
			dots = { glow: new Float32Array(cols * rows), ink: new Uint8Array(cols * rows) };
			presence = Float32Array.from(
				{ length: cols },
				(_, x) => BEHIND_TEXT + (1 - BEHIND_TEXT) * openness(toPixels(x), clientWidth)
			);
			instance = field.create({ cols, rows, margin: marginOf(clientWidth) / PITCH, presence });
			draw(0);
		}

		/** Lights the dots within `reach` of a point, as bright as `shape` says for a distance. */
		function light(at: { x: number; y: number }, reach: number, shape: (d: number) => number) {
			const { glow, ink } = dots;
			const bottom = Math.min(rows - 1, at.y + reach);
			const right = Math.min(cols - 1, at.x + reach);
			for (let y = Math.max(0, Math.ceil(at.y - reach)); y <= bottom; y++) {
				for (let x = Math.max(0, Math.ceil(at.x - reach)); x <= right; x++) {
					const added = shape(Math.hypot(x - at.x, y - at.y));
					if (added <= 0) continue;
					const i = y * cols + x;
					if (added > glow[i]) ink[i] = instance!.accent;
					glow[i] = Math.min(1, glow[i] + added);
				}
			}
		}

		function draw(elapsed: number) {
			if (!instance) return;
			const { glow, ink } = dots;
			glow.fill(0);
			const state = {
				time,
				elapsed,
				scroll: prefersReducedMotion() ? 0 : window.scrollY / PITCH,
				level: shownLevel
			};
			drawnScroll = window.scrollY;
			instance.update(dots, state);
			if (pointer && pointerGlow > 0.01) {
				light(pointer, POINTER_REACH, (d) => Math.max(0, 1 - d / POINTER_REACH) ** 2 * pointerGlow);
			}
			for (const ripple of ripples) {
				const age = time - ripple.born;
				const radius = age * RIPPLE_SPEED;
				const force = (1 - age / RIPPLE_LIFE) * 0.9;
				light(ripple, radius + 2, (d) => (1 - Math.abs(d - radius) / 2) * force);
			}

			context!.setTransform(ratio, 0, 0, ratio, 0, 0);
			context!.globalAlpha = 1;
			context!.clearRect(0, 0, canvas.width, canvas.height);
			let currentInk = -1;
			for (let y = 0, i = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++, i++) {
					const alpha = glow[i] * presence[x];
					if (alpha < 0.03) continue;
					if (ink[i] !== currentInk) context!.fillStyle = inks[(currentInk = ink[i])];
					context!.globalAlpha = alpha;
					const size = alpha > 0.6 ? 2.5 : 2;
					context!.fillRect(toPixels(x) - size / 2, toPixels(y) - size / 2, size, size);
				}
			}

			if (!instance.paint) return;
			context!.globalAlpha = 1;
			context!.font = `500 ${PITCH}px ${FONT}`;
			context!.textAlign = 'center';
			context!.textBaseline = 'middle';
			instance.paint(context!, inks, state);
		}

		function loop(now: number) {
			frame = requestAnimationFrame(loop);
			const passed = now - lastFrame;
			// Full speed while scrolling, so nothing trails behind the page.
			if (passed < FRAME_MS - 2 && window.scrollY === drawnScroll) return;
			lastFrame = now;
			// Clamped so the field resumes where it was after a pause instead of jumping ahead.
			const seconds = Math.min(passed, 100) / 1000;
			time += seconds;
			shownLevel += clamp(targetLevel - shownLevel, -seconds, seconds);
			pointerGlow += clamp((isPointing ? 0.7 : 0) - pointerGlow, -seconds * 2, seconds * 4);
			ripples = ripples.filter((ripple) => time - ripple.born < RIPPLE_LIFE);
			draw(seconds);
		}

		function updatePlayback() {
			cancelAnimationFrame(frame);
			if (prefersReducedMotion()) {
				ripples = [];
				pointerGlow = 0;
				draw(0);
				return;
			}
			lastFrame = performance.now();
			frame = requestAnimationFrame(loop);
		}

		let isPointing = false;
		const toDot = (event: MouseEvent) => ({ x: toCells(event.clientX), y: toCells(event.clientY) });

		function onPointerMove(event: PointerEvent) {
			if (event.pointerType === 'touch') return;
			pointer = toDot(event);
			isPointing = true;
		}
		const onPointerLeave = () => (isPointing = false);
		function onClick(event: MouseEvent) {
			// Buttons pressed from the keyboard also "click", but at no position.
			if (event.detail === 0 || prefersReducedMotion()) return;
			ripples = [...ripples.slice(-3), { ...toDot(event), born: time }];
		}

		const resize = new ResizeObserver(layout);
		resize.observe(canvas);
		const theme = new MutationObserver(() => {
			inks = inksFor(root.classList.contains('dark'));
			draw(0);
		});
		theme.observe(root, { attributes: true, attributeFilter: ['class'] });
		reducedMotion.addEventListener('change', updatePlayback);
		window.addEventListener('pointermove', onPointerMove, { passive: true });
		root.addEventListener('pointerleave', onPointerLeave);
		window.addEventListener('click', onClick);
		updatePlayback();

		return {
			update(nextLevel) {
				targetLevel = nextLevel;
				if (!prefersReducedMotion()) return;
				shownLevel = nextLevel;
				draw(0);
			},
			destroy() {
				cancelAnimationFrame(frame);
				resize.disconnect();
				theme.disconnect();
				reducedMotion.removeEventListener('change', updatePlayback);
				window.removeEventListener('pointermove', onPointerMove);
				root.removeEventListener('pointerleave', onPointerLeave);
				window.removeEventListener('click', onClick);
			}
		};
	};
</script>

<div class="backdrop" aria-hidden="true">
	<div class="dots"></div>
	<canvas use:backdrop={level}></canvas>
</div>

<style>
	.backdrop,
	.dots,
	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		/* The tallest the window gets, so a phone's address bar never resizes it. */
		height: 100lvh;
		pointer-events: none;
	}
	.backdrop {
		z-index: -1;
	}

	/* The resting dots; the canvas only draws the ones that glow. */
	.dots {
		background: radial-gradient(var(--notion-border) 1px, transparent 1px) 0 0 / 20px 20px;
		/* Quieter behind the text column. */
		mask-image: linear-gradient(
			90deg,
			#000 calc(50% - 490px),
			rgb(0 0 0 / 0.45) calc(50% - 420px),
			rgb(0 0 0 / 0.45) calc(50% + 420px),
			#000 calc(50% + 490px)
		);
	}
</style>
