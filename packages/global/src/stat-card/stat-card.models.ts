export interface StatCardProps {
  title: string
  /** Valor já formatado (ex.: "R$ 1.053,00", "412"). */
  value: string
  /** Linha de apoio abaixo do valor (ex.: "62 vendas", "+6% sobre outubro"). */
  detail?: string
}
