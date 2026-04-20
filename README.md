# future-mind — Image API

REST API for uploading, resizing, and serving images. Built with NestJS + SQLite + filesystem storage.

## Stack

- **Runtime:** Node.js 24 (LTS)
- **Framework:** NestJS 10
- **Validation:** Zod + `nestjs-zod`
- **Database:** SQLite via Knex (better-sqlite3 driver, WAL mode)
- **Image processing:** `sharp` (scale w/ `fit: inside`, format-preserving optimization)
- **Storage:** local filesystem (`./storage/images`), served via `express.static` middleware
- **Auth:** bearer token in `Authorization` header, constant-time compare
- **Tests:** Vitest (unit) + supertest (e2e)
- **Docs:** Swagger / OpenAPI 3 at `/docs`
- **Container:** Docker + Docker Compose (single `api` service, SQLite embedded)

## Endpoints

| Method | Path                         | Auth    | Purpose                                   |
| ------ | ---------------------------- | ------- | ----------------------------------------- |
| POST   | `/images`                    | Bearer  | Upload (multipart), optional resize       |
| GET    | `/images?title=&page=&limit=`| Bearer  | List w/ case-insensitive title filter     |
| GET    | `/images/:id`                | Bearer  | Fetch one                                 |
| GET    | `/static/images/:filename`   | public  | Serve stored image file                   |
| GET    | `/docs`                      | public  | Swagger UI                                |

### Upload body (multipart/form-data)

| Field   | Required | Notes                              |
| ------- | -------- | ---------------------------------- |
| file    | yes      | jpg/png/webp, max `MAX_UPLOAD_MB`  |
| title   | yes      | 1–255 chars                        |
| width   | no       | int 1–10000 (paired w/ height)     |
| height  | no       | int 1–10000 (paired w/ width)      |

If `width`/`height` are omitted, the original image is optimized and stored without resizing. If both are provided, the image is scaled to fit inside the box while preserving aspect ratio.

### Response shape

```json
{
  "id": "uuid-v7",
  "url": "http://localhost:3000/static/images/<file>",
  "title": "...",
  "width": 200,
  "height": 150
}
```

List endpoint wraps with `{ data, page, limit, total }`.

## Configuration

Copy `.env.example` to `.env` and adjust:

```
APP_PORT=3000
APP_BASE_URL=http://localhost:3000
API_TOKEN=change-me-long-random-string
DB_FILE=./data/app.sqlite
STORAGE_DIR=./storage/images
MAX_UPLOAD_MB=10
NODE_ENV=development
```

Environment is validated with Zod on boot — the app fails fast with a detailed error if anything is missing or malformed.

## Run with Docker Compose (recommended)

```bash
cp .env.example .env            # set API_TOKEN to something real
docker compose up --build
```

- API on `http://localhost:3000`
- Swagger on `http://localhost:3000/docs`
- `./data` (SQLite db) and `./storage` (uploaded images) are bind-mounted and persist across restarts
- Migrations run automatically on boot

## Run locally (no Docker)

Requires Node.js 24+ and a C++ toolchain (for `better-sqlite3` / `sharp` native builds).

```bash
cp .env.example .env
npm install
npm run start:dev            # watch mode
# or
npm run build && npm start
```

Migrations run automatically on application startup.

### Manual migration (dev)

```bash
npm run migrate
```

## API examples

```bash
TOKEN=$(grep '^API_TOKEN=' .env | cut -d= -f2)

# Upload with resize
curl -X POST http://localhost:3000/images \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Sunset" \
  -F "width=800" \
  -F "height=600" \
  -F "file=@./path/to/photo.jpg"

# Upload without resize (optimize only)
curl -X POST http://localhost:3000/images \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Cat" \
  -F "file=@./cat.png"

# List with filter
curl "http://localhost:3000/images?title=sun&page=1&limit=20" \
  -H "Authorization: Bearer $TOKEN"

# Get one
curl "http://localhost:3000/images/<id>" \
  -H "Authorization: Bearer $TOKEN"
```

## Tests

```bash
npm test                    # unit tests
npm run test:e2e            # e2e (boots full Nest app w/ tmp sqlite + tmp storage dir)
npm run test:all            # both
```

E2E suite covers: auth rejection, upload happy path, bad mime, oversize (413), missing title (400), non-uuid id, pagination + case-insensitive title filter, 404 on unknown id, static image serving.

## Project layout

```
src/
  main.ts
  app.module.ts
  config/               env schema (Zod) + config module
  common/
    auth/               bearer guard (applied globally via APP_GUARD)
    logging/            global logger
    zod/                Zod exception filter
  database/
    knex.provider.ts    Knex instance factory (WAL mode, FK on)
    database.module.ts  runs migrations on boot
    migrations/
  images/
    images.controller.ts
    images.service.ts
    images.repository.ts
    image-processor.ts  sharp pipeline
    storage.service.ts  atomic filesystem write (tmp + rename)
    dto/                Zod schemas (upload, list, response)
test/
  unit/                 vitest unit tests
  e2e/                  vitest e2e (supertest + tmp sqlite)
```

## Architecture notes

- **Validation**: `nestjs-zod` bridges Zod schemas to both DTO pipes and Swagger docs. Body/query validation + env validation all use the same Zod definitions.
- **Auth**: `BearerAuthGuard` is bound globally via `APP_GUARD`. Public routes opt out with `@Public()`. Tokens are compared with `crypto.timingSafeEqual` after a length check.
- **Upload pipeline**: multer (in-memory) → Zod-validated body → `sharp().metadata()` magic-byte check (never trust the multipart mime) → format-preserving `sharp` pipeline (`fit: inside`, quality tuning per format) → atomic filesystem write (tmp file + rename) → DB insert. If DB insert fails, both written files are cleaned up.
- **Storage**: two files per upload — `{uuid}-orig.{ext}` (original bytes) and `{uuid}.{ext}` (optimized/resized). The served URL always points at the second one. Filename is always derived from UUID v7; user-provided names never touch the filesystem.
- **Database**: SQLite with `journal_mode=WAL` and `foreign_keys=ON` set on every connection. Title index uses `COLLATE NOCASE`. Migrations run programmatically on module init.
- **Static serving**: `/static/images/*` served by `express.static` middleware mounted in `AppModule#configure`, with the storage dir as root. No code path builds URLs from user input; `APP_BASE_URL + /static/images/ + filename` only.
- **Errors**: Zod errors are caught by a dedicated `ZodExceptionFilter` and returned as `400` with structured `issues[]`. Nest built-in `BadRequestException`, `NotFoundException`, `UnauthorizedException`, and multer `413` flow through normally.

## Trade-offs / scope

- Single-process SQLite — fine for the scope of this task, not for horizontal scaling.
- Images kept in memory during upload (multer memory storage) — keeps `sharp` pipeline simple; bounded by `MAX_UPLOAD_MB` and the express/multer limit.
- No background job queue; processing is synchronous within the request.
- Static file serving is unauthenticated (URLs are opaque UUIDs). Move behind the bearer guard if stricter access control is needed.
