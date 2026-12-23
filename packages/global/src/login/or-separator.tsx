import { Separator } from '@repo/shared'
import type { OrSeparatorProps } from './login.models'

/** Linha com texto no meio (ex.: "Ou continue com"). */
export const OrSeparator = ({ children }: OrSeparatorProps) => (
  <div className="flex items-center gap-3 text-sm text-muted-foreground">
    <Separator className="flex-1" />
    <span>{children}</span>
    <Separator className="flex-1" />
  </div>
)
