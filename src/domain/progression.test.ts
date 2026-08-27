import { describe, expect, it } from "vitest";

import {
  buildRepTargets,
  calculateProgression,
  calculateVolume,
  evaluateWorkoutPerformance,
  getNextRecommendedLoad,
  workingLoadOf,
  type ProgressionInput,
} from "./progression";

/** Cenário base: 3 séries, faixa 6–10, barra com incremento de 5 kg/lado. */
function scenario(overrides: Partial<ProgressionInput> = {}): ProgressionInput {
  return {
    targetSets: 3,
    minReps: 6,
    maxReps: 10,
    increment: 5,
    loadType: "PER_SIDE_KG",
    currentLoad: 25,
    lastSession: { date: new Date("2026-08-20"), load: 25, reps: [8, 8, 8] },
    previousLoad: 25,
    ...overrides,
  };
}

describe("calculateProgression — regra padrão (progressão dupla)", () => {
  it("1. 10/10/10 na faixa 6–10 aumenta a carga", () => {
    const result = calculateProgression(
      scenario({
        lastSession: { date: new Date(), load: 25, reps: [10, 10, 10] },
      }),
    );

    expect(result.status).toBe("INCREASE");
    expect(result.recommendedLoad).toBe(30);
    expect(result.loadChanged).toBe(true);
    // A faixa recomeça no mínimo quando a carga sobe.
    expect(result.repTargets).toEqual([6, 6, 6]);
  });

  it("2. 10/9/8 na faixa 6–10 mantém — uma série no topo não basta", () => {
    const result = calculateProgression(
      scenario({ lastSession: { date: new Date(), load: 25, reps: [10, 9, 8] } }),
    );

    expect(result.status).toBe("MAINTAIN");
    expect(result.recommendedLoad).toBe(25);
    expect(result.setsAtMax).toBe(1);
    expect(result.repTargets).toEqual([10, 10, 8]);
  });

  it("3. 8/8/8 mantém a carga e pede mais repetições", () => {
    const result = calculateProgression(scenario());

    expect(result.status).toBe("MAINTAIN");
    expect(result.recommendedLoad).toBe(25);
    expect(result.repTargets).toEqual([9, 8, 8]);
  });

  it("4. 5/6/6 na faixa 6–10 pede reavaliação", () => {
    const result = calculateProgression(
      scenario({ lastSession: { date: new Date(), load: 25, reps: [5, 6, 6] } }),
    );

    expect(result.status).toBe("REVIEW");
    expect(result.setsBelowMin).toBe(1);
    // Primeira sessão ruim: repete a carga antes de reduzir.
    expect(result.recommendedLoad).toBe(25);
    expect(result.repTargets).toEqual([7, 6, 6]);
  });

  it("4b. duas sessões seguidas abaixo do mínimo recomendam deload", () => {
    const result = calculateProgression(
      scenario({
        lastSession: { date: new Date(), load: 25, reps: [5, 6, 6] },
        consecutiveReviews: 1,
      }),
    );

    expect(result.status).toBe("REVIEW");
    expect(result.recommendedLoad).toBe(20);
    expect(result.loadChanged).toBe(true);
  });

  it("5. aumento de carga com queda de reps não é regressão", () => {
    const result = calculateProgression(
      scenario({
        currentLoad: 30,
        lastSession: { date: new Date(), load: 30, reps: [7, 6, 6] },
        previousLoad: 25,
      }),
    );

    expect(result.status).toBe("MAINTAIN");
    expect(result.isNewLoad).toBe(true);
    expect(result.recommendedLoad).toBe(30);
    expect(result.message).toContain("aumentou a carga");
    expect(result.repTargets).toEqual([8, 6, 6]);
  });

  it("5b. série abaixo do mínimo logo após subir a carga ainda é 🟡 MANTER", () => {
    const result = calculateProgression(
      scenario({
        currentLoad: 16,
        increment: 2,
        lastSession: { date: new Date(), load: 16, reps: [6, 6, 5] },
        previousLoad: 14,
      }),
    );

    expect(result.status).toBe("MAINTAIN");
    expect(result.setsBelowMin).toBe(1);
    // Exemplo da especificação: 6/6/5 vira meta 7/6/6.
    expect(result.repTargets).toEqual([7, 6, 6]);
  });

  it("6. respeita incrementos diferentes por exercício", () => {
    const halteres = calculateProgression(
      scenario({
        loadType: "DUMBBELL_KG",
        increment: 2,
        currentLoad: 10,
        lastSession: { date: new Date(), load: 10, reps: [10, 10, 10] },
      }),
    );
    expect(halteres.recommendedLoad).toBe(12);

    const legPress = calculateProgression(
      scenario({
        loadType: "TOTAL_KG",
        increment: 10,
        minReps: 8,
        maxReps: 12,
        currentLoad: 170,
        lastSession: { date: new Date(), load: 170, reps: [12, 12, 12] },
      }),
    );
    expect(legPress.status).toBe("INCREASE");
    expect(legPress.recommendedLoad).toBe(180);
  });

  it("7. faixa 8–12 é avaliada pelo próprio topo", () => {
    const base = scenario({
      minReps: 8,
      maxReps: 12,
      targetSets: 2,
      loadType: "TOTAL_KG",
      increment: 5,
      currentLoad: 70,
    });

    const mantem = calculateProgression({
      ...base,
      lastSession: { date: new Date(), load: 70, reps: [9, 9] },
    });
    expect(mantem.status).toBe("MAINTAIN");
    expect(mantem.repTargets).toEqual([10, 9]);

    const aumenta = calculateProgression({
      ...base,
      lastSession: { date: new Date(), load: 70, reps: [12, 12] },
    });
    expect(aumenta.status).toBe("INCREASE");
    expect(aumenta.recommendedLoad).toBe(75);
  });

  it("8. faixa 12–17 só aumenta com todas as séries em 17", () => {
    const base = scenario({
      minReps: 12,
      maxReps: 17,
      targetSets: 2,
      loadType: "DUMBBELL_KG",
      increment: 2,
      currentLoad: 8,
    });

    const mantem = calculateProgression({
      ...base,
      lastSession: { date: new Date(), load: 8, reps: [12, 12] },
    });
    expect(mantem.status).toBe("MAINTAIN");
    expect(mantem.repTargets).toEqual([13, 12]);

    const aumenta = calculateProgression({
      ...base,
      lastSession: { date: new Date(), load: 8, reps: [17, 17] },
    });
    expect(aumenta.status).toBe("INCREASE");
    expect(aumenta.recommendedLoad).toBe(10);
  });

  it("9. exercícios em placas sobem de placa em placa, sem fração", () => {
    const result = calculateProgression(
      scenario({
        loadType: "PLATES",
        increment: 1,
        minReps: 10,
        maxReps: 12,
        currentLoad: 6,
        lastSession: { date: new Date(), load: 6, reps: [12, 12, 12] },
      }),
    );

    expect(result.status).toBe("INCREASE");
    expect(result.recommendedLoad).toBe(7);
    expect(Number.isInteger(result.recommendedLoad)).toBe(true);
  });

  it("10. kg/lado recomenda a carga por lado, não a total", () => {
    const result = calculateProgression(
      scenario({
        currentLoad: 25,
        lastSession: { date: new Date(), load: 25, reps: [10, 10, 10] },
      }),
    );

    expect(result.recommendedLoad).toBe(30);
    // Volume considera os dois lados da barra.
    expect(
      calculateVolume(
        [
          { load: 25, reps: 10 },
          { load: 25, reps: 10 },
        ],
        "PER_SIDE_KG",
      ),
    ).toBe(1000);
  });
});

