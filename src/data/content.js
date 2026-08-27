// ---- All resume content, centralized ----

export const CONTACT = {
  name: 'Aniket Khatua',
  email: 'aniket110319@gmail.com',
  github: 'https://github.com/aniket-311211',
  linkedin: 'https://www.linkedin.com/in/aniket-khatua-15a344382',
}

export const HERO = {
  eyebrow: 'hello — I’m',
  roles: [
    { text: 'Full-Stack Developer', voice: 'code' },
    { text: 'Event Anchor', voice: 'stage' },
    { text: 'Data Engineer', voice: 'code' },
    { text: 'MUN Debater', voice: 'stage' },
    { text: 'Open-Source Contributor', voice: 'code' },
  ],
  video: '/video/hero.mp4',
  poster: '/video/hero-poster.jpg',
  // cursor image-trail pool (from the "animation images" folder)
  trail: Array.from({ length: 33 }, (_, i) => ({
    src: `/images/trail/a${String(i + 1).padStart(2, '0')}.webp`,
  })),
}

export const ABOUT = {
  triple: 'About me : ',
  headline: ['I focus on Developing systems that link AI , Creativity and Design with an emphasis on —', 'Human-Centered Problem Solving'],
  // ~tildes~ mark the golden, stage-voice phrases
  manifesto: [
    'Computer Science undergraduate at Institute of Technical Education and Research , SOA University (2023–2027), building intelligent systems that combine ~AI~, ~Agentic Workflows~, and ~Automation~ . I specialise in full-stack devlopment in ~React~, ~TypeScript~, ~Node~ and ~PostgreSQL~ along with data engineering with ~Python~, ~ETL~, ~SPARQL~ and ~RDF knowledge graphs~.',
    'As an open-source contributor on the Wikimedia platform, I help digitize and structure literary heritage at scale. My work currently revolves around ~NLP~, ~intelligent workflows~ and ~multimodal AI systems~. Beyond technology, I bring the same clarity to the stage — through debating, anchoring flagship events, and participating in MUNs.',
  ],
  quote: 'Technology and Innovation becomes Impactful when Engineered around Societal needs and built with  Credibility, Creativity, and Compassion.',
  languages: ['English', 'Hindi', 'Odia', 'Bengali', 'Kannada'],
}

export const EXPERIENCE = {
  triple: 'where I’ve worked at:',
  org: 'Open Knowledge Initiative (OKI)',
  role: 'Summer Internship — IIIT Hyderabad',
  track: 'Wikimedia Open-Data & Digitization ',
  dates: 'May – June 2026',
  statements: [
    {
      prop: 'Linked Open Data',
      title: 'Modeled 50+ literary works as linked open data',
      body: 'Published authors and works as structured, interlinked entities on Wikidata — an RDF knowledge graph — with ontology-compliant work–edition linkage.',
    },
    {
      prop: 'Python ETL',
      title: 'Engineered a Python ETL pipeline for Batch Imports',
      body: 'Automated conversion of raw CSV metadata into QuickStatements commands; authored SPARQL queries against the Wikidata Query Service for gap analysis, entity resolution, deduplication and validation.',
    },
    {
      prop: 'OCR Digitization',
      title: 'Ran large scale digitization & data quality assurance',
      body: 'OCR text proofreading on Wikisource, DjVu media asset ingestion to Wikimedia Commons, and index-page construction linking scans to transcription workflows.',
    },
  ],
}

