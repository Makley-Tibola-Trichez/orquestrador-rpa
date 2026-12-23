import type { FormSectionProps } from './form-section.models'

/** Bloco de formulário com título e grade de campos responsiva. */
export const FormSection = ({ title, children }: FormSectionProps) => (
  <section className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0">
    <h2 className="text-lg font-bold text-foreground">{title}</h2>
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">{children}</div>
  </section>
)
