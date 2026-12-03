import content from "@/content/portfolio.json";

export type Project = {
  slug: string;
  title: string;
  kind: "live" | "concept";
  category: string;
  description: string;
  image: string;
  href: string;
  featured: boolean;
  year: number;
  color: string;
  externalUrl?: string;
};

export type SiteContent = Omit<typeof content, "projects"> & { projects: Project[] };
export const portfolio: SiteContent = { ...content, projects: (content.projects as Project[]).map(project => ({ ...project, image: `/images/retina/${project.slug}-2880x1800.webp` })) };
export const projects = portfolio.projects;
export const serviceChoices = [
  "A new website", "A website redesign", "Editable website / CMS", "SEO",
  "WordPress support", "Content & graphics", "Something else",
] as const;

export const conceptLabels: Record<string, string> = Object.fromEntries(
  projects.filter(project => project.kind === "concept").map(project => [project.slug, project.title]),
);

export function conceptLabel(slug: string): string {
  return Object.hasOwn(conceptLabels, slug) ? conceptLabels[slug] : "";
}