export const PROJECTS = {
  triple: 'what I’ve built',
  items: [
    {
      id: 'manas',
      name: 'Manas Swasthya',
      award: 'SIH 2025',
      tint: '#0e3a27',
      cover: '/images/drum/manas.webp',
      kind: 'demos',
      tagline: 'An AI-powered mental wellness platform that understands emotion.',
      body: 'Understands user emotions, tracks mood patterns and flags high-risk situations for timely human support. Multimodal journaling across text, voice and image, a Medicine AI assistant for drug usage and side-effect awareness, and a hybrid support ecosystem — AI, peer mentors and professional consultation booking — shipped as a multilingual, offline-ready PWA.',
      stack: ['React.js', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Express.js', 'Prisma', 'REST APIs', 'AI Integration', 'PWA'],
      demos: [
        { slug: 'landing', title: 'Landing Page', line: 'The front door — multilingual, offline-ready.' },
        { slug: 'dashboard', title: 'Dashboard', line: 'Mood patterns and risk signals at a glance.' },
        { slug: 'chat', title: 'AI Companion', line: 'Emotion-aware conversation with escalation to humans.' },
        { slug: 'journal', title: 'Multimodal Journal', line: 'Text, voice and image entries in one timeline.' },
        { slug: 'assessment', title: 'Assessment', line: 'Structured screening that flags high-risk situations.' },
        { slug: 'booking', title: 'Consultation Booking', line: 'Professional sessions, booked in-app.' },
        { slug: 'resources', title: 'Resources', line: 'Curated guidance library for every state of mind.' },
        { slug: 'community', title: 'Peer Community', line: 'Moderated peer-mentor support ecosystem.' },
        { slug: 'medicine', title: 'Medicine AI', line: 'Drug usage and side-effect awareness assistant.' },
      ].map((d) => ({ ...d, src: `/video/demos/${d.slug}.mp4`, poster: `/video/demos/${d.slug}.jpg` })),
    },
    {
      id: 'voice',
      name: 'Native Voice AI',
      award: 'Techgium 2025',
      tint: '#123047',
      cover: '/images/drum/voice.webp',
      kind: 'paper',
      paperTitle: 'Native Voice AI: An Integrated Platform for Automated Multilingual Video Localization',
      tagline: 'Automated multilingual video localization, architected end-to-end.',
      body: 'Conceptual research and system design synthesizing speech-to-text, neural machine translation and text-to-speech into a scalable localization pipeline — with adaptive cultural intelligence for idiomatic localization, multi-engine ASR cascading for accuracy, and a temporal alignment module for lip-synced dubbing. A cost-efficient alternative to traditional workflows.',
      stack: ['System Design', 'ASR Cascading', 'NMT', 'TTS', 'Temporal Alignment', 'Research Synthesis'],
      pages: Array.from({ length: 16 }, (_, i) => `/paper/p${String(i + 1).padStart(2, '0')}.webp`),
    },
  ],
}

export const SKILLS = {
  triple: 'what I work with',
  books: [
    {
      id: 'languages',
      title: 'Languages',
      tint: '#0e3a27',
      items: [
        { name: 'Java', logo: '/images/skills/java.webp', line: 'Core language for DSA practice and coursework at ITER.' },
        { name: 'Python', logo: '/images/skills/python.webp', line: 'Powered the two-pass ETL pipeline for Wikidata imports at OKI.' },
        { name: 'C', logo: '/images/skills/c.webp', line: 'Systems fundamentals — memory, pointers, problem solving.' },
        { name: 'C++', logo: '/images/skills/cpp.webp', line: 'Competitive programming and data-structures work.' },
        { name: 'JavaScript', logo: '/images/skills/javascript.webp', line: 'The glue of every web project I ship.' },
        { name: 'TypeScript', logo: '/images/skills/typescript.webp', line: 'Typed the Manas Swasthya frontend end to end.' },
        { name: 'SQL', logo: '/images/skills/sql.webp', line: 'Query design and data validation across projects.' },
        { name: 'HTML', logo: '/images/skills/html.webp', line: 'Semantic structure for every interface I build.' },
        { name: 'CSS', logo: '/images/skills/css.webp', line: 'Layout, motion and responsive design — including this site.' },
      ],
    },
    {
      id: 'web',
      title: 'Web Development',
      tint: '#123047',
      items: [
        { name: 'React.js', logo: '/images/skills/react.webp', line: 'Built Manas Swasthya’s UI (SIH 2025) — and this portfolio.' },
        { name: 'Tailwind CSS', logo: '/images/skills/tailwind.webp', line: 'Utility-first styling across Manas Swasthya.' },
        { name: 'Node.js', logo: '/images/skills/node.webp', line: 'Backend runtime for Manas Swasthya’s services.' },
        { name: 'Express.js', logo: '/images/skills/express.webp', line: 'The REST API layer of Manas Swasthya.' },
        { name: 'REST APIs', logo: '/images/skills/rest.webp', line: 'Designed and consumed across my full-stack builds.' },
        { name: 'Progressive Web Apps', logo: '/images/skills/pwa.webp', line: 'Made Manas Swasthya offline-ready and installable.' },
      ],
    },
    {
      id: 'data',
      title: 'Data Processing',
      tint: '#3a2a10',
      items: [
        { name: 'ETL Pipelines', logo: '/images/skills/etl.webp', line: 'Two-pass CSV → QuickStatements pipeline at OKI.' },
        { name: 'SPARQL', logo: '/images/skills/sparql.webp', line: 'Gap analysis and dedup queries on the Wikidata Query Service.' },
        { name: 'RDF', logo: '/images/skills/rdf.webp', line: 'Ontology-compliant modeling of 50+ Hindi literary works.' },
        { name: 'Wikidata', logo: '/images/skills/wikidata.webp', line: 'Published structured, interlinked literary entities at scale.' },
        { name: 'Data Modeling', logo: '/images/skills/data-modeling.webp', line: 'Work–edition linkage design for linked open data.' },
        { name: 'Entity Resolution', logo: '/images/skills/entity-resolution.webp', line: 'Matched and merged duplicate entities at OKI.' },
        { name: 'Data Cleaning', logo: '/images/skills/data-cleaning.webp', line: 'Validation passes before every batch import.' },
        { name: 'Batch Automation', logo: '/images/skills/batch-automation.webp', line: 'QuickStatements bulk imports, automated.' },
        { name: 'OCR', logo: '/images/skills/ocr.webp', line: 'Text proofreading on Hindi Wikisource digitization.' },
      ],
    },
    {
      id: 'db',
      title: 'Databases & ORM',
      tint: '#20343d',
      items: [
        { name: 'MongoDB', logo: '/images/skills/mongodb.webp', line: 'Document store behind class and side projects.' },
        { name: 'Supabase', logo: '/images/skills/supabase.webp', line: 'Auth + Postgres for rapid prototypes.' },
        { name: 'Firebase', logo: '/images/skills/firebase.webp', line: 'Realtime backends and hosting for quick builds.' },
        { name: 'Prisma', logo: '/images/skills/prisma.webp', line: 'Type-safe ORM in Manas Swasthya’s stack.' },
      ],
    },
    {
      id: 'tools',
      title: 'Version Control',
      tint: '#2c2418',
      items: [
        { name: 'Git', logo: '/images/skills/git.webp', line: 'Version control on everything I touch.' },
        { name: 'GitHub', logo: '/images/skills/github.webp', line: 'Home of my open-source contributions.' },
      ],
    },
    {
      id: 'design',
      title: 'Design & Media',
      tint: '#33131f',
      items: [
        { name: 'Canva', logo: '/images/skills/canva.webp', line: 'Event posters and decks for hosting gigs.' },
        { name: 'Adobe Photoshop', logo: '/images/skills/photoshop.webp', line: 'Image editing for events and content.' },
        { name: 'DaVinci Resolve', logo: '/images/skills/davinci.webp', line: 'Video edits for event promos.' },
        { name: 'FL Studio', logo: '/images/skills/flstudio.webp', line: 'Audio production — the RJ side of me.' },
      ],
    },
  ],
}

export const STAGE = {
  triple: 'awards & appearances',
  switchEyebrow: 'off the keyboard',
  intro: {
    image: '/images/stage-talk.webp',
    line1: 'the engineer',
    line2: '',
    body: 'Across competitive debates, Model United Nations conferences, and professional hosting engagements, I have earned seven awards, consistently demonstrating the ability to communicate with clarity, confidence, and impact.',
  },
  gallery: [
    { img: '/images/kiit-mun.webp', award: 'High Commendation', event: 'KIIT International MUN 2025', note: 'Recognized in an international field for commanding committee presence and high-impact resolution drafting.', wide: true, tint: '#16265c' },
    { img: '/images/iter-mun.webp', award: 'High Commendation · 2nd Place', event: 'ITER Model United Nations 2025', note: 'For exceptional diplomacy, negotiation and policy articulation.', wide: true, tint: '#101c2a' },
    { img: '/images/courtroom-debate.webp', award: '1st Prize', event: 'AI Tribunal · Chakravyuh Genesis', note: 'Courtroom-style debate at the college flagship fest — argued as Anthropic’s CEO, defending the ethics and safety standards of AI.', wide: true, tint: '#33200e' },
    { img: '/images/elysium-debate.webp', award: '1st Place', event: 'Formal Debate · ELISUM 2025', note: 'ITER SOA — superior critical thinking and persuasive communication.', wide: true, tint: '#33250e' },
    { img: '/images/elysium-trophies.webp', award: 'The Hardware', event: 'ELYSIUM ’25 Trophies', note: 'Certificate of Achievement, trophy in hand.', wide: false, tint: '#42290d' },
    { img: '/images/proxima.webp', award: 'Event Anchor', event: 'PROXIMA 2025 · SOA', note: 'Hosting flagship college events — large audiences, live-stage coordination.', wide: false, tint: '#331028' },
    { img: '/images/etaact.webp', award: 'Head Anchor · Organizer', event: 'IEEE ETAACT Conference · Dept. of CSE, ITER SOA', note: 'Hosted and organized the IEEE conference on Emerging Trends in Advancements & Applications of Computational Intelligence Techniques — awarded for both.', wide: false, tint: '#14303c' },
    { img: '/images/curryosity.webp', award: 'Host', event: 'Curry-O-Sity — The Food Quiz', note: 'Utkal University — full-house quiz show energy.', wide: true, tint: '#272e10' },
    { img: '/images/independence-day.webp', award: 'Anchor', event: 'Independence Day Ceremony · SOA', note: 'Official university ceremony, live on the podium.', wide: true, tint: '#3b220a' },
    { img: '/images/xim-debate.webp', award: 'Debater', event: 'XIM University', note: 'On the road, arguing the case.', wide: false, tint: '#241e16' },
  ],
  // second spotlight moment, after the gallery
  encore: {
    image: '/images/guitar.webp',
    eyebrow: 'one more thing',
    codeWord: 'SPEAKS.',
    stageWord: 'plays.',
    body: 'What started with a guitar seven years ago has grown into years of performing, competing, and mastering both acoustic and electric across live stages.',
    alt: 'Aniket playing the guitar',
  },
  alsoOnRecord: [

  ],
}

// Drop 3–4 instrumental tracks into public/music/ with these exact names.
export const MUSIC = {
  volume: 0.45,
  tracks: [
    { src: '/music/track-1.mp3', name: 'track 01' },
    { src: '/music/track-2.mp3', name: 'track 02' },
    { src: '/music/track-3.mp3', name: 'track 03' },
    { src: '/music/track-4.mp3', name: 'track 04' },
  ],
}

export const NAV = [
  { id: 'about', label: 'about' },
  { id: 'experience', label: 'experience' },
  { id: 'projects', label: 'projects' },
  { id: 'skills', label: 'skills' },
  { id: 'stage', label: 'stage' },
  { id: 'contact', label: 'contact' },
]
