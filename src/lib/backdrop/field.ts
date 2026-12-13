/**
 * Shared core of the dotted page backdrops.
 *
 * The dots never move. Each page has a field that decides how brightly every dot glows,
 * and scrolling or animating a pattern only changes which dots are lit, like an LED
 * display. `Backdrop.svelte` owns the canvas; nothing here touches the DOM.
 */

/** Distance between lit dots. The resting dots in CSS sit on every other one. */
export const PITCH = 10;
/** Pixel position of a dot, from its column or row. */
export const toPixels = (cell: number) => (cell + 1) * PITCH;
export const toCells = (pixels: number) => pixels / PITCH - 1;

/** [dark theme, light theme] */
const INKS = {
	glow: ['#a5a4a0', '#8b8a86'],
	star: ['#cfd8ea', '#7686a3'],
	comet: ['#f4e6bd', '#c98a2b'],
	contour: ['#6f9a7c', '#6d9c7d'],
	scan: ['#7fe0e8', '#1391a0'],
	signal: ['#45d483', '#1d9c57']
} as const satisfies Record<string, readonly [string, string]>;

type InkName = keyof typeof INKS;
const names = Object.keys(INKS) as InkName[];
/** Palette index of each color. */
export const INK = Object.fromEntries(names.map((name, i) => [name, i])) as Record<InkName, number>;

export const inksFor = (dark: boolean): string[] => names.map((name) => INKS[name][dark ? 0 : 1]);

export interface FieldFrame {
	/** Seconds of playback. */
	time: number;
	/** Seconds since the previous frame. */
	elapsed: number;
	/** How far the page is scrolled, in dots. */
	scroll: number;
	/** 0 to 1, for fields that react to live data. */
	level: number;
}

export interface Layout {
	cols: number;
	rows: number;
	/** Dots between the edge of the window and the text column; 0 when there is no margin. */
	margin: number;
	/** How visible each column is: full in the margins, faint behind the text. */
	presence: Float32Array;
}

/** What a field writes each frame, indexed by row * cols + col. */
export interface Dots {
	/** 0 to 1. Cleared before every frame. */
	glow: Float32Array;
	/** Index into the palette. */
	ink: Uint8Array;
}

export interface FieldInstance {
	/** Color of the dots around the cursor and of click ripples. */
	accent: number;
	update(dots: Dots, frame: FieldFrame): void;
	/** Draws anything that is not a dot, in CSS pixels. */
	paint?(context: CanvasRenderingContext2D, inks: string[], frame: FieldFrame): void;
}

export interface FieldDefinition {
	create(layout: Layout): FieldInstance;
}

/** Half the width of the page's text column, with a little air around it. */
const TEXT_HALF = 420;
const FEATHER = 70;

/** Width of the empty margin on either side of the text, in pixels. */
export const marginOf = (width: number) => Math.max(0, width / 2 - TEXT_HALF);

/** 0 behind the text column, 1 out in the margins. */
export function openness(x: number, width: number) {
	const t = (Math.abs(x - width / 2) - TEXT_HALF) / FEATHER;
	return Math.max(0, Math.min(1, t));
}
