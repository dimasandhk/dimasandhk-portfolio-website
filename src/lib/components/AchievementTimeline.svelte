<script lang="ts">
	import type { Achievement } from '$lib/data/achievements.js';
	import { projectSlug } from '$lib/data/projects.js';
	import { reveal } from '$lib/motion.js';
	import ArrowUpRight from 'lucide-svelte/icons/arrow-up-right';

	interface Props {
		items: Achievement[];
	}

	let { items }: Props = $props();

	const years = $derived([...new Set(items.map((item) => item.year))]);

	// Raw, because it is compared by identity with the entries of `items`.
	let hovered = $state.raw<Achievement | null>(null);
	// Starts on the newest achievement with a photo, so the frame is never empty.
	const active = $derived(hovered ?? items.find((item) => item.photo) ?? items[0]);

	/** Stands in for achievements without a photo. */
	const TROPHY = [
		'   .=========.   ',
		' __|  * * *  |__ ',
		'(  |         |  )',
		' \\ |         | / ',
		"  '-\\       /-'  ",
		"     '.   .'     ",
		'       | |       ',
		'     __|_|__     ',
		'    [_______]    '
	].join('\n');
</script>

<div class="achievements">
	<div class="flex flex-col gap-5 min-w-0">
		{#each years as year}
			<section class="timeline-rule pl-[14px]" use:reveal>
				<h3 class="text-sm text-[#9b9a97] tabular-nums pl-2 mb-1">{year}</h3>
				<ul class="flex flex-col">
					{#each items.filter((item) => item.year === year) as item, i}
						<li class="reveal-child" style="--i: {i}">
							<svelte:element
								this={item.project ? 'a' : 'div'}
								href={item.project ? `/projects#${projectSlug(item.project)}` : undefined}
								class="row group"
								class:is-active={item === active}
								role={item.project ? undefined : 'presentation'}
								onpointerenter={() => (hovered = item)}
								onfocusin={() => (hovered = item)}
							>
								<div class="flex-1 min-w-0">
									<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
										<span
											class="notion-tag px-1.5 py-0.5 rounded text-xs font-medium whitespace-nowrap"
											style="--tag-bg: var(--tag-{item.color}-bg); --tag-text: var(--tag-{item.color}-text)"
											>{item.result}</span
										>
										<span class="flex items-center gap-2 font-semibold text-[var(--notion-text)]">
											{item.title}
											{#if item.project}
												<ArrowUpRight
													size={14}
													class="shrink-0 text-[#9b9a97] transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--notion-text)]"
													aria-hidden="true"
												/>
											{/if}
										</span>
									</div>
									<div class="text-sm text-[var(--notion-text)] mt-1">{item.detail}</div>
									<div class="text-sm text-[#9b9a97] leading-snug mt-0.5">{item.description}</div>
								</div>
								{#if item.photo}
									<img
										src={item.photo.src}
										alt=""
										width="720"
										height="540"
										loading="lazy"
										class="thumb"
									/>
								{/if}
							</svelte:element>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</div>

	<!-- Wide screens: one large photo that follows the row under the cursor. -->
	<div class="frame-column">
		<figure class="frame" use:reveal={{ variant: 'scale' }}>
			<div class="stage">
				{#each items as item}
					<div class="slide" class:is-shown={item === active} aria-hidden={item !== active}>
						{#if item.photo}
							<img
								src={item.photo.src}
								alt={item.photo.alt}
								width="720"
								height="540"
								loading="lazy"
							/>
						{:else}
							<pre aria-hidden="true">{TROPHY}</pre>
						{/if}
					</div>
				{/each}
			</div>
			<figcaption>{active.title}, {active.result}</figcaption>
		</figure>
	</div>
</div>

<style>
	.achievements {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.75rem;
	}

	.row {
		display: flex;
		align-items: flex-start;
		gap: 0.875rem;
		padding: 0.5rem;
		border-radius: 6px;
		transition: background-color 160ms ease;
	}
	a.row:hover {
		background: var(--notion-hover);
	}
	a.row:focus-visible {
		outline: 2px solid #9ca3af;
		outline-offset: 1px;
	}

	.thumb {
		width: 5.5rem;
		height: auto;
		aspect-ratio: 4 / 3;
		flex-shrink: 0;
		border-radius: 4px;
		border: 1px solid var(--notion-border);
		object-fit: cover;
	}

	.frame-column {
		display: none;
	}

	@media (min-width: 768px) {
		.achievements {
			grid-template-columns: minmax(0, 1fr) 19rem;
		}
		.thumb {
			display: none;
		}
		.row.is-active {
			background: var(--notion-gray);
		}
		a.row.is-active:hover {
			background: var(--notion-hover);
		}
		.frame-column {
			display: block;
		}
		.frame {
			position: sticky;
			top: 4.5rem;
		}
	}

	.stage {
		position: relative;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: 8px;
		border: 1px solid var(--notion-border);
		background: var(--notion-gray);
	}
	.slide {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		opacity: 0;
		scale: 1.04;
		transition:
			opacity 260ms ease,
			scale 520ms var(--ease-out);
	}
	.slide.is-shown {
		opacity: 1;
		scale: 1;
	}
	.slide img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.slide pre {
		color: #e8b95c;
		font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
		font-size: 13px;
		line-height: 1.2;
	}
	:global(:root:not(.dark)) .slide pre {
		color: #c07a1c;
	}
	figcaption {
		margin-top: 0.5rem;
		font-size: 0.75rem;
		color: #9b9a97;
	}
</style>
