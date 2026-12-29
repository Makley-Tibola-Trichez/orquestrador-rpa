# Orquestrador de RPA

Agenda, distribui e acompanha automações que rodam em VMs Windows. Não importa a linguagem da automação: o link do projeto e o comando são informados na tela, e a VM baixa e executa.

| Pasta             | O que é                                                        | Porta        |
| ----------------- | -------------------------------------------------------------- | ------------ |
| `apps/web`        | Tela (Vite e TanStack Router)                                  | 5180         |
| `apps/api`        | Regras, fila, agenda, conexão com as VMs e gateway do login    | 8080         |
| `packages/auth`   | Login e credenciais OAuth2, iniciado pela API                  | 3020 interna |
| `apps/worker`     | Programa instalado em cada VM                                  | -            |
| `packages/models` | Contratos entre as partes (Zod)                                | -            |
| `testes`          | Testes de ponta a ponta e automações de exemplo com Playwright | -            |

As automações do tipo Fila usam também o **Kafka** e um segundo processo da API, o `fila`. Sem eles, o resto funciona igual.

São dois bancos: o **Postgres** guarda cadastros, agenda e estado das execuções, e o **MongoDB** guarda só o log das execuções, que é volumoso e apagado sozinho após 30 dias.

### Login atrás do gateway

O serviço de autenticação roda no mesmo processo da API e só aceita conexões do próprio computador. De fora, o navegador e as VMs usam `/auth`, no endereço da API, que repassa apenas as rotas do OAuth2. Por isso há uma aplicação só para publicar no Kubernetes.

Quando a forma de autenticação mudar, os pontos a trocar são `gateway.ts` e `auth-cliente.service.ts`, em `apps/api/src/modules/autenticacao`.

### Tela em produção, com nginx

A imagem compila a tela e a entrega com nginx, sem root, na porta 8080 do contêiner. O nginx também repassa `/api`, `/auth` e `/ws` para a API, então tudo fica no mesmo endereço.

```powershell
docker build -f apps/web/Dockerfile -t orquestrador-web .
docker run --rm -p 5180:8080 -e API_URL=http://host.docker.internal:8080 orquestrador-web
```

`API_URL` é o endereço da API dentro da rede (padrão `http://api:8080`). Na API, `WEB_URL` precisa ser o endereço que as pessoas abrem no navegador.

### API em produção

Uma imagem serve para a API e para o processo da fila. Só muda o comando:

```powershell
docker build -f apps/api/Dockerfile -t orquestrador-api .
```

| Comando                | O que faz                                                   |
| ---------------------- | ----------------------------------------------------------- |
| `node dist/main.js`    | API (padrão da imagem)                                      |
| `node dist/fila.js`    | Leva os itens registrados até o Kafka e os libera na volta  |
| `node dist/topicos.js` | Cria os tópicos. Rodar uma vez, com permissão para criá-los |

[infra/kubernetes.exemplo.yaml](infra/kubernetes.exemplo.yaml) mostra os dois Deployments. A API tem sempre uma réplica, com estratégia `Recreate`.

### Sondas do Kubernetes

| Caminho                          | Sonda            | O que confere                                                      |
| -------------------------------- | ---------------- | ------------------------------------------------------------------ |
| `GET /api/internal/health`       | `livenessProbe`  | A API responde                                                     |
| `GET /api/internal/health/ready` | `readinessProbe` | A API e o Postgres respondem. Informa também se o MongoDB responde |

O processo da fila tem os mesmos caminhos na porta `FILA_PORT` (padrão 8081).

Se o MongoDB cair, as telas continuam funcionando e as automações em andamento não param. As VMs guardam o log e o resultado, e enviam quando ele voltar.

## Rodar no seu computador

Precisa de Node 22, pnpm e Docker.

```powershell
pnpm install
Copy-Item .env.example .env
pnpm db:up
pnpm dev
```

