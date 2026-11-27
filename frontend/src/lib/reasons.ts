import type { GradeResult, Reason } from './grading'
import { formatDigits } from './numbers'

const REASON_TAGS: Partial<Record<Reason, string>> = {
  'unit-before-ten': 'unidade-antes-dezena',
  'eins-becomes-ein': 'unidade-antes-dezena',
  'sechs-loses-s': 'numeros-13-19',
  'sieben-loses-en': 'numeros-13-19',
  dreissig: 'dezenas',
  'one-word': 'centenas-milhares',
  'million-article': 'centenas-milhares',
  article: 'artigos',
}

export function reasonTags(reasons: Reason[]): string[] {
  return reasons.map(r => REASON_TAGS[r]).filter((t): t is string => Boolean(t))
}

export function explain(reason: Reason, result: GradeResult): string {
  switch (reason) {
    case 'umlaut-spelled-out':
      return `Aceito: ae, oe, ue e ss valem por ä, ö, ü e ß. No caderno: ${result.expected}.`
    case 'missing-umlaut':
      return 'Quase: falta o trema (ä, ö, ü) ou o ß.'
    case 'capitalization':
      return `Repare nas maiúsculas: ${result.expected}.`
    case 'article':
      return `Artigo errado: o certo é ${result.expected}.`
    case 'word-order':
      return 'As palavras estão certas, mas a ordem não.'
    case 'typo':
      return 'Quase: confira a grafia.'
    case 'missing-accent':
      return `Aceito sem acento. Com acento: ${result.expected}.`
    case 'empty':
      return 'Sem resposta.'
    case 'different-number':
      return result.givenNumber !== undefined ? `Você escreveu o número ${formatDigits(result.givenNumber)}.` : 'Outro número.'
    case 'unit-before-ten':
      return 'De 21 a 99 a unidade vem antes da dezena: 21 se diz einundzwanzig, "um e vinte".'
    case 'sechs-loses-s':
      return 'sechs perde o s: sechzehn, sechzig.'
    case 'sieben-loses-en':
      return 'sieben perde o en: siebzehn, siebzig.'
    case 'dreissig':
      return '30 é a única dezena com ßig: dreißig.'
    case 'eins-becomes-ein':
      return 'eins vira ein dentro do número: einundzwanzig. Só no fim fica eins: hunderteins.'
    case 'one-word':
      return 'Até 999.999 tudo se escreve numa palavra só.'
    case 'million-article':
      return 'O milhão é eine Million.'
  }
}
