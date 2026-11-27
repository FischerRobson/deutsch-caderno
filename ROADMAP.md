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

### Phase 3a: structure for conjugation and Treino

- Schema, content check and Konjugation tab for verb tables (`verbs`), shown only in lessons that have them.
- Treino (`/treino`): translate sentences with word tiles (Fácil) or typing (Difícil), complete the sentence,
  vocabulary, der/die/das and conjugation, drawn from the chosen lessons with mistakes weighing more. Sentence bank
  per lesson (`practice`) and `altDe`/`altPt`/`practice: false` on Lesetext sentences. Tests for builders, draw and
  grading.

### Phase 3b: lessons 2 to 12

- New notebook PDF (118 pages: lessons 1 to 12 and the glossary). Pages 1 to 102 did not change.
- `lesson-02.json` to `lesson-12.json`. Across the 12 lessons: 351 Lesetext sentences with notes, Wortschatz, Grammatik, 72 exercises with
  the Lösungen, 17 verb tables (heißen, sein, haben, kommen, wohnen, mögen, möchten, wollen, lernen, studieren,
  wohnen, leben, hätte gern, kosten, besuchen, kaufen, finden) and 155 Treino sentences taken from the grammar tables
  and Wortschatz examples.
- Exercises drawn in the notebook (colour swatches, clocks, the floor plan, the colouring task) use the Portuguese
  word or the time as the prompt.

## Next

### Phase 3: full notebook and study modes

1. ~~Lessons 2 to 12~~ (phase 3b).
2. **Glossary** (`glossary.json`, pages 114 to 118): German to Portuguese and back, links to the lessons, words marked
   `novo` that come from outside the lessons.
3. **Flashcards** with spaced repetition (FSRS via `ts-fsrs`) for the whole vocabulary, both directions, with audio.
   API: `GET /api/cards`, `PUT /api/cards/{cardId}`, review log. Tests for the scheduling and queue.
4. **Treino content**: verb tables and practice sentences for every lesson. The mode itself is done (phase 3a); it
   could also weigh tags with a high error rate (`TAGSTAT`), not only single items.
5. **Speaking** (later): read the sentence aloud and compare with the Web Speech recognition result.
6. **Weak-spots panel**: error rate per grammar tag (the API already records it in `TAGSTAT`), suggestions of what to
   review, links to the grammar sections.
7. **My mistakes**: a page to redo only what was answered wrong (the API already keeps the `MISTAKE` list).

### Later

- **Free translation feedback** with Claude on Amazon Bedrock: `POST /api/feedback/translation` corrects a free
  translation and explains the mistakes. Also covers the `open` and `translate` exercises.
- **Better audio**: Amazon Polly German neural voices, if the browser voice is not good enough.
- **Illustrations** from the PDF (hands, clocks, books) cropped as images.

## Open decisions

- **CDK bootstrap policy**: it uses the CDK default (CloudFormation with AdministratorAccess). It could be replaced by
  a scoped policy like app-colono's.
- **Score of "quase"**: it counts as half a point today; it could count as correct.