Abra http://localhost:5180. A API fica em http://localhost:8080. O usuário inicial está em `.env` (`USUARIO_INICIAL_EMAIL` e `USUARIO_INICIAL_SENHA`). As tabelas são criadas na primeira subida.

### Ligar uma VM (ou o próprio computador)

Para experimentar rápido, com `pnpm dev` rodando, use `pnpm exemplo` e depois `pnpm dev:worker`. O primeiro comando cadastra um exemplo completo e configura o worker deste computador. Para ligar outra VM:

1. Na tela **Pools e VMs**, crie um pool e uma VM. A tela mostra uma única vez o conteúdo do `.env`.
2. Na VM, instale o Node 22 e o que as automações usam: Git, `uv`, navegador.
3. Coloque o worker na VM, cole o conteúdo no `.env` dele, rode `pnpm --filter @repo/worker build` e, na pasta `apps/worker`, `node dist/main.js`.

Isso é feito uma vez por VM. Criar ou mudar uma automação não exige mexer em nenhuma delas. Automação que mexe na tela precisa do worker aberto numa sessão de usuário conectada, não como serviço do Windows.

### Cadastrar uma automação

Tudo fica em **Automações**, no botão de criar ou editar:

| Campo            | Para que serve                                                                                            |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| Origem           | Baixar do GitLab ou usar uma pasta que já está na VM                                                      |
| Branch ou tag    | Cada execução usa a versão mais nova dela                                                                 |
| Token de leitura | Segredo com um token do GitLab (`read_repository`), se o projeto for privado                              |
| Subpasta         | Onde fica o programa dentro do projeto                                                                    |
| Preparação       | PowerShell que instala dependências, como `uv sync`. Uma por vez em cada pasta. Falha sai com o código 78 |
| Comando          | PowerShell que inicia o programa, como `uv run --no-sync python main.py`                                  |

O campo **Como é disparada** define o tipo:

| Tipo     | Quando roda                               | Pool e prioridade |
| -------- | ----------------------------------------- | ----------------- |
| Execução | Quando alguém clica em Executar           | Na automação      |
| Agendada | Nos horários dos agendamentos dela        | No agendamento    |
| Fila     | Uma vez para cada item registrado na fila | Na automação      |

Para sair de Agendada, exclua antes os agendamentos. De ou para Fila, só enquanto a automação não tem histórico.

### Pular uma execução agendada

Ao salvar um agendamento, as execuções dos próximos 7 dias já ficam registradas em **Execuções**, na aba **Próximas**. São pelo menos 3 e no máximo 200 por agendamento, e a lista se completa sozinha com o passar do tempo.

- **Pular** vale só para aquela execução e pode ser desfeito até a hora dela. O pulo continua valendo se o agendamento for editado sem mudar esse horário.
- Para um dia inteiro, use **Próximas e pular** no menu do agendamento. Para feriados, use o calendário.

### Rodar mais de uma ao mesmo tempo

Quantas cópias rodam juntas é o menor valor entre o **limite** da automação (padrão 1) e as vagas das VMs do pool (**limite por VM**). O que passa disso espera na fila e começa assim que abre vaga.

- Execuções manuais usam todas as vagas do limite.
- Execuções com horário esperam a anterior do mesmo agendamento. Para rodarem juntas, escolha **Rodar junto, até o limite da automação** no agendamento.
- Com limite 1, a automação nunca roda duas vezes ao mesmo tempo, nem em VMs diferentes.

Tudo isso vale também para o tipo Execução. As filas têm vagas próprias, descritas abaixo.

### Prioridade

É um número de -100 a 100, com padrão 0. Só faz diferença quando não há vaga livre: a maior pega a próxima. Nunca interrompe o que já está rodando.

### Variáveis de ambiente por VM

Em **Pools e VMs**, no menu da VM, **Variáveis de ambiente** define valores que só ela entrega aos programas, um a um ou colando linhas `NOME=valor`. Se o nome se repete, vale a última desta ordem: Windows da VM, variáveis globais, variáveis da VM, segredos da automação, variáveis `RPA_`.

