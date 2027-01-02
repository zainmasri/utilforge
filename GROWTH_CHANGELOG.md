# UtilForge Autonomous Growth & Revenue Changelog

All daily programmatic SEO expansions, high-CPM tool additions, affiliate redirect activations, and revenue optimizations are logged below.

## 2027-01-02 — 703-Page Expansion + Secrets/KMS & Terraform RUM FinOps Calculators + Marketplace & Modal Conversion Fixes
- **Total Static Pages Compiled**: **703 HTML Pages** (`3 Hubs + 68 Client-Side Tools + 579 X-vs-Y Calculators + 41 Marketplace Listings + 9 /go/ Affiliate Routers + 5 Legal Pages` — + `guides`)
- **2 New High-CPM Client-Side Utility Tools Added ($62–$124 AdSense RPM Tier)**:
  1. `/secrets-kms-vault-cost-calculator/` — Secrets Manager & KMS Cost Calculator (AWS Secrets Manager vs. HCP Vault vs. Doppler vs. Infisical) (`$62–$118 RPM`, 84K est. monthly searches, routes to `cloudflare-workers`)
  2. `/terraform-iac-cloud-cost-calculator/` — Terraform Cloud (RUM) vs. Spacelift vs. Env0 vs. OpenTofu Self-Hosted Cost Calculator (`$66–$124 RPM`, 91K est. monthly searches, routes to `digitalocean-cloud`)
- **41 New X-vs-Y Comparison Calculators + 2 New Marketplace Listings**:
  - Added `OpenAI GPT-4.1 Mini` and `HCP Terraform Cloud (IaC)` to `src/registry/matrix.js` (`538 -> 579` comparison pages).
  - Added `SecretGuard Secrets Sync MCP` and `OpenTofu Drift & FinOps Kit` to `src/registry/marketplace.js` (`39 -> 41` marketplace listings).
- **Conversion & Checkout Optimization**:
  - Preserved live PayPal Standard Checkout to `zainmasri123@gmail.com` and the `$19` Starter Blueprint tier.
  - Streamlined `#global-checkout-modal` to separate the primary `$19` 1-click PayPal checkout from custom `$49–$249` team/sponsor tiers instead of duplicating two `$19` buttons.
  - Clarified Marketplace hub value anchoring (`$19` All-Access Bundle vs. `$49–$249` individual kits) and updated card CTAs to `⚡ Get in $19 Pack`.
  - Wired `notifyInteractiveToolUse()` on local image file uploads in `/image-compressor/` and added `cancel_return` recovery to the post-action toast PayPal link.

