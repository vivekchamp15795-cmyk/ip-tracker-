// The site's section photographs: what each one shows, who took it and its licence.
// The banner captions and the credits list on the About page both read from here, so they always match.
// All come from Wikimedia Commons; each file page was opened and its licence read on 26 Dec 2026.
// Files live in public/photos as <id>-large.webp, <id>-small.webp and, for some, <id>-thumb.webp.

interface Licence { name: string; url: string }

const BY_SA_4: Licence = { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const BY_SA_3: Licence = { name: 'CC BY-SA 3.0', url: 'https://creativecommons.org/licenses/by-sa/3.0/' };
const CC0: Licence = { name: 'CC0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' };
const PUBLIC_DOMAIN: Licence = { name: 'Public domain', url: 'https://creativecommons.org/publicdomain/mark/1.0/' };

export interface Photo {
  section: string;   // where it appears
  shows: string;     // caption: plainly what is in the picture
  alt: string;       // description for readers who can't see it
  by: string;        // photographer, as named on the file page
  licence: Licence;
  file: string;      // file name on Wikimedia Commons
  width: number;     // size of the large copy, so the page doesn't jump while it loads
  height: number;
  focus: string;     // the part to keep in view when the banner crops the photo
  whole?: boolean;   // true: show most of the photo rather than a wide slice of it
}

export const photos = {
  home: {
    section: 'Home', shows: 'The Bombay High Court at night, January 2015',
    alt: 'The towers of the Bombay High Court lit gold at night behind a row of palm trees.',
    by: 'Ronakshah1990', licence: BY_SA_4, file: 'Bombay_High_Court_-_Lit_up_at_night_-_1.jpg',
    width: 1920, height: 793, focus: '50% 45%',
  },
  live: {
    section: 'Live', shows: 'Newspaper printing press, De Telegraaf, 1931',
    alt: 'Black and white photograph of workers beside a tall newspaper printing press.',
    by: 'Willem van de Poll', licence: CC0, file: 'Afbeelding_van_een_rotatiepers,_Bestanddeelnr_252-0366.jpg',
    width: 1590, height: 1175, focus: '60% 62%',
  },
  judgments: {
    section: 'Judgments', shows: 'The Supreme Court of India, New Delhi, May 2007',
    alt: 'The white dome and red sandstone wings of the Supreme Court of India beyond a green lawn.',
    by: 'Legaleagle86', licence: BY_SA_3, file: 'Supreme_Court_of_India_-_200705_(edited).jpg',
    width: 1600, height: 744, focus: '50% 4%',
  },
  notices: {
    section: 'Notices', shows: 'Red wax seal, 1790',
    alt: 'Close-up of a red wax seal pressed with a coat of arms, on cream paper.',
    by: 'Christian et Gottlieb Johan von Bellawary', licence: CC0, file: 'Cachet_blason_Christian_von_Bellawary_1790.jpg',
    width: 1600, height: 1354, focus: '50% 52%',
  },
  'law-changes': {
    section: 'Law changes', shows: 'The Long Room, Trinity College Dublin, 2015',
    alt: 'A long, arched library hall lined on both sides with tall shelves of old books.',
    by: 'Diliff', licence: BY_SA_4, file: 'Long_Room_Interior,_Trinity_College_Dublin,_Ireland_-_Diliff.jpg',
    width: 1600, height: 846, focus: '50% 50%',
  },
  'ai-ip': {
    section: 'AI & IP', shows: 'A DEC Alpha 21066 processor chip',
    alt: 'Close-up of an opened processor: a gold and green silicon chip set in a dark blue case with gold pins.',
    by: 'Martijn Boer', licence: PUBLIC_DOMAIN, file: 'DEC_Alpha_21066-AA_CPU_die_shot_-_27776405589.jpg',
    width: 1600, height: 953, focus: '50% 50%',
  },
  global: {
    section: 'Global', shows: 'Northern India at night, from the International Space Station',
    alt: 'City lights glowing gold across northern India at night, with the curve of the Earth and stars above.',
    by: 'NASA', licence: PUBLIC_DOMAIN, file: 'ISS-46_Northern_India_at_night.jpg',
    width: 1600, height: 905, focus: '50% 40%',
  },
  tracking: {
    section: 'Tracking', shows: 'Hourglass, Québec, around 1930',
    alt: 'An engraved brass hourglass seen from above against a dark blue background.',
    by: 'Wilfredo Rodríguez', licence: CC0, file: 'Hourglass_on_display_in_Quebec_City.jpg',
    width: 1600, height: 1067, focus: '50% 60%', whole: true,
  },
} satisfies Record<string, Photo>;

export type PhotoId = keyof typeof photos;

/** The photo's page on Wikimedia Commons. */
export const commonsUrl = (p: Photo) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.file)}`;