describe("calculateProgression — casos de borda", () => {
  it("sem histórico, orienta o primeiro registro sem recomendar aumento", () => {
    const result = calculateProgression(scenario({ lastSession: null }));

    expect(result.hasHistory).toBe(false);
    expect(result.status).toBe("MAINTAIN");
    expect(result.recommendedLoad).toBe(25);
    expect(result.repTargets).toEqual([6, 6, 6]);
  });

  it("sem carga cadastrada, pede o cadastro da carga", () => {
    const result = calculateProgression(
      scenario({ currentLoad: null, lastSession: null }),
    );

    expect(result.title).toBe("Definir carga");
    expect(result.recommendedLoad).toBeNull();
  });

  it("séries faltando não liberam aumento mesmo com reps no topo", () => {
    const result = calculateProgression(
      scenario({ lastSession: { date: new Date(), load: 25, reps: [10, 10] } }),
    );

    expect(result.status).toBe("MAINTAIN");
    expect(result.recommendedLoad).toBe(25);
  });

  it("regra configurável permite exigir menos séries no topo", () => {
    const result = calculateProgression(
      scenario({
        lastSession: { date: new Date(), load: 25, reps: [10, 10, 8] },
        rule: {
          setsAtMaxRequired: 2,
          failuresAllowed: 0,
          reviewsBeforeDeload: 2,
          deloadPercent: 0.1,
        },
      }),
    );

    expect(result.status).toBe("INCREASE");
    expect(result.recommendedLoad).toBe(30);
  });

  it("regra configurável tolera uma série abaixo do mínimo", () => {
    const result = calculateProgression(
      scenario({
        lastSession: { date: new Date(), load: 25, reps: [8, 7, 5] },
        rule: {
          setsAtMaxRequired: null,
          failuresAllowed: 1,
          reviewsBeforeDeload: 2,
          deloadPercent: 0.1,
        },
      }),
    );

    expect(result.status).toBe("MAINTAIN");
  });
});

