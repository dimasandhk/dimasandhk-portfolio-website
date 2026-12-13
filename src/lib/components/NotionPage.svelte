<script lang="ts">
	import Globe from 'lucide-svelte/icons/globe';
	import AsciiBanner from '$lib/components/AsciiBanner.svelte';
	import BannerCaption from '$lib/components/BannerCaption.svelte';
	import type { SceneDefinition } from '$lib/ascii/engine.js';
	import Backdrop from '$lib/components/Backdrop.svelte';
	import type { FieldDefinition } from '$lib/backdrop/field.js';
	interface Props {
		title: string;
		icon?: string;
		domicile?: string;
		/** ASCII scene shown in the banner. */
		scene: SceneDefinition;
		/** What the dots behind the page do. */
		backdrop: FieldDefinition;
		/** 0 to 1, for scenes that react to live data. */
		sceneLevel?: number;
		caption: string;
		/** Adds the current time in Jakarta to the caption. */
		captionTime?: boolean;
		children?: import('svelte').Snippet;
	}

	let {
		title,
		icon = '📄',
		domicile,
		scene,
		backdrop,
		sceneLevel = 0,
		caption,
		captionTime = false,
		children
	}: Props = $props();

	const titleWords = $derived(title.split(' '));
</script>

<Backdrop field={backdrop} level={sceneLevel} />

<div class="relative w-full flex flex-col min-h-full pb-32">
	<!-- Cover -->
	<div class="cover relative h-[30vh] w-full">
		<AsciiBanner {scene} level={sceneLevel} />
		<BannerCaption text={caption} showTime={captionTime} />
	</div>

	<div class="mx-auto w-full max-w-[900px] px-4 md:px-12 relative">
		<!-- Icon -->
		<div
			class="hero-icon absolute -top-[3.5rem] left-4 md:left-12 flex h-[78px] w-[78px] items-center justify-center text-[78px] select-none"
		>
			<span class="wave-on-hover cursor-default">{icon}</span>
		</div>

		<!-- Title & Meta -->
		<div class="pt-12 pb-8 group">
			<h1 class="text-4xl font-bold text-[var(--notion-text)]">
				{#each titleWords as word, i}
					<span class="hero-word inline-block" style="--w: {i}">{word}</span>{i <
					titleWords.length - 1
						? ' '
						: ''}
				{/each}
			</h1>
			{#if domicile}
				<div class="hero-meta flex items-center gap-2 mt-2 text-[#9b9a97] text-[15px]">
					<Globe size={16} />
					<span>{domicile}</span>
				</div>
			{/if}
		</div>

		<div class="hero-rule h-[1px] w-full bg-[var(--notion-border)] mb-8"></div>

		<!-- Page Content -->
		<div class="notion-content">
			{@render children?.()}
		</div>
	</div>
</div>

<style>
	/* Sits above the loading screen, so the banner assembles itself while the page loads. */
	:global(body:has(.loading)) .cover {
		z-index: 101;
	}

	:global(.notion-content > *) {
		margin-bottom: 0.5rem;
	}
</style>
