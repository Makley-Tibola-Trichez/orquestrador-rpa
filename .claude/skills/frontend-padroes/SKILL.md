---
name: frontend-padroes
description: Define os padrões gerais de código do front-end: TypeScript, tipos de estado (useState, Zustand, Context), hooks e componentes, early return, efeitos e anti-padrões. Use ao escrever ou revisar qualquer hook, componente ou lógica de estado.
---

# Padrões de desenvolvimento

Esta skill define as regras gerais de código. Para pastas e arquivos, use `frontend-arquitetura`. Para bibliotecas, use `frontend-stack`. Para API, use `frontend-dados`. Para interface e formulários, use `frontend-components`.

## TypeScript

- Tipos específicos e precisos. `any` é proibido, sem exceção.
- Tipos de dados validados em runtime com Zod vêm de `z.infer`, nunca de uma escrita manual paralela.
- Schema de formulário fica em `schemas/<nome>.models.ts` do módulo, dentro de um `namespace` com `schema`, `Input` e `Output`:

```ts
// modules/cliente/schemas/cliente.models.ts
import { z } from 'zod'

export namespace FormCliente {
  export const schema = z.object({
    nome: z.string().min(1, 'Nome é obrigatório'),
    email: z.string().email('Email inválido').optional(),
  })

  export type Input = z.input<typeof schema>
  export type Output = z.output<typeof schema>
}
```

- **O schema vem de um package** (ex.: `@repo/models`, o contrato compartilhado com a API): importe-o **dentro do namespace** e use-o como `schema`. O package não é alterado. Validação que só existe na tela entra no namespace, encadeada no schema importado (`.refine`, `.superRefine`, `.transform`).
- **O schema não vem de um package:** crie-o dentro do namespace do formulário, como no exemplo acima.
- Se o formulário converte campos (ex.: preço digitado em reais que vai em centavos), declare o schema do formulário no namespace e deixe a conversão no `.transform`; o schema do package continua sendo o contrato da API.
- Limite do Zod 4: em schema com `.refine` na raiz não dá para usar `.extend`, `.omit` nem `.pick`. Se a tela precisar mudar o formato dos campos, o package exporta o `z.object` base à parte.

```ts
// modules/organizacao/schemas/organizacao.models.ts (schema vindo do package)
import { criarOrganizacaoSchema } from '@repo/models'
import type { z } from 'zod'

export namespace FormOrganizacao {
  export const schema = criarOrganizacaoSchema
  export type Input = z.input<typeof schema>
  export type Output = z.output<typeof schema>
}
```

## Estado

Existem cinco tipos de estado, cada um com uma ferramenta.

| Tipo | Ferramenta | Exemplo |
|---|---|---|
| Dados da API | `useQuery` com `queryOptions` (ver `frontend-dados`) | lista de clientes |
| Estado global | store Zustand em `src/store` | tema, menu lateral aberto |
| Estado de escopo (filhos de um ponto da árvore) | Context + Zustand | filtros de uma tela ou de um fluxo |
| Estado local simples de componente | `useState` | dropdown aberto, aba selecionada |
| Formulário | `useForm` (react-hook-form), ver `frontend-components` | cadastro de cliente |

- Dados da API nunca ficam em store Zustand nem em `useState`.
- Estado de formulário fica totalmente no react-hook-form, sem espelhar valores em `useState`.
- `useState` é permitido para estado local simples e isolado de um componente.
- Um componente com muitos `useState` (sugestão: mais de 3) ou com estados que mudam juntos é um anti-padrão. Em vez disso:
  - extraia para um hook que exponha uma interface única;
  - use `useReducer` dentro do hook quando os estados mudam em conjunto;
  - use Context + Zustand quando componentes filhos precisam do mesmo estado;
  - use react-hook-form quando forem campos de formulário.

### Estado de escopo: Context + Zustand

Usado quando o estado precisa ser acessível pelos filhos de um ponto da árvore e deve ser destruído junto com ele. O Provider cria o store com `useState`, para que cada instância tenha o seu. Os consumidores leem com `useStore` e um seletor, para que só re-renderizem quando o valor que usam muda.

