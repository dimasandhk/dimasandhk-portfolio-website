<script lang="ts">
	import NotionPage from '$lib/components/NotionPage.svelte';
	import { skyline } from '$lib/ascii/skyline.js';
	import { night } from '$lib/backdrop/night.js';
	import NotionBlock from '$lib/components/NotionBlock.svelte';
	import NotionGallery from '$lib/components/NotionGallery.svelte';
	import HighlightedText from '$lib/components/HighlightedText.svelte';
	import GithubContributions from '$lib/components/GithubContributions.svelte';
	import MetaTags from '$lib/components/MetaTags.svelte';
	import AppWindow from 'lucide-svelte/icons/app-window';
	import Server from 'lucide-svelte/icons/server';
	import Terminal from 'lucide-svelte/icons/terminal';
	import LayoutGrid from 'lucide-svelte/icons/layout-grid';
	import List from 'lucide-svelte/icons/list';
	import { pageSEO, personSchema, websiteSchema } from '$lib/config/seo';
	import { countUp, reveal, spin } from '$lib/motion';
	import BackToTop from '$lib/components/BackToTop.svelte';
	import FileCode from 'lucide-svelte/icons/file-code';
	import FileCode2 from 'lucide-svelte/icons/file-code-2';
	import Atom from 'lucide-svelte/icons/atom';
	import Triangle from 'lucide-svelte/icons/triangle';
	import Component from 'lucide-svelte/icons/component';
	import Flame from 'lucide-svelte/icons/flame';
	import Palette from 'lucide-svelte/icons/palette';
	import TestTube from 'lucide-svelte/icons/test-tube';
	import Smartphone from 'lucide-svelte/icons/smartphone';
	import Hexagon from 'lucide-svelte/icons/hexagon';
	import ServerCog from 'lucide-svelte/icons/server-cog';
	import Box from 'lucide-svelte/icons/box';
	import FlaskConical from 'lucide-svelte/icons/flask-conical';
	import Code from 'lucide-svelte/icons/code';
	import Zap from 'lucide-svelte/icons/zap';
	import Database from 'lucide-svelte/icons/database';
	import Leaf from 'lucide-svelte/icons/leaf';
	import CloudRain from 'lucide-svelte/icons/cloud-rain';
	import CircleDot from 'lucide-svelte/icons/circle-dot';
	import Cloud from 'lucide-svelte/icons/cloud';
	import Container from 'lucide-svelte/icons/container';
	import Network from 'lucide-svelte/icons/network';
	import GitBranch from 'lucide-svelte/icons/git-branch';
	import Github from 'lucide-svelte/icons/github';
	import Wrench from 'lucide-svelte/icons/wrench';
	import Binary from 'lucide-svelte/icons/binary';
	import Code2 from 'lucide-svelte/icons/code-2';
	import Layers from 'lucide-svelte/icons/layers';
	import Waves from 'lucide-svelte/icons/waves';
	import HardDrive from 'lucide-svelte/icons/hard-drive';
	import ChartLine from 'lucide-svelte/icons/chart-line';
	import Search from 'lucide-svelte/icons/search';
	import CodeXml from 'lucide-svelte/icons/code-xml';
	import Martini from 'lucide-svelte/icons/martini';
	import Gauge from 'lucide-svelte/icons/gauge';
	import Blocks from 'lucide-svelte/icons/blocks';
	import CloudCog from 'lucide-svelte/icons/cloud-cog';
	import Rocket from 'lucide-svelte/icons/rocket';
	import Waypoints from 'lucide-svelte/icons/waypoints';
	import ChevronDown from 'lucide-svelte/icons/chevron-down';
	import experienceData from '$lib/data/experience.json';
	import { formatDuration } from '$lib/duration.js';
	import TableOfContents from '$lib/components/TableOfContents.svelte';

	let viewMode = $state<'gallery' | 'list'>('gallery');

	import { projects } from '$lib/data/projects.js';
	import { achievements } from '$lib/data/achievements.js';
	import AchievementTimeline from '$lib/components/AchievementTimeline.svelte';

	const featuredProjects = projects.filter((p) => p.featured);

	const tocSections = [
		{ id: 'about', label: 'About Me' },
		{ id: 'skills', label: 'Skills' },
		{ id: 'experience', label: 'Experiences' },
		{ id: 'achievements', label: 'Achievements' },
		{ id: 'projects', label: 'Projects' },
		{ id: 'github', label: 'GitHub Activity' }
	];

	// Entries marked `collapsed` in the data wait behind a button; anything new is shown.
	const shownExperience = experienceData.filter((exp) => !exp.collapsed);
	const otherExperience = experienceData.filter((exp) => exp.collapsed);
	let showOtherExperience = $state(false);

	// Pastel highlighter pens for the descriptions, one per organization in turn.
	const markers = ['#ffe68a', '#a8e6cf', '#ffc2d9', '#b5dcff', '#ffd3a8', '#d9c8ff'];
	const markerColor = (exp: (typeof experienceData)[number]) =>
		markers[experienceData.indexOf(exp) % markers.length];

	// Derived from the data so they can't drift out of sync.
	const organizationCount = experienceData.length;
	const roleCount = experienceData.reduce((total, exp) => total + exp.roles.length, 0);

	const stats = [
		{ value: '3.88', label: 'GPA / 4.00' },
		{ value: String(achievements.length), label: 'Awards' },
		{ value: String(organizationCount), label: 'Organizations' },
		{ value: String(roleCount), label: 'Roles' }
	];

	// Closest Notion tag color to each tech's brand color. Keys are normalized names,
	// so "Next.js" and "NextJS" share an entry. Anything unlisted (black/neutral brands,
	// concepts, internal tools) falls back to gray.
	const brandColors: Record<string, string> = {
		typescript: 'blue',
		golang: 'blue',
		python: 'blue',
		reactjs: 'blue',
		reactnative: 'blue',
		tailwindcss: 'blue',
		fibergo: 'blue',
		gingo: 'blue',
		sequelize: 'blue',
		flask: 'blue',
		mysql: 'blue',
		postgresql: 'blue',
		docker: 'blue',
		dockercompose: 'blue',
		kubernetes: 'blue',
		githubactions: 'blue',
		elkstack: 'blue',
		vagrant: 'blue',
		sap: 'blue',
		onnx: 'blue',
		javascript: 'yellow',
		framermotion: 'yellow',
		vuejs: 'green',
		vitest: 'green',
		nodejs: 'green',
		django: 'green',
		fastapi: 'green',
		jetpackcompose: 'green',
		gherkin: 'green',
		mongodb: 'green',
		supabase: 'green',
		drizzle: 'green',
		gns3: 'green',
		ubuntu: 'orange',
		cloudflare: 'orange',
		cloudflarepages: 'orange',
		cloudflaretunnels: 'orange',
		prometheus: 'orange',
		grafana: 'orange',
		awsec2: 'orange',
		awsservices: 'orange',
		awslambda: 'orange',
		awssqs: 'orange',
		s3miniosupabasestoragecloudflarer2: 'orange',
		nestjs: 'red',
		laravel: 'red',
		redis: 'red',
		mongoose: 'red',
		git: 'red',
		ansible: 'red',
		kotlin: 'purple',
		php: 'purple',
		odooerp: 'purple',
		tanstack: 'brown'
	};

	function tagStyle(name: string) {
		const color = brandColors[name.toLowerCase().replace(/[^a-z0-9]/g, '')] ?? 'gray';
		return `--tag-bg: var(--tag-${color}-bg); --tag-text: var(--tag-${color}-text);`;
	}

	const skillGroups = [
		{
			label: 'Languages',
			icon: Code2,
			skills: [
				{ name: 'Javascript', icon: FileCode },
				{ name: 'Typescript', icon: FileCode2 },
				{ name: 'Golang', icon: Binary },
				{ name: 'Python', icon: Code2 },
				{ name: 'PHP', icon: CodeXml },
				{ name: 'Kotlin', icon: Layers }
			]
		},
		{
			label: 'Frontend',
			icon: AppWindow,
			skills: [
				{ name: 'ReactJS', icon: Atom },
				{ name: 'NextJS', icon: Triangle },
				{ name: 'VueJS', icon: Component },
				{ name: 'React Native', icon: Smartphone },
				{ name: 'Jetpack Compose', icon: Rocket },
				{ name: 'Tailwind CSS', icon: Palette },
				{ name: 'Vitest', icon: TestTube }
			]
		},
		{
			label: 'Backend',
			icon: Server,
			skills: [
				{ name: 'NodeJS', icon: Hexagon },
				{ name: 'ExpressJS', icon: ServerCog },
				{ name: 'NestJS', icon: Box },
				{ name: 'Fiber (Go)', icon: Zap },
				{ name: 'Gin (Go)', icon: Martini },
				{ name: 'Flask', icon: FlaskConical },
				{ name: 'FastAPI', icon: Gauge },
				{ name: 'Django', icon: Code },
				{ name: 'Laravel', icon: Blocks }
			]
		},
		{
			label: 'Databases & Storage',
			icon: Database,
			skills: [
				{ name: 'MySQL', icon: Database },
				{ name: 'PostgreSQL', icon: Database },
				{ name: 'MongoDB', icon: Leaf },
				{ name: 'Redis', icon: Waves },
				{ name: 'S3 (MinIO, Supabase Storage, Cloudflare R2)', icon: HardDrive },
				{ name: 'Prisma', icon: Triangle },
				{ name: 'Drizzle', icon: CloudRain },
				{ name: 'Mongoose', icon: Database }
			]
		},
		{
			label: 'DevOps & Tools',
			icon: Terminal,
			wide: true,
			skills: [
				{ name: 'Docker', icon: Container },
				{ name: 'AWS Services', icon: CloudCog },
				{ name: 'Kubernetes', icon: Network },
				{ name: 'Linux Server Administration', icon: ServerCog },
				{ name: 'Ubuntu', icon: CircleDot },
				{ name: 'CloudFlare', icon: Cloud },
				{ name: 'Git', icon: GitBranch },
				{ name: 'GitHub Actions', icon: Github },
				{ name: 'Prometheus', icon: Flame },
				{ name: 'Grafana', icon: ChartLine },
				{ name: 'ELK Stack', icon: Search },
				{ name: 'Vagrant', icon: Box },
				{ name: 'Ansible', icon: Wrench },
				{ name: 'GNS3', icon: Network },
				{ name: 'Tailscale', icon: Waypoints }
			]
		}
	];
