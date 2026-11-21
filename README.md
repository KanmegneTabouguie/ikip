# Industrial Knowledge Intelligence Platform (IKIP)

> A multi-tenant document intelligence and Retrieval-Augmented Generation (RAG)
> platform for industrial knowledge.

IKIP turns equipment manuals, specifications, maintenance procedures, troubleshooting
guides, and parts catalogs into secure, searchable, and citable knowledge. It combines a
versioned ingestion pipeline with hybrid retrieval, grounded answer generation, source
citations, tenant isolation, evaluation, and observability.

## Contents

- [What IKIP provides](#what-ikip-provides)
- [System design](#system-design)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Running the platform](#running-the-platform)
- [Quality checks](#quality-checks)
- [Repository structure](#repository-structure)
- [Documentation](#documentation)
- [Contributing](#contributing)

## What IKIP provides

- Document ingestion, versioning, validation, and quality reporting
- Multi-format extraction, OCR routing, cleaning, metadata enrichment, and chunking
- Hybrid lexical and vector retrieval with reranking
- Grounded RAG answers with citations, abstention, and prompt-injection defenses
- Equipment-aware document discovery and conversation memory
- Multi-tenant API and web application with authentication and isolation controls
- Evaluation suites for retrieval, faithfulness, safety, numeric accuracy, and multi-turn use
- Cost controls, rate limiting, telemetry, and production-readiness guidance

## System design

The platform separates asynchronous document processing from request-time retrieval and
generation. Dagster orchestrates ingestion and curation; the FastAPI service exposes the
application and retrieval APIs; LangGraph coordinates the RAG workflow; PostgreSQL with
pgvector stores application and vector data; and object storage retains source artifacts.

### System context

The system context shows the main users, platform boundaries, application services, data
stores, and external AI and observability services.

[![IKIP system context diagram](docs/architecture/img/01_system_context.png)](https://github.com/AndreLiar/ikip/blob/main/docs/architecture/img/01_system_context.png)

### Ingestion pipeline

Documents move from source connectors through validation, extraction/OCR, normalization,
chunking, embedding, indexing, and publication. Quality gates keep invalid or low-quality
content out of the serving index.

[![IKIP ingestion pipeline diagram](docs/architecture/img/02_ingestion_pipeline.png)](https://github.com/AndreLiar/ikip/blob/main/docs/architecture/img/02_ingestion_pipeline.png)

### RAG request workflow

At request time, IKIP authenticates and scopes the user, rewrites the query when needed,
runs hybrid retrieval and reranking, builds a bounded context, generates a grounded answer,
and returns citations or abstains when the available evidence is insufficient.

[![IKIP RAG workflow diagram](docs/architecture/img/03_rag_workflow.png)](https://github.com/AndreLiar/ikip/blob/main/docs/architecture/img/03_rag_workflow.png)

The diagrams are maintained as code in
[`docs/architecture/diagrams/`](./docs/architecture/diagrams/README.md). Additional Azure
deployment and local-development diagrams are available in
[`docs/architecture/img/`](./docs/architecture/img/).

## Technology stack

| Area                 | Technologies                                            |
| -------------------- | ------------------------------------------------------- |
| Web                  | Next.js 15, React 19, TypeScript                        |
| API                  | FastAPI, Uvicorn, Python 3.12+                          |
| Data orchestration   | Dagster                                                 |
| RAG orchestration    | LangGraph / LangChain components behind IKIP interfaces |
| Database and vectors | PostgreSQL, pgvector, Neon                              |
| Object storage       | Cloudflare R2 (S3-compatible)                           |
| Cache and queues     | Redis                                                   |
| AI                   | Azure OpenAI / Microsoft Foundry                        |
| Observability        | OpenTelemetry, Langfuse, Grafana Cloud                  |
| Infrastructure       | Terraform, Docker                                       |
| Tooling              | uv, pnpm, pytest, Ruff, ESLint, Prettier, Vitest        |

## Getting started

### Prerequisites

- Python 3.12 or newer
- [uv](https://docs.astral.sh/uv/)
- Node.js 22 or newer
- [pnpm](https://pnpm.io/) 9.x
- Docker, if you want to run local infrastructure or the Dagster image

### Install dependencies

```bash
git clone https://github.com/AndreLiar/ikip.git
cd ikip

cp .env.example .env
uv sync
pnpm install
```

Fill in the required values in `.env`. IKIP is managed-services-first for development and
supports Neon, Cloudflare R2, Redis, Azure OpenAI, and Langfuse. The configuration file
documents every variable and its local alternative.

Verify connectivity to the configured services:

```bash
uv run --group doctor python -m ikip_common.doctor
```

## Running the platform

### API

```bash
uv run uvicorn ikip_api.main:app --reload --host 0.0.0.0 --port 8000
```

The API is available at `http://localhost:8000`; interactive OpenAPI documentation is at
`http://localhost:8000/docs`.

### Web application

```bash
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @ikip/web dev
```

The web application is available at `http://localhost:3000`.

### Ingestion pipeline

Run Dagster directly with its optional dependency group:

```bash
uv sync --group dagster
uv run --group dagster dagster dev -m ikip_ingestion.definitions
```

Or build and run the provided image:

```bash
docker build -f services/ingestion/Dockerfile.dagster -t ikip-dagster .
docker run --rm -p 3000:3000 --env-file .env ikip-dagster
```

## Quality checks

```bash
# Python tests
uv run pytest

# Python linting and formatting checks
uv run ruff check .
uv run ruff format --check .

# Web tests and type checking
pnpm --filter @ikip/web test
pnpm --filter @ikip/web typecheck

# Repository-wide TypeScript lint and formatting checks
pnpm lint
pnpm format:check
```

Some integrations use optional Python dependency groups such as `dagster`, `extraction`,
`embeddings`, `ragas`, `telemetry`, `pii`, and `keyvault`. See
[`pyproject.toml`](./pyproject.toml) for details.

## Repository structure

```text
ikip/
├── apps/
│   ├── api/                    # FastAPI application and HTTP endpoints
│   └── web/                    # Next.js technician interface
├── services/
│   ├── ingestion/              # Connectors and Dagster orchestration
│   ├── document-processing/    # Extraction, OCR, cleaning, and chunking
│   ├── indexing/               # Indexing service boundary
│   ├── retrieval/              # Retrieval service boundary
│   └── evaluation/             # Evaluation service boundary
├── packages/
│   ├── common/                 # Shared domain, storage, DB, RAG, and evaluation code
│   └── ai-clients/             # Pluggable AI client boundary
├── infrastructure/
│   ├── docker/                 # Local supporting services
│   └── terraform/              # Azure and managed-service infrastructure
├── datasets/evaluation/        # Gold and safety evaluation datasets
├── eval-results/               # Generated evaluation reports and comparisons
├── tests/                      # Cross-service test suites
└── docs/                       # Product, architecture, ADRs, runbooks, and learning notes
```

The monorepo approach is documented in
[ADR 0006](./docs/adr/0006-monorepo.md). Applications and services can be built and deployed
independently while sharing stable contracts through `packages/`.

## Documentation

| Document                                                 | Description                                              |
| -------------------------------------------------------- | -------------------------------------------------------- |
| [Project brief](./docs/brief.md)                         | Problem, users, goals, MVP scope, constraints, and risks |
| [Product requirements](./docs/prd.md)                    | Requirements, epics, and stories                         |
| [Architecture](./docs/architecture.md)                   | Complete high-level system design                        |
| [Architecture index](./docs/architecture/index.md)       | Navigable architecture sections and diagrams             |
| [Low-level design](./docs/architecture/lld/index.md)     | Schema, interfaces, API contracts, and sequences         |
| [Architecture decisions](./docs/adr/README.md)           | Decision records and technical rationale                 |
| [Production readiness](./docs/PRODUCTION-READINESS.md)   | Deployment readiness and operational work                |
| [Runbooks](./docs/runbooks/)                             | Development and operations procedures                    |
| [Data sources](./docs/data-sources.md)                   | Candidate corpora, evaluation data, and licensing gates  |
| [RAG design challenges](./docs/rag-design-challenges.md) | Retrieval challenges traced to requirements              |

The project uses the BMAD planning method: brief → PRD → architecture → sharded epics and
stories → implementation. These artifacts remain the source of intent and acceptance
criteria while the code evolves.

## Scope

The initial product covers document ingestion and quality control, a versioned equipment
knowledge repository, hybrid retrieval, grounded answers with citations and abstention,
multi-tenant access, evaluation, security controls, observability, and an Azure deployment
path.

Autonomous equipment control, certified repair approval, sensor-stream predictive
maintenance, and large-scale interpretation of engineering drawings are outside the initial
scope.

## Contributing

1. Create a branch using `feat/…`, `fix/…`, `docs/…`, or `chore/…`.
2. Make a focused change and add or update tests and documentation.
3. Run the relevant checks from [Quality checks](#quality-checks).
4. Use Conventional Commit messages such as `feat(api): add document endpoint`.
5. Open a pull request; changes are squash-merged after CI passes.

Never commit secrets. Keep local credentials in the gitignored `.env` file, and update
`.env.example` with placeholders when adding configuration. Record significant technical
decisions in an [ADR](./docs/adr/README.md).

## License

See [`LICENSE`](./LICENSE).
