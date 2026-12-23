import type { LucideIcon } from 'lucide-react'
import type { PropsWithChildren, ReactElement, ReactNode } from 'react'

export interface AppShellNavItem {
  label: string
  icon: LucideIcon
  /** Elemento de link renderizado no lugar do botão (ex.: `<a href>` ou o `Link` do router). */
  link: ReactElement
  active?: boolean
}

export interface AppShellNavGroup {
  /** Rótulo do grupo (ex.: "Catálogo"). Sem rótulo, o grupo é o menu principal. */
  label?: string
  /** Nome acessível do `<nav>` do grupo. */
  ariaLabel: string
  items: AppShellNavItem[]
}

export interface AppShellItensProps {
  items: AppShellNavItem[]
}

export interface AppShellAction {
  label: string
  icon: LucideIcon
  link: ReactElement
}

export interface AppShellProps extends PropsWithChildren {
  /** Topo do menu lateral: em geral, o botão que abre o menu de unidade, organização e conta. */
  header: ReactNode
  /** Ação principal em destaque, acima do menu (ex.: "Novo agendamento"). */
  action?: AppShellAction
  navGroups: AppShellNavGroup[]
  /** Itens presos ao fim do menu (ex.: "Ajuda"). */
  bottomItems?: AppShellNavItem[]
  /** Conteúdo do rodapé do menu lateral (ex.: uso do plano). */
  footer?: ReactNode
}
