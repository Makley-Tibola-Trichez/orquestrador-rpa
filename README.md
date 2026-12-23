# Orquestrador de RPA

Agenda, distribui e acompanha automações que rodam em VMs Windows. Não importa a linguagem da automação: a VM só precisa de um arquivo `rpa.json` que diga qual programa executar.

| Pasta             | O que é                                                      | Porta |
| ----------------- | ------------------------------------------------------------ | ----- |
| `apps/web`        | Tela (Vite e TanStack Router)                                | 5180  |
| `apps/api`        | Regras, fila, agenda e conexão com as VMs (NestJS)           | 3010  |
| `apps/auth`       | Login e credenciais OAuth2 (NestJS), simples e só para teste | 3020  |
| `apps/worker`     | Programa instalado em cada VM                                | -     |
| `packages/models` | Contratos entre as partes (Zod)                              | -     |

## Rodar no seu computador

Precisa de Node 22, pnpm e Docker.

```powershell
pnpm install
Copy-Item .env.example .env
pnpm db:up
pnpm dev
```

Abra http://localhost:5180. O usuário inicial está em `.env` (`USUARIO_INICIAL_EMAIL` e `USUARIO_INICIAL_SENHA`). As tabelas são criadas na primeira subida.

### Ligar uma VM (ou o próprio computador)

Para experimentar rápido, com `pnpm dev` rodando, use `pnpm exemplo` e depois `pnpm dev:worker`. O primeiro comando cadastra um exemplo completo e configura o worker deste computador. Para fazer à mão:

1. Na tela **Pools e VMs**, crie um pool e uma VM. Copie a credencial, que só aparece uma vez.
2. Copie `apps/worker/.env.example` para `apps/worker/.env` e cole a credencial.
3. Rode `pnpm dev:worker`. Sem mudar `WORKER_PASTAS`, ele encontra as automações de `exemplos/`.
4. Cadastre uma automação com a chave `ola-powershell`, `ola-python` ou `ola-node`, crie um agendamento e execute.

Numa VM de verdade, rode `pnpm --filter @repo/worker build` e use `node dist/main.js`. Automação que mexe na tela precisa do worker aberto numa sessão de usuário conectada, não como serviço do Windows.

## Como uma automação é executada

O worker lê o `rpa.json` da pasta e executa o comando sem shell. Ele não cria `venv` nem instala dependências: isso fica no `executar.ps1` da própria automação, com o `uv`, o `npm` ou o que ela usar. Antes de executar, o worker remove variáveis herdadas, como `VIRTUAL_ENV` e `PYTHONPATH`, que fariam o programa usar o ambiente errado.

O programa recebe estas variáveis:

| Variável                                   | Conteúdo                                          |
| ------------------------------------------ | ------------------------------------------------- |
| `RPA_EXECUCAO_ID`                          | ID da execução                                    |
| `RPA_TENTATIVA_ID`, `RPA_TENTATIVA_NUMERO` | Tentativa atual                                   |
| `RPA_PARAMETROS_ARQUIVO`                   | Arquivo JSON com os parâmetros                    |
| `RPA_CANCELAMENTO_ARQUIVO`                 | Arquivo que passa a existir quando alguém cancela |

Código de saída 0 é sucesso. O código 78 indica falha ao preparar o ambiente. Qualquer outro é falha.

Cada execução roda num processo separado do worker. Reiniciar o worker ou o servidor não interrompe a automação, e os logs são enviados depois da reconexão. No fim, os processos que sobraram, como um navegador aberto, são encerrados.

## Regras que vale conhecer

- Uma execução interrompida (VM reiniciada ou 30 minutos sem contato) nunca se repete sozinha, porque a automação pode já ter agido em outro sistema.
- Execução agendada sem VM disponível fica **em atraso** e é descartada depois do atraso máximo do agendamento.
- Dias não úteis são pulados ou adiados para o próximo dia útil. A execução manual roda mesmo assim, com aviso.
- Logs e eventos ficam guardados por 30 dias, e execuções por 180. Os totais de tempo poupado não se perdem.
- A API precisa rodar em uma única instância, pois as conexões com as VMs ficam na memória dela.

## Comandos

| Comando                     | Para que serve                                        |
| --------------------------- | ----------------------------------------------------- |
| `pnpm lint` e `pnpm format` | Corrigem e formatam                                   |
| `pnpm typecheck`            | Confere os tipos                                      |
| `pnpm test`                 | Testes das regras de agenda                           |
| `pnpm test:e2e`             | Sobe tudo em bancos próprios e testa o ciclo completo |
| `pnpm db:generate`          | Gera a migração depois de mudar o schema              |

## Antes de usar em produção

- Trocar todos os valores de `.env`, inclusive `CHAVE_CIFRA` e as senhas.
- Publicar com HTTPS.
- Substituir ou reforçar o serviço de login, que hoje não tem recuperação de senha nem segundo fator.
- Fazer backup do Postgres e guardar a `CHAVE_CIFRA` separada dele.
