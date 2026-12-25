#!/usr/bin/env node
/**
 * Updates 2 high-search-volume satellite repositories on github.com/zainmasri
 * with GitHub Topics and rich Markdown comparison tables linking directly to https://getutilforge.com.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';

const SATELLITES = [
  {
    name: 'awesome-llm-and-cloud-pricing-calculators',
    description: '2026 Interactive LLM Agent Cost, AWS NAT Gateway, Kubernetes, Cloud GPU & FinOps Calculators — Live at https://getutilforge.com',
    homepage: 'https://getutilforge.com/compare/',
    topics: ['llm-pricing', 'finops', 'cost-calculator', 'aws-finops', 'ai-agents', 'cloud-gpu', 'kubernetes', 'supabase', 'cloudflare-workers', 'awesome-list'],
    readme: `# Awesome LLM API, Cloud GPU & AWS FinOps Cost Calculators (2026)

[![Live Calculators](https://img.shields.io/badge/Live_Calculators-535_Interactive_Pages-10b981?style=for-the-badge)](https://getutilforge.com)
[![Comparison Matrix](https://img.shields.io/badge/X_vs_Y_Matrix-427_Calculators-2563eb?style=for-the-badge)](https://getutilforge.com/compare/)
[![MCP & SaaS Marketplace](https://img.shields.io/badge/MCP_&_SaaS_Blueprints-33_Listings-f59e0b?style=for-the-badge)](https://getutilforge.com/marketplace/)

A curated open directory of **60 zero-server, 100% client-side FinOps & developer calculators** and **427 interactive X-vs-Y cloud/AI comparison simulators** for engineering leaders, AI builders, and SaaS founders. Every calculation executes locally in the browser with zero backend tracking.

---

## 🧠 1. AI Agent, LLM API & Cloud GPU Inference Calculators

| Interactive Calculator | Models / Providers Covered | Launch URL |
| :--- | :--- | :--- |
| **AI Agent & Multi-Step Coding Workflow Cost & ROI Calculator** | Claude 3.7 Sonnet vs GPT-4.1 vs Gemini 2.5 Flash vs DeepSeek V3 (multi-turn context growth + prompt caching) | **[Open Calculator →](https://getutilforge.com/ai-agent-workflow-cost-roi-calculator/)** |
| **AI SaaS Gross Margin & Unit Economics Calculator** | Per-seat LLM COGS, free-tier drag, Stripe/MoR fees & break-even pricing tiers | **[Open Calculator →](https://getutilforge.com/ai-saas-gross-margin-unit-economics-calculator/)** |
| **Cloud GPU Inference & Fine-Tuning Cost Calculator** | RunPod vs Lambda Labs vs Modal vs CoreWeave (H100, A100, L40S, RTX 4090) | **[Open Calculator →](https://getutilforge.com/cloud-gpu-inference-cost-calculator/)** |
| **Reasoning LLM Token Cost Calculator** | OpenAI o1 / o3-mini vs DeepSeek R1 vs Claude 3.7 Sonnet (Thinking Tokens) | **[Open Calculator →](https://getutilforge.com/reasoning-llm-token-cost-calculator/)** |
| **LLM Prompt Caching Savings Calculator** | Anthropic, OpenAI & Gemini prefix cache break-even & TTL modeling | **[Open Calculator →](https://getutilforge.com/llm-prompt-caching-cost-calculator/)** |
| **Vector Database & RAG Embedding Cost Estimator** | Pinecone Serverless vs Supabase pgvector vs Qdrant Cloud vs Vectorize | **[Open Calculator →](https://getutilforge.com/rag-vector-db-cost-estimator/)** |

---

## ☁️ 2. AWS FinOps, Kubernetes, Observability & Event Streaming Calculators

| Interactive Calculator | Stack Compared | Launch URL |
| :--- | :--- | :--- |
| **AWS, GCP & Azure Reserved Instance vs. Savings Plan & Spot Calculator** | 1-Yr No-Upfront vs 1-Yr All-Upfront vs 3-Yr Compute SP vs Spot + Cost of Capital | **[Open Calculator →](https://getutilforge.com/cloud-reserved-instance-savings-plan-calculator/)** |
| **AWS VPC NAT Gateway, PrivateLink & Cross-AZ Data Transfer Calculator** | NAT $0.045/GB processing, Cross-AZ $0.02/GB, S3 Gateway Endpoints & R2 zero-egress | **[Open Calculator →](https://getutilforge.com/aws-vpc-nat-gateway-egress-cost-calculator/)** |
| **Kafka, AWS MSK, Confluent Cloud, SQS & Cloudflare Queues Calculator** | Multi-AZ 3× replication, partitions, consumer fan-out & serverless queue TCO | **[Open Calculator →](https://getutilforge.com/kafka-sqs-event-streaming-cost-calculator/)** |
| **Observability, APM & Log Ingestion Cost Calculator** | Datadog vs New Relic vs Grafana Cloud vs OpenTelemetry + ClickHouse | **[Open Calculator →](https://getutilforge.com/observability-log-cost-calculator/)** |
| **Kubernetes Cluster Cost Calculator** | AWS EKS vs GKE vs AKS vs DigitalOcean vs Hetzner (control plane + nodes + NAT) | **[Open Calculator →](https://getutilforge.com/kubernetes-cluster-cost-calculator/)** |
| **CDN, Video Streaming & Edge Bandwidth Cost Calculator** | Cloudflare + R2 vs Bunny.net vs AWS CloudFront vs Fastly (cache hit ratio impact) | **[Open Calculator →](https://getutilforge.com/cdn-video-streaming-bandwidth-cost-calculator/)** |
| **Snowflake vs. BigQuery vs. Databricks Data Warehouse Calculator** | Credits, TB scanned, BI concurrency & partition pruning savings | **[Open Calculator →](https://getutilforge.com/snowflake-vs-bigquery-vs-databricks-cost-calculator/)** |
| **AWS RDS vs. Supabase vs. Neon Serverless PostgreSQL Calculator** | Multi-AZ RDS vs Managed Postgres compute, IOPS & branching | **[Open Calculator →](https://getutilforge.com/aws-rds-vs-supabase-neon-cost-calculator/)** |
| **AWS S3 vs. Cloudflare R2 Zero-Egress Storage Calculator** | Class A/B operations + $0.09/GB S3 egress vs $0 R2 egress | **[Open Calculator →](https://getutilforge.com/aws-s3-vs-cloudflare-r2-egress-calculator/)** |

---

## 💳 3. SaaS Unit Economics, Billing & Founder Finance Calculators

- **[Stripe Billing vs. Chargebee vs. Maxio Subscription Cost Calculator](https://getutilforge.com/stripe-billing-vs-chargebee-invoicing-calculator/)**
- **[Stripe vs. PayPal vs. Lemon Squeezy Net Payout & MoR Fee Calculator](https://getutilforge.com/stripe-paypal-fee-calculator/)**
- **[B2B SaaS Net Dollar Retention (NDR), Logo Churn & Expansion ARR Calculator](https://getutilforge.com/b2b-saas-churn-net-dollar-retention-calculator/)**
- **[SaaS LTV:CAC, Burn Multiple & Cash Runway Calculator](https://getutilforge.com/saas-ltv-cac-calculator/)**
- **[SAFE Note & Seed Round Founder Equity Dilution Calculator](https://getutilforge.com/startup-equity-dilution-calculator/)**
- **[Freelance Engineer Hourly Rate, 1099 Tax & S-Corp Take-Home Calculator](https://getutilforge.com/freelance-rate-tax-calculator/)**

👉 **[Explore All 60 Tools, 427 Comparison Calculators & 33 MCP Blueprints at getutilforge.com →](https://getutilforge.com)**
`
  },
  {
    name: 'mcp-server-and-saas-blueprints',
    description: 'Production Model Context Protocol (MCP) Server Configs, FinOps Auditors, n8n AI Workflows & SaaS Boilerplates — https://getutilforge.com/marketplace/',
    homepage: 'https://getutilforge.com/marketplace/',
    topics: ['mcp', 'mcp-server', 'model-context-protocol', 'claude-desktop', 'cursor-ai', 'n8n-workflows', 'saas-boilerplate', 'finops', 'supabase', 'cloudflare-workers'],
    readme: `# Production MCP Server Blueprints, FinOps Auditors & SaaS Boilerplates (2026)

[![Explore Marketplace](https://img.shields.io/badge/Explore_Marketplace-33_Verified_Blueprints-10b981?style=for-the-badge)](https://getutilforge.com/marketplace/)
[![Live FinOps Calculators](https://img.shields.io/badge/FinOps_Calculators-60_Free_Tools-2563eb?style=for-the-badge)](https://getutilforge.com/)

Ready-to-deploy **Model Context Protocol (MCP) servers**, **Cloud FinOps kits**, **n8n / Make AI agent workflows**, and **Next.js / Cloudflare Workers / Supabase SaaS boilerplates** with interactive **Build-vs-Buy Engineering ROI Calculators** and copyable JSON blueprints.

---

## 🔌 Featured Model Context Protocol (MCP) Servers

1. **[Cloud Commitment & RI Optimizer MCP](https://getutilforge.com/marketplace/aws-savings-plan-finops-mcp/)** — Audit idle On-Demand EC2/RDS spend and generate 1-Yr Savings Plan & Spot Terraform diffs in Claude/Cursor.
2. **[AI Margin Guard MCP](https://getutilforge.com/marketplace/ai-saas-margin-guard-mcp/)** — Real-time per-tenant LLM token COGS ledger synced to Stripe Billing usage meters.
3. **[Kubernetes FinOps Autoscaler MCP](https://getutilforge.com/marketplace/k8s-finops-autoscaler-mcp/)** — Inspect over-provisioned pods, Karpenter node consolidation, and NAT Gateway waste via MCP.
4. **[Stripe Revenue, Churn & MRR Analytics MCP Server](https://getutilforge.com/marketplace/stripe-revenue-analytics-mcp/)** — Query live MRR, cohort retention, and failed dunning invoices from Claude Desktop or Cursor.
5. **[PostgreSQL Read-Only Schema & Query Auditor MCP Server](https://getutilforge.com/marketplace/postgres-readonly-audit-mcp/)** — Safe read-only SQL execution, EXPLAIN ANALYZE indexing suggestions, and RLS policy auditing.
6. **[Cloudflare Workers, D1 & R2 Ops Wrangler MCP Server](https://getutilforge.com/marketplace/cloudflare-ops-wrangler-mcp/)** — Inspect Workers logs, D1 SQLite tables, KV namespaces, and R2 buckets via natural language.

---

## 🚀 Cloud FinOps Kits, SaaS Boilerplates & n8n AI Workflows

- **[EdgeEventBus — Cloudflare Queues + Durable Objects Webhook & AI Job Boilerplate](https://getutilforge.com/marketplace/cloudflare-queues-event-bus-kit/)**
- **[EdgeCDN FinOps & R2 Cache Kit — Cut CloudFront & S3 Egress Bills 85%](https://getutilforge.com/marketplace/cloudfront-to-cloudflare-cdn-migrator-kit/)**
- **[OTel + ClickHouse Observability Kit — Replace Datadog Bills at 90% Lower Cost](https://getutilforge.com/marketplace/opentelemetry-clickhouse-observability-kit/)**
- **[ShipStack Pro — Next.js 15 + Stripe + Supabase AI SaaS Starter](https://getutilforge.com/marketplace/shipfast-nextjs-saas/)**
- **[EdgeFlare Kit — Cloudflare Workers + D1 + R2 Zero-Server-Bill SaaS Kit](https://getutilforge.com/marketplace/cloudflare-edge-saas-kit/)**
- **[FastAPI + Next.js LangGraph Multi-Agent SaaS Starter](https://getutilforge.com/marketplace/fastapi-nextjs-ai-agent-starter/)**

👉 **[Browse All 33 Blueprints at getutilforge.com/marketplace/ →](https://getutilforge.com/marketplace/)**
`
  }
];

for (const sat of SATELLITES) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `sat-${sat.name}-`));
  fs.writeFileSync(path.join(dir, 'README.md'), sat.readme, 'utf8');
  try {
    execSync(`git init -b main && git add README.md && git commit -m "Update ${sat.name} with canonical getutilforge.com FinOps calculators & MCP blueprints"`, { cwd: dir, stdio: 'ignore' });
    try {
      execSync(
        `gh repo create zainmasri/${sat.name} --public --description "${sat.description}" --homepage "${sat.homepage}" --source=. --remote=origin --push`,
        { cwd: dir, stdio: 'inherit' }
      );
    } catch (_) {
      execSync(`git remote add origin https://github.com/zainmasri/${sat.name}.git || true`, { cwd: dir, stdio: 'ignore' });
      execSync(`git push -u origin main --force`, { cwd: dir, stdio: 'inherit' });
      execSync(`gh repo edit zainmasri/${sat.name} --description "${sat.description}" --homepage "${sat.homepage}"`, { cwd: dir, stdio: 'inherit' });
    }
    const topicFlags = sat.topics.map((t) => `--add-topic ${t}`).join(' ');
    execSync(`gh repo edit zainmasri/${sat.name} ${topicFlags}`, { cwd: dir, stdio: 'inherit' });
    console.log(`✓ Live Repository Updated: https://github.com/zainmasri/${sat.name}`);
  } catch (err) {
    console.error(`Error with ${sat.name}:`, err.message);
  }
}
