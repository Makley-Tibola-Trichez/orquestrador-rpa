import { type VariavelDaVm, variaveisDaVmSchema, type WorkerResumo } from '@repo/models'
import {
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Skeleton,
  Textarea,
} from '@repo/shared'
import { useQuery } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useAcao } from '~/hooks/use-acao'
import { api } from '~/lib/api'
import { consultas } from '~/lib/consultas'
import { juntar, lerTexto, linhaVazia, type LinhaVariavel, paraEnvio, paraLinhas } from './variaveis.form'

interface DialogVariaveisProps {
  vm: WorkerResumo
  fechar: () => void
}

/** Variáveis de ambiente que só esta VM entrega aos programas. */
export const DialogVariaveis = ({ vm, fechar }: DialogVariaveisProps) => {
  const { data, error } = useQuery(consultas.variaveisDaVm(vm.id))
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && fechar()}>
      <DialogContent className="max-w-190">
        <DialogHeader>
          <DialogTitle>Variáveis de {vm.nome}</DialogTitle>
        </DialogHeader>
        {error ? (
          <DialogBody>
            <Alert variant="destructive">
              <AlertDescription>{error.message}</AlertDescription>
            </Alert>
          </DialogBody>
        ) : null}
        {data ? <Formulario vm={vm} iniciais={data.variaveis} fechar={fechar} /> : null}
        {data || error ? null : (
          <DialogBody>
            <Skeleton className="h-40 w-full" />
          </DialogBody>
        )}
      </DialogContent>
    </Dialog>
  )
}

const Formulario = ({ vm, iniciais, fechar }: DialogVariaveisProps & { iniciais: VariavelDaVm[] }) => {
  const [linhas, setLinhas] = useState(() => (iniciais.length > 0 ? paraLinhas(iniciais) : [linhaVazia()]))
  const [texto, setTexto] = useState<string>()
  const [erro, setErro] = useState<string>()
  const salvar = useAcao(
    (variaveis: VariavelDaVm[]) => api.put(`workers/${vm.id}/variaveis`, { variaveis }),
    {
      recursos: ['workers'],
      sucesso: 'Variáveis salvas. Valem a partir da próxima execução.',
      aoConcluir: fechar,
    },
  )
  const mudar = (chave: string, novo: Partial<LinhaVariavel>) =>
    setLinhas((atuais) => atuais.map((linha) => (linha.chave === chave ? { ...linha, ...novo } : linha)))
  const conferirESalvar = () => {
    const variaveis = paraEnvio(linhas)
    const resultado = variaveisDaVmSchema.safeParse({ variaveis })
    if (resultado.success) return salvar.mutate(resultado.data.variaveis)
    const [problema] = resultado.error.issues
    const nome = variaveis[Number(problema?.path[1])]?.nome
    return setErro(nome ? `${nome}: ${problema?.message}` : problema?.message)
  }

  return (
    <>
      <DialogBody className="flex flex-col gap-4">
        <p className="text-muted-foreground">
          Valem mais que as variáveis globais de mesmo nome e menos que os segredos da automação.
        </p>
        {linhas.map((linha) => (
          <div key={linha.chave} className="flex flex-wrap items-center gap-3">
            <Input
              aria-label="Nome"
              placeholder="PASTA_DE_SAIDA"
              value={linha.nome}
              readOnly={linha.gravada}
              onChange={(evento) => mudar(linha.chave, { nome: evento.target.value.toUpperCase() })}
              className="w-56 font-mono"
            />
            <Input
              aria-label={`Valor de ${linha.nome || 'nova variável'}`}
              type={linha.sigilosa ? 'password' : 'text'}
              autoComplete="off"
              placeholder={linha.gravada ? 'Em branco, mantém o atual' : 'Valor'}
              value={linha.valor}
              onChange={(evento) => mudar(linha.chave, { valor: evento.target.value })}
              className="min-w-48 flex-1"
            />
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox
                checked={linha.sigilosa}
                disabled={linha.gravada}
                onCheckedChange={(sigilosa) => mudar(linha.chave, { sigilosa })}
              />
              Sigilosa
            </Label>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remover ${linha.nome || 'linha'}`}
              onClick={() => setLinhas((atuais) => atuais.filter((outra) => outra.chave !== linha.chave))}
            >
              <Trash2 aria-hidden />
            </Button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLinhas((atuais) => [...atuais, linhaVazia()])}
          >
            <Plus aria-hidden /> Nova variável
          </Button>
          <Button variant="outline" size="sm" onClick={() => setTexto(texto === undefined ? '' : undefined)}>
            Colar várias
          </Button>
        </div>
        {texto === undefined ? null : (
          <div className="flex flex-col gap-2">
            <Textarea
              aria-label="Variáveis, uma por linha"
              placeholder={'PASTA_DE_SAIDA=C:\\saida\nURL_DO_SISTEMA=https://...'}
              value={texto}
              onChange={(evento) => setTexto(evento.target.value)}
              spellCheck={false}
              rows={5}
              className="font-mono"
            />
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => {
                setLinhas((atuais) => juntar(atuais, lerTexto(texto)))
                setTexto(undefined)
              }}
            >
              Acrescentar à lista
            </Button>
          </div>
        )}
        {erro ? (
          <Alert variant="destructive">
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        ) : null}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={fechar}>
          Cancelar
        </Button>
        <Button loading={salvar.isPending} onClick={conferirESalvar}>
          Salvar
        </Button>
      </DialogFooter>
    </>
  )
}
