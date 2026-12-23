import { Toaster, TooltipProvider } from '@repo/shared'
import { Outlet } from '@tanstack/react-router'

// Providers globais de UI. O layout do app logado fica em app-layout.tsx.
export const RootLayout = () => (
  <TooltipProvider>
    <Outlet />
    <Toaster />
  </TooltipProvider>
)
