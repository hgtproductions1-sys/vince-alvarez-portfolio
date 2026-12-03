import "server-only";

import { createClient } from "@sanity/client";
import { projects, type Project } from "@/lib/content";

const PROJECT_QUERY = /* groq */ `
  *[_type == "project" && slug in $slugs && !(_id in path("drafts.**"))]
  | order(_updatedAt desc) [0...100] {
    slug, title, category, description,
    "image": coalesce(mainImage.asset->url, localImage), externalUrl
  }
`;

function textValue(value: unknown, limit: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value.trim();
  return clean && clean.length <= limit && !/[\u0000-\u0008\u000B-\u001F]/.test(clean)
    ? clean
    : undefined;
}

function imageValue(value: unknown, localImages: Set<string>): string | undefined {
  if (typeof value !== "string" || value.length > 2048) return undefined;
  if (localImages.has(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "cdn.sanity.io"
      && !url.username && !url.password && !url.port
      && /^\/images\/[a-z0-9]+\/[a-z0-9_-]+\/[^/]+$/i.test(url.pathname)
      ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function externalValue(value: unknown, localUrl?: string): string | undefined {
  if (typeof value !== "string" || !localUrl || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    const original = new URL(localUrl);
    return url.protocol === "https:" && url.origin === original.origin
      && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Remote copy can enrich an existing project, never remove routes or change disclosures. */
export function mergeProjectOverrides(local: Project[], remote: unknown): Project[] {
  const overrides = new Map<string, Record<string, unknown>>();
  const knownSlugs = new Set(local.map((project) => project.slug));
  const localImages = new Set(local.map((project) => project.image));

  if (Array.isArray(remote)) {
    for (const candidate of remote) {
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) continue;
      const item = candidate as Record<string, unknown>;
      if (typeof item.slug !== "string" || !knownSlugs.has(item.slug) || overrides.has(item.slug)) continue;
      overrides.set(item.slug, item);
    }
  }

  return local.map((project) => {
    const item = overrides.get(project.slug);
    if (!item) return { ...project };
    return {
      ...project,
      title: textValue(item.title, 100) ?? project.title,
      category: textValue(item.category, 140) ?? project.category,
      description: textValue(item.description, 700) ?? project.description,
      image: imageValue(item.image, localImages) ?? project.image,
      ...(project.externalUrl ? {
        externalUrl: externalValue(item.externalUrl, project.externalUrl) ?? project.externalUrl,
      } : {}),
    };
  });
}

/** Published-only, read-only integration. Local content is complete without a Sanity account. */
export async function getProjects(): Promise<Project[]> {
  const projectId = process.env.SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET;
  if (!projectId || !dataset) return projects.map((project) => ({ ...project }));
  if (!/^[a-z0-9]{1,32}$/.test(projectId) || !/^[a-z0-9_-]{1,64}$/.test(dataset)) {
    console.warn("Sanity configuration is invalid; using local portfolio content.");
    return projects.map((project) => ({ ...project }));
  }

  try {
    const client = createClient({
      projectId,
      dataset,
      apiVersion: "2026-11-05",
      perspective: "published",
      useCdn: true,
      token: process.env.SANITY_API_READ_TOKEN,
      timeout: 5000,
      maxRetries: 0,
      stega: false,
    });
    const remote = await client.fetch<unknown>(
      PROJECT_QUERY,
      { slugs: projects.map((project) => project.slug) },
      { next: { revalidate: 60, tags: ["portfolio-projects"] } },
    );
    return mergeProjectOverrides(projects, remote);
  } catch {
    // Do not print request URLs or token-bearing error objects into logs.
    console.warn("Sanity content is unavailable; using local portfolio content.");
    return projects.map((project) => ({ ...project }));
  }
}
