---
name: frontend-components
description: Define como construir a interface - Tailwind, CVA, shadcn, ícones Lucide, formulários, estados de tela, error boundaries, stories e testes de componentes visuais. Use ao criar ou alterar componentes visuais, telas, formulários ou estilos.
---

# Componentes e interface

Esta skill define como construir a parte visual. Para onde cada arquivo vai, use `frontend-arquitetura`. Para regras gerais de código (props, hooks, `const`, early return, testes), use `frontend-padroes`. Para chamadas de API e notificações de submissão, use `frontend-dados`. Para carregamento e bundle, use `frontend-performance`.

## Estilo

- **Antes de criar ou alterar qualquer UI, leia `Design.md`** (raiz do repositório): tokens de cor, raio, espaçamento, tipografia e sombra, regras de uso, componentes e acessibilidade. Nunca escreva `#hex`, `rgb()` nem raio ou sombra arbitrários; use os tokens definidos em `src/index.css`.

- Todo estilo é feito com Tailwind. O sistema é só claro: não use classes `dark:`. As variantes de um componente são declaradas com CVA, e não com condicionais de string no `className`.
- Antes de criar um componente, verifique se o shadcn já oferece um equivalente em `src/components/ui`.
- Os arquivos do shadcn em `src/components/ui` podem ter mais de um componente, como vêm do shadcn. É a única exceção à regra de um componente por arquivo (ver `frontend-padroes`).
- **shadcn sobre Base UI.** Os primitivos vêm de `@base-ui/react`, nunca de Radix. O registry do shadcn só publica a variante Radix, então o componente é portado do código-fonte real do shadcn: troca-se só o primitivo (import e seletor de estado, ex.: `data-[state=on]` vira `data-pressed`) e mantêm-se `cva`, variantes e classes originais. Para migrar um componente existente, use a skill `migrate-radix-to-base`.
- Componentes de `src/components/ui` não recebem regra de negócio. Para isso, crie um wrapper em `src/components`.
- Extensões ao shadcn original (ex.: `variant="destructive"` em `DropdownMenuItem`, `DialogBody`) são permitidas quando intencionais e ganham um comentário explicando a diferença.
- Composição via `render` prop (Base UI), nunca `asChild`. React 19: `ref` como prop, sem `forwardRef`, salvo exigência de lib externa.
- `<select>` nativo é proibido, dentro ou fora de formulário. Use o `Select` de `src/components/ui`.
- Ação ou CTA usa `Button` ou `LinkButton` (`src/components/ui/button.tsx`), nunca `<button>` cru. `<button>` cru só vale para elemento clicável com layout totalmente próprio (card de seleção, célula de calendário, aba).
- Nenhum componente passa de ~120 linhas nem carrega estilização pesada: extraia lógica para hook e variantes para CVA.
- Modais partem de `components/ui/dialog.tsx` (conteúdo comum) ou `components/ui/alert-dialog.tsx` (ação destrutiva). Nunca monte overlay na mão com `<div className="fixed inset-0">`.
- Os ícones vêm do `lucide-react`, importados por nome.

```ts
// src/components/ui/badge-variants.ts
import { cva } from 'class-variance-authority'

export const badgeVariants = cva('inline-flex items-center rounded px-2 py-1 text-xs', {
  variants: {
    tone: {
      neutral: 'bg-muted text-foreground',
      destructive: 'bg-destructive-soft text-destructive',
    },
  },
  defaultVariants: { tone: 'neutral' },
})

// src/components/ui/badge.models.ts
import type { VariantProps } from 'class-variance-authority'
import type { PropsWithChildren } from 'react'
import type { badgeVariants } from './badge-variants'

export interface BadgeProps extends PropsWithChildren, VariantProps<typeof badgeVariants> {}

// src/components/ui/badge.tsx
import { badgeVariants } from './badge-variants'
import type { BadgeProps } from './badge.models'

export const Badge = ({ tone, children }: BadgeProps) => (
  <span className={badgeVariants({ tone })}>{children}</span>
)
```

## Formulários

