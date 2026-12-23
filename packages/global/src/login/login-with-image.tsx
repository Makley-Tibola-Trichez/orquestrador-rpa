import { Card, CardContent } from '@repo/shared'
import { LoginBrandPanel } from './login-brand-panel'
import { LoginForm } from './login-form'
import type { LoginWithImageProps } from './login.models'
import { defaultLoginLabels } from './login-labels'
import { OrSeparator } from './or-separator'
import { SocialLoginButtons } from './social-login-buttons'

/** Login em cartão com imagem ao lado, sobre fundo muted, com aceite dos termos abaixo (shadcn login-04). */
export const LoginWithImage = ({
  title = 'Bem-vindo de volta',
  description = 'Entre na sua conta',
  socialProviders = [],
  footer,
  media,
  terms,
  ...form
}: LoginWithImageProps) => {
  const rotulo = { ...defaultLoginLabels, ...form.labels }

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6 md:max-w-4xl">
        <Card className="overflow-hidden p-0">
          <CardContent className="grid p-0 md:grid-cols-2">
            <div className="flex flex-col gap-6 p-6 md:p-8">
              <div className="flex flex-col items-center gap-2 text-center">
                <h1 className="text-2xl font-bold text-foreground">{title}</h1>
                <p className="text-balance text-muted-foreground">{description}</p>
              </div>
              <LoginForm {...form}>
                {socialProviders.length > 0 ? (
                  <>
                    <OrSeparator>{rotulo.orContinueWith}</OrSeparator>
                    <SocialLoginButtons providers={socialProviders} layout="grid" />
                  </>
                ) : null}
                {footer ? <p className="text-center text-sm text-muted-foreground">{footer}</p> : null}
              </LoginForm>
            </div>
            <div className="relative hidden bg-muted md:block">{media ?? <LoginBrandPanel />}</div>
          </CardContent>
        </Card>
        {terms ? <p className="px-6 text-center text-xs text-muted-foreground">{terms}</p> : null}
      </div>
    </div>
  )
}
