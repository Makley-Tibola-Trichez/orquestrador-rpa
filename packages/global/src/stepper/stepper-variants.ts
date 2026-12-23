import { cva } from 'class-variance-authority'

/** Etapa: a linha à esquerda liga ao círculo anterior e fica primária quando a etapa já foi alcançada. */
export const stepVariants = cva(
  [
    'relative flex min-w-0 flex-col items-center gap-2 text-center',
    'before:absolute before:top-[13px] before:right-1/2 before:-left-1/2 before:h-0.5 first:before:hidden',
  ],
  {
    variants: {
      state: {
        done: 'before:bg-primary',
        current: 'before:bg-primary',
        upcoming: 'before:bg-border',
      },
    },
  },
)

export const stepNumberVariants = cva(
  'relative z-10 inline-flex size-7 items-center justify-center rounded-full border-2 text-[13px] font-bold',
  {
    variants: {
      state: {
        done: 'border-primary bg-primary-lightest text-primary-darkest',
        current: 'border-primary bg-primary text-primary-foreground',
        upcoming: 'border-input bg-background text-muted-foreground',
      },
    },
  },
)

export const stepTitleVariants = cva('text-[13px] font-semibold', {
  variants: {
    state: {
      done: 'text-foreground',
      current: 'text-foreground',
      upcoming: 'text-muted-foreground',
    },
  },
})
