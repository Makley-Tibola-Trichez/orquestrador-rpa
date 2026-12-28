ALTER TABLE "automacoes" ADD COLUMN "origem_codigo" text DEFAULT 'git' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "git_referencia" text DEFAULT 'main' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "git_segredo_id" uuid;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "pasta_local" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "diretorio" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "preparacao" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "comando" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "cancelamento_cooperativo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "mostrar_janela" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "automacoes" ADD COLUMN "codigos_sem_retentativa" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "tentativas" ADD COLUMN "commit" text;--> statement-breakpoint
ALTER TABLE "automacoes" ADD CONSTRAINT "automacoes_git_segredo_id_segredos_id_fk" FOREIGN KEY ("git_segredo_id") REFERENCES "public"."segredos"("id") ON DELETE no action ON UPDATE no action;