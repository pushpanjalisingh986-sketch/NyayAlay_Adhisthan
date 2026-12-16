# NyayAlay / Adhisthan

**An information-first legal assistance platform for India**

NyayAlay is a modular backend and AI-assisted retrieval prototype designed to help people explore general legal information, understand common procedures, and discover relevant knowledge-base material in plain language.

> **Scope and safety:** NyayAlay is an educational software project. It does not provide legal advice, determine legal outcomes, represent a lawyer, or replace a qualified legal professional. Users should verify legal provisions and consult a qualified lawyer for advice about their circumstances.

## What the project currently contains

- **NestJS API:** modular backend for authentication, chat orchestration, knowledge-base operations, and related domain modules.
- **FastAPI AI service:** separate service for chat generation, intent/risk handling, and an internal embedding endpoint.
- **PostgreSQL 16 + pgvector:** relational persistence and a vector column for knowledge-base chunks.
- **Retrieval prototype:** lexical matching combined with vector-distance retrieval when vectors are available.
- **Authentication foundations:** JWT access/refresh tokens, password hashing, and role-aware route guards.
- **Container setup:** Docker Compose configuration for PostgreSQL, the NestJS API, and the FastAPI service.

This repository is an evolving prototype. The modules and schema include foundations for additional legal-service workflows; their presence in the schema does not imply that every workflow is fully implemented or production-ready.

## Architecture

```text
Client
  |
  v
NestJS API (default: :3000)
  |-- Authentication and authorization
  |-- Chat orchestration
  |-- Knowledge-base API
  |
  +------ internal service key ------> FastAPI AI service (:8000)
  |                                      |-- intent / risk handling
  |                                      |-- mock or OpenAI chat provider
  |                                      |-- internal embedding endpoint
  |
  +----------------------------------> PostgreSQL 16 + pgvector
```

The NestJS API is the public application boundary. The AI service is intended for backend-to-backend calls and checks an internal service key on its internal routes.

## Technology stack

| Layer | Technology |
|---|---|
| API | NestJS, TypeScript |
| AI service | Python, FastAPI, Pydantic |
| Database | PostgreSQL 16 |
| Vector storage | pgvector |
| ORM | Prisma |
| Authentication | JWT, bcrypt |
| LLM integration | OpenAI SDK (optional), mock provider |
| Local orchestration | Docker Compose |
| Tests | Jest / pytest |

## Retrieval design and current limitations

The knowledge-base service combines lexical matching with vector-distance retrieval and merges candidate results. This is a prototype retrieval pipeline, not a benchmarked legal search engine.

**Important embedding limitation:** the current internal embedding endpoint creates deterministic hash-based vectors for development. These are not embeddings from a trained language model and do not encode semantic similarity. Therefore, the vector path must not be described as production semantic search. Meaningful semantic retrieval requires integrating a real embedding model, ensuring its output dimension matches the database vector column, regenerating existing vectors, and evaluating retrieval quality against a curated query set.

The current retrieval implementation also uses simple text chunking and a small context limit in chat orchestration. Chunk overlap, token-aware chunking, score calibration, retrieval evaluation, and broader context selection remain improvement areas.

## Security notes

- Knowledge-base article creation and embedding backfill are restricted to authenticated users with the `ADMIN` role.
- Public knowledge-base read/search endpoints remain intentionally unauthenticated.
- Credentialed CORS uses an explicit `CORS_ORIGINS` allowlist rather than reflecting arbitrary request origins.
- The AI service should only be reachable by trusted application components in a deployed environment.
- Replace all `.env` placeholders with unique secrets before running. Never commit `.env`, API keys, database credentials, or production secrets.

This is not a security certification. Before any real-world deployment, complete a security review covering secret validation, refresh-token rotation/reuse detection, rate limits, authorization across every domain endpoint, audit logging, dependency updates, and data retention.

## Prerequisites

- Docker Desktop with Docker Compose v2
- Git
- An internet connection for the initial image and dependency downloads

For local development without Docker, install a compatible Node.js runtime, Python runtime, and PostgreSQL with the pgvector extension.

## Run with Docker Compose

1. Clone the repository:

   ```bash
   git clone https://github.com/pushpanjalisingh986-sketch/NyayAlay_Adhisthan.git
   cd NyayAlay_Adhisthan
   ```

2. Create the local environment file:

   **PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS / Linux**
   ```bash
   cp .env.example .env
   ```

3. Edit `.env`. Set a strong PostgreSQL password, independent random JWT secrets, and a unique internal service key. Keep `LLM_PROVIDER=mock` for a local mock-backed run. To use the OpenAI provider, set `LLM_PROVIDER=openai` and provide `OPENAI_API_KEY`.

4. Build and start the services:

   ```bash
   docker compose up --build
   ```

5. In a second terminal, inspect service status:

   ```bash
   docker compose ps
   ```

6. Check the health endpoints:

   **PowerShell**
   ```powershell
   Invoke-RestMethod http://localhost:3000/api/v1/health
   Invoke-RestMethod http://localhost:8000/health
   ```

   **macOS / Linux**
   ```bash
   curl http://localhost:3000/api/v1/health
   curl http://localhost:8000/health
   ```

If a service fails to start, inspect its logs:

```bash
docker compose logs --tail=150 backend ai-service postgres
```

Stop the stack with:

```bash
docker compose down
```

To remove the local database volume as well (this permanently deletes local database data):

```bash
docker compose down -v
```

## API surface

The NestJS API uses the `/api/v1` prefix by default.

| Area | Route | Access |
|---|---|---|
| Health | `GET /api/v1/health` | Public |
| Knowledge base | `GET /api/v1/kb/search` | Public |
| Knowledge base | `GET /api/v1/kb/articles/:id` | Public |
| Knowledge base | `POST /api/v1/kb/articles` | ADMIN |
| Knowledge base | `POST /api/v1/kb/backfill-embeddings` | ADMIN |

Authentication and chat routes are defined by their respective controllers. Check the DTOs and controller source for the exact request contract before integrating a client.

The FastAPI service exposes `GET /health` for health checking. Its `/internal/v1/*` endpoints are intended for authenticated internal calls, not direct public-client use.

## Development checks

Run backend checks from the `backend` directory:

```bash
npm ci
npx prisma generate
npm run build
npm test -- --runInBand
```

Run AI-service checks from the `ai-service` directory:

```bash
python -m pip install -r requirements.txt
pytest
```

The commands above describe the available checks; passing results must be confirmed in the target environment. Database migration/bootstrap behavior should also be verified against the migration files before treating a fresh deployment as reproducible.

## Project status

NyayAlay currently demonstrates a service-separated backend, an AI-service integration, a PostgreSQL/pgvector-backed knowledge-base design, and an initial hybrid retrieval approach. It should be presented as a working prototype under active development—not as a production-ready legal platform.

## Responsible use

- Verify statutes, amendments, effective dates, and jurisdiction-specific procedures against authoritative sources.
- Do not enter sensitive personal, case, identity, or financial information into an experimental deployment.
- Do not rely on generated output to make legal decisions.
- In emergencies, contact local emergency services or an appropriate support organization.

## Author

**Pushpanjali Singh**  
MCA — AI & Applied Machine Learning  
GitHub: [pushpanjalisingh986-sketch](https://github.com/pushpanjalisingh986-sketch)

---

*Built as an applied AI / backend engineering project exploring retrieval-augmented generation, service boundaries, API security, and responsible access to legal information.*