```tsx
// modules/clientes/contexts/filtro/filtro.models.ts
import type { StoreApi } from 'zustand'

export type FiltroState = {
  busca: string
  setBusca: (busca: string) => void
}

export type FiltroStore = StoreApi<FiltroState>

// modules/clientes/contexts/filtro/filtro-provider.tsx
import { createContext, useState, type PropsWithChildren } from 'react'
import { createStore } from 'zustand'
import type { FiltroState, FiltroStore } from './filtro.models'

export const createFiltroStore = () =>
  createStore<FiltroState>()((set) => ({
    busca: '',
    setBusca: (busca) => set({ busca }),
  }))

export const FiltroContext = createContext<FiltroStore | null>(null)

export const FiltroProvider = ({ children }: PropsWithChildren) => {
  const [store] = useState(createFiltroStore)
  return <FiltroContext.Provider value={store}>{children}</FiltroContext.Provider>
}

// modules/clientes/contexts/filtro/use-filtro-store.ts
import { useContext } from 'react'
import { FiltroContext } from './filtro-provider'
import type { FiltroStore } from './filtro.models'

export const useFiltroStore = (): FiltroStore => {
  const store = useContext(FiltroContext)
  if (!store) throw new Error('useFiltroStore deve ser usado dentro de FiltroProvider')
  return store
}

// modules/clientes/hooks/use-filtro.ts
import { useStore } from 'zustand'
import type { FiltroState } from '../contexts/filtro/filtro.models'
import { useFiltroStore } from '../contexts/filtro/use-filtro-store'

export const useFiltro = <T,>(selector: (state: FiltroState) => T): T =>
  useStore(useFiltroStore(), selector)

// Uso: const busca = useFiltro((s) => s.busca)
```

Observação: o `createStore` vem do `zustand` (versão vanilla), e o `useStore` com seletor é o que evita re-renderizações desnecessárias.

- Todo Context tem um hook auxiliar `use<Nome>Store` que chama `useContext` e valida que existe Provider acima. Os consumidores nunca chamam `useContext` diretamente.
- Os tipos do Context, o provider e o hook auxiliar ficam juntos em `contexts/<nome>/`. O hook de seletor fica em `hooks/`, e cada hook tem seu próprio arquivo.

## Componentes e hooks

- Um componente ou hook por arquivo. Exceção: os arquivos do shadcn em `src/components/ui` podem ter mais de um componente, como vêm do shadcn (ex.: `Card`, `CardHeader` e `CardContent` em `card.tsx`). Fora de `src/components/ui` a regra vale sem exceção.
- Funcionalidade, diálogo ou componente de módulo nunca controla o próprio estado de abertura (`isOpen`). Quem consome decide quando renderizá-lo e o que fazer em `onSuccess`/`onCancel`.
- Lógica fica em hooks. Componentes cuidam apenas da apresentação.
- **A função de maior nível responsável por um evento começa com `handle`** (`handleAvancar`, `handleVoltar`, `handleClick`, `handleNovaCliente`, `handleSalvar`, `handleExcluir`). É a função que o componente liga ao evento (`onClick`, `onSubmit`, `onConfirm`...), seja declarada no componente ou devolvida por um hook: `<Button onClick={handleVoltar}>`.
  - O prefixo vale **só para essa função de entrada**. O que ela chama por dentro não leva `handle`: setters de estado (`setEtapa`, `setBaixando`), `mutate`, `trigger`, cálculos, conversões e funções auxiliares mantêm o nome normal.
  - A **prop** de um componente continua com `on` (`onClick`, `onSubmit`, `onConfirm`, `onClose`, `onSuccess`): `on` é o evento que o componente emite, `handle` é a função que o trata. Quem consome faz `onConfirm={handleExcluir}`.
  - Use o nome da ação em português, no infinitivo, depois do prefixo (`handleAdicionarItem`, não `handleAdd` nem `handleOnClick`).
