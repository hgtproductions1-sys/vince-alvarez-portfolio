export const siteUrl = new URL(process.env.SITE_URL || 'https://vincealvarez.site');
export const isProduction = process.env.VERCEL_ENV === 'production';
