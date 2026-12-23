import { Alert, AlertDescription, Button, Input, Label, PasswordInput } from '@repo/shared'
import { Field } from '../field/field'
import { defaultLoginLabels } from './login-labels'
import type { LoginFormProps } from './login.models'

/**
 * Campos de login: e-mail, senha e botão Entrar. Quem usa define o que acontece no envio, a validação
 * além da nativa e o conteúdo extra (`children`): login social, cadastro etc.
 */
export const LoginForm = ({
  onSubmit,
  isSubmitting = false,
  error,
  emailError,
  passwordError,
  forgotPassword,
  labels,
  children,
}: LoginFormProps) => {
  const texto = { ...defaultLoginLabels, ...labels }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(evento) => {
        evento.preventDefault()
        const dados = new FormData(evento.currentTarget)
        void onSubmit({
          email: String(dados.get('email') ?? ''),
          password: String(dados.get('password') ?? ''),
        })
      }}
    >
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Field label={texto.email} htmlFor="login-email" error={emailError} span={6}>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          placeholder={texto.emailPlaceholder}
          required
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? 'login-email-erro' : undefined}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="login-password">{texto.password}</Label>
          {forgotPassword ? <span className="text-sm">{forgotPassword}</span> : null}
        </div>
        <PasswordInput
          id="login-password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={passwordError ? true : undefined}
          aria-describedby={passwordError ? 'login-password-erro' : undefined}
        />
        {passwordError ? (
          <p id="login-password-erro" className="text-xs text-destructive">
            {passwordError}
          </p>
        ) : null}
      </div>
      <Button type="submit" loading={isSubmitting}>
        {isSubmitting ? texto.submitting : texto.submit}
      </Button>
      {children}
    </form>
  )
}
