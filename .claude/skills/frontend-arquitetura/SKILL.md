---
name: frontend-arquitetura
description: Define onde cada arquivo e pasta deve ficar em projetos de front-end da equipe, em projeto único e em monorepo. Use ao criar arquivo, pasta ou módulo novos, ou ao decidir onde um código deve morar.
---

# Arquitetura de pastas e arquivos

Esta skill define onde cada arquivo fica e como é nomeado. Para escolher bibliotecas, use `frontend-stack`. Para como escrever o código, use `frontend-padroes`.

## Antes de criar qualquer arquivo

1. Procure `apps/` ou `packages/` na raiz, ou o campo `workspaces` no `package.json` da raiz.
2. Se existir, o projeto é monorepo: use a seção **Monorepo**.
3. Se houver apenas `src/` na raiz, o projeto é um app único: use a seção **Projeto único**.
4. Na dúvida, pergunte antes de criar pastas.

## Princípios gerais

- Organize o código por módulo de domínio dentro de `src/modules/`.
- Código só vai para um pacote compartilhado quando for usado por mais de um app. Enquanto houver um único consumidor, ele fica no app.
- **Dependências entre módulos**
  - Um módulo só importa de outro pelo `index.ts` público dele. Importar arquivos internos (`api/`, `schemas/`, `hooks/`, `components/`) de outro módulo é proibido.
  - As dependências formam um grafo sem ciclos. Se `A` importa `B` e `B` não importa `A`, a importação é liberada, sempre pelo `index.ts` de `B`.
  - Se `A` e `B` dependem um do outro, o código em comum sai dos dois e vai para um módulo `C`, que é `src/modules/shared` no projeto único ou `packages/shared` no monorepo. O `C` contém só o que os dois precisam (tipos, schemas, funções de API) e nunca importa de `A` ou de `B`. Ciclos de importação são proibidos porque, no ESM, podem resultar em valores `undefined` em tempo de execução.
  - Um módulo não reimplementa regra de negócio de outro. Ele usa o que o dono expõe.
- **O que o `index.ts` expõe:** tipos, hooks de dados, chaves de cache do TanStack Query e funções de API que outros módulos precisam para montar suas lógicas. Componentes internos do módulo não são expostos. Só entra no `index.ts` o componente que um consumidor de fora precisa montar: uma rota em `src/routes`, outro módulo ou um host em `src/components` (ex.: `DialogHost`, que carrega o diálogo com `lazy` e `import('~/modules/<modulo>')`). O `index.ts` só reexporta, sem executar código.
- Barrel files (`index.ts`) existem somente dentro de `src/modules/` e expõem apenas o que é compartilhado entre módulos. Não criar barrel em `src/components/`, `src/lib/` ou outras pastas.
- Nomes de arquivos e pastas em kebab-case (ex.: `lista-clientes.tsx`, `use-clientes.ts`). O nome do export do componente segue PascalCase.
- Arquivos de schema e tipagem terminam em `.models.ts`.
  - Props e tipos de um componente ou hook ficam em `<nome>.models.ts` ao lado dele (ex.: `lista-clientes.models.ts`).
  - A pasta `schemas/` do módulo guarda apenas as validações gerais do módulo: schemas Zod e os tipos derivados deles (ex.: `cliente.models.ts`). Schemas de formulário usam um `namespace` por formulário, com `schema`, `Input` e `Output` (ex.: `FormCliente.schema`, `FormCliente.Input`; ver `frontend-padroes`). Quando o schema vem de um package, ele é importado dentro do namespace; quando não, é criado nele.
- Stories do Storybook ficam ao lado do componente, com o sufixo `.stories.tsx` (ex.: `button.stories.tsx`).
- Imports internos usam o alias `~`, que aponta para o `src/` do app. O alias é configurado no `tsconfig.json` (campo `paths`) e no `vite.config.ts` (campo `resolve.alias`). Pacotes compartilhados são importados pelo nome do pacote, nunca pelo alias.
- Stores globais da aplicação ficam em `src/store`. Estado de escopo de uma tela ou fluxo usa Context, não store global.
- **Dialog global de cadastro:** diálogos que precisam abrir de qualquer lugar do app (ex.: cadastro de cliente, procedimento, pacote) usam um store global em `src/store` (união discriminada por tipo, uma action por diálogo e `fechar`) e um `DialogHost` em `src/components`, montado uma vez no layout raiz e que carrega cada diálogo com `lazy`. Quem abre só chama a action. Seletores leem um campo ou action por vez.
- Cada Context fica em sua própria pasta dentro de `contexts/` do módulo, junto com o provider, o hook auxiliar `use<Nome>Store` e os tipos (`<nome>.models.ts`). O hook de seletor que consome o Context fica em `hooks/`.
- Configuração de libs e adapters fica em `src/lib` (ex.: `lib/http`, `lib/sonner.ts`, `lib/date.ts`). Libs de uso geral não são configuradas dentro de módulos.
- Componentes de módulo podem ter subpasta de feature dentro de `components/` (ex.: `components/cadastro-cliente/`), com a view e o hook locais da feature. Hooks usados por mais de um componente do módulo ficam em `hooks/`.
- Variáveis de ambiente são lidas somente em `src/env.ts`, validadas com Zod e exportadas tipadas. Nenhum outro arquivo acessa `import.meta.env` diretamente.
- Testes unitários de utilitários ficam em uma pasta `__tests__/` ao lado do código testado, e `src/utils` exige esses testes. Testes de componentes visuais ficam nas stories (`.stories.tsx`), ao lado do componente. Testes e2e (Playwright) ficam em `e2e/`, na raiz do app. Hooks não têm testes por enquanto (ver `frontend-padroes`).

