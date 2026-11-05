export const percent = (value: number) => `${Math.round(value)}%`

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

export function delta(current: number, previous: number | undefined): string {
  if (previous === undefined) return ''
  const diff = Math.round(current - previous)
  if (diff === 0) return '='
  return diff > 0 ? `+${diff}` : `${diff}`
}
