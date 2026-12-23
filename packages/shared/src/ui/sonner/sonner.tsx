import { Toaster as Sonner, type ToasterProps } from 'sonner'

// Porte do shadcn/ui. Os toasts são disparados pelo wrapper src/lib/sonner.ts do app.
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-right"
      toastOptions={{
        classNames: {
          toast: 'rounded-card! shadow-high! font-sans!',
          success: 'bg-success-soft! text-foreground! border-success/20!',
          error: 'bg-destructive-soft! text-foreground! border-destructive/20!',
          warning: 'bg-warning-soft! text-foreground!',
          info: 'bg-info-soft! text-foreground!',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