## 2027-01-01 — 658-Page Expansion + Transactional Email & Durable Workflow FinOps Calculators + Checkout Recovery
- **Total Static Pages Compiled**: **658 HTML Pages** (`3 Hubs + 66 Client-Side Tools + 538 X-vs-Y Calculators + 39 Marketplace Listings + 9 /go/ Affiliate Routers + 5 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($54–$112 AdSense RPM Tier)**:
  1. `/transactional-email-cost-calculator/` — Transactional Email API Cost Calculator (Resend vs. Postmark vs. AWS SES vs. SendGrid) (`$54–$98 RPM`, 96K est. monthly searches, routes to `cloudflare-workers`)
  2. `/background-job-durable-workflow-cost-calculator/` — Durable Execution & Background Job Cost Calculator (Temporal Cloud vs. Inngest vs. Trigger.dev vs. Cloudflare Workflows) (`$60–$112 RPM`, 72K est. monthly searches, routes to `cloudflare-workers`)
- **39 New X-vs-Y Comparison Calculators + 2 New Marketplace Listings**:
  - Added `Claude Opus 4` and `Temporal Cloud` to `src/registry/matrix.js` (`499 -> 538` comparison pages).
  - Added `MailShield Email Failover Kit` and `DurableFlow Workflows MCP` to `src/registry/marketplace.js` (`37 -> 39` marketplace listings).
- **Conversion & Checkout Optimization**:
  - Preserved live PayPal Standard Checkout to `zainmasri123@gmail.com` and the `$19` Starter Blueprint tier, adding `cancel_return` recovery banners (`?checkout=cancelled`), buyer-protection trust cues in the checkout modal, and clean internal/external winner CTA targeting on X-vs-Y pages.

## 2026-12-31 — 615-Page Expansion + Auth & ClickHouse/OpenSearch FinOps Calculators + Sidebar & Marketplace Conversion Fixes
- **Total Static Pages Compiled**: **615 HTML Pages** (`3 Hubs + 64 Client-Side Tools + 499 X-vs-Y Calculators + 37 Marketplace Listings + 9 /go/ Affiliate Routers + 5 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($58–$118 AdSense RPM Tier)**:
  1. `/auth0-vs-clerk-vs-cognito-supabase-auth-cost-calculator/` — Auth0 vs. Clerk vs. AWS Cognito vs. Supabase Auth MAU Pricing Calculator (`$58–$112 RPM`, 110K est. monthly searches, routes to `supabase-postgres`)
  2. `/clickhouse-vs-elasticsearch-opensearch-cost-calculator/` — ClickHouse Cloud vs. Elasticsearch vs. AWS OpenSearch Log & Analytics Cost Calculator (`$64–$118 RPM`, 88K est. monthly searches, routes to `digitalocean-cloud`)
- **53 New X-vs-Y Comparison Calculators + 2 New Marketplace Listings**:
  - Added `Claude Sonnet 4`, `xAI Grok 3 Mini`, and `ClickHouse Cloud` to `src/registry/matrix.js` (`446 -> 499` comparison pages).
  - Added `B2B SAML SSO & RBAC Kit` and `ClickHouse Log Compactor MCP` to `src/registry/marketplace.js` (`35 -> 37` marketplace listings).
- **Conversion & Above-the-Fold Checkout Fixes**:
  - Promoted the `$19 Starter` Blueprint Pack rail card above the partner stack in the sticky sidebar across all tools, comparisons, and marketplace pages, and focused `renderAffiliateRailCard(category)` on the top 4 category-matched partners.
  - Added an interactive deliverables preview inside the `$19 Starter Pack` hero banner on `/marketplace/` and added a `$19 FinOps Blueprint Pack` conversion strip to `/compare/`.

## 2026-10-24 — 381-Page Expansion + Cloud GPU & Serverless Postgres Branching Calculators + DR96 Gist Backlinks
- **Total Static Pages Compiled**: **381 HTML Pages** (`3 Hubs + 48 Client-Side Tools + 292 X-vs-Y Calculators + 26 Marketplace Listings + 9 /go/ Affiliate Routers + 3 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($42–$92 AdSense RPM Tier)**:
  1. `/supabase-vs-neon-serverless-branching-cost-calculator/` — Supabase vs Neon Database Branching & Serverless Compute Cost Calculator (`$42–$70 RPM`, 76K est. monthly searches, routes to `#1` converting Postgres partner stack)
  2. `/cloud-gpu-inference-cost-calculator/` — Cloud GPU Inference & Fine-Tuning Cost Calculator (RunPod vs Lambda Labs vs Modal vs CoreWeave for H100, A100, L40S, RTX 4090) (`$55–$92 RPM`, 108K est. monthly searches, routes to `openrouter-ai`)
- **Conversion & External Search Distribution**:
  - Added `paypal_click` tracking to `/api/telemetry` (`functions/api/telemetry.js`) alongside `affiliate_click` and `order_lead`.
  - Published public DR96 GitHub Gist (`cloud-gpu-h100-a100-pricing-2026.md`) and synced all 381 pages to `github.com/zainmasri/utilforge`, Cloudflare Pages, and IndexNow.

## 2026-10-23 — 379-Page Expansion + Serverless Compute & SaaS Billing Calculators + 1-Click $19 PayPal Conversion Boost
- **Total Static Pages Compiled**: **379 HTML Pages** (`3 Hubs + 46 Client-Side Tools + 292 X-vs-Y Calculators + 26 Marketplace Listings + 9 /go/ Affiliate Routers + 3 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($45–$85 AdSense RPM Tier)**:
  1. `/aws-lambda-vs-cloudflare-workers-cost-calculator/` — AWS Lambda vs Cloudflare Workers Serverless Compute & Concurrency Calculator (`$45–$76 RPM`, 115K est. monthly searches, directly promotes `#1` converting partner `cloudflare-workers` with zero-egress FinOps modeling)
  2. `/stripe-billing-vs-chargebee-invoicing-calculator/` — Stripe Billing vs Chargebee vs Maxio B2B Subscription Billing Cost Calculator (`$50–$85 RPM`, 58K est. monthly searches, promotes `mercury-banking` & `lemon-squeezy` with full fee and take-rate analysis)
- **High-Converting $19 Starter Blueprint Tier & PayPal Checkout Optimizations**:
  - Embedded direct 1-click PayPal Standard Checkout links targeting `zainmasri123@gmail.com` ($19.00 USD) across:
    - Dedicated "Pro Developer Pack ($19 Starter)" sidebar card on all 46 utility tool pages.
    - Dedicated "Pro FinOps Pack ($19 Starter)" sidebar card on all 292 programmatic X-vs-Y comparison calculator pages.
    - Prominent 1-click instant PayPal checkout banner in the global header modal (`#global-checkout-modal`).
    - Dedicated "Instant Download ($19 Starter)" sidebar card on all 26 marketplace listing pages.
  - Upgraded global header CTA button to `⚡ Pro Blueprints ($19) / Sponsor` with elevated emerald glow styling.
  - Preserved all Google AdSense publisher tags (`ca-pub-3462180264458803`), slot IDs (`6685420663`, `1032357475`, `5261667519`), Search Console verification, and IndexNow credentials.

## 2026-10-21 — 377-Page Expansion + Postgres Cloud & SaaS NDR/Churn Calculators + AdSense Viewability & Affiliate CTA Optimization
- **Total Static Pages Compiled**: **377 HTML Pages** (`3 Hubs + 44 Client-Side Tools + 292 X-vs-Y Calculators + 26 Marketplace Listings + 9 /go/ Affiliate Routers + 3 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($40–$80 AdSense RPM Tier)**:
  1. `/aws-rds-vs-supabase-neon-cost-calculator/` — AWS RDS vs Supabase vs Neon Serverless PostgreSQL Database Cost Calculator (`$40–$68 RPM`, 92K est. monthly searches, directly funnels to `#1` converting partner `supabase-postgres` & `neon-postgres`)
  2. `/b2b-saas-churn-net-dollar-retention-calculator/` — B2B SaaS Net Dollar Retention (NDR), Logo Churn & Expansion ARR Calculator (`$48–$80 RPM`, 64K est. monthly searches, promotes `mercury-banking` & `lemon-squeezy`)
- **Affiliate CTA & Ad Viewability Optimizations on High-Traffic Pages**:
  - Routed `/regex-tester/` (top-traffic page in telemetry) directly to `openrouter-ai` for instant AI regex debugging/generation with high-converting partner badge.
  - Upgraded `.workbench-partner-bar` with verified partner pill, emerald highlight border, and elevated conversion CTAs across all utility tools.
  - Enhanced homepage developer perks showcase (`renderHomeAffiliateShowcase`) with distinct deal cards and official partner badges.
  - Hardened `.ad-slot` CSS viewability: added `contain: layout style;`, `width: 100% !important; display: block !important;` on `ins.adsbygoogle`, and unconstrained `overflow: visible;` on filled ads to maximize Google AdSense Active View viewability and fill probability.
  - Locked `.sidebar-rail` sticky geometry (`z-index: 10; align-self: start; top: 4.75rem;`) for persistent 100% Active View exposure during long scroll interactions.

## 2026-10-20 — 375-Page Expansion + Reasoning LLM & Serverless Cost Calculators + Winner CTA Optimization
- **Total Static Pages Compiled**: **375 HTML Pages** (`3 Hubs + 42 Client-Side Tools + 292 X-vs-Y Calculators + 26 Marketplace Listings + 9 /go/ Affiliate Routers + 3 Legal Pages`)
- **2 New High-CPM Client-Side Utility Tools Added ($42–$88 AdSense RPM Tier)**:
  1. `/reasoning-llm-token-cost-calculator/` — Reasoning LLM Cost Calculator (OpenAI o1 / o3-mini vs DeepSeek R1 vs Claude 3.7 Sonnet) (`$52–$88 RPM`, 145K est. monthly searches)
  2. `/vercel-vs-cloudflare-pricing-calculator/` — Vercel vs Cloudflare Workers & Pages Compute & Bandwidth Cost Calculator (`$42–$75 RPM`, 98K est. monthly searches)
- **Affiliate CTA & Ad Viewability Optimizations**:
  - Wired dynamic winner CTA attributes (`data-a-href`, `data-b-href`, `data-a-partner`, `data-b-partner`) and primary button styling on all 292 X-vs-Y comparison calculators so the most cost-effective provider's affiliate link dynamically highlights as the primary CTA.
  - Added explicit `partnerSlug` routing for high-traffic tools (`/image-compressor/`, `/rag-vector-db-cost-estimator/`, `/llm-token-cost-estimator/`) to pair users directly with the highest-converting cloud/AI affiliate partner.
  - Enhanced `.ad-slot ins.adsbygoogle` layout geometry (`width: 100%; min-height: inherit; display: block;`) to maximize Google AdSense Active View viewability without CLS.

## 2026-10-17 — 300-Page Milestone + High-CPM Fintech/AI Expansion
- **Total Static Pages Compiled**: **300 HTML Pages** (`3 Hubs + 36 Client-Side Tools + 229 X-vs-Y Calculators + 24 Marketplace Listings + 5 /go/ Affiliate Routers + 3 Legal Pages`)
- **4 New High-CPM Fintech & AI Client-Side Tools Added ($32–$82 AdSense RPM Tier)**:
  1. `/freelance-rate-tax-calculator/` — Freelance Hourly Rate, 1099 Tax & S-Corp Take-Home Calculator (`$38–$65 RPM`)
  2. `/saas-ltv-cac-calculator/` — SaaS MRR, LTV:CAC, Burn Multiple & Cash Runway Calculator (`$45–$78 RPM`)
  3. `/llm-token-cost-estimator/` — LLM Prompt Token Counter & Multi-Model API Cost Estimator (`$32–$54 RPM`)
  4. `/svg-qr-code-studio/` — Zero-Server SVG QR Code & Wi-Fi / vCard Payload Studio (`$18–$28 RPM`)
- **5 Clean `/go/<partner>/` Affiliate Cloaking & Telemetry Redirect Routes Deployed**:
  - `/go/cloudflare-workers/` → Cloudflare Workers & Pages (`$35` est. CPA)
  - `/go/mercury-banking/` → Mercury Startup Banking (`$150` est. CPA)
  - `/go/gusto-payroll/` → Gusto S-Corp & Contractor Payroll (`$100` est. CPA)
  - `/go/openrouter-ai/` → OpenRouter Unified LLM API (`$40` est. CPA)
  - `/go/supabase-postgres/` → Supabase Managed Postgres (`$45` est. CPA)
- **Live Revenue Telemetry & Daily Email**:
  - Cloudflare KV (`UTILFORGE_REVENUE_KV`) tracking `pageview`, `ad_filled`, `ad_unfilled`, and `affiliate_click` across all 300 pages.
  - Daily email report active via `scripts/send_daily_email.js` → `zainmasri123@gmail.com`.
