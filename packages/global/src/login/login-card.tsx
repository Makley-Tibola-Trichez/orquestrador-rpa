import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@repo/shared'
import { LoginForm } from './login-form'
import type { LoginLayoutProps } from './login.models'
import { defaultLoginLabels } from './login-labels'
import { OrSeparator } from './or-separator'
import { SocialLoginButtons } from './social-login-buttons'

/** Login em cartão centralizado na tela (shadcn login-01). */
export const LoginCard = ({
  title = 'Entre na sua conta',
  description = 'Informe seu e-mail para acessar a sua conta',
  socialProviders = [],
  footer,
  ...form
}: LoginLayoutProps) => {
  const rotulo = { ...defaultLoginLabels, ...form.labels }

  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm {...form}>
              {socialProviders.length > 0 ? (
                <>
                  <OrSeparator>{rotulo.orContinueWith}</OrSeparator>
                  <SocialLoginButtons providers={socialProviders} />
                </>
              ) : null}
              {footer ? <p className="text-center text-sm text-muted-foreground">{footer}</p> : null}
            </LoginForm>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
