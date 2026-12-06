export const scoreGuide = {
  Overall: 'Would I make a trip for another bowl?',
  Noodles: 'Do they keep their bite down to the last slurp?',
  Meat: 'How tender and well seasoned is each slice?',
  Egg: 'How are the yolk and the marinade?',
  Toppings: 'What do the extras bring to each bite?',
  Broth: 'Do I reach for the spoon after the noodles are gone?',
} as const;

export type Measure = keyof typeof scoreGuide;
export const measures = Object.keys(scoreGuide) as Measure[];

export interface RamenVisit {
  id: string;
  coordinates?: [longitude: number, latitude: number];
  place: string;
  city: string;
  bowl?: string;
  note?: string;
  // Omit a score while pending. Use null for a component the bowl didn't contain.
  scores: Partial<Record<Measure, number | null>>;
}

export const visits: RamenVisit[] = [
  {
    id: 'mitsuwa-arlington-heights',
    coordinates: [-87.9809, 42.0449],
    place: 'Mitsuwa Marketplace',
    city: 'Arlington Heights, Illinois',
    bowl: 'Soy sauce ramen combo with pork rice and miso egg',
    scores: {
      Overall: 9.5,
      Noodles: 9,
      Meat: 9.5,
      Egg: 8,
      Toppings: 9,
      Broth: 9.5,
    },
  },
];
