export const FEATURED_SLUGS = ['rabbitmq-flow', 'ticket-platform'] as const;
export type FeaturedSlug = (typeof FEATURED_SLUGS)[number];

export interface FeaturedProject {
  name: string;
  technologies: string;
  code: string;
  /** Left out while the demo is offline, so no visitor lands on an error page. */
  demo?: string;
}

export const FEATURED: Record<FeaturedSlug, FeaturedProject> = {
  'rabbitmq-flow': {
    name: 'RabbitMQ Flow',
    technologies: 'Next.js 16, TypeScript, RabbitMQ, Docker',
    code: 'https://github.com/henriquemarioto/rabbitmq-flow'
  },
  'ticket-platform': {
    name: 'Ticket Platform',
    technologies: 'Next.js 16, Prisma, PostgreSQL, Zod',
    code: 'https://github.com/henriquemarioto/ticket-platform-verzel'
  }
};

export const isFeaturedSlug = (slug: string): slug is FeaturedSlug =>
  FEATURED_SLUGS.some(featured => featured === slug);

export function nextFeatured(slug: FeaturedSlug) {
  return FEATURED_SLUGS[(FEATURED_SLUGS.indexOf(slug) + 1) % FEATURED_SLUGS.length];
}

export const OLDER = [
  {
    id: 'escola-da-terra',
    name: 'Escola da Terra',
    technologies: 'Astro, Tailwind CSS',
    url: 'https://escoladaterramendes.com.br/',
    code: undefined
  },
  {
    id: 'borarachar',
    name: 'Borarachar',
    technologies: 'React, Styled Components',
    url: 'https://capstone-m3-borarachar-git-master-henriquemarioto.vercel.app/',
    code: 'https://github.com/henriquemarioto/capstone-m3-borarachar'
  },
  {
    id: 'lol-login',
    name: 'League of Legends Login',
    technologies: 'React, Vite, TypeScript',
    url: 'https://lol-login-screen-react.vercel.app/',
    code: 'https://github.com/henriquemarioto/lol-login-screen-react'
  },
  {
    id: 'opencred',
    name: 'OpenCred',
    technologies: 'React, TypeScript, Chart.js',
    url: 'https://open-cred-demo.vercel.app/',
    code: 'https://github.com/henriquemarioto/open-cred-demo'
  }
] as const;
