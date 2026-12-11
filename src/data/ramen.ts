export const scoreGuide = {
  Overall: 'The average of my rated categories, rounded to the nearest tenth. Pending and N/A categories are skipped.',
  Noodles: 'Do they keep their bite down to the last slurp?',
  Meat: 'How tender and well seasoned is each slice?',
  Egg: 'How are the yolk and the marinade?',
  Toppings: 'What do the extras bring to each bite?',
  Broth: 'Do I reach for the spoon after the noodles are gone?',
  'Vibe & service': 'How did the room feel, and how well did the staff take care of me?',
} as const;

export type Measure = keyof typeof scoreGuide;
export const measures = Object.keys(scoreGuide) as Measure[];

export interface RamenVisit {
  id: string;
  coordinates?: [longitude: number, latitude: number];
  place: string;
  city: string;
  bowl?: string;
  priceUsd?: number;
  website?: string;
  cityPin?: boolean;
  note?: string;
  // Omit a score while pending. Use null for a component the bowl didn't contain.
  scores: Partial<Record<Exclude<Measure, 'Overall'>, number | null>>;
}

export function overallScore(scores: RamenVisit['scores']): number | undefined {
  const ratings = Object.values(scores).filter((score): score is number => typeof score === 'number');
  if (!ratings.length) return undefined;
  const sum = ratings.reduce((total, score) => total + score, 0);
  return Math.round((sum / ratings.length) * 10) / 10;
}

export const visits: RamenVisit[] = [
  {
    id: 'mitsuwa-arlington-heights',
    coordinates: [-87.9809, 42.0449],
    place: 'Mitsuwa Marketplace',
    city: 'Arlington Heights, Illinois',
    bowl: 'Soy sauce ramen combo with pork rice and miso egg',
    scores: {
      Noodles: 9,
      Meat: 9.5,
      Egg: 8,
      Toppings: 9,
      Broth: 9.5,
      'Vibe & service': 9,
    },
  },
  {
    id: 'kc-black',
    place: 'KC Craft Ramen',
    city: 'Overland Park, Kansas',
    coordinates: [-94.67, 38.98],
    cityPin: true,
    bowl: 'KC Black (Black Garlic Oil)',
    priceUsd: 14.98,
    website: 'https://kccraftramen.com',
    scores: {
      Noodles: 8.5,
      Meat: 7,
      Egg: 9,
      Toppings: 8,
      Broth: 9,
      'Vibe & service': 10,
    },
  },
  {
    id: 'strings-aurora-premium',
    place: 'Strings Ramen',
    city: 'Aurora, Illinois',
    coordinates: [-88.32, 41.76],
    cityPin: true,
    bowl: 'Tonkotsu Premium',
    priceUsd: 18.95,
    website: 'https://www.ramenstrings.com',
    scores: { Noodles: 7, Meat: 8, Egg: 8.5, Toppings: 8.5, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'strings-aurora-kuro-buta',
    place: 'Strings Ramen',
    city: 'Aurora, Illinois',
    coordinates: [-88.32, 41.76],
    cityPin: true,
    bowl: 'Tonkotsu Kuro Buta',
    priceUsd: 14.95,
    website: 'https://www.ramenstrings.com',
    scores: { Noodles: 7, Meat: 7.5, Egg: 8.5, Toppings: 8, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'hanano-black-garlic',
    place: 'Hanano Ramen',
    city: 'Orange, California',
    coordinates: [-117.85, 33.79],
    cityPin: true,
    bowl: 'Black Garlic Ramen',
    priceUsd: 17.95,
    website: 'https://hananoramenoc.com',
    scores: { Noodles: 8, Meat: 9, Egg: 9, Toppings: 9.5, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'ramen-san-fulton-market',
    place: 'RAMEN-SAN Whisky Bar',
    city: 'Fulton Market, Chicago, Illinois',
    coordinates: [-87.65, 41.89],
    cityPin: true,
    bowl: '10 Hour Tonkotsu Ramen',
    priceUsd: 18,
    website: 'https://www.ramensan.com',
    scores: { Noodles: 8, Meat: 8.5, Egg: 8, Toppings: 7.5, Broth: 8, 'Vibe & service': 9.5 },
  },
  {
    id: 'misoya-hokkaido',
    place: 'Ramen Misoya',
    city: 'Mount Prospect, Illinois',
    coordinates: [-87.94, 42.07],
    cityPin: true,
    bowl: 'HOKKAIDO Cha-Shu Ramen',
    priceUsd: 21.3,
    website: 'https://ramen-misoya.com',
    scores: { Noodles: 9, Meat: 9.5, Egg: 9, Toppings: 9, Broth: 9, 'Vibe & service': 5 },
  },
  {
    id: 'hinodeya-union-square',
    place: 'Hinodeya Ramen & Bar',
    city: 'Union Square, San Francisco, California',
    coordinates: [-122.41, 37.79],
    cityPin: true,
    bowl: 'House Ramen',
    priceUsd: 17,
    website: 'https://hinodeyaramen.com/union-square',
    scores: { Noodles: 5, Meat: 5, Egg: 5, Toppings: 7, Broth: 7, 'Vibe & service': 8 },
  },
  {
    id: 'hana-tonkotsu',
    place: 'Hana Ramen Sushi',
    city: 'West Des Moines, Iowa',
    coordinates: [-93.71, 41.58],
    cityPin: true,
    bowl: 'Tonkotsu Cha-shu Ramen',
    priceUsd: 17.95,
    website: 'https://www.hanaramensushi.com',
    scores: { Noodles: 5, Meat: 5, Egg: 3, Toppings: 4, Broth: 7, 'Vibe & service': 7 },
  },
  {
    id: 'ninja-cha-shu',
    place: 'Ninja Sushi Ramen',
    city: 'Waukee, Iowa',
    coordinates: [-93.89, 41.61],
    cityPin: true,
    bowl: 'Cha-shu Ramen',
    priceUsd: 17,
    website: 'https://ninjawaukee.com',
    scores: { Noodles: 6, Meat: 5, Egg: 5, Toppings: 5, Broth: 6, 'Vibe & service': 6 },
  },
  {
    id: 'hokkaido-ankeny',
    place: 'Hokkaido Ramen House',
    city: 'Ankeny, Iowa',
    coordinates: [-93.6, 41.73],
    cityPin: true,
    bowl: 'Tonkotsu',
    priceUsd: 15.5,
    website: 'https://www.hokkaidoramenankeny.com',
    scores: { Noodles: 6, Meat: 6, Egg: 6, Toppings: 6, Broth: 6, 'Vibe & service': 7 },
  },
  {
    id: 'ramen-belly-house',
    place: 'Ramen Belly',
    city: 'Iowa City, Iowa',
    coordinates: [-91.53, 41.66],
    cityPin: true,
    bowl: 'House (Tonkotsu) with added pork belly',
    priceUsd: 17,
    website: 'https://www.ramenbelly.co',
    scores: { Noodles: 6, Meat: 6, Egg: 6, Toppings: 6, Broth: 6, 'Vibe & service': 7 },
  },
  {
    id: 'jinya-overland-park',
    place: 'JINYA Ramen Bar',
    city: 'Overland Park, Kansas',
    coordinates: [-94.67, 38.98],
    cityPin: true,
    bowl: 'JINYA Tonkotsu Black',
    priceUsd: 18.90,
    website: 'https://www.jinyaramenbar.com/menu/ks/overland-park/',
    scores: { Noodles: 7.5, Meat: 8, Egg: 8, Toppings: 8, Broth: 8, 'Vibe & service': 8 },
  },
];
