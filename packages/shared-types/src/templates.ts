import type { AspectRatio } from './domain';

/** A pre-built or user-saved video template */
export interface VideoTemplate {
  id: string;
  title: string;
  description: string;
  /** Optional thumbnail image shown in the gallery (URL or data-uri) */
  thumbnailUrl?: string;
  category: VideoTemplateCategory;
  tags: string[];
  /** Pre-filled rawScript for the project */
  rawScript: string;
  /** Suggested Opuscar stylePreset */
  stylePreset: string;
  /** Default voice (edge-tts voice id) */
  voiceId: string;
  aspectRatio: AspectRatio;
  /** Approx video length in seconds */
  estimatedDurationSec: number;
  /** Locale the script is written in */
  locale: string;
  /** Whether the user created & saved this template */
  isCustom?: boolean;
}

export interface CreateTemplateInput {
  title: string;
  description?: string;
  category?: VideoTemplateCategory;
  tags?: string[];
  rawScript: string;
  stylePreset: string;
  voiceId: string;
  aspectRatio: AspectRatio;
  estimatedDurationSec?: number;
  locale?: string;
}

export interface UpdateTemplateInput {
  title?: string;
  description?: string;
  category?: VideoTemplateCategory;
  tags?: string[];
  rawScript?: string;
  stylePreset?: string;
  voiceId?: string;
  aspectRatio?: AspectRatio;
  estimatedDurationSec?: number;
  locale?: string;
}

export const VIDEO_TEMPLATE_CATEGORIES = [
  'Education',
  'Motivation',
  'Technology',
  'History',
  'Business',
  'Health',
  'Entertainment',
  'News',
  'Travel',
  'Cooking',
] as const;
export type VideoTemplateCategory = (typeof VIDEO_TEMPLATE_CATEGORIES)[number];

// ─── Built-in template catalogue ──────────────────────────────────────────────

