---
name: frontend-stack
description: Define a stack oficial de front-end da equipe (React, Vite, Tailwind, CVA, shadcn, Lucide, TanStack, Zod, dayjs, Bun, Turborepo, OXC, Vitest) e as libs proibidas. Use ao iniciar projeto, adicionar dependência ou escolher uma lib.
---

# Stack de front-end

Esta skill define quais tecnologias são aprovadas e quais são proibidas. Como usar cada uma está em `frontend-padroes`, `frontend-dados` e `frontend-components`, e onde ficam os arquivos está em `frontend-arquitetura`.

## Stack aprovada

| Área | Tecnologia | Uso obrigatório |
|---|---|---|
| Linguagem | TypeScript (latest) | Todo código novo, com `strict` ligado |
| UI | React 19 | Toda interface |
| Build | Vite (latest), com Rolldown | Bundle e dev server |
| Compilador React | React Compiler | Otimização automática de renderização no build |
| Estilo | Tailwind CSS v4 | Única forma de estilizar. Tokens e regras visuais em `Design.md` (raiz do repositório) |
| Fonte | Inter (`@fontsource-variable/inter`) | Única família de texto |
| Variantes de componente | CVA (class-variance-authority) | Variantes de classes em componentes |
| Componentes base | shadcn/ui sobre Base UI (`@base-ui/react`) | Ponto de partida para componentes de UI. Radix não é usado em código novo |
| Ícones | Lucide (`lucide-react`) | Todos os ícones da interface |
| Roteamento | TanStack Router | Todas as rotas |
| Dados do servidor | TanStack Query (React Query) | Toda leitura e escrita de API |
| Estado global de UI | Zustand | Estado de interface compartilhado entre telas, que não vem da API |
| Requisições HTTP | Eden Treaty (`@elysiajs/eden`) | Único cliente HTTP para o backend, tipado a partir de `@saas/server` e configurado em `src/lib/http` |
| Notificações | sonner | Toasts, via wrapper em `src/lib/sonner.ts` |
| Classes CSS | `cn` | Combinação de classes com resolução de conflitos do Tailwind |
| Calendário | react-day-picker | Base do `Calendar` e do `DatePicker` do shadcn |
| Validação | Zod | Schemas de runtime (API, formulários, env) |
| Datas | dayjs | Toda manipulação e formatação de datas |
| Formulários | react-hook-form + `@hookform/resolvers/zod` | Todo formulário |
| Testes | Vitest (última versão compatível com o Rolldown usado pelo Vite) | Testes unitários de utilitários e execução das stories como testes de componentes |
| Lint e formatação | OXC (oxlint e oxfmt) | Lint e formatação do projeto |
| Documentação e testes de componentes | Storybook (latest), com o addon de Vitest | Documentação visual e testes de componentes visuais |
| Testes e2e | Playwright | Fluxos completos no navegador, sempre com a API mockada |
| Pacotes | Bun | Instalação e execução de scripts |
| Monorepo | Turborepo | Orquestração de tarefas entre pacotes |
| Módulos | ESM exclusivamente | Proibido CommonJS (`require`, `module.exports`) |

## Regras

- Use Bun para instalar dependências e rodar scripts. Não crie `package-lock.json` nem `yarn.lock`.
- Dependência nova exige justificativa no pull request e precisa ser aprovada se não estiver na tabela acima.
- Versões: use a versão estável mais recente de cada ferramenta marcada como `latest`. Não fixe versões antigas sem motivo registrado.
- Vitest: use a versão mais recente compatível com o Rolldown. Ao atualizar o Vite ou o Rolldown, confira a compatibilidade antes de subir a versão do Vitest.
- React Compiler: deve estar ativado no build do Vite.
- Custo de bundle: ao propor uma dependência nova, avalie o tamanho que ela adiciona (ver `frontend-performance`).

## Proibido

- **Moment.js.** Use `dayjs`.
- **CSS-in-JS** (styled-components, Emotion, Stitches e similares).
- **Qualquer forma de estilo fora de Tailwind + CVA**: CSS Modules, Sass, Less, estilos inline com objetos `style` para layout, e arquivos `.css` novos com regras de componente. Exceção: o arquivo global de entrada que importa o Tailwind.
- **React Router** em código novo. Use TanStack Router.
- **Modo escuro**: classes `dark:`, bloco `.dark` e `@custom-variant dark`. O modo escuro não existe neste produto (ver `Design.md`).
- **Manrope e fontes via Google Fonts**. Use Inter.
- **Radix UI** (`@radix-ui/*`) em código novo. Use Base UI. Fora a migração em andamento, nenhum componente novo nasce em Radix.
- **Outras bibliotecas de ícones** (Font Awesome, Material Icons, react-icons e similares). Use Lucide.

## Fontes de verdade

Quando esta skill e o repositório divergirem em fatos como versões, vale o repositório:

- Dependências e versões instaladas: `package.json` da raiz e de cada pacote do monorepo.
- Configuração de build: `vite.config.ts`.
- Configuração do Turborepo: `turbo.json`.
- Configuração de lint e formatação: arquivos de configuração do OXC na raiz.

Se a dependência necessária não estiver nesta lista, pare e pergunte antes de instalar.
