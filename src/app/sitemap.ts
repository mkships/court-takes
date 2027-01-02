import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listedPages } from "@/lib/search/pages";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Read when asked for, so a slow database can't stop a build.
  await connection();
  return (await listedPages()).map(({ path, changed }) => ({ url: new URL(path, SITE_URL).href, lastModified: changed }));
}
