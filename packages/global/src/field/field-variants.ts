import { cva } from 'class-variance-authority'

export const fieldVariants = cva('flex flex-col gap-2', {
  variants: {
    span: {
      2: 'lg:col-span-2',
      3: 'md:col-span-1 lg:col-span-3',
      6: 'md:col-span-2 lg:col-span-6',
    },
  },
  defaultVariants: { span: 2 },
})
