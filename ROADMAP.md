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

### Phase 4: users and admin area (v0.5.0)

- User levels from the Cognito group `admin` (the owner, from CDK); everyone else is a normal user.
- Configurações (`/config`): invite users by email, resend invites, disable or delete them, last access and study
  counts per user, CloudWatch metrics of the API and the table, the account's costs from Cost Explorer.
- Release lessons per user (all or some) on top of the progression.

### Phase 5: lessons beyond the notebook (v0.6.0)

- Lessons 13 Termine, 14 Unterwegs and 15 Auf Reisen, to be reviewed and then added to the notebook.
- Still planned: 16 Im Hotel, 17 Einkaufen, 18 Arbeit und Studium, 19 Gesundheit, 20 Zu Hause, 21
  Dienstleistungen, 22 Freizeit (Perfekt). None of the new words is in the Glossar yet.

## Next

### Phase 3: full notebook and study modes

1. ~~Lessons 2 to 12~~ (phase 3b).
2. ~~Glossary~~ (v0.3.0).
3. ~~Flashcards~~ (v0.4.0).
4. **Treino content**: verb tables and practice sentences for every lesson. The mode itself is done (phase 3a); it
   could also weigh tags with a high error rate (`TAGSTAT`), not only single items.
5. **Speaking**: planned in phase 6.
6. ~~Weak-spots panel~~ (v0.4.0).
7. ~~My mistakes~~ (v0.4.0).

### Phase 6: habit and new exercise types

- **Dark theme**: follow the system setting, with a manual light / dark choice in the app.
- **Streak** (like Duolingo): count the days in a row with study activity, show it in the app and say when today still
  does not count. To decide: what counts as a day (an exercise, a Treino round, a flashcard review), the time zone and
  whether there is a streak freeze.
- **Speaking exercises**: read a German sentence aloud and compare it with the Web Speech recognition result, with a
  fallback where the browser has no recognition.
- **Reading-only exercises**: read a short German text without audio or translation and answer comprehension
  questions.

### Later

- **Costs of this app only**: activate a cost allocation tag (`project=deutsch-caderno`, already on the resources) in
  Billing and filter Cost Explorer by it, instead of showing the whole account.

- **Free translation feedback** with Claude on Amazon Bedrock: `POST /api/feedback/translation` corrects a free
  translation and explains the mistakes. Also covers the `open` and `translate` exercises.
- **Better audio**: Amazon Polly German neural voices, if the browser voice is not good enough.
- **Illustrations** from the PDF (hands, clocks, books) cropped as images.

## Open decisions

- **Progression pass mark**: 80 % of the best attempt in the Übungen. The Lösungen tab stays open, so the answers
  can be looked up before passing.

- **CDK bootstrap policy**: it uses the CDK default (CloudFormation with AdministratorAccess). It could be replaced by
  a scoped policy like app-colono's.
- **Score of "quase"**: it counts as half a point today; it could count as correct.
