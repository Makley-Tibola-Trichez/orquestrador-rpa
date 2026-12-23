import { LoginBrandPanel } from './login-brand-panel'
import { LoginForm } from './login-form'
import type { LoginSplitProps } from './login.models'
import { defaultLoginLabels } from './login-labels'
import { OrSeparator } from './or-separator'
import { SocialLoginButtons } from './social-login-buttons'

/** Login em duas colunas: formulário à esquerda e imagem à direita, só em telas grandes (shadcn login-02). */
export const LoginSplit = ({
  title = 'Entre na sua conta',
  description = 'Informe seu e-mail para acessar a sua conta',
  socialProviders = [],
  footer,
  brand,
  media,
  ...form
}: LoginSplitProps) => {
  const rotulo = { ...defaultLoginLabels, ...form.labels }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center font-bold text-foreground md:justify-start">{brand}</div>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-xs flex-col gap-6">
            <div className="flex flex-col items-center gap-1 text-center">
              <h1 className="text-2xl font-bold text-foreground">{title}</h1>
              <p className="text-sm text-balance text-muted-foreground">{description}</p>
            </div>
            <LoginForm {...form}>
              {socialProviders.length > 0 ? (
                <>
                  <OrSeparator>{rotulo.orContinueWith}</OrSeparator>
                  <SocialLoginButtons providers={socialProviders} />
                </>
              ) : null}
              {footer ? <p className="text-center text-sm text-muted-foreground">{footer}</p> : null}
            </LoginForm>
          </div>
        </div>
      </div>
      <div className="relative hidden bg-muted lg:block">{media ?? <LoginBrandPanel brand={brand} />}</div>
    </div>
  )
}
