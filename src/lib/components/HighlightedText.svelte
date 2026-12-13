<script lang="ts">
	interface Props {
		/** Plain text in which ==these parts== get a highlighter stroke. */
		text: string;
	}

	let { text }: Props = $props();

	// Splitting on a capture group leaves the marked parts at the odd positions.
	const parts = $derived(text.split(/==(.+?)==/));
</script>

{#each parts as part, i}{#if i % 2}<mark class="marker">{part}</mark>{:else}{part}{/if}{/each}

<style>
	/* A pastel highlighter pen. The color comes from --marker, set by the parent. */
	.marker {
		--ink: color-mix(in srgb, var(--marker, #ffe68a) 30%, transparent);
		margin: 0 -0.15em;
		padding: 0.08em 0.15em;
		border-radius: 0.5em 0.2em 0.45em 0.15em;
		color: inherit;
		/* Slightly uneven, like ink building up where the stroke starts and ends. */
		background: linear-gradient(
				100deg,
				var(--ink),
				color-mix(in srgb, var(--ink) 72%, transparent) 6%,
				color-mix(in srgb, var(--ink) 78%, transparent) 94%,
				var(--ink)
			)
			0 60% / 100% 88% no-repeat;
	}
	:global(.dark) .marker {
		--ink: color-mix(in srgb, var(--marker, #ffe68a) 20%, transparent);
	}

	@media (prefers-reduced-motion: no-preference) {
		/* Drawn left to right, line after line, once the entry scrolls into view. */
		:global(.motion-ready [data-revealed]) .marker {
			animation: marker-stroke 700ms var(--ease-out) calc(var(--reveal-delay, 0ms) + 320ms)
				backwards;
		}
	}
	@keyframes marker-stroke {
		from {
			background-size: 0 88%;
		}
	}
</style>
