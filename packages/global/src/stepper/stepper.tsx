import { Check } from 'lucide-react'
import { stepNumberVariants, stepTitleVariants, stepVariants } from './stepper-variants'
import type { StepperProps } from './stepper.models'

const estado = (indice: number, atual: number) => {
  if (indice < atual) return 'done'
  if (indice === atual) return 'current'
  return 'upcoming'
}

/** Indicador de etapas de um fluxo (onboarding, cadastro): círculos numerados ligados por uma linha. */
export const Stepper = ({ steps, current }: StepperProps) => (
  <ol
    aria-label="Etapas"
    className="grid list-none"
    style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
  >
    {steps.map((titulo, indice) => {
      const state = estado(indice, current)
      return (
        <li
          key={titulo}
          className={stepVariants({ state })}
          aria-current={state === 'current' ? 'step' : undefined}
        >
          <span className={stepNumberVariants({ state })}>
            {state === 'done' ? (
              <Check className="size-3.5" strokeWidth={3} aria-label="Concluída" />
            ) : (
              indice + 1
            )}
          </span>
          <span className={stepTitleVariants({ state })}>{titulo}</span>
        </li>
      )
    })}
  </ol>
)
