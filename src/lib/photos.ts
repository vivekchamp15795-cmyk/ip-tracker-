// The site's pictures: what each one shows, and where it came from.
// Two kinds, always told apart on the page:
// - real photographs from Wikimedia Commons, credited to the photographer (licences read on 26 Dec 2026);
// - AI-generated images (made with Gamma, 26 Dec 2026), always labelled as such. They show general scenes only,
//   never a real court, person or brand.
// The banner captions and the list on the About page both read from here, so they always match.
// Files live in public/photos as <id>-large.webp and <id>-small.webp (and, for the home page's speeds, <id>-thumb.webp).

interface Licence { name: string; url: string }

const BY_SA_4: Licence = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const BY_SA_3: Licence = { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' };

export const AI_LABEL = 'AI-generated image';

interface Picture {
  section: string;   // where it appears
  alt: string;       // description for readers who can't see it
  width: number;     // size of the large copy, so the page doesn't jump while it loads
  height: number;
  focus: string;     // the part to keep in view when the banner crops it
  whole?: boolean;   // true: show most of the picture rather than a wide slice of it
}
export interface RealPhoto extends Picture {
  ai: false;
  shows: string;     // caption: plainly what is in the photo
  by: string;        // photographer, as named on the file page
  licence: Licence;
  file: string;      // file name on Wikimedia Commons
}
export interface AiImage extends Picture { ai: true }
export type Photo = RealPhoto | AiImage;

const right = (section: string, alt: string, focus = '50% 50%'): AiImage => ({ ai: true, section, alt, width: 889, height: 484, focus });

export const photos = {
  home: {
    ai: false, section: 'Home', shows: 'The Bombay High Court at night, January 2015',
    alt: 'The towers of the Bombay High Court lit gold at night behind a row of palm trees.',
    by: 'Ronakshah1990', licence: BY_SA_4, file: 'Bombay_High_Court_-_Lit_up_at_night_-_1.jpg',
    width: 1920, height: 793, focus: '50% 45%',
  },
  judgments: {
    ai: false, section: 'Judgments', shows: 'The Supreme Court of India, New Delhi, May 2007',
    alt: 'The white dome and red sandstone wings of the Supreme Court of India beyond a green lawn.',
    by: 'Legaleagle86', licence: BY_SA_3, file: 'Supreme_Court_of_India_-_200705_(edited).jpg',
    width: 1600, height: 744, focus: '50% 4%',
  },
  live: {
    ai: true, section: 'Live', alt: 'An empty newsroom at night, its screens glowing gold.',
    width: 1348, height: 740, focus: '50% 75%',
  },
  notices: {
    ai: true, section: 'Notices', alt: 'Blank parchment sheets with a red wax seal on a dark desk, beside rolled documents and a brass lamp.',
    width: 1348, height: 740, focus: '50% 60%',
  },
  'law-changes': {
    ai: true, section: 'Law changes', alt: 'A dark library of leather-bound books with an open book under a brass reading lamp.',
    width: 1600, height: 893, focus: '50% 62%',
  },
  'ai-ip': {
    ai: true, section: 'AI & IP', alt: 'A brain drawn in glowing gold circuit lines above a dark blue microchip.',
    width: 1348, height: 740, focus: '50% 30%',
  },
  global: {
    ai: true, section: 'Global', alt: 'Arcs of gold light linking points across the curve of the Earth, seen from space.',
    width: 1348, height: 740, focus: '50% 55%',
  },
  tracking: {
    ai: true, section: 'Tracking', alt: 'A brass hourglass with gold sand running through it.',
    width: 889, height: 484, focus: '50% 50%', whole: true,
  },
  'right-patent': right('Patents', 'A brass machine of interlocking gears on a workbench.'),
  'right-trademark': right('Trade marks', 'A plain dark box and glass bottle beside a red wax seal.', '50% 60%'),
  'right-copyright': right('Copyright', 'An open old book beside a film reel and a camera.'),
  'right-design': right('Designs', 'A row of sculpted vases in different shapes.'),
  'right-gi': right('Geographical indications', 'Folded blue and gold silk beside bowls of tea leaves and saffron.'),
  'right-plant-varieties': right('Plant varieties', 'Green seedlings and golden grain in a wooden tray.'),
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof photos;

/** AI-generated pictures for Tracking issues, by the issue's file name. An issue without one simply shows none. */
const issueAlts: Record<string, string> = {
  'biosimilar-regulatory-files': 'Glass vials beside a brass microscope.',
  'code-of-conduct-ip-agents': 'A fountain pen on a blank sheet beside a leather folder.',
  'competition-commission-and-patents': 'Brass scales holding a medicine bottle, with stacks of coins beside them.',
  'designs-act-reform': 'Model chairs and sketches on a designer’s desk.',
  'hotel-room-tv-music-licence': 'A hotel room at night with the television on.',
  'music-licensing-without-copyright-society': 'A studio mixing desk with headphones resting on it.',
  'online-infringement-where-to-sue': 'A laptop showing a softly glowing world map.',
  'software-patents-section-3k': 'Blurred lines of code on a computer screen.',
  'trade-mark-orders-by-contract-officers': 'Tied stacks of files beside a wooden stamp.',
  'trade-mark-suits-civil-judge': 'A stack of papers tied with ribbon.',
};
export const issueImage = (slug: string) =>
  issueAlts[slug] ? { id: `issue-${slug}`, alt: issueAlts[slug] } : undefined;

/** The photo's page on Wikimedia Commons. */
export const commonsUrl = (p: RealPhoto) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}`;
