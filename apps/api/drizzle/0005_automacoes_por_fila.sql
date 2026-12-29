CREATE TABLE "fila_itens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fila_id" uuid NOT NULL,
	"referencia" text NOT NULL,
	"dados_cifrados" text,
	"estado" text DEFAULT 'recebido' NOT NULL,
	"motivo" text,
	"prioridade" integer DEFAULT 0 NOT NULL,
	"disponivel_em" timestamp with time zone DEFAULT now() NOT NULL,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"execucao_id" uuid,
	"autor" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"encerrado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "fila_itens_historico" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"item_id" uuid NOT NULL,
	"de" text,
	"para" text NOT NULL,
	"motivo" text,
	"autor" text NOT NULL,
	"execucao_id" uuid,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "filas" (
	"automacao_id" uuid PRIMARY KEY NOT NULL,
	"pausada" boolean DEFAULT false NOT NULL,
	"motivo_pausa" text,
	"falhas_seguidas" integer DEFAULT 0 NOT NULL,
	"alertada_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "filas_vms" (
	"fila_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	CONSTRAINT "filas_vms_fila_id_worker_id_pk" PRIMARY KEY("fila_id","worker_id")
);
--> statement-breakpoint
CREATE TABLE "integracoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"client_id" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "integracoes_nome_unique" UNIQUE("nome"),
	CONSTRAINT "integracoes_clientId_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "integracoes_filas" (
	"integracao_id" uuid NOT NULL,
	"fila_id" uuid NOT NULL,
	CONSTRAINT "integracoes_filas_integracao_id_fila_id_pk" PRIMARY KEY("integracao_id","fila_id")
);
--> statement-breakpoint
CREATE TABLE "outbox" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"topico" text NOT NULL,
	"chave" text NOT NULL,
	"conteudo" jsonb NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workers_variaveis" (
	"worker_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"valor_cifrado" text NOT NULL,
	"sigilosa" boolean DEFAULT false NOT NULL,
	CONSTRAINT "workers_variaveis_worker_id_nome_pk" PRIMARY KEY("worker_id","nome")
);
--> statement-breakpoint
ALTER TABLE "agendamentos" ALTER COLUMN "prioridade" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "agendamentos" ALTER COLUMN "prioridade" SET DATA TYPE integer USING (CASE WHEN "prioridade" = 'alta' THEN 1 ELSE 0 END);--> statement-breakpoint
ALTER TABLE "agendamentos" ALTER COLUMN "prioridade" SET DEFAULT 0;--> statement-breakpoint
ALTER TABLE "automacoes" ALTER COLUMN "limite" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ALTER COLUMN "tempo_limite_min" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes" ALTER COLUMN "tempo_limite_min" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "agendamentos" ADD COLUMN "tecnico" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "tipo" text DEFAULT 'agendada' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "pool_id" uuid;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "prioridade" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "repetir_interrompida" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "execucoes" ADD COLUMN "item_id" uuid;--> statement-breakpoint
ALTER TABLE "pools" ADD COLUMN "limite_fila_por_vm" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "fila_itens" ADD CONSTRAINT "fila_itens_fila_id_filas_automacao_id_fk" FOREIGN KEY ("fila_id") REFERENCES "public"."filas"("automacao_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fila_itens" ADD CONSTRAINT "fila_itens_execucao_id_execucoes_id_fk" FOREIGN KEY ("execucao_id") REFERENCES "public"."execucoes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fila_itens_historico" ADD CONSTRAINT "fila_itens_historico_item_id_fila_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."fila_itens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filas" ADD CONSTRAINT "filas_automacao_id_automacoes_id_fk" FOREIGN KEY ("automacao_id") REFERENCES "public"."automacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filas_vms" ADD CONSTRAINT "filas_vms_fila_id_filas_automacao_id_fk" FOREIGN KEY ("fila_id") REFERENCES "public"."filas"("automacao_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "filas_vms" ADD CONSTRAINT "filas_vms_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integracoes_filas" ADD CONSTRAINT "integracoes_filas_integracao_id_integracoes_id_fk" FOREIGN KEY ("integracao_id") REFERENCES "public"."integracoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integracoes_filas" ADD CONSTRAINT "integracoes_filas_fila_id_filas_automacao_id_fk" FOREIGN KEY ("fila_id") REFERENCES "public"."filas"("automacao_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workers_variaveis" ADD CONSTRAINT "workers_variaveis_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fila_itens_fila_id_referencia_index" ON "fila_itens" USING btree ("fila_id","referencia");--> statement-breakpoint
CREATE INDEX "fila_itens_fila_id_prioridade_disponivel_em_criado_em_index" ON "fila_itens" USING btree ("fila_id","prioridade" DESC NULLS FIRST,"disponivel_em","criado_em") WHERE "fila_itens"."estado" = 'disponivel';--> statement-breakpoint
CREATE INDEX "fila_itens_fila_id_estado_index" ON "fila_itens" USING btree ("fila_id","estado");--> statement-breakpoint
CREATE INDEX "fila_itens_fila_id_criado_em_index" ON "fila_itens" USING btree ("fila_id","criado_em");--> statement-breakpoint
CREATE INDEX "fila_itens_atualizado_em_index" ON "fila_itens" USING btree ("atualizado_em") WHERE "fila_itens"."estado" = 'recebido';--> statement-breakpoint
CREATE INDEX "fila_itens_encerrado_em_index" ON "fila_itens" USING btree ("encerrado_em") WHERE "fila_itens"."dados_cifrados" is not null;--> statement-breakpoint
CREATE INDEX "fila_itens_execucao_id_index" ON "fila_itens" USING btree ("execucao_id") WHERE "fila_itens"."execucao_id" is not null;--> statement-breakpoint
CREATE INDEX "fila_itens_historico_item_id_index" ON "fila_itens_historico" USING btree ("item_id");--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execucoes" ADD CONSTRAINT "execucoes_item_id_fila_itens_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."fila_itens"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "agendamentos_tecnico_index" ON "agendamentos" USING btree ("automacao_id") WHERE "agendamentos"."tecnico";--> statement-breakpoint
CREATE INDEX "execucoes_item_id_index" ON "execucoes" USING btree ("item_id") WHERE "execucoes"."item_id" is not null;