- **Nomes legíveis por humanos.** Variável, parâmetro, parâmetro de callback e desestruturação nunca têm uma letra só nem abreviação ilegível (`p`, `e`, `t`, `a`, `s`, `cfg`, `res`). Use o nome do que o valor é: `parcela`, `erro`, `evento`, `agendamento`. Vale também para `.map`, `.filter`, `.find`, `.reduce` e arrow functions: `parcelas.map((parcela) => ...)`, e não `parcelas.map((p) => ...)`. A única exceção é o índice de um laço `for` que percorre posições (`for (let i = 0; i < total; i++)`), onde `i` é aceito. Em `.map` e demais callbacks, o índice leva nome legível (`indice`).
- Props são tipadas com `interface <NomeDoComponente>Props`, com todos os campos explícitos. A interface fica em `<nome>.models.ts` ao lado do componente, nunca dentro de `schemas/` nem no mesmo arquivo do componente.
- Quando o componente recebe `children`, a tipagem usa `PropsWithChildren`, nunca `React.FC`.
- Componentes e hooks são declarados com `const` e exportados por nome. `export default` é proibido em `src/`, com exceção de arquivos de configuração (ex.: `vite.config.ts`) e de arquivos de story (`*.stories.tsx`), que exigem `export default meta` pelo formato CSF.

## Early return

Condições de saída vêm primeiro, e o fluxo principal fica no final, sem aninhamento. Vale para componentes, hooks e funções.

- Trate loading, erro e vazio com `return` antecipado, antes de montar o JSX principal.
- Valide pré-condições no início da função e saia cedo quando não forem atendidas.
- Não use `else` depois de um `return`, e evite `if` aninhados quando um `return` antecipado resolve.

```tsx
// modules/clientes/components/lista-clientes.tsx
export const ListaClientes = () => {
  const { clientes, isPending, isError } = useClientes()

  if (isPending) return <Loading />
  if (isError) return <ErroTela />
  if (clientes.length === 0) return <ListaVazia />

  return (
    <ul>
      {clientes.map((cliente) => (
        <ItemCliente key={cliente.id} cliente={cliente} />
      ))}
    </ul>
  )
}
```

Os hooks devem ser chamados antes de qualquer `return` antecipado. O early return nunca vem antes de um hook.

## Efeitos e memoização

- `useEffect` deve ser evitado. Ele é um anti-padrão na maioria dos casos.
- Quando for necessário, um comentário explica por que ele existe.
- `useMemo`, `useCallback` e `React.memo` não são usados por padrão, porque o React Compiler já otimiza a renderização. Só entram com medição que justifique, e um comentário explica o motivo.
- Para carregamento e tamanho de bundle, use `frontend-performance`.

## Testes

Escopo atual de testes:

- **Utilitários** (`src/utils`): teste unitário obrigatório com Vitest, em `__tests__/`.
- **Componentes visuais:** testados pelas stories do Storybook, executadas com Vitest (ver `frontend-components`).
- **Fluxos e2e (Playwright):** a API é sempre mockada, nunca o backend real. Os specs importam `test` e `expect` de `e2e/fixtures.ts`. O mock server em memória (`e2e/mocks/`) intercepta só o host do backend (`http://localhost:3001/api/**`, nunca `**/api/**` solto, para não derrubar os módulos do Vite), responde `501` a qualquer rota não mockada, e cada teste ganha sua própria instância. Endpoint novo exercitado por um spec exige o caso no mock.
- **Hooks:** sem testes por enquanto. Eles concentram regras de negócio que mudam com frequência, e em um projeto inicial com poucas pessoas o custo de manter esses testes é maior que o ganho. Não crie testes de hooks sem pedido explícito. Esta decisão deve ser revisada quando o projeto estabilizar.

## Anti-padrões

- Uso de `any`.
- Uso de `React.FC`.
- Declaração de componente ou hook com `function` (exceto os arquivos do shadcn em `src/components/ui`, que mantêm o formato original do registry para facilitar atualizações).
- Mais de um componente ou hook no mesmo arquivo (exceto os componentes do shadcn em `src/components/ui`).
- Requisições dentro de `useEffect`.
- Definição de tipos no mesmo arquivo do componente ou hook.
- Lógica de negócio dentro de componente.
- Componente com muitos `useState` para manipular estado.
- `if`/`else` aninhados no lugar de early return.
- Variável, parâmetro ou callback com uma letra (`p`, `e`) ou nome abreviado ilegível. Só o `i` do laço `for` de índice é permitido.
- Função de entrada de um evento sem o prefixo `handle` (`avancar`, `salvar`, `onClickBotao`), ou `handle` em setter e função auxiliar (`handleSetEtapa`).
