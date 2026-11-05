# Roadmap

## Done

### Phase 1: lesson 1 end to end locally (v0.1.0, v0.1.1)

- Content schema (`content/schema/content.ts`), `lesson-01.json`, `tags.json`, id lock and content check against the
  PDF page texts.
- Lesson pages: Lesetext with notes and hidden translation, Wortschatz, Grammatik, Lösungen.
- Interactive exercises with tolerant grading (umlaut spelling, "quase" for typos, explained number mistakes, links
  to grammar).
- Zahlen-Trainer from 0 to 1.000.000 and years.
- Attempts on DynamoDB Local, comparison per exercise, evolution chart.
- German voice selection; audio stays off without a German voice.

### Phase 2: AWS and mobile (v0.2.0, live at https://d278sdfae0bb59.cloudfront.net/)

- CDK in Java: S3 + CloudFront, HTTP API with Cognito JWT authorizer, Lambda with SnapStart, DynamoDB.
- Cognito email and password login, only the owner user; the API validates the token again and keeps users apart.
- Mobile-first layout: bottom navigation, pinned lesson tabs, larger touch targets, installable on the home screen.
- CI on pull requests and a manual Deploy workflow with post-deploy checks and releases.

## Next

### Phase 3: full notebook and study modes

1. **Lessons 2 to 11**, one lesson per commit, following the `update-content` skill (pages 9 to 102). Each lesson adds
   its grammar tags to `tags.json`. New exercise kinds come in with them: `choice` (du/Sie, mein/meine, ein/kein),
   `order` (Ordnen), `open` (Meine Familie, Und du?) and `translate` (Übersetzen).
2. **Glossary** (`glossary.json`, pages 103 to 106): German to Portuguese and back, links to the lessons, words marked
   `novo` that come from outside the lessons.
3. **Flashcards** with spaced repetition (FSRS via `ts-fsrs`) for the whole vocabulary, both directions, with audio.
   API: `GET /api/cards`, `PUT /api/cards/{cardId}`, review log. Tests for the scheduling and queue.
4. **Dynamic mode** in the style of Duolingo, drawn from the sentence bank and vocabulary of the lessons chosen, both
   directions (DE→PT and PT→DE):
   - translate by building the sentence from word blocks;
   - translate by typing;
   - fill a random gap in a sentence;
   - choose der/die/das.

   The draw favours items and tags with more mistakes. Tests for the sampler.
5. **Weak-spots panel**: error rate per grammar tag (the API already records it in `TAGSTAT`), suggestions of what to
   review, links to the grammar sections.
6. **My mistakes**: a page to redo only what was answered wrong (the API already keeps the `MISTAKE` list).

### Later

- **Free translation feedback** with Claude on Amazon Bedrock: `POST /api/feedback/translation` corrects a free
  translation and explains the mistakes. Also covers the `open` and `translate` exercises.
- **Better audio**: Amazon Polly German neural voices, if the browser voice is not good enough.
- **Illustrations** from the PDF (hands, clocks, books) cropped as images.

## Open decisions

- **CDK bootstrap policy**: it uses the CDK default (CloudFormation with AdministratorAccess). It could be replaced by
  a scoped policy like app-colono's.
- **Score of "quase"**: it counts as half a point today; it could count as correct.
