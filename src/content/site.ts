export const SITE_URL = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://paulomarioto.vercel.app');

export const PERSON = {
  name: 'Paulo Marioto',
  github: 'https://github.com/henriquemarioto',
  linkedin: 'https://www.linkedin.com/in/paulo-marioto/'
} as const;

/** Section anchors on the home page. */
export const SECTIONS = ['projects', 'about', 'stack', 'contact'] as const;