</script>

<MetaTags
	title={pageSEO.home.title}
	description={pageSEO.home.description}
	keywords={pageSEO.home.keywords}
	type={pageSEO.home.type}
	jsonLd={[websiteSchema, personSchema]}
/>

{#snippet experienceEntry(exp: (typeof experienceData)[number])}
	<div class="flex flex-col gap-1" style="--marker: {markerColor(exp)}">
		<div class="flex items-center gap-2" use:reveal>
			{#if exp.logo}
				<img
					src={exp.logo}
					alt=""
					width="28"
					height="28"
					loading="lazy"
					class="reveal-child w-7 h-7 rounded flex-shrink-0 border border-[var(--notion-border)] object-cover"
				/>
			{/if}
			<h3 class="text-lg font-semibold text-[var(--notion-text)]">{exp.company}</h3>
			{#if exp.totalDuration}
				<span class="text-sm text-[#9b9a97] italic ml-2">({exp.totalDuration})</span>
			{/if}
		</div>

		{#each exp.roles as role}
			<div class="timeline-rule mt-2 pl-[18px]" use:reveal>
				<div class="font-medium text-[var(--notion-text)]">{role.title}</div>
				<div class="text-sm text-[#9b9a97] mb-1">{formatDuration(role.duration)}{#if role.location} • {role.location}{/if}</div>
				{#if role.tasks && role.tasks.length > 0}
					<ul class="list-disc pl-5 mt-1 space-y-1 text-sm text-[var(--notion-text)]">
						{#each role.tasks as task}
							<li><HighlightedText text={task} /></li>
						{/each}
					</ul>
				{/if}
				{#if role.skills && role.skills.length > 0}
					<div class="flex flex-wrap gap-1.5 mt-2">
						{#each role.skills as skill, j}
							<span
								class="notion-tag reveal-child px-2 py-0.5 rounded text-xs"
								style="{tagStyle(skill)} --i: {j};"
							>
								{skill}
							</span>
						{/each}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

<NotionPage
	title="Dimas Andhika's Portfolio"
	icon="👋"
	domicile="Jakarta, Indonesia | GMT+7"
	scene={skyline}
	backdrop={night}
	caption="Jakarta"
	captionTime
>
	<NotionBlock>
		<h2 id="about" class="text-2xl font-semibold mb-2 mt-4 text-[var(--notion-text)]" use:reveal>
			About Me
		</h2>
	</NotionBlock>
	<NotionBlock>
		<p class="text-[16px] leading-[1.5]" use:reveal>
			Hi there! I'm <span class="font-bold text-[var(--notion-text)]">Dimas</span> Andhika a
			passionate <span class="font-bold text-[var(--notion-text)]">Software Engineer</span> who loves
			building something that is useful and innovative as well as considering best practice for a clean,
			secure, and maintainable codebase. A third-year undergraduate at Institute Technology of Sepuluh
			Nopember Surabaya, studying Information Technology. Experienced in software engineering, and collaborative
			work, supported by a strong academic and non-academic track, as well as intra- and interpersonal
			skills.
		</p>
	</NotionBlock>

	<!-- At a glance -->
	<NotionBlock>
		<div
			class="grid grid-cols-2 sm:grid-cols-4 rounded border border-[var(--notion-border)] bg-[var(--notion-gray)] mt-4 overflow-hidden"
			use:reveal
		>
			{#each stats as stat, i}
				<div
					class="reveal-child flex flex-col items-center justify-center py-3 px-2 border-[var(--notion-border)] transition-colors hover:bg-[var(--notion-hover)]
					{i % 2 === 1 ? 'border-l' : ''}
					{i < 2 ? 'border-b sm:border-b-0' : ''}
					{i === 2 ? 'sm:border-l' : ''}"
					style="--i: {i}"
				>
					<span class="text-xl font-semibold text-[var(--notion-text)] tabular-nums" use:countUp={stat.value}
						>{stat.value}</span
					>
					<span class="text-[11px] uppercase tracking-wide text-[#9b9a97] mt-0.5 text-center">
						{stat.label}
					</span>
				</div>
			{/each}
		</div>
	</NotionBlock>

	<NotionBlock>
		<div
			class="callout bg-[var(--notion-gray)] p-4 rounded mt-4 mb-4 border border-[var(--notion-border)] flex items-start"
			use:reveal
		>
			<span class="section-emoji mr-2 flex-shrink-0">💡</span>
			<span class="font-medium text-[var(--notion-text)]"
				>Currently open for Internship or Freelance opportunities! Hit me up on <a
					href="https://www.linkedin.com/in/dimasandhk/"
					target="_blank"
					rel="noopener noreferrer"
					class="notion-link">LinkedIn</a
				>
				or
				<a href="mailto:dimasandhikadiputra@gmail.com" class="notion-link">Email</a>!</span
			>
		</div>
	</NotionBlock>

	<!-- Skills Section -->
	<NotionBlock>
		<div class="section-rule flex items-center gap-2 pb-2 mb-4 mt-8" use:reveal>
			<span class="section-emoji text-xl">🛠️</span>
			<h2 id="skills" class="text-xl font-semibold text-[var(--notion-text)]">Skills</h2>
		</div>
	</NotionBlock>

	<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5 mb-8 items-start">
		{#each skillGroups as group}
			<div class="flex flex-col gap-2 {group.wide ? 'md:col-span-2 lg:col-span-2' : ''}" use:reveal>
				<div class="flex items-center gap-2 font-medium text-[var(--notion-text)] mb-1 pl-1">
					<group.icon size={18} />
					{group.label}
					<span class="text-xs font-normal text-[#9b9a97]">{group.skills.length}</span>
				</div>
				<div class="flex flex-wrap gap-2">
					{#each group.skills as skill, j}
						<div
							class="notion-tag skill-tag reveal-child flex items-center gap-1.5 px-2.5 py-1.5 rounded text-sm"
							style="{tagStyle(skill.name)} --i: {j};"
						>
							<skill.icon size={14} />
							{skill.name}
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>

	<NotionBlock>
		<div
			class="callout bg-[var(--notion-gray)] p-3 rounded mt-2 mb-8 flex items-start gap-3 text-[15px] text-[var(--notion-text)]"
			use:reveal
		>
			<span class="section-emoji mt-0.5 flex-shrink-0">🌱</span>
			<span class="font-medium">
				I'm always eager to learn! I am open to challenging opportunities that require diving into
				new fields and mastering new technologies.
			</span>
		</div>
	</NotionBlock>

	<!-- Experience Section -->
	<NotionBlock>
		<div class="section-rule flex items-center gap-2 pb-2 mb-4 mt-8" use:reveal>
			<span class="section-emoji text-xl">💼</span>
			<h2 id="experience" class="text-xl font-semibold text-[var(--notion-text)]">Experiences</h2>
		</div>
	</NotionBlock>

	<div class="mb-8 flex flex-col gap-6">
		{#each shownExperience as exp}
			{@render experienceEntry(exp)}
		{/each}

		<!-- Stays in the page while hidden, so search engines still see it. -->
		<div id="other-experience" class="flex flex-col gap-6" hidden={!showOtherExperience}>
			{#each otherExperience as exp}
				{@render experienceEntry(exp)}
			{/each}
		</div>

		{#if otherExperience.length > 0}
			<button
				class="group flex w-full cursor-pointer items-center gap-3 rounded border border-dashed border-[var(--notion-border)] px-3 py-2 text-sm text-[#9b9a97] transition hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--notion-bg)]"
				aria-expanded={showOtherExperience}
				aria-controls="other-experience"
				onclick={() => (showOtherExperience = !showOtherExperience)}
			>
				{#if !showOtherExperience}
					<span class="flex -space-x-1.5">
						{#each otherExperience as exp}
							<img
								src={exp.logo}
								alt=""
								width="22"
								height="22"
								loading="lazy"
								class="h-[22px] w-[22px] rounded border border-[var(--notion-border)] object-cover"
							/>
						{/each}
					</span>
				{/if}
				<span class="font-medium"
					>{showOtherExperience ? 'Show less' : `Show ${otherExperience.length} others`}</span
				>
				<ChevronDown
					size={16}
					class="ml-auto transition-transform duration-300 {showOtherExperience
						? 'rotate-180'
						: ''}"
				/>
			</button>
		{/if}
	</div>

	<!-- Achievements Section -->
	<NotionBlock>
		<div class="section-rule flex items-center gap-2 pb-2 mb-4 mt-8" use:reveal>
			<span class="section-emoji text-xl">🏆</span>
			<h2 id="achievements" class="text-xl font-semibold text-[var(--notion-text)]">
				Achievements
			</h2>
			<a
				href="/projects"
				class="group ml-auto flex items-center gap-1 text-xs text-[#9b9a97] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] px-2 py-1 rounded transition no-underline active:scale-95 focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--notion-bg)]"
			>
				<span>More details on /projects</span>
				<span
					class="text-[10px] inline-block transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
					>↗</span
				>
			</a>
		</div>
	</NotionBlock>

	<NotionBlock>
		<AchievementTimeline items={achievements} />
	</NotionBlock>

	<NotionBlock>
		<div class="h-6"></div>
	</NotionBlock>

	<NotionBlock>
		<div class="section-rule flex items-center gap-2 pb-2 mb-4 mt-8" use:reveal>
			<span class="section-emoji text-xl">🚀</span>
			<h2 id="projects" class="text-xl font-semibold text-[var(--notion-text)]">
				Selected Projects
			</h2>
			<button
				class="ml-auto flex items-center gap-1 text-xs text-[#9b9a97] hover:bg-[var(--notion-hover)] hover:text-[var(--notion-text)] px-2 py-1 rounded transition active:scale-95 focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:outline-none focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--notion-bg)]"
				onclick={() => (viewMode = viewMode === 'gallery' ? 'list' : 'gallery')}
			>
				{#key viewMode}
					<span class="flex" in:spin={{ from: -45, duration: 260 }}>
						{#if viewMode === 'gallery'}
							<List size={14} />
						{:else}
							<LayoutGrid size={14} />
						{/if}
					</span>
				{/key}
				<span>{viewMode === 'gallery' ? 'List View' : 'Gallery View'}</span>
			</button>
		</div>
	</NotionBlock>

	<NotionGallery items={featuredProjects} {viewMode} showViewMore={true} />

	<NotionBlock>
		<div class="h-6"></div>
	</NotionBlock>

	<GithubContributions />

	<NotionBlock>
		<div
			class="beat-parent text-sm text-[#9b9a97] mt-12 mb-8 border-t border-[var(--notion-border)] pt-4"
			use:reveal={{ variant: 'fade' }}
		>
			Built with <span class="heartbeat">💓</span> by Dimas Andhika himself • {new Date().getFullYear()}
		</div>
	</NotionBlock>
</NotionPage>

<TableOfContents sections={tocSections} />

<BackToTop />
