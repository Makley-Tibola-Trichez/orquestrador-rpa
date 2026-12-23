import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  /** Linha de apoio abaixo do título (ex.: "Clínica Aurora · Unidade Jardins"). */
  description?: string
  /** Caminho exibido acima do título (ex.: ["Organização", "Equipe"]). */
  breadcrumb?: string[]
  /** Ações da página, à direita do título (ex.: botão primário). */
  actions?: ReactNode
}
