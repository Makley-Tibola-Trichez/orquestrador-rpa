import type { ReactNode } from 'react'

export interface LoginValues {
  email: string
  password: string
}

export interface LoginLabels {
  email: string
  emailPlaceholder: string
  password: string
  submit: string
  submitting: string
  orContinueWith: string
}

export interface SocialProvider {
  id: string
  /** Texto do botão (também é o nome acessível quando só o ícone aparece). */
  label: string
  icon: ReactNode
  onClick: () => void
}

export interface LoginFormProps {
  /** Chamado com e-mail e senha quando o formulário passa na validação nativa do navegador. */
  onSubmit: (values: LoginValues) => void | Promise<void>
  isSubmitting?: boolean
  /** Erro geral do login (ex.: "E-mail ou senha incorretos."). */
  error?: string
  emailError?: string
  passwordError?: string
  /** Link "Esqueceu a senha?", ao lado do rótulo da senha. Passe o Link do seu roteador. */
  forgotPassword?: ReactNode
  labels?: Partial<LoginLabels>
  /** Conteúdo depois do botão Entrar (ex.: login social e "Ainda não tem conta?"). */
  children?: ReactNode
}

/** Props comuns dos layouts de login. */
export interface LoginLayoutProps extends Omit<LoginFormProps, 'children'> {
  title?: string
  description?: string
  /** Botões de login social (Google, Apple...). */
  socialProviders?: SocialProvider[]
  /** Texto final, normalmente "Ainda não tem conta? Cadastre-se" com o link do seu roteador. */
  footer?: ReactNode
}

export interface LoginSplitProps extends LoginLayoutProps {
  /** Marca no canto superior (logo + nome). */
  brand?: ReactNode
  /** Painel do lado direito (imagem, ilustração). Padrão: painel lilás da marca. */
  media?: ReactNode
}

export interface LoginWithImageProps extends LoginLayoutProps {
  /** Painel do lado direito (imagem, ilustração). Padrão: painel lilás da marca. */
  media?: ReactNode
  /** Texto abaixo do cartão (ex.: aceite dos termos de uso e da política de privacidade). */
  terms?: ReactNode
}

export interface LoginBrandPanelProps {
  /** Nome ou logo da marca. */
  brand?: ReactNode
  /** Frase de destaque. */
  headline?: string
}

export interface SocialLoginButtonsProps {
  providers: SocialProvider[]
  /** `stack`: um botão por linha, com texto. `grid`: só ícones, lado a lado. */
  layout?: 'stack' | 'grid'
}

export interface OrSeparatorProps {
  children: ReactNode
}