- Todo formulário usa `useForm` com `zodResolver`. O schema vem de `schemas/` do módulo.
- Estado de formulário fica totalmente no react-hook-form. Componentes internos do formulário acessam o estado por `useFormContext`.
- Campos de formulário vêm de `src/components/form` (`Input`, `Textarea`, `Select`, `DatePicker`, `Checkbox` etc.), já ligados ao react-hook-form (`useController`, label, erro e máscara embutidos). Nunca use os primitivos de `src/components/ui` direto em formulário; fora de formulário (ex.: filtro de busca com estado próprio) eles são aceitos.
- Campos reutilizáveis com validação específica viram componentes em `src/components/form`.
- Nomes de campo em português, camelCase (ex.: `nomeCompleto`).
- Formulário de várias etapas: um componente por etapa, um pai controlando a navegação, e validação por etapa com `form.trigger(camposDaEtapa)`.
  - O mapa etapa → campos fica **dentro do namespace do formulário** (`FormOrganizacao.etapas`; ver `frontend-padroes`) e é a fonte única do "Continuar" e de voltar à etapa com erro.
  - O `Form` valida o **schema inteiro** no envio (`handleSubmit`). Por isso o botão de avançar nunca é `type="submit"`: ele é `type="button"`, chama o `handleAvancar` do hook, que faz o `trigger` só dos campos da etapa e muda de etapa. Com `submit`, o `handleAvancar` nem roda enquanto houver erro em etapa futura.
  - Só a última etapa tem botão `type="submit"`, e o `onSubmit` do `Form` recebe o `handleEnviar` do hook, que grava direto, sem repassar por `handleAvancar`.
  - Passe `onInvalid={handleInvalido}` ao `Form`: se o envio acusar erro de campo de outra etapa (ex.: regra entre campos de etapas diferentes), volte para a primeira etapa com erro (`primeiraEtapaComErro`, em `src/lib/etapas.ts`). Sem isso o erro some, porque o campo não está na tela.
  - Os botões de avançar e de enviar ficam no mesmo lugar e por isso levam `key` diferentes (`key="continuar"`, `key="enviar"`). Sem as chaves, o React reaproveita o mesmo `<button>` e troca o `type` para `submit` ainda durante o clique em "Continuar" da penúltima etapa, e o formulário é enviado sozinho.
  - Nas etapas sem botão de envio, Enter num campo não avança; isso é aceito.
- `defaultValues` assíncrono vem de `queryClient.ensureQueryData(...)`. Síncrono, de props, vai direto no `useForm`.
- A lógica do formulário (schema, `useForm`, `handleSubmit`) fica no hook, nunca no componente.
- Submissão de POST, PUT ou PATCH exige notificação de sucesso ou erro (ver `frontend-dados`).

## Confirmação de ação destrutiva

Toda ação destrutiva ou difícil de reverter (excluir, mesmo com soft delete) passa por um `ConfirmDialog` (`src/components/confirm-dialog.tsx`), construído sobre `ui/alert-dialog.tsx`. Nunca dispara direto no clique.

- Título curto ("Excluir pacote?") e descrição breve com a consequência.
- Rodapé alinhado à direita: **Confirmar** (`variant="destructive"`) primeiro, **Cancelar** (`ghost` ou `outline`) depois.
- Props: `title`, `description`, `confirmLabel`, `cancelLabel` (padrões "Confirmar"/"Cancelar"), `onConfirm`, `onClose`, `loading` (desabilita os botões e troca o texto do confirmar durante a mutation).
- `onConfirm` é assíncrono e recebe o `handleConfirmarExclusao` do hook da tela. O `ConfirmDialog` não conhece a API e nunca controla a própria visibilidade.

## Ações de linha em tabela

Mais de uma ação por linha vira menu, nunca botões soltos na célula: `RowActionsMenu` (`src/components/row-actions-menu.tsx`), botão de três pontos sobre `ui/dropdown-menu.tsx`. Uma única ação pode ser link ou botão direto.

- Navegação usa `<DropdownMenuItem render={<Link ... />} />`. Ação de clique usa `onClick={handleExcluir}` (funções de evento levam `handle`; ver `frontend-padroes`).
- Ordem: comuns e seguras primeiro (ver, editar), reversíveis no meio (ativar/inativar), destrutiva por último, separada por `DropdownMenuSeparator` e com `variant="destructive"`. A destrutiva só abre o `ConfirmDialog`.

## Estados de tela

- Toda tela com dados remotos trata loading, erro e vazio, usando early return (ver `frontend-padroes`).
- **Error boundary de aplicação:** captura bugs e mostra uma tela de erro com opção de recarregar.
- **Error boundary de 404:** mostra a tela de não encontrado com ação de voltar para a tela anterior.
- **Loading de lazy loading:** toda rota ou componente carregado com `lazy` tem um fallback de loading.

## Stories e testes de componentes

A story é, ao mesmo tempo, a documentação e o teste do componente visual.

- Todo componente de `src/components` tem uma story ao lado dele (`<nome>.stories.tsx`).
- A story cobre os estados relevantes: padrão, variantes, desabilitado, erro e carregando, quando existirem.
- Cada story é um caso de teste, executado com Vitest pelo addon de Vitest do Storybook.
- Comportamento (clique, digitação, abrir um modal) é testado com `play` dentro da story.
- Componentes visuais não têm arquivo em `__tests__/`. O teste é a própria story.
- Componentes de módulos não exigem story, mas ganham uma quando são de apresentação e têm variações de estado.
- Hooks não têm testes por enquanto (ver `frontend-padroes`).
