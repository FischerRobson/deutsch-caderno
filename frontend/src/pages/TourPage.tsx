import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { markTourSeen } from '../lib/onboarding'
import { PASS_PERCENT } from '../lib/progression'

type Slide = { title: string; lead: string; body: ReactNode }

function Points({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="tour-points">
      {items.map(([term, text]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  )
}

const SLIDES: Slide[] = [
  {
    title: 'Willkommen!',
    lead: 'Boas-vindas ao seu caderno de alemão. Em poucos passos você vai entender como ele ensina e como praticar.',
    body: (
      <Points
        items={[
          ['Ler', 'Cada lição começa com um texto em alemão.'],
          ['Entender', 'Depois vêm o vocabulário, a gramática e os verbos.'],
          ['Praticar', 'Exercícios corrigidos na hora, Treino e Flashcards.'],
          ['Revisar', 'O site guarda o que você errou e mostra onde reforçar.'],
        ]}
      />
    ),
  },
  {
    title: 'O método natural',
    lead: 'Você aprende alemão lendo alemão: o sentido vem do contexto antes da tradução e das regras.',
    body: (
      <>
        <p className="tour-example de" lang="de">
          Hier ist eine Hand. Die Hand hat fünf Finger: eins, zwei, drei, vier, fünf.
        </p>
        <Points
          items={[
            ['1. Leia sem traduzir', 'As frases começam simples e repetem palavras. Não precisa entender tudo de primeira.'],
            ['2. Espie as notas', 'Passe o mouse ou toque nas palavras destacadas.'],
            ['3. Ouça e repita', 'Use o botão de áudio e leia em voz alta.'],
            ['4. Confira no fim', 'A tradução fica escondida atrás de um botão, só para conferir.'],
          ]}
        />
      </>
    ),
  },
  {
    title: 'Dentro de uma lição',
    lead: 'As abas seguem a ordem sugerida de estudo.',
    body: (
      <Points
        items={[
          ['Lesetext', 'O texto de leitura. Comece sempre por aqui.'],
          ['Wortschatz', 'O vocabulário, com pronúncia aproximada.'],
          ['Grammatik', 'As regras que explicam o que você acabou de ler.'],
          ['Konjugation', 'Tabelas dos verbos, com as irregularidades em vermelho. Aparece nas lições que têm verbos.'],
          ['Übungen', 'Os exercícios da lição.'],
          ['Lösungen', 'As respostas. Tente resolver antes de olhar.'],
        ]}
      />
    ),
  },
  {
    title: 'Gramática',
    lead: 'Primeiro veja o padrão no texto, depois leia a regra. Não é preciso decorar tudo antes de praticar.',
    body: (
      <Points
        items={[
          ['der, die, das', 'Aprenda cada substantivo junto com o artigo.'],
          ['Volta à regra', 'Quando o erro é conhecido (artigo, ordem das palavras…), a correção explica o motivo e leva à seção da gramática.'],
          ['Glossar', 'Procure qualquer palavra do caderno em alemão ou português.'],
        ]}
      />
    ),
  },
  {
    title: 'Exercícios e progresso',
    lead: `A lição 1 já está aberta. Tire ${PASS_PERCENT}% nos Übungen para concluir e abrir a próxima.`,
    body: (
      <Points
        items={[
          ['Formatos', 'Escrever, completar, ligar pares, verdadeiro ou falso, escolher, ordenar e respostas abertas.'],
          ['Correção', 'Certo vale 1 ponto e “quase” (um errinho de digitação ou trema) vale meio. Respostas abertas não contam.'],
          ['Sem teclado alemão?', 'ae, oe, ue e ss valem como ä, ö, ü e ß.'],
          ['Finalizar', 'Salva a tentativa. Itens em branco contam como erro, e uma nota menor depois não fecha o que já abriu.'],
          ['Fortschritt', 'Compare suas tentativas e veja a evolução.'],
        ]}
      />
    ),
  },
  {
    title: 'Modo Treino',
    lead: 'Sessões curtas no estilo Duolingo, sorteadas das lições que você já concluiu. Ele abre depois da primeira.',
    body: (
      <Points
        items={[
          ['O que cai', 'Traduzir frases, completar lacunas, vocabulário, der/die/das e conjugação.'],
          ['Fácil', 'Você monta a frase com blocos de palavras ou escolhe entre opções.'],
          ['Difícil', 'Você digita tudo.'],
          ['Do seu jeito', 'Escolha lições, direção da tradução, tipos de tarefa e tamanho.'],
          ['Reforço', 'O que você costuma errar aparece mais, e o item errado volta no fim da sessão.'],
        ]}
      />
    ),
  },
  {
    title: 'Flashcards',
    lead: 'Repetição espaçada: cada cartão volta no dia certo para você não esquecer.',
    body: (
      <Points
        items={[
          ['Como usar', 'Pense na resposta, mostre o verso e avalie com sinceridade: Errei, Difícil, Bom ou Fácil.'],
          ['Duas direções', 'Alemão → português primeiro; o caminho contrário entra a partir do dia seguinte.'],
          ['Ritmo', '10 palavras novas por dia é o padrão. Dá para escolher de 5 a 30.'],
          ['Baralhos', 'Um por lição aberta, mais as palavras novas do glossário.'],
        ]}
      />
    ),
  },
  {
    title: 'Revisar e ir além',
    lead: 'Ferramentas para atacar o que ainda não ficou.',
    body: (
      <Points
        items={[
          ['Meus erros', 'Refaça só o que errou. O item sai da lista quando você acerta.'],
          ['Pontos fracos', 'Mostra os temas com mais erro, com atalho para a regra e para um treino.'],
          ['Zahlen-Trainer', 'Números sem fim: por extenso, em algarismos, de ouvido e anos.'],
          ['Übersetzer', 'Tradução livre para tirar dúvidas.'],
        ]}
      />
    ),
  },
  {
    title: 'Uma rotina que funciona',
    lead: 'Um pouco todo dia rende mais do que muito de vez em quando. Cerca de 20 minutos bastam.',
    body: (
      <Points
        items={[
          ['1. Flashcards', 'Zere as revisões do dia.'],
          ['2. Lição atual', 'Leia o texto, ouça, consulte vocabulário e gramática.'],
          ['3. Übungen', `Faça os exercícios até chegar a ${PASS_PERCENT}%.`],
          ['4. Treino ou erros', 'Feche com uma sessão curta do que já estudou.'],
        ]}
      />
    ),
  },
]

export function TourPage({ email }: { email: string }) {
  const [index, setIndex] = useState(0)
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  useEffect(() => markTourSeen(email), [email])

  const go = (next: number) => {
    setIndex(Math.max(0, Math.min(SLIDES.length - 1, next)))
    window.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(index + 1)
      if (event.key === 'ArrowLeft') go(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="page tour">
      <div className="tour-top">
        <span className="muted" aria-live="polite">
          {index + 1} de {SLIDES.length}
        </span>
        <button type="button" className="button small ghost" onClick={() => navigate('/')}>
          {last ? 'Fechar' : 'Pular'}
        </button>
      </div>
      <div className="tour-dots">
        {SLIDES.map((s, i) => (
          <button key={s.title} type="button" className={i <= index ? 'seen' : ''} aria-label={`Passo ${i + 1}: ${s.title}`} aria-current={i === index ? 'step' : undefined} onClick={() => go(i)} />
        ))}
      </div>

      <section className="tour-slide" key={index}>
        <h1 className="display" ref={heading} tabIndex={-1}>
          {slide.title}
        </h1>
        <p className="lead">{slide.lead}</p>
        {slide.body}
      </section>

      <div className="tour-actions">
        <button type="button" className="button ghost" disabled={index === 0} onClick={() => go(index - 1)}>
          Voltar
        </button>
        {last ? (
          <Link to="/lessons/1/lesetext" className="button primary">
            Começar pela lição 1
          </Link>
        ) : (
          <button type="button" className="button primary" onClick={() => go(index + 1)}>
            Próximo
          </button>
        )}
      </div>
    </div>
  )
}