## Filas

Para experimentar no computador, com `pnpm dev` rodando:

```powershell
pnpm fila:up
```

```powershell
pnpm dev:fila
```

O primeiro sobe o Kafka e cria os tópicos. O segundo deixa o processo da fila ligado.

1. No pool, preencha **Itens de fila por VM**. Com 0, o pool não atende filas.
2. Crie uma automação do tipo **Fila** e, se quiser, marque só algumas VMs do pool.
3. Registre itens na tela **Filas** ou pela API.

### Quantos itens rodam juntos

**Itens de fila por VM** soma todas as filas naquela VM. Com 10 itens, 2 VMs e o valor 5, rodam 5 em cada uma, e o 11º espera. O limite da automação é opcional e soma todas as VMs.

Essas vagas são separadas das agendadas: um tipo nunca ocupa a vaga do outro. As cotas não separam CPU, memória nem a tela do Windows, então automação pesada ou que usa a tela pede um pool próprio.

### Dados do item

`dados` aceita qualquer objeto JSON de até 64 KB. O programa recebe os mesmos dados de duas formas:

- **Como argumento:** `$ItemJson` no comando vira um único argumento, como em `uv run --no-sync python main.py $ItemJson`. No programa, `json.loads(sys.argv[1])` ou `JSON.parse(process.argv[2])`. O argumento montado pode ter até 8.000 caracteres; acima disso o registro é recusado.
- **Em arquivo, sempre:** `RPA_PARAMETROS_ARQUIVO` traz os dados no campo `item`.

Argumentos aparecem no Gerenciador de Tarefas da VM. Para dado pessoal, use o arquivo. Senhas ficam em Segredos.

### Registrar itens por outro sistema

Em **Integrações**, cadastre o sistema e marque as filas dele. A tela mostra a credencial uma única vez, com um exemplo pronto. O sistema usa duas rotas, que precisam estar liberadas no gateway:

| Rota                        | Uso                                                    |
| --------------------------- | ------------------------------------------------------ |
| `POST /auth/token`          | Troca a credencial por um token de 10 minutos          |
| `POST /api/filas/:id/itens` | Registra 1 item, ou de 1 a 500 em `{ "itens": [...] }` |

A `referencia` identifica o item. Registrar a mesma de novo devolve o item que já existe, mesmo concluído.

### Quando algo dá errado

| Situação                                  | O que acontece com o item                                                |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| O programa termina com erro               | Repete conforme o cadastro e depois fica em **Falhou**                   |
| A VM cai, o tempo acaba ou alguém cancela | Vai para **Em revisão**, pois a ação pode já ter sido feita              |
| Cinco falhas seguidas                     | A fila pausa e gera um alerta. Corrija a causa e retome na tela          |
| O Kafka ou o processo da fila para        | O item é aceito e espera em **Recebido**. O que já estava liberado segue |

### Tudo conecta, mas a fila não anda

O estado em que o item para mostra onde está o problema:

| Item parado em     | Confira                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| **Recebido**       | O processo da fila está ligado, usa o mesmo `DATABASE_URL` da API e o log dele diz "Recebendo itens"         |
| **Esperando vaga** | O aviso na tela da fila: pool sem **Itens de fila por VM**, VM offline, fila pausada ou automação desativada |
| **Falhou**         | O log da execução, aberto pelo item                                                                          |

O usuário do Kafka precisa destas permissões. Faltando a do grupo, tudo conecta e nada é recebido:

| Recurso                                         | Operações                   |
| ----------------------------------------------- | --------------------------- |
| Tópicos `rpa.fila.itens.v1` e `rpa.fila.dlq.v1` | `DESCRIBE`, `READ`, `WRITE` |
| Grupo `orquestrador-fila`                       | `READ`                      |

