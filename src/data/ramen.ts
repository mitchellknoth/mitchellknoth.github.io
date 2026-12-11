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
  address?: string;
  googlePlaceId?: string;
  streetMapUrl?: string;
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
    coordinates: [-87.98054, 42.04470],
    address: '100 E Algonquin Rd, Arlington Heights, IL 60005',
    googlePlaceId: 'ChIJswmecmawD4gRfGTB2Kknz-0',
    streetMapUrl: 'https://maps.google.com/maps?cid=17135958717607535740&output=embed',
    website: 'https://mitsuwa.com/ch/',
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
    coordinates: [-94.66557, 38.91337],
    address: '6830 W 119th St, Overland Park, KS 66209',
    googlePlaceId: 'ChIJI_22qMjrwIcRAy_FgRrSMZ0',
    streetMapUrl: 'https://maps.google.com/maps?cid=11327065549101674243&output=embed',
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
    coordinates: [-88.21023, 41.76478],
    address: '4340 E New York St, Aurora, IL 60504',
    googlePlaceId: 'ChIJlRxYKKz5DogRIzVnn0RB4VQ',
    streetMapUrl: 'https://maps.google.com/maps?cid=6116241531933766947&output=embed',
    bowl: 'Tonkotsu Premium',
    priceUsd: 18.95,
    website: 'https://www.ramenstrings.com',
    scores: { Noodles: 7, Meat: 8, Egg: 8.5, Toppings: 8.5, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'strings-aurora-kuro-buta',
    place: 'Strings Ramen',
    city: 'Aurora, Illinois',
    coordinates: [-88.21023, 41.76478],
    address: '4340 E New York St, Aurora, IL 60504',
    googlePlaceId: 'ChIJlRxYKKz5DogRIzVnn0RB4VQ',
    streetMapUrl: 'https://maps.google.com/maps?cid=6116241531933766947&output=embed',
    bowl: 'Tonkotsu Kuro Buta',
    priceUsd: 14.95,
    website: 'https://www.ramenstrings.com',
    scores: { Noodles: 7, Meat: 7.5, Egg: 8.5, Toppings: 8, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'hanano-black-garlic',
    place: 'Hanano Ramen',
    city: 'Orange, California',
    coordinates: [-117.85299, 33.78933],
    address: '161 N Glassell St, Orange, CA 92866',
    googlePlaceId: 'ChIJmWJGWUPZ3IARFQwzlZ0yVoU',
    streetMapUrl: 'https://maps.google.com/maps?cid=9607922507435936789&output=embed',
    bowl: 'Black Garlic Ramen',
    priceUsd: 17.95,
    website: 'https://hananoramenoc.com',
    scores: { Noodles: 8, Meat: 9, Egg: 9, Toppings: 9.5, Broth: 9, 'Vibe & service': 9 },
  },
  {
    id: 'ramen-san-fulton-market',
    place: 'RAMEN-SAN Whisky Bar',
    city: 'Fulton Market, Chicago, Illinois',
    coordinates: [-87.64851, 41.88631],
    address: '219 N Green St, Chicago, IL 60607',
    googlePlaceId: 'ChIJiaODD5EtDogRMD2u1Sn_YVY',
    streetMapUrl: 'https://maps.google.com/maps?cid=6224536715146444080&output=embed',
    bowl: '10 Hour Tonkotsu Ramen',
    priceUsd: 18,
    website: 'https://www.ramensan.com',
    scores: { Noodles: 8, Meat: 8.5, Egg: 8, Toppings: 7.5, Broth: 8, 'Vibe & service': 9.5 },
  },
  {
    id: 'misoya-hokkaido',
    place: 'Ramen Misoya',
    city: 'Mount Prospect, Illinois',
    coordinates: [-87.96124, 42.03752],
    address: '1584 Busse Rd, Mt Prospect, IL 60056',
    googlePlaceId: 'ChIJ36DRpe2wD4gRqF-Qbi3Oqg4',
    streetMapUrl: 'https://maps.google.com/maps?cid=1056883757095608232&output=embed',
    bowl: 'HOKKAIDO Cha-Shu Ramen',
    priceUsd: 21.3,
    website: 'https://ramen-misoya.com',
    scores: { Noodles: 9, Meat: 9.5, Egg: 9, Toppings: 9, Broth: 9, 'Vibe & service': 5 },
  },
  {
    id: 'hinodeya-union-square',
    place: 'Hinodeya Ramen & Bar',
    city: 'Union Square, San Francisco, California',
    coordinates: [-122.40852, 37.78627],
    address: '219 O\'Farrell St, San Francisco, CA 94102',
    googlePlaceId: 'ChIJ84iU6DOBhYARHXonh3NuCNo',
    streetMapUrl: 'https://maps.google.com/maps?cid=15710928742549781021&output=embed',
    bowl: 'House Ramen',
    priceUsd: 17,
    website: 'https://hinodeyaramen.com/union-square',
    scores: { Noodles: 5, Meat: 5, Egg: 5, Toppings: 7, Broth: 7, 'Vibe & service': 8 },
  },
  {
    id: 'hana-tonkotsu',
    place: 'Hana Ramen Sushi',
    city: 'West Des Moines, Iowa',
    coordinates: [-93.81146, 41.56748],
    address: '7450 Bridgewood Blvd Ste 205, West Des Moines, IA 50266',
    googlePlaceId: 'ChIJI49DhJAh7IcRJA_IzD2oWs4',
    streetMapUrl: 'https://maps.google.com/maps?cid=14869382103099248420&output=embed',
    bowl: 'Tonkotsu Cha-shu Ramen',
    priceUsd: 17.95,
    website: 'https://www.hanaramensushi.com',
    scores: { Noodles: 5, Meat: 5, Egg: 3, Toppings: 4, Broth: 7, 'Vibe & service': 7 },
  },
  {
    id: 'ninja-cha-shu',
    place: 'Ninja Sushi Ramen',
    city: 'Waukee, Iowa',
    coordinates: [-93.85193, 41.60524],
    address: '765 SE Alice\'s Rd, Waukee, IA 50263',
    googlePlaceId: 'ChIJwU-B9RYj7IcRltgPojhDxoQ',
    streetMapUrl: 'https://maps.google.com/maps?cid=9567408368911374486&output=embed',
    bowl: 'Cha-shu Ramen',
    priceUsd: 17,
    website: 'https://ninjawaukee.com',
    scores: { Noodles: 6, Meat: 5, Egg: 5, Toppings: 5, Broth: 6, 'Vibe & service': 6 },
  },
  {
    id: 'hokkaido-ankeny',
    place: 'Hokkaido Ramen House',
    city: 'Ankeny, Iowa',
    coordinates: [-93.58257, 41.70136],
    address: '2732 SE Delaware Ave Ste 310, Ankeny, IA 50021',
    googlePlaceId: 'ChIJ_-t4XACb7ocRGjCx0_seQ1E',
    streetMapUrl: 'https://maps.google.com/maps?cid=5855558007449006106&output=embed',
    bowl: 'Tonkotsu',
    priceUsd: 15.5,
    website: 'https://www.hokkaidoramenankeny.com',
    scores: { Noodles: 6, Meat: 6, Egg: 6, Toppings: 6, Broth: 6, 'Vibe & service': 7 },
  },
  {
    id: 'ramen-belly-house',
    place: 'Ramen Belly',
    city: 'Iowa City, Iowa',
    coordinates: [-91.55639, 41.67604],
    address: '1010 Martin St, Iowa City, IA 52245',
    googlePlaceId: 'ChIJEYDSuwpD5IcRET_QpNIWuEk',
    streetMapUrl: 'https://maps.google.com/maps?cid=5312020854447554321&output=embed',
    bowl: 'House (Tonkotsu) with added pork belly',
    priceUsd: 17,
    website: 'https://www.ramenbelly.co',
    scores: { Noodles: 6, Meat: 6, Egg: 6, Toppings: 6, Broth: 6, 'Vibe & service': 7 },
  },
  {
    id: 'jinya-overland-park',
    place: 'JINYA Ramen Bar',
    city: 'Overland Park, Kansas',
    coordinates: [-94.67806, 38.83932],
    address: '7761 W 159th St, Overland Park, KS 66223',
    googlePlaceId: 'ChIJdaO6_yfBwIcRf-znk5N0IlQ',
    streetMapUrl: 'https://maps.google.com/maps?cid=6062536225584573567&output=embed',
    bowl: 'JINYA Tonkotsu Black',
    priceUsd: 18.90,
    website: 'https://www.jinyaramenbar.com/menu/ks/overland-park/',
    scores: { Noodles: 7.5, Meat: 8, Egg: 8, Toppings: 8, Broth: 8, 'Vibe & service': 8 },
  },
];
