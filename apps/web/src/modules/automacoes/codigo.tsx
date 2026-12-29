import type { AutomacaoResumo } from '@repo/models'
import { Alert, AlertDescription } from '@repo/shared'
import { Copiavel } from '~/components/copiavel'

const VARIAVEIS = `RPA_PARAMETROS_ARQUIVO     arquivo JSON com os parâmetros
RPA_CANCELAMENTO_ARQUIVO   passa a existir quando alguém cancela
RPA_EXECUCAO_ID            ID da execução
RPA_TENTATIVA_NUMERO       1 na primeira vez, 2 na primeira repetição`
const VARIAVEIS_DO_ITEM = `
$ItemJson                  só no comando: dados do item em um argumento
RPA_ITEM_ID                ID do item
RPA_ITEM_REFERENCIA        referência dada por quem registrou
O arquivo de parâmetros também traz "item": id, referencia, tentativa e dados`
const SINAIS = `@rpa {"tipo":"fase","nome":"Baixando extratos"}
@rpa {"tipo":"progresso","valor":40}
@rpa {"tipo":"itens","quantidade":128}`

/** O que cada VM executa. Tudo vem do cadastro: nada é configurado na VM. */
export const Codigo = ({ automacao: a }: { automacao: AutomacaoResumo }) => {
  const origem =
    a.origemCodigo === 'git' ? `${a.gitlabUrl} (${a.gitReferencia})` : `${a.pastaLocal} (pasta na VM)`
  return (
    <div className="flex flex-col gap-6">
      {a.comando ? null : (
        <Alert variant="warning">
          <AlertDescription>
            Falta o comando desta automação. Clique em Editar para informar; até lá, nada é executado.
          </AlertDescription>
        </Alert>
      )}
      <section className="flex flex-col gap-4 rounded-card bg-card p-5 shadow-low">
        <h2 className="text-base font-bold">O que a VM executa</h2>
        <p className="break-words">
          Código: {origem}
          {a.diretorio ? `, pasta ${a.diretorio}` : ''}
        </p>
        {a.preparacao ? <Copiavel titulo="Preparação" texto={a.preparacao} /> : null}
        {a.comando ? <Copiavel titulo="Comando" texto={a.comando} /> : null}
      </section>
      <section className="grid gap-4 rounded-card bg-card p-5 shadow-low lg:grid-cols-2">
        <Copiavel
          titulo="Variáveis que o programa recebe"
          texto={a.tipo === 'fila' ? VARIAVEIS + VARIAVEIS_DO_ITEM : VARIAVEIS}
        />
        <Copiavel titulo="Opcional: linhas de log que mostram o andamento" texto={SINAIS} />
      </section>
    </div>
  )
}
