export interface Achievement {
	year: number;
	/** Short result shown in the badge. */
	result: string;
	/** Notion tag color of the badge. */
	color: 'yellow' | 'gray' | 'orange' | 'blue' | 'purple';
	title: string;
	detail: string;
	description: string;
	/** 4:3 photo from the event itself. */
	photo?: { src: string; alt: string };
	/** Title of the matching entry in `projects`, which holds the full story and gallery. */
	project?: string;
}

/** Newest first. */
export const achievements: Achievement[] = [
	{
		year: 2026,
		result: '1st Place',
		color: 'yellow',
		title: 'MAGE 12 ITS',
		detail: 'Application Development Division',
		description:
			'Won first place in the Application Development Division of MAGE 12, held by Institut Teknologi Sepuluh Nopember.'
	},
	{
		year: 2026,
		result: '2nd Place',
		color: 'gray',
		title: 'Garuda Hacks 7.0',
		detail: 'Agriculture and Food System Track',
		description:
			'Developed Tambak, an application that supports sustainable aquaculture through biofloc technology, real-time water quality monitoring, and treatment recommendations.',
		photo: {
			src: '/projects/achievements/thumbs/garuda.webp',
			alt: 'The team holding the 2nd place prize at Garuda Hacks 7.0'
		},
		project: 'Garuda Hacks 7.0 - 2nd Place Agriculture & Food Systems'
	},
	{
		year: 2025,
		result: '2nd Place',
		color: 'gray',
		title: 'GEMASTIK XVIII',
		detail: 'Smart City Division',
		description: "Developed an innovative smart city solution for Jakarta's flood control system.",
		photo: {
			src: '/projects/achievements/thumbs/gemastik.webp',
			alt: 'The team in front of the GEMASTIK 2025 final banner'
		},
		project: 'GEMASTIK XVIII Smart City - 2nd Place'
	},
	{
		year: 2025,
		result: '2nd Place',
		color: 'gray',
		title: 'KRTI 2025',
		detail: 'Technology Development',
		description:
			'Designed and implemented advanced control systems for unmanned aerial vehicles for disaster surveillance and response.',
		photo: {
			src: '/projects/achievements/thumbs/krti-2025.webp',
			alt: 'The Bayucaraka team with their flag and aircraft at KRTI'
		},
		project: 'KRTI 2025 - 2nd Place Tech Development'
	},
	{
		year: 2025,
		result: '3rd Place',
		color: 'orange',
		title: 'Fit Competition 2025',
		detail: 'Web Development Hackathon, UKSW',
		description:
			'Developed an interactive mapping platform designed to translate complex environmental data into intuitive, personalized visuals.',
		photo: {
			src: '/projects/achievements/thumbs/fit.webp',
			alt: 'The team with their trophy and prize at Fit Competition 2025'
		},
		project: 'Hackathon Fit Compe 2025 - 3rd Place'
	},
	{
		year: 2025,
		result: 'Finalist',
		color: 'blue',
		title: 'Teknofest 2025',
		detail: 'International UAV Competition, Free Mission Category',
		description:
			'Showcased a custom auto mapping flight, autonomous system, and cloud surveillance system.'
	},
	{
		year: 2024,
		result: 'Best Methodology',
		color: 'purple',
		title: 'KRTI 2024',
		detail: 'Technology Development',
		description:
			'Recognized for comprehensive methodology of our innovation and systematic engineering approach.'
	}
];
