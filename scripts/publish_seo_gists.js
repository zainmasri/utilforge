#!/usr/bin/env node
/**
 * Publishes high-intent developer reference Gists on gist.github.com (DR96)
 * with direct canonical links to https://getutilforge.com interactive calculators.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import os from 'node:os';

const GISTS = [
  {
    filename: 'ai-agent-loop-token-accumulation-and-prompt-caching-2026.md',
    description: '2026 AI Agent Multi-Step Token Accumulation, Prompt Caching & SaaS Gross Margin Cheat Sheet (Claude 3.7 vs GPT-4.1 vs Gemini 2.5 vs DeepSeek)',
    content: `# 2026 AI Agent Loop Cost, Prompt Caching & AI SaaS Margin Cheat Sheet

Interactive browser-side calculators (zero signup, exports JSON):
- **AI Agent Multi-Step Workflow Cost & ROI Calculator:** https://getutilforge.com/ai-agent-workflow-cost-roi-calculator/
- **AI SaaS Gross Margin & Unit Economics Calculator (LLM COGS vs. Free-Tier Drag):** https://getutilforge.com/ai-saas-gross-margin-unit-economics-calculator/
- **LLM Prompt Caching Savings Calculator:** https://getutilforge.com/llm-prompt-caching-cost-calculator/
- **427 X-vs-Y LLM & Cloud Cost Simulators:** https://getutilforge.com/compare/

## Why 14-Step Coding Agents Cost 10× More Than Single-Turn Chat

In a multi-turn tool-calling loop, input tokens grow quadratically because the system prompt, MCP tool schemas, and prior tool outputs are re-sent every step:

| Model Runtime | Uncached Input / 1M | Cached Read / 1M | Output / 1M | Best Role in Hybrid Agent Stack |
| :--- | :--- | :--- | :--- | :--- |
| **Gemini 2.5 Flash** | $0.15 | $0.0375 | $0.60 | Sub-agent grep, log parsing, high-volume triage |
| **DeepSeek V3 (API)** | $0.27 | $0.07 | $1.10 | Cost-efficient open-weights extraction & classification |
| **OpenAI GPT-4.1** | $2.00 | $0.50 | $8.00 | 1M-context code synthesis & strict JSON schemas |
| **Claude 3.7 Sonnet** | $3.00 | $0.30 | $15.00 | Frontier architectural planning & multi-file edits |

### Fast FinOps Levers
1. **Enable Prefix Caching:** Cuts repeated system prompt + MCP tool schema reads by **75%–90%**.
2. **Route Sub-Agent Loops to Small Models:** Keep frontier models for planning/diffs and delegate search/summarization to Flash/DeepSeek to cut workflow cost **50%–65%**.
3. **Cap Free-Tier LLM Drag:** Route free accounts to \`<$0.20/1M\` models so free users never erode paid gross margins below 65%.
`,
  },
  {
    filename: 'aws-finops-hidden-costs-nat-gateway-ri-kafka-datadog-2026.md',
    description: '2026 AWS FinOps Hidden Cost Cheat Sheet: NAT Gateway, Cross-AZ Transfer, Reserved Instances vs Savings Plans, Kafka vs SQS & Datadog vs ClickHouse',
    content: `# 2026 AWS FinOps Hidden Cost & Cloud Optimization Cheat Sheet

Interactive 100% client-side calculators (no login, shareable permalinks):
- **AWS VPC NAT Gateway, PrivateLink & Cross-AZ Data Transfer Calculator:** https://getutilforge.com/aws-vpc-nat-gateway-egress-cost-calculator/
- **AWS / GCP / Azure Reserved Instance vs. Savings Plan & Spot Break-Even Calculator:** https://getutilforge.com/cloud-reserved-instance-savings-plan-calculator/
- **Kafka (AWS MSK / Confluent) vs. AWS SQS vs. Cloudflare Queues Calculator:** https://getutilforge.com/kafka-sqs-event-streaming-cost-calculator/
- **Observability & Log Ingestion Calculator (Datadog vs. New Relic vs. Grafana vs. ClickHouse):** https://getutilforge.com/observability-log-cost-calculator/
- **Kubernetes Cluster Cost Calculator (EKS vs. GKE vs. AKS vs. DigitalOcean vs. Hetzner):** https://getutilforge.com/kubernetes-cluster-cost-calculator/
- **CDN & Video Egress Calculator (Cloudflare R2 vs. CloudFront vs. Bunny vs. Fastly):** https://getutilforge.com/cdn-video-streaming-bandwidth-cost-calculator/

## 5 Silent Cloud Bill Multipliers to Audit Quarterly

| Line Item | Hidden Trap | Typical Fix & Savings |
| :--- | :--- | :--- |
| **AWS NAT Gateway** | $0.045/GB processing charged even on same-region S3 & DynamoDB calls | Add free **VPC Gateway Endpoints** (-45% NAT data immediately) |
| **Cross-AZ Data Transfer** | $0.02/GB round-trip between Availability Zones for Kafka/microservices/RDS | Enable topology-aware routing & local read replicas |
| **On-Demand Compute** | Paying 100% list rate for predictable 24/7 baseline containers/VMs | Cover 70% steady state with **1-Yr No-Upfront Savings Plans** (-35% with $0 upfront) + Spot burst |
| **Provisioned Kafka (MSK/Confluent)** | 24/7 broker hours + 3× Multi-AZ replication for moderate event queues | Move non-replay queues to **SQS** or **Cloudflare Queues** ($0 egress, -60% to -90%) |
| **Datadog Log Indexing & Custom Metrics** | High-cardinality tags & noisy debug/healthcheck logs | Filter at OpenTelemetry Collector + store in **ClickHouse/Grafana** (-70% to -90%) |
`,
  },
];

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uf-gists-'));
for (const g of GISTS) {
  const filePath = path.join(tmpDir, g.filename);
  fs.writeFileSync(filePath, g.content, 'utf8');
  try {
    const out = execSync(`gh gist create "${filePath}" --public --desc "${g.description}"`, {
      encoding: 'utf8',
    }).trim();
    console.log(`✓ Published Public Gist: ${out}`);
  } catch (err) {
    console.error(`Failed gist ${g.filename}:`, err.message);
  }
}
