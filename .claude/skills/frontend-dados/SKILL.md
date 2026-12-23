---
name: frontend-dados
description: Define como o front-end fala com a API: cliente HTTP (Eden Treaty) e autenticação, queryOptions e mutationOptions, mappers, cache, erros e notificações de submissão. Use ao criar ou alterar chamadas de API, queries, mutations ou tratamento de erro de requisição.
---

# Dados e API

Esta skill define como o front-end se comunica com a API. Para onde cada arquivo vai, use `frontend-arquitetura`. Para estado e regras gerais de hooks, use `frontend-padroes`. Para telas, formulários e estados de tela, use `frontend-components`.

## Cliente HTTP e autenticação

- Existe um único cliente `edenApi` (Eden Treaty, `@elysiajs/eden`), em `src/lib/http`. Os tipos de rotas, parâmetros e respostas vêm do `@saas/server`, então não se escrevem tipos de resposta à mão.
- A autenticação fica nesse cliente: anexar o token e renovar o token expirado (refresh) ou fazer logout. Nenhum módulo repete a lógica de token.
- Chamadas à API só existem dentro de `api/` do módulo. Componentes e hooks de tela não chamam o `edenApi` diretamente.
- Nunca `fetch` cru para o backend do app. APIs públicas de terceiros (ex.: ViaCEP, IBGE) podem usar `fetch` em `src/lib`, porque não são o backend.
- Uma API com autenticação diferente ganha outro cliente, também em `src/lib/http`.

## Funções de API e mappers

- A função de API chama o `edenApi`, trata o erro e devolve o dado já no formato usado pela tela.
- Quando o formato da resposta do backend difere do usado no front, a conversão fica em funções `map<Nome>` em `api/` do módulo, ao lado da função de API. Todo dado vindo do `edenApi` que precisa de conversão passa por um mapper antes de chegar a um componente ou hook.
- Os tipos usados no front vêm da inferência do `edenApi` ou dos schemas de `@saas/shared`, nunca de uma escrita manual paralela.

```ts
// modules/clientes/api/clientes.api.ts
import { edenApi } from '~/lib/http/client'
import { mapClientes } from './clientes.mappers'

export const listarClientes = async () => {
  const { data, error } = await edenApi.clientes.get()
  if (error) throw error
  return mapClientes(data)
}
```

## Queries e mutations

- Toda query é definida com `queryOptions`, em `api/` do módulo. Assim a chave e a função ficam juntas e podem ser reutilizadas.
- Toda mutation é definida com `mutationOptions`, no mesmo lugar. A invalidação é feita no hook que usa a mutation, porque precisa do `queryClient`.
- Após criar, editar ou excluir, a query afetada é invalidada.
- Atualização otimista só em mutations de exclusão. Criação e edição esperam a resposta do servidor.
- A chave de cache pertence ao módulo dono do dado. Outros módulos usam o hook ou o `queryOptions` exposto pelo `index.ts` do dono, e nunca repetem a chave.

```ts
// modules/clientes/api/clientes.queries.ts
import { queryOptions, mutationOptions } from '@tanstack/react-query'

export const clientesQueryOptions = queryOptions({
  queryKey: ['clientes'],
  queryFn: listarClientes,
})

export const excluirClienteMutationOptions = mutationOptions({
  mutationFn: excluirCliente,
})

// modules/clientes/hooks/use-excluir-cliente.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clientesQueryOptions, excluirClienteMutationOptions } from '../api/clientes.queries'

export const useExcluirCliente = () => {
  const queryClient = useQueryClient()
  return useMutation({
    ...excluirClienteMutationOptions,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: clientesQueryOptions.queryKey }),
  })
}
```

## Carregamento de dados

- Dados de tela e dados globais são carregados pelo loader do TanStack Router, quando possível.
- Dados de modais são carregados pelo hook dentro do próprio modal.
- Dados da API nunca ficam em store Zustand nem em `useState`.

## Erros e notificações

- **Submissões (POST, PUT, PATCH) e exclusões (DELETE):** é obrigatório exibir um toast de sucesso ou de erro. [Exclusão: proposta a confirmar na revisão.]
- Toasts usam `toast.success/error/warning/info` de `src/lib/sonner.ts`. Nunca `alert` nem `useState` local para mensagem transitória.
- **Mensagem de erro:** se o backend devolver mensagem, ela é exibida (`extractBackendErrorMessage`, em `src/lib/utils.ts`). Se não devolver, exibe-se a mensagem padrão: "Não foi possível concluir a operação." [Texto: proposta a confirmar na revisão.]
- A escolha entre mensagem do backend e mensagem padrão acontece somente em `extractBackendErrorMessage`, e nenhum componente repete essa lógica.
- Erros de validação de formulário (react-hook-form e Zod) ficam no próprio formulário e não geram toast.
