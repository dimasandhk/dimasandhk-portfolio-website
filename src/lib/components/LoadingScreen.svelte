<script lang="ts">
	import { fadeIn } from '$lib/motion';

	const words = ['Dimas', 'Andhika'];
</script>

<!-- Covers everything except the page's ASCII banner, which assembles itself above it
     (see `.cover` in NotionPage). -->
<div
	class="loading fixed inset-0 z-[100] flex items-center justify-center bg-[var(--notion-bg)]"
	out:fadeIn={{ duration: 320 }}
>
	<span class="text-3xl font-semibold text-[var(--notion-text)]">
		{#each words as word, i}
			<span class="loading-word" style="--w: {i}">{word}</span>{i < words.length - 1 ? ' ' : ''}
		{/each}
	</span>
</div>

<style>
	/* Centres the name in the space below the top bar and the banner. */
	.loading {
		padding-top: calc(2.75rem + 30vh);
	}

	.loading-word {
		display: inline-block;
		animation: word-in 600ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--w) * 90ms) backwards;
	}
</style>
