import type { VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import type { buttonVariants } from './button-variants'

// Props próprias do design system: semânticas, nunca valores de estilo
export interface ButtonOwnProps extends VariantProps<typeof buttonVariants> {
  loading?: boolean
}

// Herda os atributos nativos de <button>, removendo os que as props próprias sobrescrevem
export interface ButtonProps extends ButtonOwnProps, Omit<ComponentProps<'button'>, keyof ButtonOwnProps> {}