Para criar os tópicos com `node dist/topicos.js`, precisa também de `CREATE`. Cada ambiente que divide o mesmo Kafka precisa do próprio `KAFKA_PREFIXO_TOPICOS`.

Para itens em revisão, confira no sistema de destino: se a ação foi feita, marque como concluído; se não, reabra. A opção **Repetir sozinha se a VM cair ou o tempo acabar** dispensa a revisão, mas só deve ser ligada se a automação confere, antes de agir, se o item já foi feito.

Os dados são apagados 30 dias depois do fim do item. A referência e o histórico ficam.

### Migrar uma automação que tem fila própria

Uma de cada vez: duplique o cadastro como Fila, registre poucos itens, confira, esvazie a fila antiga e só então desligue a automação original. As que já existem continuam como Agendada, sem mudança.

Para voltar atrás, pause as filas, espere os itens em andamento e zere **Itens de fila por VM**. Uma versão antiga da API só pode voltar sem execuções de fila abertas.

## Como uma automação é executada

```mermaid
sequenceDiagram
  participant A as API
  participant W as Worker (VM)
  participant E as Executor
  A->>A: agenda gera a execução e escolhe a VM
  A->>W: oferta
  W->>A: aceita
  A->>W: ordem com comando, variáveis e segredos
  W->>E: abre um processo separado
  E->>E: baixa o código, prepara e executa
  E-->>W: logs e resultado, em arquivos
  W-->>A: envia, e reenvia se a conexão cair
```

O orquestrador não cria `venv` nem instala dependências por conta própria: isso é o campo Preparação. Antes de executar, o worker remove variáveis herdadas, como `VIRTUAL_ENV` e `PYTHONPATH`, que fariam o programa usar o ambiente errado.

Cada versão do código fica numa pasta própria, em `dados/codigo`, e é apagada após 15 dias sem uso. Por isso o programa não deve guardar arquivos importantes ao lado do código. Se o download falhar, a execução falha: uma versão antiga nunca é usada sem avisar.

O programa recebe estas variáveis:

| Variável                                   | Conteúdo                                          |
| ------------------------------------------ | ------------------------------------------------- |
| `RPA_EXECUCAO_ID`                          | ID da execução                                    |
| `RPA_TENTATIVA_ID`, `RPA_TENTATIVA_NUMERO` | Tentativa atual                                   |
| `RPA_PARAMETROS_ARQUIVO`                   | Arquivo JSON com os parâmetros                    |
| `RPA_CANCELAMENTO_ARQUIVO`                 | Arquivo que passa a existir quando alguém cancela |

Nas filas há também `RPA_ITEM_ID` e `RPA_ITEM_REFERENCIA`.

Código de saída 0 é sucesso. O código 78 indica falha ao preparar o ambiente. Qualquer outro é falha.

Cada execução roda num processo separado do worker. Reiniciar o worker ou o servidor não interrompe a automação, e os logs são enviados depois da reconexão. No fim, os processos que sobraram, como um navegador aberto, são encerrados.

## Testes com Playwright

`testes/automacoes` tem três automações reais, que também servem de modelo. Elas usam o Edge do Windows, então a VM não precisa baixar navegador.

| Arquivo         | O que prova                                                                           |
| --------------- | ------------------------------------------------------------------------------------- |
| `busca.mjs`     | Pesquisa na Wikipédia. Com limite 3, das 6 pedidas rodam 3 juntas e o resto espera    |
| `exclusiva.mjs` | Com limite 1, nunca há duas ao mesmo tempo. Ela mesma acusa erro se achar outra cópia |
| `com-erro.mjs`  | Botão que não existe: falha, tenta de novo, registra o erro no log e envia o alerta   |

`pnpm test:automacoes` sobe a API e quatro workers num ambiente próprio e confere tudo em cerca de dois minutos.

