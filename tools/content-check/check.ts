import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Exercise, Lesson, TagIndex, VocabEntry } from '../../content/schema/content.ts'

const KINDS = ['write', 'match', 'truefalse', 'fill', 'choice', 'order', 'open', 'translate']
const ARTICLES = ['der', 'die', 'das']
const GAP = '___'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../content')
const updateLock = process.argv.includes('--update-lock')
const errors: string[] = []
const fail = (where: string, message: string) => errors.push(`${where}: ${message}`)

const readJson = <T>(file: string): T => JSON.parse(readFileSync(join(root, file), 'utf8')) as T

const stripRich = (text: string) => text.replace(/\*\*|\[\[|\]\]|==/g, '')

const words = (text: string) => stripRich(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

function pageWords(pages: [number, number]): Set<string> {
  const set = new Set<string>()
  for (let page = pages[0]; page <= pages[1]; page++) {
    const file = join(root, 'source/pages', `p${String(page).padStart(3, '0')}.txt`)
    if (!existsSync(file)) {
      fail(`page ${page}`, 'text not extracted, run ./extract.sh')
      continue
    }
    for (const word of words(readFileSync(file, 'utf8'))) set.add(word)
  }
  return set
}

function pageFooter(page: number): string {
  const file = join(root, 'source/pages', `p${String(page).padStart(3, '0')}.txt`)
  return existsSync(file) ? readFileSync(file, 'utf8') : ''
}

function occurrences(text: string, needle: string): number {
  let count = 0
  let from = 0
  while ((from = text.indexOf(needle, from)) !== -1) {
    count++
    from += needle.length
  }
  return count
}

function checkCoverage(where: string, text: string | undefined, known: Set<string>) {
  if (!text) return
  const missing = words(text).filter(word => !known.has(word))
  if (missing.length) fail(where, `not found in the PDF pages: ${[...new Set(missing)].join(', ')}`)
}

function checkEntry(entry: VocabEntry, where: string, known: Set<string>) {
  if (!entry.id.startsWith('v.')) fail(where, 'vocabulary id must start with "v."')
  if (!entry.de || !entry.pt) fail(where, 'de and pt are required')
  if (entry.article && !ARTICLES.includes(entry.article)) fail(where, `invalid article ${entry.article}`)
  if (entry.pos === 'noun' && !entry.article && !entry.pluralOnly) fail(where, 'noun without article')
  if (!entry.lessons?.length && !entry.isNew) fail(where, 'lessons is empty')
  for (const text of [entry.de, entry.pt, entry.plural ?? '', entry.pronunciation ?? ''])
    checkCoverage(where, text, known)
  for (const example of entry.examples ?? []) {
    checkCoverage(where, example.de, known)
    checkCoverage(where, example.pt, known)
  }
}

function checkExercise(exercise: Exercise, lesson: Lesson, sentenceIds: Set<string>, known: Set<string>, tags: TagIndex) {
  const where = exercise.id
  if (!exercise.id.startsWith(`${lesson.id}.`)) fail(where, 'id must start with the lesson id')
  if (!KINDS.includes(exercise.kind)) fail(where, `invalid kind ${exercise.kind}`)
  checkCoverage(where, `${exercise.title} ${exercise.instruction}`, known)
  for (const tag of exercise.tags) if (!tags[tag]) fail(where, `unknown tag ${tag}`)
  for (const option of exercise.columns ?? []) checkCoverage(where, option, known)
  if (exercise.items.length === 0) fail(where, 'no items')
  for (const item of exercise.items) {
    const at = item.id
    if (!item.id.startsWith(`${exercise.id}.`)) fail(at, 'id must start with the exercise id')
    checkCoverage(at, item.prompt, known)
    for (const tag of item.tags ?? []) if (!tags[tag]) fail(at, `unknown tag ${tag}`)
    if (item.ref && !sentenceIds.has(item.ref)) fail(at, `ref ${item.ref} does not exist`)
    for (const option of item.options ?? []) checkCoverage(at, option, known)
    if (exercise.kind === 'open') continue
    if (item.answers.length === 0 || item.answers.some(slot => slot.length === 0))
      fail(at, 'every answer slot needs at least one accepted answer')
    for (const answer of item.answers.flat()) checkCoverage(at, answer, known)
    const slots = exercise.kind === 'fill' ? occurrences(item.prompt, GAP) : 1
    if (item.answers.length !== slots) fail(at, `expected ${slots} answer slot(s), found ${item.answers.length}`)
    if (exercise.kind === 'truefalse' && !['R', 'F'].includes(item.answers[0]?.[0] ?? ''))
      fail(at, 'true/false answer must be R or F')
    if (exercise.kind === 'match' && !exercise.columns?.includes(item.answers[0]?.[0] ?? ''))
      fail(at, 'match answer must be one of the exercise columns')
    if (exercise.kind === 'choice' && !item.answers[0].every(answer => (item.options ?? []).includes(answer)))
      fail(at, 'choice answer must be one of the options')
  }
}

function checkLesson(file: string, tags: TagIndex, ids: Map<string, string>) {
  const lesson = readJson<Lesson>(file)
  const expectedId = `l${String(lesson.number).padStart(2, '0')}`
  if (lesson.id !== expectedId) fail(file, `id must be ${expectedId}`)
  if (file !== `lesson-${String(lesson.number).padStart(2, '0')}.json`) fail(file, 'file name must match the lesson number')
  const known = pageWords(lesson.pages)
  for (let page = lesson.pages[0]; page <= lesson.pages[1]; page++) {
    if (!pageFooter(page).includes(`Lektion ${lesson.number} / ${lesson.title}`))
      fail(file, `page ${page} does not belong to Lektion ${lesson.number}`)
  }
  checkCoverage(lesson.id, `${lesson.title} ${lesson.subtitle} ${lesson.navLabel} ${lesson.goal} ${lesson.lesetext.intro}`, known)

  const register = (id: string, where: string) => {
    const previous = ids.get(id)
    if (previous) fail(where, `duplicate id ${id} (also in ${previous})`)
    else ids.set(id, where)
  }

  const sentenceIds = new Set<string>()
  for (const block of lesson.lesetext.blocks) {
    register(block.id, file)
    checkCoverage(block.id, block.heading, known)
    for (const sentence of block.sentences) {
      register(sentence.id, file)
      sentenceIds.add(sentence.id)
      if (!sentence.id.startsWith(`${lesson.id}.s`)) fail(sentence.id, 'sentence id must start with the lesson id')
      checkCoverage(sentence.id, `${sentence.speaker ?? ''} ${sentence.de} ${sentence.pt}`, known)
      for (const tag of sentence.tags) if (!tags[tag]) fail(sentence.id, `unknown tag ${tag}`)
      for (const note of sentence.notes) {
        const found = occurrences(sentence.de, note.anchor)
        if (found < (note.occurrence ?? 1)) fail(sentence.id, `note anchor "${note.anchor}" not found in the sentence`)
        checkCoverage(sentence.id, `${note.term} ${note.text}`, known)
      }
    }
  }

  checkCoverage(lesson.id, lesson.vocabulary.intro, known)
  for (const group of lesson.vocabulary.groups) {
    checkCoverage(`${lesson.id} ${group.id}`, `${group.heading ?? ''} ${group.title} ${group.subtitle ?? ''}`, known)
    if (group.kind === 'entries') {
      for (const entry of group.entries) {
        register(entry.id, file)
        if (!entry.lessons.includes(lesson.id)) fail(entry.id, `lessons must include ${lesson.id}`)
        checkEntry(entry, entry.id, known)
      }
    } else {
      for (const sound of group.sounds) checkCoverage(`${lesson.id} ${group.id}`, `${sound.letters} ${sound.text}`, known)
    }
  }

  checkCoverage(lesson.id, lesson.grammar.intro, known)
  for (const section of lesson.grammar.sections) {
    const where = `${lesson.id} grammar ${section.id}`
    checkCoverage(where, section.title, known)
    for (const block of section.blocks) {
      if (block.type === 'text') checkCoverage(where, block.rich, known)
      if (block.type === 'callout') block.paragraphs.forEach(p => checkCoverage(where, p, known))
      if (block.type === 'table') {
        checkCoverage(where, block.columns.join(' '), known)
        for (const index of block.germanColumns ?? [])
          if (index < 0 || index >= block.columns.length) fail(where, `germanColumns index ${index} out of range`)
        block.rows.forEach(row => {
          if (row.length !== block.columns.length) fail(where, `row has ${row.length} cells, expected ${block.columns.length}`)
          checkCoverage(where, row.join(' '), known)
        })
      }
    }
  }

  for (const exercise of lesson.exercises) {
    register(exercise.id, file)
    exercise.items.forEach(item => register(item.id, file))
    checkExercise(exercise, lesson, sentenceIds, known, tags)
  }
  return lesson
}

function checkTags(tags: TagIndex, lessons: Lesson[]) {
  for (const [tag, target] of Object.entries(tags)) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(tag)) fail(`tag ${tag}`, 'must be kebab-case')
    const lesson = lessons.find(l => l.id === target.lesson)
    if (!lesson) {
      fail(`tag ${tag}`, `lesson ${target.lesson} does not exist`)
      continue
    }
    const anchors =
      target.part === 'grammar'
        ? lesson.grammar.sections.map(s => s.id)
        : lesson.vocabulary.groups.map(g => g.id)
    if (!anchors.includes(target.anchor)) fail(`tag ${tag}`, `${target.part} section ${target.anchor} not found in ${target.lesson}`)
  }
}

