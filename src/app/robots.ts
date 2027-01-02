import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** "*" already lets these in. They are named because we want them here: they bring fans from ChatGPT, Claude and the rest. */
const AI = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended",
];

/** Private pages are not blocked here: a crawler has to open them to read that they stay out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: ["*", ...AI], allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
