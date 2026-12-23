CREATE TABLE "agendamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"automacao_id" uuid NOT NULL,
	"pool_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"cron" text DEFAULT '' NOT NULL,
	"intervalo_min" integer DEFAULT 0 NOT NULL,
	"inicio_local" text DEFAULT '' NOT NULL,
	"fuso" text NOT NULL,
	"parametros" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"prioridade" text DEFAULT 'normal' NOT NULL,
	"sobreposicao" text NOT NULL,
	"politica_perdidas" text NOT NULL,
	"tolerancia_min" integer DEFAULT 60 NOT NULL,
	"calendario_id" uuid,
	"acao_dia_bloqueado" text DEFAULT 'pular' NOT NULL,
	"pular_vespera" boolean DEFAULT false NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"ancora" timestamp with time zone NOT NULL,
	"proxima_em" timestamp with time zone,
	"arquivado_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "alertas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"url_cifrada" text NOT NULL,
	"eventos" text[] NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "alertas_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "areas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "areas_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"autor" text NOT NULL,
	"acao" text NOT NULL,
	"alvo" text NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "automacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"chave" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"area_id" uuid NOT NULL,
	"processo_id" uuid NOT NULL,
	"gitlab_url" text DEFAULT '' NOT NULL,
	"limite" integer DEFAULT 1 NOT NULL,
	"tempo_limite_min" integer DEFAULT 60 NOT NULL,
	"retentativas" integer DEFAULT 0 NOT NULL,
	"espera_retentativa_s" integer DEFAULT 60 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "automacoes_nome_unique" UNIQUE("nome"),
	CONSTRAINT "automacoes_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