function checkLock(ids: Map<string, string>) {
  const lockFile = join(root, 'ids.lock.json')
  const current = [...ids.keys()].sort()
  if (updateLock) {
    writeFileSync(lockFile, JSON.stringify(current, null, 2) + '\n')
    console.log(`ids.lock.json updated with ${current.length} ids`)
    return
  }
  const locked = new Set<string>(existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, 'utf8')) : [])
  const added = current.filter(id => !locked.has(id))
  const removed = [...locked].filter(id => !ids.has(id))
  if (added.length) fail('ids.lock.json', `new ids not locked yet (run with --update-lock): ${added.join(', ')}`)
  if (removed.length)
    fail('ids.lock.json', `ids removed or renamed, progress for them is lost (run with --update-lock to accept): ${removed.join(', ')}`)
}

const tags = readJson<TagIndex>('tags.json')
const ids = new Map<string, string>()
const lessonFiles = readdirSync(root).filter(f => /^lesson-\d{2}\.json$/.test(f)).sort()
const lessons = lessonFiles.map(file => checkLesson(file, tags, ids))
checkTags(tags, lessons)
if (errors.length === 0) checkLock(ids)

if (errors.length) {
  console.error(`Content check failed with ${errors.length} error(s):`)
  errors.forEach(e => console.error(`  - ${e}`))
  process.exit(1)
}
console.log(`Content OK: ${lessons.length} lesson(s), ${ids.size} ids, ${Object.keys(tags).length} tags`)
