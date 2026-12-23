import { createContext, useContext } from 'react'
import type { SidebarContextProps } from './sidebar.models'

export const SidebarContext = createContext<SidebarContextProps | null>(null)

export const useSidebar = () => {
  const context = useContext(SidebarContext)
  if (!context) throw new Error('useSidebar deve ser usado dentro de SidebarProvider')
  return context
}
