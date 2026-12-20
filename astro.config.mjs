// Astro settings for IP Unpacked.
// The site lives on GitHub Pages under /ip-tracker-/ for now.
// To move to a custom domain later: change `site` to the new address and delete `base`.
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://vivekchamp15795-cmyk.github.io',
  base: '/ip-tracker-',
  // Every page URL ends with "/" (e.g. /live/), matching the sitemap in the blueprint.
  trailingSlash: 'always',
  output: 'static',
});
