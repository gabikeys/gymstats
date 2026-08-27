import type { LoadType } from "./types";

/**
 * MODELO DE TREINO PADRÃO
 * ------------------------------------------------------------------
 * A estrutura (exercícios, séries, faixas de repetição e incrementos) que
 * todo mundo recebe ao criar conta. Deliberadamente **sem cargas**: peso é
 * pessoal e cada um preenche o seu na primeira sessão.
 *
 * É dado puro, sem I/O — o seed e o cadastro consomem daqui.
 */

export interface TemplateExercise {
  name: string;
  muscleGroup: string;
  loadType: LoadType;
}

export interface TemplateItem {
  exercise: string;
  sets: number;
  minReps: number;
  maxReps: number;
  increment: number;
  restSeconds?: number;
  notes?: string;
}

export interface TemplateWorkout {
  name: string;
  focus: string;
  order: number;
  exercises: TemplateItem[];
}

/** Catálogo: o tipo de carga é propriedade do exercício, não do treino. */
export const TEMPLATE_EXERCISES: TemplateExercise[] = [
  { name: "Remada cavalinho", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Remada baixa pegada triângulo", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Remada baixa", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Puxada fechada", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Puxada aberta", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Rosca direta no guiado", muscleGroup: "Bíceps", loadType: "TOTAL_KG" },
  { name: "Rosca Scott", muscleGroup: "Bíceps", loadType: "TOTAL_KG" },
  { name: "Rosca alternada com halter", muscleGroup: "Bíceps", loadType: "DUMBBELL_KG" },
  { name: "Supino inclinado com barra", muscleGroup: "Peito", loadType: "PER_SIDE_KG" },
  { name: "Supino reto com barra", muscleGroup: "Peito", loadType: "PER_SIDE_KG" },
  { name: "Cross", muscleGroup: "Peito", loadType: "TOTAL_KG" },
  { name: "Crucifixo reto com halter", muscleGroup: "Peito", loadType: "DUMBBELL_KG" },
  { name: "Tríceps testa", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Tríceps pulley", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Tríceps francês no Cross", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Agachamento livre", muscleGroup: "Quadríceps", loadType: "PER_SIDE_KG" },
  { name: "Leg press", muscleGroup: "Quadríceps", loadType: "TOTAL_KG" },
  { name: "Cadeira extensora", muscleGroup: "Quadríceps", loadType: "TOTAL_KG" },
  { name: "Cadeira flexora", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Mesa flexora", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Flexora vertical", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Stiff", muscleGroup: "Posterior", loadType: "PER_SIDE_KG" },
  { name: "Panturrilha em pé na máquina", muscleGroup: "Panturrilha", loadType: "TOTAL_KG" },
  { name: "Desenvolvimento com barra", muscleGroup: "Ombros", loadType: "PER_SIDE_KG" },
  { name: "Elevação lateral com halter", muscleGroup: "Ombros", loadType: "DUMBBELL_KG" },
  { name: "Crucifixo invertido na máquina", muscleGroup: "Ombros", loadType: "PLATES" },
  { name: "Encolhimento com barra", muscleGroup: "Trapézio", loadType: "PER_SIDE_KG" },
];

export const TEMPLATE_WORKOUTS: TemplateWorkout[] = [
  {
    name: "Treino A",
    focus: "Costas / Bíceps",
    order: 1,
    exercises: [
      { exercise: "Remada cavalinho", sets: 2, minReps: 6, maxReps: 10, increment: 5 },
      { exercise: "Remada baixa pegada triângulo", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Puxada fechada", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Puxada aberta", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Rosca direta no guiado", sets: 3, minReps: 6, maxReps: 10, increment: 5 },
      { exercise: "Rosca Scott", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
    ],
  },
  {
    name: "Treino B",
    focus: "Peito / Tríceps",
    order: 2,
    exercises: [
      { exercise: "Supino inclinado com barra", sets: 3, minReps: 6, maxReps: 10, increment: 5, restSeconds: 120 },
      { exercise: "Supino reto com barra", sets: 3, minReps: 6, maxReps: 10, increment: 5, restSeconds: 120 },
      { exercise: "Cross", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Crucifixo reto com halter", sets: 2, minReps: 12, maxReps: 17, increment: 2 },
      { exercise: "Tríceps testa", sets: 3, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Tríceps pulley", sets: 3, minReps: 8, maxReps: 12, increment: 5 },
    ],
  },
  {
    name: "Treino C",
    focus: "Quadríceps",
    order: 3,
    exercises: [
      { exercise: "Agachamento livre", sets: 3, minReps: 6, maxReps: 10, increment: 5, restSeconds: 180 },
      { exercise: "Leg press", sets: 3, minReps: 8, maxReps: 12, increment: 10, restSeconds: 120 },
      { exercise: "Cadeira extensora", sets: 2, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Cadeira flexora", sets: 3, minReps: 8, maxReps: 12, increment: 5, notes: "2 a 3 séries." },
      { exercise: "Panturrilha em pé na máquina", sets: 4, minReps: 10, maxReps: 15, increment: 5, restSeconds: 60 },
    ],
  },
  {
    name: "Treino D",
    focus: "Ombros / Trapézio",
    order: 4,
    exercises: [
      { exercise: "Desenvolvimento com barra", sets: 3, minReps: 6, maxReps: 10, increment: 2, restSeconds: 120 },
      { exercise: "Elevação lateral com halter", sets: 3, minReps: 8, maxReps: 12, increment: 2 },
      { exercise: "Crucifixo invertido na máquina", sets: 3, minReps: 10, maxReps: 15, increment: 1 },
      { exercise: "Encolhimento com barra", sets: 3, minReps: 8, maxReps: 12, increment: 5 },
    ],
  },
  {
    name: "Treino E",
    focus: "Posterior",
    order: 5,
    exercises: [
      { exercise: "Stiff", sets: 3, minReps: 6, maxReps: 10, increment: 5, restSeconds: 120 },
      { exercise: "Mesa flexora", sets: 3, minReps: 8, maxReps: 12, increment: 5 },
      { exercise: "Flexora vertical", sets: 2, minReps: 12, maxReps: 17, increment: 5 },
      { exercise: "Leg press", sets: 3, minReps: 8, maxReps: 12, increment: 10, restSeconds: 120 },
      { exercise: "Panturrilha em pé na máquina", sets: 4, minReps: 8, maxReps: 12, increment: 5, restSeconds: 60 },
    ],
  },
  {
    name: "Treino F",
    focus: "Upper complementar",
    order: 6,
    exercises: [
      { exercise: "Remada baixa", sets: 2, minReps: 6, maxReps: 10, increment: 5 },
      { exercise: "Desenvolvimento com barra", sets: 2, minReps: 8, maxReps: 10, increment: 2 },
      { exercise: "Rosca alternada com halter", sets: 2, minReps: 6, maxReps: 10, increment: 2 },
      { exercise: "Tríceps francês no Cross", sets: 2, minReps: 12, maxReps: 17, increment: 5 },
      { exercise: "Supino inclinado com barra", sets: 2, minReps: 6, maxReps: 10, increment: 5 },
    ],
  },
];

/** Só os exercícios realmente usados por algum treino do modelo. */
export function templateExercisesInUse(): TemplateExercise[] {
  const used = new Set(
    TEMPLATE_WORKOUTS.flatMap((workout) =>
      workout.exercises.map((item) => item.exercise),
    ),
  );
  return TEMPLATE_EXERCISES.filter((exercise) => used.has(exercise.name));
}
