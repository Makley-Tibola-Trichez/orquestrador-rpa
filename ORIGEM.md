# Origem do código copiado

Os pacotes `packages/tokens`, `packages/shared` e `packages/global`, a configuração do OXC e do TypeScript e as skills em `.claude/skills` foram copiados do repositório `ferramental-frontend`, no commit `499e40a1ad1eddf6ffef281d9ae3e27b952ea2ea`.

O que mudou na cópia:

- Stories do Storybook e os componentes de agenda foram removidos.
- As skills ainda citam Bun e Eden Treaty. Aqui se usa pnpm e o cliente HTTP em `apps/web/src/lib/api.ts`.

Correções em componentes compartilhados não passam sozinhas de um repositório para o outro.
