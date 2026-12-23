import type { ReactNode } from 'react'

export interface FieldProps {
  label: string
  /** id do controle, ligado ao label por htmlFor. */
  htmlFor: string
  required?: boolean
  error?: string
  /** Quantas colunas (de 6) o campo ocupa no desktop dentro de FormSection. */
  span?: 2 | 3 | 6
  children: ReactNode
}
