import type { LoginBrandPanelProps } from './login.models'

/** Painel padrão do lado da imagem nos layouts de login: gradiente da marca. Troque por uma imagem via `media`. */
export const LoginBrandPanel = ({ brand, headline }: LoginBrandPanelProps) => (
  <div className="relative flex h-full min-h-48 flex-col justify-between overflow-hidden bg-linear-to-br from-primary to-primary-darkest p-8 text-primary-foreground">
    <div aria-hidden className="absolute -top-24 -right-24 size-72 rounded-full bg-white/10" />
    <div aria-hidden className="absolute -bottom-32 -left-16 size-80 rounded-full bg-white/10" />
    <div className="relative text-lg font-bold [&>*]:text-inherit!">{brand}</div>
    {headline ? (
      <p className="relative max-w-sm text-2xl leading-tight font-bold text-balance">{headline}</p>
    ) : null}
  </div>
)
