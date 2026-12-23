import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
} from '@repo/shared'
import { AppShellItens } from './app-shell-itens'
import type { AppShellProps } from './app-shell.models'

/**
 * Layout de aplicação: menu lateral de 256px sobre o fundo da sidebar e o conteúdo num cartão recuado
 * (variante `inset`). Não conhece rotas nem dados: recebe o topo, a ação principal e os grupos por props.
 */
export const AppShell = ({ header, action, navGroups, bottomItems, footer, children }: AppShellProps) => (
  <SidebarProvider>
    <Sidebar variant="inset" collapsible="offcanvas" aria-label="Menu lateral">
      <SidebarHeader>{header}</SidebarHeader>
      <SidebarContent>
        {navGroups.map((grupo, indice) => (
          <SidebarGroup key={grupo.ariaLabel}>
            {indice === 0 && action ? (
              <SidebarMenuButton
                render={action.link}
                className="mb-2 bg-primary text-primary-foreground hover:bg-primary-dark hover:text-primary-foreground active:bg-primary-dark active:text-primary-foreground"
              >
                <action.icon aria-hidden />
                <span>{action.label}</span>
              </SidebarMenuButton>
            ) : null}
            {grupo.label ? <SidebarGroupLabel>{grupo.label}</SidebarGroupLabel> : null}
            <nav aria-label={grupo.ariaLabel}>
              <AppShellItens items={grupo.items} />
            </nav>
          </SidebarGroup>
        ))}
        {bottomItems?.length ? (
          <SidebarGroup className="mt-auto">
            <nav aria-label="Secundária">
              <AppShellItens items={bottomItems} />
            </nav>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
      {footer ? <SidebarFooter>{footer}</SidebarFooter> : null}
    </Sidebar>
    <SidebarInset>
      <div className="p-2 md:hidden">
        <SidebarTrigger />
      </div>
      <div className="flex flex-1 flex-col px-4 py-6 md:px-8">{children}</div>
    </SidebarInset>
  </SidebarProvider>
)
