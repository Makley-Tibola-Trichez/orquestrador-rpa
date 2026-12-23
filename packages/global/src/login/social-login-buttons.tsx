import { Button } from '@repo/shared'
import type { SocialLoginButtonsProps } from './login.models'

export const SocialLoginButtons = ({ providers, layout = 'stack' }: SocialLoginButtonsProps) => {
  if (providers.length === 0) return null

  return (
    <div className={layout === 'grid' ? 'grid grid-cols-3 gap-3' : 'flex flex-col gap-3'}>
      {providers.map((provedor) => (
        <Button
          key={provedor.id}
          type="button"
          variant="outline"
          aria-label={layout === 'grid' ? provedor.label : undefined}
          onClick={provedor.onClick}
        >
          {provedor.icon}
          {layout === 'grid' ? null : provedor.label}
        </Button>
      ))}
    </div>
  )
}