## Projeto único

```
src/
  routes/          # rotas geradas automaticamente pelo TanStack Router (file-based)
  modules/         # módulos de domínio
    [nome-do-modulo]/
      components/    # pode ter subpastas de feature
      hooks/
      api/
      schemas/       # validações gerais do módulo (schemas Zod e tipos derivados)
      contexts/      # um diretório por context, com provider, hook auxiliar e tipos
      index.ts     # API pública do módulo
    shared/        # código compartilhado entre módulos (tipos, schemas, funções de API)
  components/
    ui/            # componentes base do shadcn (Base UI)
    form/          # campos de formulário reutilizáveis, ligados ao react-hook-form
  env.ts           # variáveis de ambiente validadas com Zod
  store/           # stores globais da aplicação (Zustand)
  lib/             # configuração de libs e adapters (ex.: lib/http)
  utils/           # utilitários genéricos
  styles/          # entrada do Tailwind
```

## Monorepo

```
apps/
  web/             # aplicação front-end (Vite + React), com a mesma estrutura de src/ do projeto único
  server/          # backend, quando existir
packages/
  shared/          # código compartilhado entre apps, como os models (schemas Zod e tipos)
```

- Código de `packages/` é neutro de ambiente: sem APIs específicas de DOM (`window`, `document`) nem de Node (`fs`, `process.env`).
- Pacote não importa app. A dependência vai sempre do app para o pacote.

## Onde colocar cada tipo de código

| Tipo de código | Local |
|---|---|
| Rota da aplicação | `src/routes/`, gerada pelo TanStack Router. O arquivo exporta só `Route` e monta a tela compondo os componentes do módulo |
| Componente de formulário reutilizável | `src/components/form` |
| Teste de utilitário | `__tests__/` ao lado do código testado |
| Teste de componente visual | `play` na story, ao lado do componente |
| Story do Storybook | ao lado do componente, `<nome>.stories.tsx` |
| Componente usado só em um módulo | `src/modules/<modulo>/components` |
| Componente usado em vários módulos | `src/components` (compostos visuais, ver `Design.md` §5.3) |
| Código compartilhado entre módulos (projeto único) | `src/modules/shared` |
| Componente base do shadcn (inclui `Card`, `Badge`, `Alert`, `Switch`, `Skeleton`) | `src/components/ui` |
| Tokens de cor, raio, sombra e fonte | `src/index.css` (bloco `@theme`), conforme `Design.md` |
| Chamada HTTP e mappers | `src/modules/<modulo>/api`, usando o cliente de `src/lib/http` |
| Dialog global de cadastro | store em `src/store`, host em `src/components` |
| Schema Zod de validação do módulo | `src/modules/<modulo>/schemas`, em arquivos `<nome>.models.ts` |
| Props e tipos de componente ou hook | `<nome>.models.ts` ao lado do arquivo |
| Hook de dados (TanStack Query) | `src/modules/<modulo>/hooks` |
| Context, com provider e hook auxiliar | `src/modules/<modulo>/contexts/<nome>/` |
| Utilitário genérico | `src/utils` |
| Configuração de lib ou adapter | `src/lib` |
| Store global Zustand | `src/store` |
| Configuração de ambiente | `src/env.ts`, validada com Zod e exportada tipada |
| Models compartilhados entre apps (monorepo) | `packages/shared` |

## Antes de entregar

- [ ] O arquivo está no local indicado na tabela.
- [ ] Nenhum import atinge arquivos internos de outro módulo, e nenhum ciclo entre módulos foi criado.
- [ ] Nome do arquivo e da pasta está em kebab-case.
- [ ] Utilitários novos têm teste unitário em `__tests__/`, e componentes visuais novos têm story com os testes.
- [ ] Props e tipos estão em `<nome>.models.ts` ao lado do componente ou hook, e não em `schemas/`.
- [ ] O `index.ts` do módulo expõe apenas o que outros módulos precisam.
