# deutsch-caderno

Personal German study site built from the study notebook `content/source/Deutsch_Caderno.pdf` (lessons 1 to 12),
plus lessons 13 to 22 written outside the notebook.
Every lesson has a reading text with notes, vocabulary, grammar, verb conjugation tables and exercises that are
corrected on the spot. The Treino mode draws Duolingo-style tasks from the lessons.
Attempts are saved so you can redo a lesson and compare it with earlier tries.

## Architecture

```
Browser ── React + Vite (frontend/) ── /api/* ──► Quarkus (backend/, Java 21) ──► DynamoDB
                     │
                     └── content/*.json bundled at build time
```

| Folder | Role |
|---|---|
| `content/` | Lesson JSON extracted from the PDF, `tags.json`, `ids.lock.json`, the PDF and its page texts |
| `content/schema/content.ts` | Content schema, shared by the frontend and the content check |
| `frontend/` | React + TypeScript. Grading, number generator and sampling run here |
| `backend/` | Quarkus REST API. It only stores and aggregates: attempts, tag stats, mistakes |
| `tools/content-extract/` | PDFBox page text extractor (`./extract.sh`) |
| `tools/content-check/` | Validates the JSON against the schema and the PDF text |
| `tools/dynamodb-local.sh` | Downloads and runs DynamoDB Local (a Java jar, no Docker) |

### Frontend

- Como estudar (`/como-estudar`): a step by step presentation of the natural method and of each study mode. It opens
  by itself on the first visit of someone with no attempts (remembered per account in the browser) and stays in the
  menu and on the home page.
- Lessons are discovered from `content/lesson-*.json`, so a new lesson file shows up in the sidebar after a build.
- Progression (`src/lib/progression.ts`): lesson 1 is open; a lesson is completed when its best attempt in the
  Übungen reaches 80 % (a lower attempt later does not undo it), and that opens the next lesson. Locked lessons show
  a padlock and do not open. The Treino only offers completed lessons (also in its `?foco=` and `?tema=` modes);
  Flashcards offer the unlocked lessons (completed plus the current one), glossary words join the deck of the
  first lesson that uses them, and the "novo" words outside the lessons are always available. The rule runs in the
  browser from `GET /api/progress/scopes`; the API does not enforce it. If that call fails nothing is locked.
  The admin can release lessons for any user (all, including future ones, or some) from Configurações
  (`GET /api/me/unlocks`): a released lesson opens whatever the progression says, and joins the Flashcards and the
  Treino. The other lessons keep the normal order.
- Lesetext: highlighted words open their note on hover or tap; the translation stays behind a button.
- Konjugation: one table per verb (persons × tenses), irregular parts in red, Partizip II and Perfekt auxiliary. The
  tab only shows when the lesson has `verbs`.
- Treino (`/treino`, `src/lib/practice.ts`): choose lessons, level, translation direction, task types and size.
  - Task types: translate sentences (DE→PT, PT→DE), complete the sentence, vocabulary, der/die/das and conjugation.
  - **Fácil**: sentences are built from word tiles (the answer words plus distractors from other sentences), the
    other tasks offer four options. **Difícil**: everything is typed.
  - Sources: Lesetext sentences (unless `practice: false`), the lesson's `practice.sentences`, vocabulary entries
    (numbers stay in the Zahlen-Trainer) and verb tables.
  - The draw gives each task type the same share, weighs items in the mistake list more (up to 7×) and uses each
    sentence or word once per session. A wrong item comes back once at the end; only the first answer counts.
  - Tiles must match words and order exactly; typed answers use the tolerant grading below, ignore inner
    punctuation and, in Portuguese, accept missing accents.
  - The session is saved as scope `practice` and feeds tag stats and the mistake list.
