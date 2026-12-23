---
name: frontend-performance
description: Define as regras de carregamento e tamanho de bundle - code splitting do TanStack Router, lazy loading, custo de dependências, preload, waterfalls e como medir. Use ao criar rotas, adicionar dependências, importar libs pesadas ou investigar bundle grande e carregamento lento.
---

# Performance e bundle

Esta skill trata do peso do que o navegador baixa e de quando baixa. Memoização e re-renderização estão em `frontend-padroes`. A escolha de libs está em `frontend-stack`. O fallback de loading está em `frontend-components`.

A aplicação é renderizada no cliente, então o maior custo é o JavaScript baixado e executado antes da tela aparecer. Cada rota deve carregar só o código dela. Meça antes de otimizar.

## Rotas e code splitting (TanStack Router)

- Ative `autoCodeSplitting: true` no plugin do TanStack Router, em `vite.config.ts`. O plugin do router vem **antes** do plugin do React.
- Arquivos de rota exportam somente `Route`. Exportar componentes, hooks ou constantes do arquivo de rota pode impedir a divisão do código, porque quem importa esse arquivo puxa a rota para o bundle principal.
- Componentes fora do arquivo de rota que precisam de dados da rota usam `getRouteApi('/caminho')`. Não importam `Route` do arquivo da rota.
- O `loader` não é dividido por padrão e fica no bundle principal. Mantenha o loader fino: ele só dispara as `queryOptions` do módulo, sem lógica pesada e sem importar libs grandes.
- Configurações avançadas de divisão (`codeSplitGroupings`, `splitBehavior`) só entram com medição que justifique.
- Configure `defaultPreload: 'intent'` no `createRouter`, para carregar a rota quando o usuário passa o mouse ou foca no link, sem pesar o bundle inicial.

## Lazy loading fora das rotas

- Componentes pesados e pouco usados (editores, gráficos, visualizadores, modais grandes) são carregados com `lazy` e `Suspense`, com fallback de loading (ver `frontend-components`).
- `lazy` espera um export `default`, e a regra do projeto é export nomeado. Adapte no ponto do `lazy`, sem criar `export default`:

```ts
const Grafico = lazy(() => import('~/modules/relatorios').then((m) => ({ default: m.Grafico })))
```

- Libs pesadas usadas em ações pontuais (exportar PDF ou planilha, por exemplo) são carregadas com `import()` dinâmico no momento do uso.

## Dependências

- Antes de propor uma dependência nova (ver `frontend-stack`), confira quanto ela adiciona ao bundle (tamanho minificado e gzip) e se suporta tree-shaking.
- Ícones do Lucide são importados por nome, nunca o pacote inteiro.
- Do dayjs, registre só os plugins usados, em `src/lib`.
- Barrels (`index.ts`) existem só nos módulos e não executam código ao serem importados (sem efeitos colaterais), para o tree-shaking funcionar.

## Waterfalls de dados

- Consultas independentes são disparadas em paralelo: no `loader` da rota ou no mesmo nível de componentes.
- Não encadeie busca de dados em componentes aninhados quando as consultas não dependem uma da outra.

## Como medir

- Para analisar o bundle, use um visualizador (por exemplo `rollup-plugin-visualizer`, como devDependency e sujeito à aprovação de `frontend-stack`). Confirme a compatibilidade com o Rolldown.
- Não use `manualChunks` por padrão. Chunks manuais podem conflitar com a divisão automática do router, e o Rolldown tem sua própria configuração de chunks. Só com medição que justifique.

## Checklist

- [ ] `autoCodeSplitting` ativo e plugin do router antes do React.
- [ ] Arquivos de rota exportam só `Route`.
- [ ] Componentes usam `getRouteApi` em vez de importar `Route`.
- [ ] Componentes ou libs pesados e pouco usados carregam sob demanda.
- [ ] Dependência nova teve o custo de bundle avaliado.
- [ ] Consultas independentes não estão encadeadas.
