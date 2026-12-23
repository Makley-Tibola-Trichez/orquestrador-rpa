import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@repo/shared'
import type { AppShellItensProps } from './app-shell.models'

/** Lista de links de um grupo do menu lateral. */
export const AppShellItens = ({ items }: AppShellItensProps) => (
  <SidebarMenu>
    {items.map(({ label, icon: Icone, link, active }) => (
      <SidebarMenuItem key={label}>
        <SidebarMenuButton render={link} isActive={active} aria-current={active ? 'page' : undefined}>
          <Icone aria-hidden />
          <span>{label}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ))}
  </SidebarMenu>
)