- Exercises: write, fill gaps, match pairs, true/false, choice, ordering and open answers. Tolerant grading:
  - case, spaces and edge punctuation are ignored;
  - `ae`, `oe`, `ue`, `ss` are accepted for `ä`, `ö`, `ü`, `ß`;
  - a missing umlaut or a small typo (Damerau-Levenshtein ≤ 1 for words up to 5 letters, ≤ 2 for longer ones) is
    "quase";
  - a different valid number is never treated as a typo;
  - known mistakes get a reason and a link to the grammar section of their tag (wrong article, word order, unit
    before ten, `sechs`/`sieben` shortening, `dreißig`, `ein`/`eins`).
- Score: correct 1, almost 0.5, wrong 0. Open answers do not count.
- Flashcards (`/flashcards`, `src/lib/flashcards.ts`): the vocabulary of every lesson plus the glossary words that
  are in no lesson (numbers stay out), two cards per word (DE→PT and PT→DE). Scheduling is FSRS with `ts-fsrs` in
  the browser; the API stores each card's state. Decks per lesson plus Glossar, a daily limit of new cards (5 to 30,
  default 10), and the PT→DE card of a word is only introduced on a later day than its DE→PT card. Cards in the
  learning steps come back in the same session. Keys: space shows the answer, 1 to 4 rate it.
- Meus erros (`/erros`): the open mistake list. Lesson exercise items are redone right there with the same exercise
  cards (an `order` exercise comes back whole) and saved as scope `mistakes`; Treino items open the Treino with
  `?foco=erros`. Items that no longer exist in the content can be taken off the list. `?tema=<tag>` filters by tag.
- Pontos fracos (`/pontos-fracos`): error rate per tag from `TAGSTAT` ("quase" counts half), tags with fewer than 5
  answers listed apart, the three worst above 20 % suggested first. Each tag links to its rule, to the Treino with
  only that tag (`/treino?tema=<tag>`) and to its open mistakes.
