/**
 * UtilForge Affiliate Referral URL Updater (`node scripts/set_affiliate_links.js <slug> <url>`)
 *
 * Updates a partner's destination URL in `src/registry/tools.js` AND pushes the live
 * override to Cloudflare KV (`UTILFORGE_REVENUE_KV` -> `config:affiliates`) so `/go/<slug>/`
 * redirects immediately without waiting for a full site rebuild.
 *
 * Usage:
 *   node scripts/set_affiliate_links.js supabase-postgres "https://supabase.com/?via=your_code"
 *   node scripts/set_affiliate_links.js --batch affiliates.json
 *   node scripts/set_affiliate_links.js --list
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/registry/tools.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const TOOLS_FILE = path.join(ROOT_DIR, 'src/registry/tools.js');
const KV_NAMESPACE_ID = '2f26fb9f8b52414eb1a6ce4e2c2160c9';

const args = process.argv.slice(2);
const partners = SITE_CONFIG.monetization.affiliatePartners || [];

if (args.length === 0 || args[0] === '--list') {
  console.log('================================================================');
  console.log('🔗 UTILFORGE CONFIGURED /go/ AFFILIATE ROUTES');
  console.log('================================================================');
  for (const p of partners) {
    const isRealRef = !/utm_source=utilforge/i.test(p.destinationUrl);
    console.log(`• /go/${p.slug}/ (${p.name} — Est. $${p.estPayoutUsd} CPA) [${isRealRef ? '✅ REFERRAL SET' : '⚠️ DEFAULT UTM ONLY'}]`);
    console.log(`  Current URL: ${p.destinationUrl}`);
  }
  console.log('----------------------------------------------------------------');
  console.log('To update a single partner referral link live in KV + tools.js:');
  console.log('  node scripts/set_affiliate_links.js <slug> "<your_affiliate_url>"');
  console.log('To update multiple partners at once from a JSON map { "slug": "https://..." }:');
  console.log('  node scripts/set_affiliate_links.js --batch affiliates.json');
  console.log('================================================================');
  process.exit(0);
}

const updates = {};
if (args[0] === '--batch') {
  const jsonPath = args[1];
  if (!jsonPath || !fs.existsSync(jsonPath)) {
    console.error('Provide a valid JSON file path: node scripts/set_affiliate_links.js --batch affiliates.json');
    process.exit(1);
  }
  const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  for (const [slug, url] of Object.entries(parsed)) {
    if (url && typeof url === 'string' && url.startsWith('http')) {
      updates[slug] = url.trim();
    }
  }
} else {
  const [targetSlug, newUrl] = args;
  if (!targetSlug || !newUrl || !newUrl.startsWith('http')) {
    console.error('Provide a valid slug and https:// URL. Run with --list to see valid slugs.');
    process.exit(1);
  }
  updates[targetSlug] = newUrl.trim();
}

let toolsSrc = fs.readFileSync(TOOLS_FILE, 'utf8');
const mapObj = {};
let changedCount = 0;

for (const p of partners) {
  if (updates[p.slug]) {
    toolsSrc = toolsSrc.replace(p.destinationUrl, updates[p.slug]);
    mapObj[p.slug] = updates[p.slug];
    changedCount += 1;
    console.log(`✓ Updated ${p.slug} in src/registry/tools.js -> ${updates[p.slug]}`);
  } else {
    mapObj[p.slug] = p.destinationUrl;
  }
}

if (changedCount === 0) {
  console.error('No matching partner slugs found. Run with --list to see valid slugs.');
  process.exit(1);
}

fs.writeFileSync(TOOLS_FILE, toolsSrc, 'utf8');

try {
  execSync(
    `npx --yes wrangler kv key put --namespace-id=${KV_NAMESPACE_ID} "config:affiliates" '${JSON.stringify(mapObj)}' --remote`,
    { cwd: ROOT_DIR, stdio: 'inherit' }
  );
  console.log(`✓ Live Cloudflare KV override updated for ${changedCount} partner(s)`);
} catch (err) {
  console.warn(`⚠️ KV CLI push skipped (${err.message}); run \`node build.js\` to bake into static /go/ HTML.`);
}
