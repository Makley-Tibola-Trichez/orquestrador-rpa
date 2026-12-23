---
name: frontend-fluxos
description: Passo a passo para criar, refatorar e revisar código de front-end da equipe, indicando em cada etapa qual skill consultar. Use ao criar componente, hook ou módulo novo, ao refatorar código existente ou ao revisar um diff ou pull request.
---

# Fluxos de trabalho de front-end

Esta skill define a ordem das etapas. As regras em si ficam nas outras skills, e aqui só se diz quando consultar cada uma:

- `frontend-stack`: qual ferramenta usar.
- `frontend-arquitetura`: onde cada arquivo fica.
- `frontend-padroes`: como escrever o código e o que testar.
- `frontend-dados`: HTTP, queries, mutations, erros e notificações de API.
- `frontend-components`: Tailwind, CVA, shadcn, formulários, estados de tela, stories e testes de componentes.
- `frontend-performance`: code splitting, lazy loading, custo de dependências e bundle.

Escolha o fluxo pelo pedido: **criar**, **refatorar** ou **revisar**.

## Fluxo 1: Criar componente, hook ou módulo

1. **Entenda o pedido.** Defina se é apresentação ou lógica, e se será usado em um módulo ou em vários. Se faltar informação que muda a estrutura, pergunte antes de criar arquivos.
2. **Procure o que já existe.** Veja `src/components/ui`, `src/components/form`, o `index.ts` de módulos relacionados e hooks existentes. Reaproveite antes de criar.
3. **Defina o local e os nomes.** Consulte `frontend-arquitetura` (tabela "Onde colocar cada tipo de código"). Nomes em kebab-case.
4. **Escreva os tipos primeiro.** Props em `<nome>.models.ts` ao lado do componente. Schemas Zod de validação em `schemas/` do módulo.
5. **Escreva a lógica em hooks.** Um hook por arquivo. Dados da API entram por `queryOptions` e `mutationOptions` (`frontend-dados`).
6. **Escreva o componente só com apresentação.** Estilo com Tailwind + CVA (`frontend-components`), seguindo os tokens e regras de `Design.md`. Export nomeado com `const`.
7. **Trate os estados.** Loading, vazio, erro e sucesso. Submissões exigem notificação de sucesso ou erro.
8. **Pense no carregamento.** Rota nova ou lib pesada: consulte `frontend-performance` (arquivo de rota exporta só `Route`, carregamento sob demanda, custo da dependência).
9. **Documente e teste o componente visual.** Componente em `src/components` ganha story ao lado dele, cobrindo os estados e, quando houver comportamento, um `play`.
10. **Teste os utilitários.** Utilitário novo exige teste unitário em `__tests__/`. Hooks não têm testes por enquanto.
11. **Verifique.** Rode lint, typecheck e testes pelos scripts do `package.json`. Passe pela lista de anti-padrões de `frontend-padroes` e pelo checklist de `frontend-arquitetura`.
12. **Entregue.** Resuma o que foi criado, onde ficou e o que ficou fora do escopo.

## Fluxo 2: Refatorar

1. **Fixe o objetivo e o escopo.** Refatorar não muda comportamento. Se aparecer um bug ou melhoria de funcionalidade no caminho, registre à parte e não misture.
2. **Use a rede de segurança que existe.** Rode os testes e as stories existentes antes de mexer. Como hooks não têm testes por enquanto, valide a refatoração deles com typecheck, lint e conferência manual do comportamento. Não crie testes de hooks sem pedido explícito.
3. **Mapeie quem usa o código.** Procure importações do arquivo e, se for módulo, quem consome o `index.ts` dele. Isso mostra o impacto de mover ou renomear.
4. **Liste as violações.** Compare o código com as skills: anti-padrões, local errado, tipos no arquivo do componente, `useEffect` desnecessário, lógica dentro de componente.
5. **Refatore em passos pequenos.** Ordem sugerida, rodando as verificações a cada passo:
   1. extrair tipos para `<nome>.models.ts` ao lado do componente ou hook;
   2. mover lógica do componente para hooks;
   3. dividir arquivos com mais de um componente ou hook (exceto os componentes do shadcn em `src/components/ui`);
   4. mover arquivos para o local correto;
   5. substituir requisições em `useEffect` por `queryOptions`;
   6. migrar estilos para Tailwind + CVA.
6. **Preserve a API pública do módulo.** Se o `index.ts` mudar, atualize todos os consumidores no mesmo trabalho e avise.
7. **Verifique.** Lint, typecheck, testes e stories devem passar como antes. Confirme que nenhum ciclo de importação foi criado.
8. **Entregue.** Informe o que mudou, o que ficou igual e o que foi deixado de fora de propósito.

## Fluxo 3: Revisar

Revisar é apontar problemas, não corrigir. Só altere código se o pedido incluir a correção.

1. **Entenda o contexto.** Leia a descrição e o diff completo antes de comentar. Identifique o objetivo da mudança.
2. **Rode as verificações automáticas.** Lint, typecheck e testes. Falhas aqui são achados.
3. **Revise nesta ordem:**
   1. **Arquitetura:** arquivos nos locais certos, importações entre módulos só pelo `index.ts`, sem ciclos.
   2. **Stack:** nenhuma biblioteca fora da lista aprovada, nenhuma proibida.
   3. **Padrões:** anti-padrões, `any`, `React.FC`, `export default`, lógica em componente, `useEffect` sem justificativa.
   4. **Dados:** chamadas só pelo `edenApi` dentro de `api/`, invalidação após mutations, atualização otimista só em exclusão.
   5. **Performance:** arquivo de rota exportando algo além de `Route`, dependência pesada sem justificativa, componente pesado sem carregamento sob demanda, consultas independentes encadeadas.
   6. **Componentes:** estados de loading, erro e vazio, notificação nas submissões, story presente em `src/components`.
   7. **Testes:** utilitário novo com teste unitário, componente visual com story cobrindo os estados. Não aponte falta de teste de hook.
4. **Classifique cada achado.**
   - **Bloqueante:** viola uma regra das skills ou pode quebrar o comportamento.
   - **Sugestão:** melhoria que não impede a entrega.
   - **Dúvida:** algo que não dá para julgar sem mais contexto.
5. **Reporte com precisão.** Para cada achado, indique arquivo e linha, a regra violada e a correção proposta.
6. **Conclua com um veredito.** Aprovado, aprovado com ressalvas ou precisa de mudanças, com a lista de bloqueantes.

## Princípios para os três fluxos

- Se uma regra de outra skill conflitar com esta, vale a regra da skill dona do assunto.
- Se a regra necessária ainda estiver marcada como `[a definir]`, pare e pergunte em vez de decidir sozinho.
- Nunca dê o trabalho por pronto sem ter rodado as verificações do passo final.
