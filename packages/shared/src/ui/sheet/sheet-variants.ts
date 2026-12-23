import { cva } from 'class-variance-authority'

export const sheetVariants = cva(
  'fixed z-50 flex flex-col gap-4 bg-popover p-6 text-popover-foreground shadow-high outline-none transition-transform duration-200',
  {
    variants: {
      side: {
        right:
          'inset-y-0 right-0 h-full w-3/4 max-w-sm data-ending-style:translate-x-full data-starting-style:translate-x-full',
        left: 'inset-y-0 left-0 h-full w-3/4 max-w-sm data-ending-style:-translate-x-full data-starting-style:-translate-x-full',
        bottom:
          'inset-x-0 bottom-0 max-h-[85vh] rounded-t-dialog data-ending-style:translate-y-full data-starting-style:translate-y-full',
      },
    },
    defaultVariants: { side: 'right' },
  },
)