CREATE TABLE "automacoes_segredos" (
	"automacao_id" uuid NOT NULL,
	"segredo_id" uuid NOT NULL,
	CONSTRAINT "automacoes_segredos_automacao_id_segredo_id_pk" PRIMARY KEY("automacao_id","segredo_id")
);
--> statement-breakpoint
CREATE TABLE "calendarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"bloqueia_fim_de_semana" boolean DEFAULT true NOT NULL,
	"dias" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "calendarios_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "dias_pulados" (
	"agendamento_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"motivo" text DEFAULT '' NOT NULL,
	"criado_por" text NOT NULL,
	CONSTRAINT "dias_pulados_agendamento_id_dia_pk" PRIMARY KEY("agendamento_id","dia")
);
--> statement-breakpoint
CREATE TABLE "entregas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alerta_id" uuid NOT NULL,
	"evento_id" uuid NOT NULL,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"proxima_em" timestamp with time zone DEFAULT now(),
	"erro" text,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"titulo" text NOT NULL,
	"execucao_id" uuid,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execucoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"automacao_id" uuid NOT NULL,
	"agendamento_id" uuid NOT NULL,
	"pool_id" uuid NOT NULL,
	"worker_id" uuid,
	"origem" text NOT NULL,
	"estado" text NOT NULL,
	"motivo" text,
	"prioridade" integer DEFAULT 0 NOT NULL,
	"previsto_para" timestamp with time zone NOT NULL,
	"disponivel_em" timestamp with time zone NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"iniciada_em" timestamp with time zone,
	"encerrada_em" timestamp with time zone,
	"demorando_desde" timestamp with time zone,
	"tentativa_atual" integer DEFAULT 0 NOT NULL,
	"parametros" jsonb NOT NULL,
	"tempo_limite_min" integer NOT NULL,
	"retentativas" integer NOT NULL,
	"espera_retentativa_s" integer NOT NULL,
	"tempo_manual_min" double precision NOT NULL,
	"fase" text,
	"progresso" integer,
	"itens" integer,
	"criada_por" text
);
--> statement-breakpoint
CREATE TABLE "logs" (
	"tentativa_id" uuid NOT NULL,
	"sequencia" integer NOT NULL,
	"em" timestamp with time zone NOT NULL,
	"nivel" text NOT NULL,
	"texto" text NOT NULL,
	CONSTRAINT "logs_tentativa_id_sequencia_pk" PRIMARY KEY("tentativa_id","sequencia")
);
--> statement-breakpoint
CREATE TABLE "pools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"limite_por_vm" integer DEFAULT 1 NOT NULL,
	"pausado" boolean DEFAULT false NOT NULL,
	CONSTRAINT "pools_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "processos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"tempo_manual_min" double precision NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	CONSTRAINT "processos_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "resumos" (
	"agendamento_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"concluidas" integer DEFAULT 0 NOT NULL,
	"falhas" integer DEFAULT 0 NOT NULL,
	"duracao_s" double precision DEFAULT 0 NOT NULL,
	"economia_s" double precision DEFAULT 0 NOT NULL,
	CONSTRAINT "resumos_agendamento_id_dia_pk" PRIMARY KEY("agendamento_id","dia")
);
--> statement-breakpoint
CREATE TABLE "segredos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"cifrado" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "segredos_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"expira_em" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tentativas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"execucao_id" uuid NOT NULL,
	"worker_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"ofertada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"autorizada_em" timestamp with time zone,
	"iniciada_em" timestamp with time zone,
	"encerrada_em" timestamp with time zone,
	"pid" integer,
	"codigo_saida" integer,
	"resultado" text,
	"erro" text
);
--> statement-breakpoint
CREATE TABLE "transicoes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"execucao_id" uuid NOT NULL,
	"de" text,
	"para" text NOT NULL,
	"motivo" text,
	"autor" text NOT NULL,
	"em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "variaveis" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"valor" text NOT NULL,
	CONSTRAINT "variaveis_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "workers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"pool_id" uuid NOT NULL,
	"client_id" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"pausado" boolean DEFAULT false NOT NULL,
	"maquina" text,
	"versao" text,
	"ultimo_sinal_em" timestamp with time zone,
	"offline_avisado" boolean DEFAULT true NOT NULL,
	"instalacoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "workers_nome_unique" UNIQUE("nome"),
	CONSTRAINT "workers_clientId_unique" UNIQUE("client_id")
);
--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_automacao_id_automacoes_id_fk" FOREIGN KEY ("automacao_id") REFERENCES "public"."automacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_calendario_id_calendarios_id_fk" FOREIGN KEY ("calendario_id") REFERENCES "public"."calendarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_processo_id_processos_id_fk" FOREIGN KEY ("processo_id") REFERENCES "public"."processos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automacoes_segredos" ADD CONSTRAINT "automacoes_segredos_automacao_id_automacoes_id_fk" FOREIGN KEY ("automacao_id") REFERENCES "public"."automacoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automacoes_segredos" ADD CONSTRAINT "automacoes_segredos_segredo_id_segredos_id_fk" FOREIGN KEY ("segredo_id") REFERENCES "public"."segredos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dias_pulados" ADD CONSTRAINT "dias_pulados_agendamento_id_agendamentos_id_fk" FOREIGN KEY ("agendamento_id") REFERENCES "public"."agendamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_alerta_id_alertas_id_fk" FOREIGN KEY ("alerta_id") REFERENCES "public"."alertas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entregas" ADD CONSTRAINT "entregas_evento_id_eventos_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."eventos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_execucao_id_execucoes_id_fk" FOREIGN KEY ("execucao_id") REFERENCES "public"."execucoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execucoes" ADD CONSTRAINT "execucoes_automacao_id_automacoes_id_fk" FOREIGN KEY ("automacao_id") REFERENCES "public"."automacoes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execucoes" ADD CONSTRAINT "execucoes_agendamento_id_agendamentos_id_fk" FOREIGN KEY ("agendamento_id") REFERENCES "public"."agendamentos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execucoes" ADD CONSTRAINT "execucoes_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "execucoes" ADD CONSTRAINT "execucoes_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs" ADD CONSTRAINT "logs_tentativa_id_tentativas_id_fk" FOREIGN KEY ("tentativa_id") REFERENCES "public"."tentativas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resumos" ADD CONSTRAINT "resumos_agendamento_id_agendamentos_id_fk" FOREIGN KEY ("agendamento_id") REFERENCES "public"."agendamentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tentativas" ADD CONSTRAINT "tentativas_execucao_id_execucoes_id_fk" FOREIGN KEY ("execucao_id") REFERENCES "public"."execucoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tentativas" ADD CONSTRAINT "tentativas_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transicoes" ADD CONSTRAINT "transicoes_execucao_id_execucoes_id_fk" FOREIGN KEY ("execucao_id") REFERENCES "public"."execucoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workers" ADD CONSTRAINT "workers_pool_id_pools_id_fk" FOREIGN KEY ("pool_id") REFERENCES "public"."pools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agendamentos_proxima_em_index" ON "agendamentos" USING btree ("proxima_em") WHERE "agendamentos"."ativo" and "agendamentos"."arquivado_em" is null;--> statement-breakpoint
CREATE INDEX "agendamentos_automacao_id_index" ON "agendamentos" USING btree ("automacao_id");--> statement-breakpoint
CREATE INDEX "entregas_proxima_em_index" ON "entregas" USING btree ("proxima_em");--> statement-breakpoint
CREATE INDEX "eventos_em_index" ON "eventos" USING btree ("em");--> statement-breakpoint
CREATE UNIQUE INDEX "execucoes_agendamento_id_previsto_para_index" ON "execucoes" USING btree ("agendamento_id","previsto_para") WHERE "execucoes"."origem" = 'agendada';--> statement-breakpoint
CREATE INDEX "execucoes_estado_disponivel_em_index" ON "execucoes" USING btree ("estado","disponivel_em");--> statement-breakpoint
CREATE INDEX "execucoes_automacao_id_previsto_para_index" ON "execucoes" USING btree ("automacao_id","previsto_para");--> statement-breakpoint
CREATE INDEX "execucoes_previsto_para_index" ON "execucoes" USING btree ("previsto_para");--> statement-breakpoint
CREATE INDEX "logs_em_index" ON "logs" USING btree ("em");--> statement-breakpoint
CREATE INDEX "sessoes_usuario_id_index" ON "sessoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tentativas_execucao_id_numero_index" ON "tentativas" USING btree ("execucao_id","numero");--> statement-breakpoint
CREATE INDEX "tentativas_worker_id_index" ON "tentativas" USING btree ("worker_id") WHERE "tentativas"."encerrada_em" is null;--> statement-breakpoint
CREATE INDEX "transicoes_execucao_id_index" ON "transicoes" USING btree ("execucao_id");