export const BUILT_IN_TEMPLATES: VideoTemplate[] = [
  {
    id: 'viral-facts-hindi',
    title: '⚡ Viral Facts (Hindi)',
    description:
      'Short punchy Hindi fact video — perfect for Shorts & Reels. Just replace the topic.',
    thumbnailUrl: '/templates/viral-facts-hindi.webp',
    category: 'Education',
    tags: ['hindi', 'facts', 'shorts', 'viral'],
    rawScript: `[Scene 1]
क्या आप जानते हैं? दुनिया का सबसे बड़ा रेगिस्तान अंटार्कटिका है, सहारा नहीं!

[Scene 2]
अंटार्कटिका का क्षेत्रफल 14.2 मिलियन वर्ग किलोमीटर है — सहारा से लगभग दोगुना।

[Scene 3]
वहाँ साल में सिर्फ 200 मिलीमीटर से कम बारिश होती है, इसलिए यह ध्रुवीय रेगिस्तान है।

[Scene 4]
तो अगली बार जब कोई पूछे — आप जानते हैं सही जवाब! Like और Share करना मत भूलना!`,
    stylePreset: 'dark_documentary',
    voiceId: 'hi-IN-MadhurNeural',
    aspectRatio: '9:16',
    estimatedDurationSec: 45,
    locale: 'hi-IN',
  },
  {
    id: 'motivational-quote-english',
    title: '🔥 Motivational Quote Reel',
    description:
      'Powerful 60-second motivational video with bold captions. Edit the quotes.',
    thumbnailUrl: '/templates/motivational-quote.webp',
    category: 'Motivation',
    tags: ['english', 'motivation', 'shorts', 'inspirational'],
    rawScript: `[Scene 1]
Success is not given. It is earned — through sweat, sacrifice, and relentless effort.

[Scene 2]
Every champion was once a beginner who refused to quit. Your only competition is who you were yesterday.

[Scene 3]
The road is hard. The hours are long. But the person who shows up every single day — that is the person who wins.

[Scene 4]
So wake up, lock in, and make today count. You have got everything it takes. Now go prove it.`,
    stylePreset: 'cinematic_history',
    voiceId: 'en-US-ChristopherNeural',
    aspectRatio: '9:16',
    estimatedDurationSec: 55,
    locale: 'en-US',
  },
  {
    id: 'tech-explainer-english',
    title: '🤖 Tech Explainer (English)',
    description:
      'Clean explainer video for a tech concept, product or feature. Replace topic.',
    thumbnailUrl: '/templates/tech-explainer.webp',
    category: 'Technology',
    tags: ['english', 'tech', 'explainer', 'youtube'],
    rawScript: `[Scene 1]
Have you heard of quantum computing? It is not science fiction anymore — it is happening right now.

[Scene 2]
Unlike regular computers that use bits — ones and zeros — quantum computers use qubits that can be both at the same time. This is called superposition.

[Scene 3]
This lets quantum computers solve certain problems millions of times faster than any classical machine.

[Scene 4]
Companies like Google, IBM, and startups worldwide are racing to build the first truly useful quantum computer.

[Scene 5]
The age of quantum is coming. And it will change everything we know about computing, cryptography, and AI.`,
    stylePreset: 'terminal_hud',
    voiceId: 'en-US-GuyNeural',
    aspectRatio: '16:9',
    estimatedDurationSec: 75,
    locale: 'en-US',
  },
  {
    id: 'history-documentary-hindi',
    title: '📜 History Documentary (Hindi)',
    description:
      'Cinematic Hindi history narration. Great for educational Shorts.',
    thumbnailUrl: '/templates/history-documentary.webp',
    category: 'History',
    tags: ['hindi', 'history', 'documentary', 'educational'],
    rawScript: `[Scene 1]
1947 — भारत की आज़ादी की रात। पूरा देश एक सपने के साथ जागा।

[Scene 2]
15 अगस्त की सुबह लाल किले पर पहली बार तिरंगा फहराया गया। पंडित नेहरू ने देश को संबोधित किया।

[Scene 3]
यह क्षण सिर्फ एक तारीख नहीं थी — यह दो सौ साल के संघर्ष का परिणाम था।

[Scene 4]
लाखों शहीदों की कुर्बानी के बाद मिली इस आज़ादी की कीमत हम कभी नहीं भूल सकते।`,
    stylePreset: 'cinematic_history',
    voiceId: 'hi-IN-MadhurNeural',
    aspectRatio: '9:16',
    estimatedDurationSec: 50,
    locale: 'hi-IN',
  },
  {
    id: 'startup-pitch-english',
    title: '💼 Startup Pitch Video',
    description:
      'Professional 90-second startup pitch. Replace company & value proposition.',
    thumbnailUrl: '/templates/startup-pitch.webp',
    category: 'Business',
    tags: ['english', 'business', 'startup', 'pitch'],
    rawScript: `[Scene 1]
Every year, small businesses lose over 500 billion dollars in revenue — not because of bad products, but because of bad marketing.

[Scene 2]
We built Openfild to fix that. AI-powered video creation in minutes, not weeks.

[Scene 3]
Our platform lets any founder, creator, or marketer produce studio-quality videos at zero cost.

[Scene 4]
We have helped over 10,000 creators produce content that drives real results.

[Scene 5]
The future of content creation is AI. And we are building it. Join us.`,
    stylePreset: 'swiss_motion',
    voiceId: 'en-US-ChristopherNeural',
    aspectRatio: '16:9',
    estimatedDurationSec: 90,
    locale: 'en-US',
  },
  {
    id: 'health-tips-hindi',
    title: '💪 Health Tips (Hindi)',
    description: 'Short Hindi wellness tip video for health & fitness channels.',
    thumbnailUrl: '/templates/health-tips.webp',
    category: 'Health',
    tags: ['hindi', 'health', 'wellness', 'shorts'],
    rawScript: `[Scene 1]
रात को अच्छी नींद लेना उतना ही ज़रूरी है जितना एक्सर्साइज़ और डाइट।

[Scene 2]
7 से 8 घंटे की नींद से दिमाग तेज होता है, वजन कंट्रोल रहता है और दिल स्वस्थ रहता है।

[Scene 3]
सोने से 1 घंटे पहले फोन बंद करें। कमरा अंधेरा और ठंडा रखें।

[Scene 4]
अपनी नींद को प्राथमिकता दें — यह आपकी सबसे बड़ी हेल्थ इन्वेस्टमेंट है!`,
    stylePreset: 'minimalist_stickman',
    voiceId: 'hi-IN-SwaraNeural',
    aspectRatio: '9:16',
    estimatedDurationSec: 40,
    locale: 'hi-IN',
  },
  {
    id: 'anime-story-english',
    title: '🎌 Anime-Style Story',
    description:
      'Dramatic 2D anime-style narrative for storytelling channels.',
    thumbnailUrl: '/templates/anime-story.webp',
    category: 'Entertainment',
    tags: ['english', 'anime', 'story', 'dramatic'],
    rawScript: `[Scene 1]
In a world where magic and technology collide, one warrior stands alone against the darkness.

[Scene 2]
Kai had trained for ten years — but nothing prepared him for the moment the ancient seal broke.

[Scene 3]
The city of Ashara fell silent. Then the sky turned crimson.

[Scene 4]
Kai drew his blade and whispered: "I do not fight to win. I fight so others do not have to."

[Scene 5]
And so the final battle began — a battle that would decide the fate of two worlds.`,
    stylePreset: '2d_anime',
    voiceId: 'en-US-GuyNeural',
    aspectRatio: '9:16',
    estimatedDurationSec: 60,
    locale: 'en-US',
  },
  {
    id: 'news-summary-english',
    title: '📰 News Summary',
    description:
      'Professional news-style video for current events & updates.',
    thumbnailUrl: '/templates/news-summary.webp',
    category: 'News',
    tags: ['english', 'news', 'professional', 'daily'],
    rawScript: `[Scene 1]
Good evening. Here are today's top stories.

[Scene 2]
In technology: Artificial intelligence continues to reshape industries worldwide, with new breakthroughs in language and vision models announced this week.

[Scene 3]
In business: Global markets closed mixed today as investors weigh inflation data against strong corporate earnings.

[Scene 4]
In science: Researchers have discovered a new material that could double the efficiency of solar panels at half the cost.

[Scene 5]
That is your summary for today. Stay informed, stay ahead.`,
    stylePreset: 'dark_documentary',
    voiceId: 'en-GB-RyanNeural',
    aspectRatio: '16:9',
    estimatedDurationSec: 65,
    locale: 'en-US',
  },
];