describe("helpers", () => {
  it("buildRepTargets sobe a série mais fraca até o mínimo da faixa", () => {
    expect(buildRepTargets([6, 6, 5], 6, 10, 3)).toEqual([7, 6, 6]);
    expect(buildRepTargets([], 8, 12, 2)).toEqual([8, 8]);
    expect(buildRepTargets([12, 12], 8, 12, 2)).toEqual([12, 12]);
  });

  it("getNextRecommendedLoad nunca desce abaixo de um incremento", () => {
    expect(getNextRecommendedLoad(10, 2, "DUMBBELL_KG", -1)).toBe(8);
    expect(getNextRecommendedLoad(2, 2, "DUMBBELL_KG", -1)).toBe(2);
    expect(getNextRecommendedLoad(22.5, 2.5, "TOTAL_KG")).toBe(25);
  });

  it("workingLoadOf usa a menor carga das séries válidas", () => {
    expect(
      workingLoadOf([
        { load: 25, reps: 8 },
        { load: 22.5, reps: 6 },
      ]),
    ).toBe(22.5);
    expect(workingLoadOf([])).toBeNull();
  });

  it("evaluateWorkoutPerformance resume a sessão e ignora placas na tonelagem", () => {
    const summary = evaluateWorkoutPerformance([
      {
        status: "INCREASE",
        loadType: "TOTAL_KG",
        sets: [
          { load: 170, reps: 12 },
          { load: 170, reps: 12 },
        ],
      },
      {
        status: "MAINTAIN",
        loadType: "PLATES",
        sets: [{ load: 6, reps: 12 }],
      },
      {
        status: "REVIEW",
        loadType: "PER_SIDE_KG",
        sets: [{ load: 25, reps: 5 }],
      },
    ]);

    expect(summary.exercises).toBe(3);
    expect(summary.totalSets).toBe(4);
    expect(summary.totalReps).toBe(41);
    expect(summary.increase).toBe(1);
    expect(summary.maintain).toBe(1);
    expect(summary.review).toBe(1);
    expect(summary.totalVolume).toBe(170 * 24 + 50 * 5);
  });
});
