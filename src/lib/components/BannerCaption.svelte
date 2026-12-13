<script lang="ts">
	import { onMount } from 'svelte';

	interface Props {
		text: string;
		/** Adds the current time in Jakarta (WIB). */
		showTime?: boolean;
	}

	let { text, showTime = false }: Props = $props();

	const jakartaTime = new Intl.DateTimeFormat('en-GB', {
		timeZone: 'Asia/Jakarta',
		hour: '2-digit',
		minute: '2-digit'
	});

	// Only known in the browser; the server would bake in the time of the render.
	let time = $state('');
	const caption = $derived(showTime && time ? `${text}, ${time} WIB` : text);

	onMount(() => {
		let timer: ReturnType<typeof setTimeout>;
		const tick = () => {
			const now = new Date();
			time = jakartaTime.format(now);
			// Wake up again right as the minute changes.
			timer = setTimeout(tick, 60_000 - (now.getTime() % 60_000));
		};
		tick();
		return () => clearTimeout(timer);
	});
</script>

<p class="banner-caption" title={caption}>{caption}</p>

<style>
	.banner-caption {
		position: absolute;
		right: 0.75rem;
		bottom: 0.5rem;
		/* Leaves room for the page icon on narrow screens. */
		max-width: min(26rem, calc(100% - 8rem));
		padding: 0.15rem 0.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		border-radius: 3px;
		background: var(--notion-bg);
		color: var(--notion-text);
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
		font-size: 10.5px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		font-variant-numeric: tabular-nums;
		/* Clicks belong to the scene underneath. */
		pointer-events: none;
	}
</style>
