---
name: update-content
description: Update content/*.json after the notebook PDF changes (new lesson, new glossary words, fixes). Use when content/source/Deutsch_Caderno.pdf was replaced or when asked to add a lesson from the PDF.
---

# Update content from the notebook PDF

1. Put the new PDF at `content/source/Deutsch_Caderno.pdf` and run `./extract.sh`.
   It rewrites `content/source/pages/pNNN.txt` (text without the sidebar) and prints which pages changed.
2. For every changed page, read the page text and render the page as an image to see colors, highlights,
   tables and callouts. Map pages to lessons by the footer `Lektion N / Title`.
3. Edit only the affected JSON (`lesson-NN.json`, `glossary.json`, `tags.json`), following
   `content/schema/content.ts`:
   - Keep every existing id. New items get the next free id in their sequence; never reuse a removed id.
   - Lesetext: one `Sentence` per sentence, `pt` from the Übersetzung table, side notes as `notes`
     (`anchor` is the highlighted text exactly as written in the sentence).
   - Exercises: answers come only from Lösungen. Add alternatives only when the notebook states them.
     Exercises without an answer key are `open`.
   - Rich text: `**bold**`, `[[red text]]`, `==yellow highlight==`.
   - Tags point to the grammar section or vocabulary group that explains the rule.
4. Run `node tools/content-check/check.ts`. It fails on any word that is not in the PDF pages, broken
   anchors, refs or tags, and on added or removed ids. When the id changes are intended, run it with
   `--update-lock`.
5. Commit the PDF, the page texts and the JSON together, one lesson per commit.
