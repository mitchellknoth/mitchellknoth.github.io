const xUsername = 'MitchellKnoth';

export const site = {
  name: 'Mitchell Knoth',
  shortName: 'Mitch',
  title: 'Mitchell Knoth – Developer Platforms & Coding Agents',
  description:
    'Developer-platform engineer building reliable coding-agent execution, shared context, and production engineering-data systems.',
  location: 'Des Moines, Iowa',
  email: 'mknoth197@gmail.com',
  github: 'https://github.com/mitchellknoth',
  x: `https://x.com/${xUsername}`,
  xHandle: `@${xUsername}`,
  linkedin: 'https://www.linkedin.com/in/mitchellknoth/',
};

export type NavItem = { label: string; href: string };

export const nav: NavItem[] = [
  { label: 'Work', href: '/work/' },
  { label: 'Writing', href: '/writing/' },
  { label: 'About', href: '/about/' },
  { label: 'Ramen', href: '/extras/ramen/' },
];
