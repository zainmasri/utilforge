# UtilForge Affiliate & Referral Activation Guide

Every `/go/<slug>/` redirect on `getutilforge.com` reads live overrides from Cloudflare KV (`config:affiliates`) before falling back to `src/registry/tools.js`. Right now, all 9 routes use plain `?utm_source=utilforge` URLs (which earn `$0`).

As soon as you obtain your personal referral/affiliate URL from any program below, activate it across all 535 pages in **one command** (takes effect immediately in Cloudflare KV):

```bash
node scripts/set_affiliate_links.js <slug> "<YOUR_PERSONAL_REFERRAL_URL>"
```

Or drop multiple URLs into a local `affiliates.json` (do not commit secrets if undesired) and run:
```bash
node scripts/set_affiliate_links.js --batch affiliates.json
```

---

## Highest-ROI Programs to Activate First

| Partner Slug (`/go/<slug>/`) | Program / Portal | Typical Payout | One-Command Activation |
| :--- | :--- | :--- | :--- |
| `digitalocean-cloud` | DigitalOcean Referral Program (in your DO Console → Referrals) | $25–$200 credit/cash per signup | `node scripts/set_affiliate_links.js digitalocean-cloud "https://m.do.co/c/<YOUR_CODE>"` |
| `mercury-banking` | Mercury Startup Referral (in Mercury Dashboard → Referrals) | $250 cash per funded account | `node scripts/set_affiliate_links.js mercury-banking "https://mercury.com/r/<YOUR_CODE>"` |
| `gusto-payroll` | Gusto Partner / Referral Program (`gusto.com/partners`) | $100–$300 per payroll signup | `node scripts/set_affiliate_links.js gusto-payroll "https://gusto.com/r/<YOUR_CODE>"` |
| `lemon-squeezy` | Lemon Squeezy Affiliates (`lemonsqueezy.com/affiliates`) | 20–30% recurring | `node scripts/set_affiliate_links.js lemon-squeezy "https://www.lemonsqueezy.com/?via=<YOUR_CODE>"` |
| `railway-cloud` | Railway Referral Program (Railway Dashboard → Referrals) | 15–20% revenue share | `node scripts/set_affiliate_links.js railway-cloud "https://railway.app?referralCode=<YOUR_CODE>"` |
| `supabase-postgres` | Supabase Partner / Referral (`supabase.com/partners`) | Partner rev share | `node scripts/set_affiliate_links.js supabase-postgres "<YOUR_URL>"` |
| `neon-postgres` | Neon Partner Program (`neon.tech/partners`) | Partner rev share | `node scripts/set_affiliate_links.js neon-postgres "<YOUR_URL>"` |
| `openrouter-ai` | OpenRouter App Attribution (`openrouter.ai/docs`) | Usage attribution / credits | `node scripts/set_affiliate_links.js openrouter-ai "<YOUR_URL>"` |
| `cloudflare-workers` | Cloudflare Partner / Referral | Partner attribution | `node scripts/set_affiliate_links.js cloudflare-workers "<YOUR_URL>"` |

Check live status anytime with:
```bash
node scripts/set_affiliate_links.js --list
```
