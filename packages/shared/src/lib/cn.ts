import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * O tailwind-merge precisa conhecer os raios e sombras semânticos do contrato de tokens
 * (packages/tokens/src/base.css), senão `rounded-card` ou `shadow-low` não seriam
 * reconhecidos como conflito com outro raio ou sombra.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ['badge', 'input', 'menu-item', 'card', 'menu', 'dialog', 'button', 'button-round'],
      shadow: ['low', 'medium', 'high', 'highest'],
    },
  },
})

/** Combina classes do Tailwind resolvendo conflitos. */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
