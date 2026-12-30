# OMOS Site

Public site, governed runtime, documentation, and WordPress-bridge source for **OMOS — OneGodian Metaphysical Operating System™**.

**Canonical governed runtime:** `https://omos.onegodian.com`  
**Current source release version:** `1.2.1` (production verification pending; see issue #57)
**Project operating contract:** `docs/OMOS-PROJECT-OPERATING-CONTRACT.md`

## What OMOS is

OMOS is the runtime/orchestration layer of the OneGodian intelligence architecture. It receives complex inputs, applies governed intake and alignment, coordinates supported model providers, preserves uncertainty and dissent, routes consequential outcomes through a Human Gate, and stores auditable Decision Records.

Canonical responsibility boundaries:

- **OneGodian Protocol™** — terminology, identity rules, interoperability, scope, policy constraints.
- **OneGodian Algorithm™** — evaluation and decision logic: **Observe → Distill → Align → Select → Execute → Verify**.
- **OHI™** — multi-model comparison, critique, contradiction detection, supported dissent, governed synthesis.
- **OMOS™** — runtime, orchestration, interfaces, persistence, Decision Records, APIs, connectors, history, auditability.
- **OneGodian LLM Synthesis Engine™ / OLLM™** — model-agnostic synthesis and provider-coordination software integrated with OMOS; it does not own identity, registry, verification, or human authority.
- **ACC™** — operational command/execution console at `https://acc.onegodian.com`.

## Canonical product flow

Customer-facing flow:

**INPUT → LAYER 1 → ALIGN → COUNCIL → SYNTHESIZE → RECORD → HISTORY**

Governed internal flow:

**Ask OMOS → Layer 1 → Alignment → Council Review → Governed Synthesis → Human Gate → Decision Record → Dashboard History**

The principal production milestone is **OMOS-REF-0001**, which requires one real end-to-end governed run with durable persistence, human disposition, restart/redeploy survival, and reopening of the exact same Decision Record.

## Evidence and maturity discipline

Use only evidence-based maturity states:

- Conceptual
- Prototype
- Functional
- Verified
- Production

> If a feature is not operational, documented, and repeatable, it does not exist in the current production version.

Repository implementation is not deployment proof. Merge is not deployment. Model agreement is not factual verification.

## Current public navigation

The canonical seven-part customer-first navigation is:

1. **OMOS**
2. **Workspace**
3. **Council**
4. **OLLM**
5. **Tools**
6. **Developers**
7. **Pricing**

Persistent actions prioritize Runtime/System Status, Sign In, and **ASK OMOS**.

## CGCG — Council of Models

**CGCG is the OMOS Council itself:** **Claude + Gemini + ChatGPT + Grok**. Each of the first four model participants has a dedicated Council content section for its documented contributions, proposals, drafts and engineering concepts. The Council's operational model comparison and cross-review remains governed by OMOS.

- /council — canonical CGCG Council overview
- /council/contributions — Council content index
- /council/claude — foundational drafting and identity-governance content
- /council/gemini — patterns, synthesis and processing concepts
- /council/chatgpt — architecture, documentation and implementation process
- /council/grok — specifications, edge cases and future integration forecasts

Historical /cgcg shortcuts redirect to the canonical Council routes. Attribution and maturity requirements: [CGCG Council Contributions](docs/CGCG-CONTRIBUTIONS.md). Historical model suggestions must not be represented as operational code, independent legal authorship, provider endorsement or verified factual conclusions.

## Main runtime surfaces

```text
/
/omos
/workspace
/council
/ollm
/onegodian-llm
/llm
/architecture
/frequency-standard
/founder-framework
/tools
/developers
/pricing
/ask/
/dashboard
/ohi
/models
/belief-mapper
/artifacts
/docs
/shop
/reference-run
/protocol
/algorithm
/digital-sanctuary
/ohi-output-pipeline
/legal
/contact
```

The runtime manifest is the machine-readable authority for the currently exposed route inventory.

## Runtime/API surfaces

Current runtime includes public and protected interfaces such as:

- `/health`
- `/api/health`
- `/readyz`
- `/build.json`
- `/manifest`
- `/api/manifest`
- `/api/v1/providers`
- `/api/v1/persistence`
- `/api/v1/council/run`
- `/api/v1/council/runs`
- `/api/v1/council/runs/:id`
- `/api/v1/council/runs/:id/human-decision`
- `/process`
- `/dashboard`

Exact availability must be verified against the deployed revision rather than inferred from source code alone.

## Decision Records and persistence

Production Decision Records are designed for durable PostgreSQL persistence through `DATABASE_URL`.

Minimum record expectations include input/canonical input, Layer 1 output, Alignment State, provider/model provenance, Council review, contradictions, missing evidence, supported dissent, governed synthesis, verification state, Human Gate disposition, versions, timestamps, hashes, revision lineage, and ownership.

A memory-only fallback must never be represented as durable production persistence.

## Council and model connectors

The current provider-neutral architecture supports connectors for:

- OpenAI
- Anthropic
- Google Gemini
- xAI
- OLLM/local OneGodian models where available

Council behavior preserves independent outputs, cross-review, agreement, contradiction, missing information/evidence, novel insight, supported dissent, provenance, and uncertainty.

## Connection & Adaptation Layer

OMOS groups external integrations into:

- **Model Connections**
- **Data Connections**
- **Action Connections**
- **Environment Connections**

A **Connector** handles access/transport/authentication/capability exposure. An **Adapter** translates native platform objects/actions into OMOS contracts.

MCP remains an interoperability/tool interface, not the authoritative source of record for connected systems.

## WordPress/client architecture

WordPress sites are presentation/integration clients of the canonical OMOS runtime; they are not duplicate OMOS runtimes.

Current client/sync targets include:

- OneGodian.org
- OneGodian.com
- QuantumOHI.com
- u.OneGodian.com where applicable
- OMOS public WordPress presentation surfaces where intentionally deployed

Protected provider/database credentials stay server-side.

The shared WordPress architecture uses the OneGodian Platform Plugin and OMOS Core Tools/bridge work. Cross-platform services route through `api.OneGodian.org`; consequential external actions remain subject to authorized ACC/execution controls where required.

## UI/UX standard

OMOS uses a premium operational-intelligence design language:

- obsidian/deep navy foundation;
- metallic gold identity accents;
- cyan/cobalt intelligence accents;
- selective purple accents;
- warm-white typography;
- dimensional glass surfaces;
- responsive and accessible behavior;
- explicit system state and user actions.

The public experience should not regress into a generic WordPress layout, decorative sci-fi mockup, or static whitepaper-only site.

## Commerce contract

Commercial access follows:

**Checkout → verified server-side payment → entitlement → authorized run allowance → governed OMOS run → Decision Record → Dashboard History**

A browser success URL never grants paid capability by itself.

## Source documents integrated

Repository materials include or map:

- OHI Runtime technical specification
- OTS-V5 corrected timekeeping standard
- OneGodian Algorithm whitepaper
- OneGodian AI System Prompt
- OneGodian Frequency Standard
- Founder & CEO Perspective / founder operating framework
- OneGodian Intelligence Portability Standard (OIPS)
- OMOS Phase I source artifact index (`docs/source-artifact-index.md`)
- OHI Output Pipeline
- Quantum-OHI API intelligence and ACC authority boundary
- Agent Authority Model
- OMOS WordPress/plugin architecture
- Bridge-Builder Protocol and tool specifications
- OneGodian ecosystem manifests
- specialized OneGodian research/standards records

## Environment

Primary template:

```text
.env.example
```

Key production configuration includes runtime host/version, API keys, PostgreSQL persistence, model-provider configuration, approved origins, ecosystem URLs, and WordPress bridge settings.

Never commit real credentials.

## Local validation

```bash
npm install
npm run check
npm run smoke
npm run smoke:pages
npm run smoke:security
npm run test:lifecycle
npm run test:decision-record
npm run test:model-gateway
npm run test:connections
```

Production verification uses separate live/preflight commands and evidence gates.

## Engineering lifecycle

Repository work follows:

**Issue → Classify → Assign → Implement → Pull Request → Independent Review → Tests/CI → OMOS Review → Human Approval → Merge → Deploy → Deployment Proof → Engineering Record**

See `AGENTS.md` and `docs/OMOS-PROJECT-OPERATING-CONTRACT.md`.

## Priority implementation order

1. Complete OMOS-REF-0001 production proof.
2. Harden security, authorization, persistence, and auditability.
3. Complete end-to-end customer functionality.
4. Harden provider-neutral model connectors and OLLM integration.
5. Integrate ACC orchestration and Engineering Council evidence.
6. Improve decision quality and verification.
7. Continue UI/UX and cross-platform synchronization.
8. Complete commerce entitlements only where runtime authorization/persistence contracts are enforceable.
9. Keep documentation synchronized with code and live evidence.
10. Avoid new conceptual expansion when completing an existing operational layer provides more value.

## Quantum-OHI relationship

Quantum-OHI™ is a connected intelligence/decision-support layer. OMOS remains the governed runtime/orchestration environment for OHI workflows, Human Gate decisions, and Decision Records. ACC remains the separately authorized execution control plane.

Canonical action boundary:

```text
Platform telemetry → Quantum-OHI analysis → recommendation → ACC approval/workflow → authoritative service → audit/verification
```

## OneGodian LLM Synthesis Engine™ integration

This repository follows the shared model-agnostic synthesis, OIPS portability, authority, provenance, and human-approval contract documented in [`docs/LLM-SYNTHESIS-ENGINE-INTEGRATION.md`](docs/LLM-SYNTHESIS-ENGINE-INTEGRATION.md). The canonical Synthesis Engine code authority remains `ohi-stack/onegodian-llm`; this repository implements only its own integration boundary.

## Release candidate 1.2.1 — OMOS-REF-0001 recovery

Canonical host remains `https://omos.onegodian.com`. This candidate keeps the existing Express runtime, Council, authenticated Decision Record, Human Gate, and ACC authority boundary. It does not certify the current production deployment.

- Package version is authoritative across health, manifest, Decision Records, and build metadata. The direct Hostinger `server.js` entry exposes `/build.json`, including runtime start UTC and source Git SHA. If hosting strips Git metadata, set `OMOS_BUILD_SHA` to the **exact approved commit** and `OMOS_VERSION=1.2.1` via the existing environment controls. A stale environment version is visible as a configuration mismatch, not a new runtime version.
- `/health` remains liveness; `/readyz` and `/api/v1/persistence` return 503 rather than falsely claiming durable storage when PostgreSQL is unavailable, not initialized, or not configured. A public readiness request cannot run schema migrations.
- PostgreSQL startup initialization and existing additive migrations run on one checked-out client, serialized across processes. Record and append-only revision writes share one transaction. Stale revisions cannot overwrite a Human Gate decision. Remote PostgreSQL TLS verifies host certificates. Configure `OMOS_DB_SSL=true`; provide trusted `OMOS_DB_SSL_CA` only if required by the actual database. Unencrypted local loopback is limited to controlled local/CI use.
- Provider keys remain server-side; configured providers are explicitly unverified until successful evidence-backed calls. No payment, identity provider, new external MCP or ACC action is activated.

Before deploying: founder must approve the reviewed exact revision and migration/startup window; verify existing PostgreSQL backup and credentials without exposing them, check the configured runtime role can run the existing two additive migrations, confirm certificate validation and sample read/write in staging, and run `npm run preflight:production`. Stop on failures. Do not repurpose QR-V, ACC or World4 databases.

After authorized deployment: compare `/build.json` to the exact revision and package version; require `/readyz` HTTP 200 with initialized durable persistence; run `npm run smoke:live`. With a founder-approved synthetic authenticated OMOS-REF-0001 transaction, capture a Decision Record through Human Gate, confirm ownership isolation and audit chain, restart the exact revision only after separate approval, reopen the same hash and ID from history, then record proof. Do not auto-approve an actual consequential outcome. Live provider probes, WordPress bridge, ACC and external connector certification remain separate gates.

Dependency security follow-up (stacked candidate): the 12.19.0 Firebase lock had four high-severity packages in the dormant Firebase/Firestore gRPC chain (GHSA-m9gg-hp2v-232j and GHSA-f596-whhp-79r4). The exact official Firebase 13.5.1 dependency upgrade resolves @grpc/grpc-js 1.14.7 and a clean 215-package lock with zero findings in `npm audit --omit=dev` on December 30, 2026. See [official SDK release notes](https://firebase.google.com/support/release-notes/js) and [Firestore quickstart](https://firebase.google.com/docs/firestore/quickstart). The source module's existing modular imports work in a local no-network test; no real Firestore authentication, reads, writes or changes were executed. The dormant module remains unmounted by Express and is preserved for future integration, not activated as a competing persistence backend. No provider authentication/credentials, records or live settings change.

The actual @firebase/app and @firebase/firestore 13.5.1 packages require Node.js 24.12+, while related OpenTelemetry packages require 22.15+. Upgrade the OMOS Hostinger runtime from Node20 to **Node 24.x, at least 24.12.0**, only with founder approval and as part of the approved candidate deployment. Package engines, CI and production preflight reflect the new minimum. On rollback restore the previous verified revision and compatible Node version; retain existing PostgreSQL data. A clean local dependency audit does not certify the deployed build or live Firebase integration. The founder must explicitly approve the Node runtime change plus the #97 migration/startup and release gates before deploying.

Rollback: restore the previous verified application revision and previous non-secret environment settings via Hostinger deployment history, retaining existing records and append-only audit data. Never delete, truncate, or reset the database. Rollback is not production certification.
