import { describe, it, expect } from "vitest";
import { computeSimulation } from "./Simulator";

describe("computeSimulation", () => {
  it("calcule correctement un prêt personnel standard", () => {
    const r = computeSimulation("personnel", "particuliers", "Travaux & rénovation", 10000, 36);
    expect(r.kind).toBe("personnel");
    expect(r.amount).toBe(10000);
    expect(r.months).toBe(36);
    expect(r.monthly).toBeGreaterThan(0);
    expect(r.mtic).toBeGreaterThan(r.amount);
    expect(r.tann).toBeCloseTo(4, 1);
    expect(r.taeg).toBeCloseTo(7.6, 1);
  });

  it("applique le TANN fixe de 4 % quel que soit le profil ou le montant", () => {
    const r = computeSimulation("personnel", "particuliers", "Auto", 25000, 48);
    const prestige = computeSimulation("professionnel", "prestige", "Projet", 50000, 60);
    expect(r.tann).toBe(4);
    expect(r.taeg).toBeCloseTo(7.6, 1);
    expect(prestige.tann).toBe(4);
    expect(prestige.taeg).toBeCloseTo(7.6, 1);
  });

  it("calcule un prêt professionnel avec le taux fixe", () => {
    const r = computeSimulation("professionnel", "particuliers", "Trésorerie", 20000, 48);
    expect(r.tann).toBe(4);
    expect(r.taeg).toBeCloseTo(7.6, 1);
    expect(r.fees).toBe(24.9);
  });

  it("calcule le MTIC correctement", () => {
    const r = computeSimulation("personnel", "particuliers", "Travaux", 1000, 18);
    const expected = r.amount + r.interest + r.stampInterest + r.stampOpening + r.fees;
    expect(r.mtic).toBeCloseTo(expected, 2);
  });

  it("gère le cas extrême (montant max, durée max)", () => {
    const r = computeSimulation("personnel", "prestige", "Projet", 95000, 84);
    expect(r.monthly).toBeGreaterThan(0);
    expect(r.mtic).toBeGreaterThan(r.amount);
    expect(r.tann).toBe(4);
  });
});
