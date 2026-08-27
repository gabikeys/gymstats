/**
 * Tipos do núcleo de domínio.
 *
 * Esta camada é intencionalmente independente do Prisma: os nomes das uniões
 * abaixo são idênticos aos dos enums do schema, o que torna os objetos gerados
 * pelo Prisma atribuíveis a estes tipos sem qualquer conversão — e mantém a
 * lógica de progressão testável isoladamente, sem banco de dados.
 */

/** Como a carga de um exercício é medida e exibida. */
export type LoadType =
  /** Carga total da máquina/barra. Ex.: "70 kg" */
  | "TOTAL_KG"
  /** Carga por lado da barra (não inclui a barra). Ex.: "25 kg/lado" */
  | "PER_SIDE_KG"
  /** Carga de cada halter. Ex.: "8 kg (halter)" */
  | "DUMBBELL_KG"
  /** Placas do stack, sem quilagem conhecida. Ex.: "6 placas" */
  | "PLATES";

/** Resultado da análise de progressão. */
export type ProgressionStatus =
  /** 🟢 Carga conquistada, subir no próximo treino. */
  | "INCREASE"
  /** 🟡 Manter a carga e construir repetições. */
  | "MAINTAIN"
  /** 🔴 Desempenho abaixo da faixa, reavaliar carga/execução. */
  | "REVIEW";

/** Séries de aquecimento não entram em nenhum cálculo de progressão. */
export type SetKind = "WARMUP" | "WORKING";

export type SessionStatus = "IN_PROGRESS" | "COMPLETED";

/** Uma série válida já executada. */
export interface PerformedSet {
  load: number;
  reps: number;
  rir?: number | null;
}

/** Resumo de uma sessão anterior de um exercício. */
export interface SessionSummary {
  date: Date;
  /** Carga de trabalho da sessão (menor carga entre as séries válidas). */
  load: number;
  /** Repetições das séries válidas, na ordem em que foram executadas. */
  reps: number[];
}
