import type { PageHeaderProps } from './page-header.models'

/** Cabeçalho de página do protótipo: caminho, título de 28px e linha de apoio; ações alinhadas embaixo. */
export const PageHeader = ({ title, description, breadcrumb, actions }: PageHeaderProps) => (
  <header className="flex flex-wrap items-end justify-between gap-3">
    <div className="flex flex-col gap-1">
      {breadcrumb?.length ? (
        <nav aria-label="Você está em" className="flex gap-1.5 text-xs text-muted-foreground">
          {breadcrumb.map((trecho, indice) => (
            <span key={trecho} className="flex gap-1.5">
              {indice > 0 ? <span aria-hidden>/</span> : null}
              <span>{trecho}</span>
            </span>
          ))}
        </nav>
      ) : null}
      <h1 className="text-[28px] leading-[1.2] font-bold text-foreground">{title}</h1>
      {description ? <p className="text-[13px] text-muted-foreground">{description}</p> : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
  </header>
)