Para cadastrar uma delas na tela, use a pasta `testes/automacoes`, a preparação `npm install --no-audit --no-fund` e o comando `node busca.mjs`. Com o parâmetro `{"mostrar": true}` e a opção de mostrar janela ligada, dá para ver o navegador.

## Onde mexer no código

### API: um módulo do Nest por assunto

Cada pasta de `apps/api/src/modules` tem as mesmas peças:

| Arquivo              | Responsabilidade                                                |
| -------------------- | --------------------------------------------------------------- |
| `nome.module.ts`     | Liga as peças e diz o que outros módulos podem usar             |
| `nome.controller.ts` | Recebe a chamada, valida os dados e repassa. Sem regra nenhuma  |
| `nome.service.ts`    | Regras e ordem dos passos. Abre transações, mas não escreve SQL |
| `nome.repository.ts` | Todas as consultas ao banco                                     |

Por onde começar a ler:

| Quero entender                         | Arquivo                                      |
| -------------------------------------- | -------------------------------------------- |
| O que roda sozinho e quando            | `modules/rotinas/rotinas.service.ts`         |
| Como o agendamento vira execução       | `modules/agendamentos/gerador.service.ts`    |
| Execuções registradas com antecedência | `modules/agendamentos/projecao.service.ts`   |
| Como a VM é escolhida                  | `modules/execucoes/despacho.service.ts`      |
| Mudanças de estado e novas tentativas  | `modules/execucoes/ciclo-de-vida.service.ts` |
| Como um item de fila chega à VM        | `modules/execucoes/despacho-fila.service.ts` |
| Estados do item e decisões sobre ele   | `modules/filas/itens.service.ts`             |
| Publicação e leitura no Kafka          | `fila/`, iniciado por `fila.ts`              |
| Gateway do login                       | `modules/autenticacao/gateway.ts`            |
| Onde o log é gravado                   | `modules/execucoes/logs.repository.ts`       |
| Mensagens que chegam das VMs           | `modules/workers/mensagens.service.ts`       |
| Cálculo de datas e dias não úteis      | `dominio/agenda.ts`                          |
| Transações                             | `db/banco.service.ts`                        |

### Worker: DDD com Clean Architecture

As camadas de `apps/worker/src` só dependem das que vêm antes na tabela:

| Pasta             | O que tem                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `dominio/`        | Regras puras: `Tentativa`, `DiarioDeLog`, montagem do script. Sem disco nem rede            |
| `aplicacao/`      | Casos de uso, um por arquivo, e `portas.ts`, com as interfaces do que eles precisam de fora |
| `infraestrutura/` | Implementação das portas: WebSocket, arquivos, Git, PowerShell e Windows                    |

São dois programas: `main.ts` fica ligado na VM, e `executor.ts` é aberto para cada execução. Os dois só montam as peças. O passo a passo de uma execução está em `aplicacao/executar-tarefa.ts`.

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
| `pnpm test`                 | Testes das regras da API, worker e tela               |
| `pnpm test:e2e`             | Sobe tudo em bancos próprios e testa o ciclo completo |
| `pnpm test:fila`            | Filas: limites, prioridade, quedas e integrações      |
| `pnpm test:automacoes`      | Automações com Playwright: busca, concorrência e erro |
| `pnpm db:generate`          | Gera a migração depois de mudar o schema              |

## Antes de usar em produção

- Trocar todos os valores de `.env`, inclusive `CHAVE_CIFRA` e as senhas.
- Publicar com HTTPS.
- Substituir ou reforçar o serviço de login, que hoje não tem recuperação de senha nem segundo fator.
- Fazer backup do Postgres e guardar a `CHAVE_CIFRA` separada dele.
- Para usar filas, definir `KAFKA_BROKERS` e, se o Kafka exigir, `KAFKA_TLS` e os dados de SASL. Em produção, `KAFKA_REPLICAS` costuma ser 3.
- Usar um MongoDB com usuário e senha. O do `compose.yaml` é aberto e só aceita conexões do próprio computador.