- The home page shows flashcards due today and open mistakes.
- Configurações (`/config`, admin only): users (invite by email, resend the invite, disable, enable, delete, last
  access, how much each one studied, and which lessons are released for them), usage (CloudWatch metrics of the API function and the table over 24 h, 7 or
  30 days) and costs (the AWS account's cost per service this month and last month, from Cost Explorer). The menu entry
  only shows for admins; the API checks it again on every call.
- Zahlen-Trainer: endless numbers from 0 to 1.000.000 (digits to words, words to digits, listening), with the
  lesson 1 rules, plus a years mode (`neunzehnhundert…`).
- Audio uses the browser German voice (Web Speech API).

### API

Every endpoint except `/api/version` belongs to the signed-in user. Locally `deutsch.auth.open=true` uses the user
`local`.

| Endpoint | Description |
|---|---|
| `GET /api/version` | Live version, the same as `pom.xml` |
| `GET /api/me` | The user id and whether the user is an admin; records the access |
| `GET /api/me/unlocks` | Lessons the admin released for the user: `{ all, lessons: ["l05", …] }` |
| `POST /api/attempts` | Saves an attempt (scope `lesson:l01`, `numbers`, …) and updates tag stats and mistakes |
| `GET /api/attempts?scope=&limit=` | Attempt summaries, newest first |
| `GET /api/attempts/{id}` | One attempt with every answer |
| `GET /api/progress/timeline?scope=` | Attempt scores in time order |
| `GET /api/progress/scopes` | Best percent, attempt count and last finish per scope (lesson progression) |
| `GET /api/stats/tags` | Seen, wrong and almost per grammar tag, with error rate |
| `GET /api/mistakes?tag=`, `DELETE /api/mistakes/{itemId}` | Open mistakes (an item leaves the list when answered correctly) |
| `GET /api/cards` | Flashcard states (FSRS), earliest due first |
| `PUT /api/cards/{cardId}` | Saves one review: the new FSRS state and the rating; appends to the review log |
| `DELETE /api/cards/{cardId}` | Forgets a card (it becomes new again); the log stays |
| `GET /api/admin/users` | Admin: every user with status, last access and counts (attempts, cards, reviews, translations) |
| `POST /api/admin/users` | Admin: `{ email }` creates the user; Cognito emails the invite with a temporary password (7 days) |
| `POST /api/admin/users/{username}/resend` | Admin: sends the invite again (only before the first sign-in) |
| `POST /api/admin/users/{username}/disable`, `/enable`, `DELETE /api/admin/users/{username}` | Admin: not allowed on admins; deleting removes the login, the study data stays |
| `PUT /api/admin/users/{sub}/unlocks` | Admin: `{ all, lessons }` releases lessons for a user (yourself included); nothing released goes back to the normal order |
| `GET /api/admin/metrics?days=1\|7\|30` | Admin: Lambda invocations, errors, throttles, duration and DynamoDB capacity |
| `GET /api/admin/costs?refresh=` | Admin: account cost per service and month, cached 6 hours (each Cost Explorer call costs US$ 0.01) |

Admin endpoints answer 403 to anyone outside the Cognito group `admin`. Locally (`deutsch.auth.open`) the local user
is admin in dev mode (`deutsch.auth.local-admin`); user management answers 503 there because there is no user pool, and
the list shows the users that used the local API.

### DynamoDB (single table)

| Item | pk | sk | Notes |
|---|---|---|---|
| Attempt | `USER#{sub}` | `ATTEMPT#{id}` | `id` is time-sortable; summary attributes plus `answers` as JSON |
| GSI `gsi1` | `USER#{sub}#SCOPE#{scope}` | `{id}` | attempts of one lesson in order |
| Tag stat | `USER#{sub}` | `TAGSTAT#{tag}` | `seen`, `wrong`, `almost` counters (`ADD`) |
| Mistake | `USER#{sub}` | `MISTAKE#{itemId}` | last answer, count, tags |
| Card | `USER#{sub}` | `CARD#{cardId}` | FSRS state (`due`, `stability`, `difficulty`, …) and `firstReview` |
| Review | `USER#{sub}` | `REVIEW#{time}#{cardId}` | rating and the state after it; written with the card in one transaction |
| Unlocks | `USER#{sub}` | `UNLOCKS` | `all`, `lessons` released by the admin, `updatedBy`, `updatedAt` |
| Activity | `ACTIVITY` | `{sub}` | `firstSeen`, `lastSeen` (written at most every 5 minutes per Lambda instance), `translations` |
| Cost cache | `ADMIN` | `COSTS` | last Cost Explorer answer as JSON and `fetchedAt` |

Number trainer answers feed tag stats but not the mistake list.

## Run locally

Requirements: Java 21 and Node 24 (the content check runs TypeScript directly).

```bash
./run.sh          # DynamoDB Local :8771 + API :8770 + site http://localhost:5174
./run.sh api      # DynamoDB Local + API in Quarkus dev mode
./run.sh test     # content check, frontend tests, backend tests
./run.sh reset    # delete local DynamoDB data
```

The first run downloads DynamoDB Local into `.dynamodb/`. Backend tests start their own in-memory DynamoDB Local.

End-to-end tests (`e2e/`, Playwright): they start their own in-memory DynamoDB Local (:8791), the API jar with the
login open and the local user as admin (:8790) and the built site with `vite preview` (:4190), so `./run.sh` can keep
running. AWS calls get fake credentials and never reach the account.

```bash
./mvnw -pl backend -am package -DskipTests && (cd frontend && npm run build)
cd e2e && npm ci && npx playwright install chromium && npx playwright test
```

## AWS

```
Browser ──HTTPS──► CloudFront ──┬── /*      ──► S3 (site, private, read only by CloudFront)
                                └── /api/*  ──► API Gateway HTTP API ──► Lambda (Quarkus, SnapStart, alias live) ──► DynamoDB
                                                 │ JWT authorizer (Cognito)
```

- **Infrastructure as code**: CDK in Java (`infra/`), stacks `deutsch-caderno` (app) and `deutsch-github` (GitHub
  Actions role). Region `us-east-1`.
- **Login**: Cognito user pool with no sign-up: the admin invites each user from Configurações. Email and password on the Cognito managed
  login page (authorization code + PKCE), optional TOTP MFA, refresh token valid for 180 days. The first deploy emails
  a temporary password to `OWNER_EMAIL`.
- **Invite email**: `infra/src/main/resources/email/convite.html`, set on the user pool by the stack (used for new
  invites and resends). Inline styles only; `{####}` and `{username}` are filled by Cognito and `{{SITE_URL}}` by CDK.
- **Admin**: the Cognito group `admin`, with the `OWNER_EMAIL` user in it, both from CDK. Cognito puts the groups in
  the access token (`cognito:groups`) and the API maps them to roles. The Lambda may list, create, enable, disable and
  delete users of this pool only, and read CloudWatch metrics and Cost Explorer.
- **API protection**: the HTTP API checks the Cognito access token before invoking the Lambda; the API validates it
  again with `quarkus-oidc` (signature, `token_use=access`, `client_id`) and uses `sub` as the user id.
  Only `/api/version` is public. The stage is throttled to 20 requests per second.
- **Site**: hashed files under `assets/` are cached for a year; `index.html`, `auth.json`, icons and the manifest are
  `no-cache`. A CloudFront Function serves `index.html` for app routes. The site can be installed on the phone home
  screen (web manifest).
- **Data**: DynamoDB on demand with point-in-time recovery, deletion protection and `RETAIN`.

### One-time setup

Run once, from an AWS session with admin rights and `gh` logged in:

```bash
OWNER_EMAIL=you@example.com tools/setup-aws.sh
```

It creates the private repository and pushes `master`, creates the `production` environment, runs `cdk bootstrap`,
deploys the `deutsch-github` role (bound to the repository's OIDC subject and environment) and sets the
`AWS_DEPLOY_ROLE_ARN` and `OWNER_EMAIL` environment variables.

### Deploy

- GitHub: Actions → **Deploy** → Run workflow on `master`. It runs the tests, `./deploy.sh`, `./check-deploy.sh`
  and creates the `vX.Y.Z` release. The version in `pom.xml` must not have been released yet.
- From this machine: `OWNER_EMAIL=you@example.com ./deploy.sh && ./check-deploy.sh`.

CI runs on every pull request to `master`: version bump check, content check and frontend tests, TypeScript types,
backend tests and Lambda package, end-to-end tests in the browser (desktop and phone) and `cdk synth`. `master` is
protected: changes only arrive by pull request, with every check green and the branch up to date.

## Content

Content lives in `content/lesson-NN.json` following `content/schema/content.ts`. Besides the Lesetext, vocabulary,
grammar and exercises a lesson can have:

- `verbs.tables[]`: `{ id: "l02.k.sein", infinitive, pt, kind, participle?, auxiliary?, note?, tenses[], examples?, tags }`
  where each tense is `{ id: "praesens", label: "Präsens", forms: [ich, du, er/sie/es, wir, ihr, sie/Sie] }` (six
  forms, `""` when a person has none, `[[red]]` for irregular parts).
- `practice.sentences[]`: extra sentences for the Treino, `{ id: "l02.p01", de, pt, altDe?, altPt?, gaps?, tags }`.
  `altDe`/`altPt` are other accepted translations; `gaps` limits which words can become the gap.
- On Lesetext sentences, `altDe`, `altPt` and `practice: false` work the same way.

 Rich text uses `**bold**`,
`[[red]]` and `==yellow highlight==`. Tags (`tags.json`) point to the grammar section or vocabulary group that
explains a rule; exercises, items and sentences carry them.

A lesson that is not in the notebook (13 onwards) has no `pages`: the content check validates its structure, ids and
references, but not its words against the PDF.

When the PDF changes:

1. Replace `content/source/Deutsch_Caderno.pdf` and run `./extract.sh`. The git diff of `content/source/pages/`
   shows which pages changed.
2. Update the affected JSON (the `update-content` Claude Code skill in `.claude/skills` describes the rules).
3. Run `node tools/content-check/check.ts`. It fails on words that are not in the PDF pages, broken note anchors,
   refs and tags, and on ids that were added or removed. Accept intended id changes with `--update-lock`; ids are
   never reused, so progress stays attached to the same item.

`npm run build` runs the content check first.

## Patch notes

### 0.8.0

- Lessons 19 (Gesundheit), 20 (Zu Hause), 21 (Dienstleistungen, with the alphabet) and 22 (Freizeit, with the
  Perfekt), with text, vocabulary, grammar, verb tables, Treino sentences and exercises. Like 13 to 18, they are not in
  the notebook PDF and their German still needs review.

### 0.7.0

- Dark theme in the colours of the German flag: warm black pages, brass frames and gold for what is selected. It
  follows the device setting; the menu has Sistema / Claro / Escuro, remembered in the browser. The light theme did not
  change.

### 0.6.0

- Lessons 13 (Termine), 14 (Unterwegs), 15 (Auf Reisen), 16 (Im Hotel), 17 (Einkaufen) and 18 (Arbeit und Studium), with text, vocabulary, grammar, verb tables, Treino
  sentences and exercises. They are not in the notebook PDF and their German still needs review.

### 0.5.2

- End-to-end tests with Playwright (first visit, lesson lock, exercises, every page, admin area and lesson release,
  phone navigation) and a separate TypeScript check in CI; both are required checks on `master`.
- The repository is public and `master` is protected: changes only by pull request with every check green.
- Fix: "Reenviar convite" failed with "Username should be an email".

### 0.5.1

- The invite email has its own German themed template, in Portuguese, with a button that opens the app.
- Architecture diagram in `docs/diagrams/arquitetura.drawio`.

### 0.5.0

- User levels: the owner is admin, everyone else is a normal user.
- Configurações (admin only): invite users by email, resend invites, disable or delete them, see who signed in and how
  much each one studied, the app's metrics and the AWS account's costs.
- Release lessons for any user, yourself included (all or some), on top of the lesson progression: to validate new
  lessons or let someone skip ahead.

### 0.4.0

- Como estudar: a presentation of the method and the study modes on the first visit.
- Flashcards with spaced repetition (FSRS) for the whole vocabulary, both directions, with audio, decks per lesson
  and a daily limit of new cards.
- Meus erros: redo only what was answered wrong, lesson exercises in place and Treino items in a Treino session.
- Pontos fracos: error rate per grammar tag with links to the rule, a Treino on that tag and its mistakes.
- Treino can focus on the mistake list (`?foco=erros`) or on one tag (`?tema=`).
- Home page shows what is due today.
- Lesson progression: each lesson opens after the previous one is completed with 80 % in the exercises; the Treino
  only offers completed lessons and the Flashcards only unlocked ones.

### 0.3.0

- Lessons 2 to 12, Konjugation tab, Treino mode, Glossar and the free translation (Übersetzer).

### 0.2.0

- AWS deployment with CDK in Java: S3 + CloudFront, API Gateway HTTP API with Cognito JWT authorizer, Lambda with
  SnapStart, DynamoDB.
- Login with email and password (Cognito managed login); the API validates the token and keeps each user's data
  apart.
- Mobile-first layout: bottom navigation, pinned lesson tabs, larger touch targets, compact finish bar, notes as a
  bottom sheet, installable on the home screen.
- CI and Deploy workflows with a post-deploy check.

### 0.1.1

- Audio always uses a German voice, preferring natural and online voices; a voice picker with a test button sits in
  the sidebar and the choice is remembered.
- Without a German voice the audio stays off and a notice explains how to install one, instead of reading German
  with a Portuguese voice.

### 0.1.0

- Lesson 1 (Die Zahlen) from the notebook: Lesetext with notes and translation, Wortschatz, Grammatik, Übungen and
  Lösungen.
- Interactive exercises with tolerant grading, reasons and links to grammar.
- Zahlen-Trainer from 0 to 1.000.000 and years.
- Attempts saved to DynamoDB, comparison per exercise and evolution chart.
- Tag stats and mistake list recorded by the API (pages come later).
