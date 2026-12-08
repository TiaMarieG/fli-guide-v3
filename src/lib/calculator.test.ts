import { describe, expect, it } from "vitest";
import { createGameData, displayName, gameData } from "./calculator.ts";
import type { Material, Presets, Recipe } from "../data/game/types.ts";
import recipesJson from "../data/game/recipes.json";

const recipe = (id: number, name: string, materials: [number, number][], rank: string | null = null): Recipe => ({
   id,
   name,
   life: "Blacksmith",
   category: "Material",
   rank,
   materials: materials.map(([materialId, quantity]) => ({ materialId, quantity })),
});

const material = (id: number, name: string, craftedRecipeId: number | null = null): Material => ({
   id,
   name,
   craftedRecipeId,
   sources: craftedRecipeId ? [] : [{ type: "Gathering", life: "Miner", location: "Cave", target: null }],
});

const ORE = 1;
const INGOT = 2;
const PART = 3;
const WOOD = 4;

const fixtureMaterials = [material(ORE, "Ore"), material(INGOT, "Ingot", 10), material(PART, "Part", 11), material(WOOD, "Wood")];
const fixtureRecipes = [
   recipe(10, "Ingot", [[ORE, 2]]),
   recipe(11, "Part", [[INGOT, 3]]),
   recipe(12, "Sword", [[INGOT, 2], [PART, 1]], "Fine"),
   recipe(13, "Handle", [[WOOD, 4]]),
];
const fixturePresets: Presets = {
   quests: [
      { life: "Blacksmith", questRank: "Fledgling", recipeIds: [12, 13] },
      { life: "Blacksmith", questRank: "Apprentice", recipeIds: [13, 10] },
      { life: "Cook", questRank: "Fledgling", recipeIds: [11] },
   ],
   marco: [
      { rank: 1, recipes: [{ recipeId: 13, quantity: 2 }] },
      { rank: 2, recipes: [{ recipeId: 13, quantity: 3 }, { recipeId: 10, quantity: 1 }] },
   ],
};
const data = createGameData(fixtureRecipes, fixtureMaterials, fixturePresets);
const totals = (map: Map<string, { amount: number }>) => Object.fromEntries([...map].map(([k, v]) => [k, v.amount]));

describe("calculateBreakdown", () => {
   it("multiplies base materials by the row quantity", () => {
      const result = data.calculateBreakdown([{ recipeId: 13, quantity: 3 }]);
      expect(totals(result.baseMaterials)).toEqual({ Wood: 12 });
      expect(result.craftedMaterials.size).toBe(0);
   });

   it("counts a crafted material every time it appears in one recipe tree", () => {
      const result = data.calculateBreakdown([{ recipeId: 12, quantity: 1 }]);
      expect(totals(result.craftedMaterials)).toEqual({ Ingot: 5, Part: 1 });
      expect(totals(result.baseMaterials)).toEqual({ Ore: 10 });
   });

   it("multiplies through nested crafted materials", () => {
      const result = data.calculateBreakdown([{ recipeId: 12, quantity: 2 }]);
      expect(totals(result.craftedMaterials)).toEqual({ Ingot: 10, Part: 2 });
      expect(totals(result.baseMaterials)).toEqual({ Ore: 20 });
   });

   it("adds up the same material across different rows", () => {
      const result = data.calculateBreakdown([
         { recipeId: 10, quantity: 1 },
         { recipeId: 11, quantity: 1 },
      ]);
      expect(totals(result.craftedMaterials)).toEqual({ Ingot: 3 });
      expect(totals(result.baseMaterials)).toEqual({ Ore: 8 });
   });

   it("ignores empty rows and non-positive quantities", () => {
      const result = data.calculateBreakdown([
         { recipeId: 0, quantity: 1 },
         { recipeId: 13, quantity: 0 },
      ]);
      expect(result.craftedMaterials.size).toBe(0);
      expect(result.baseMaterials.size).toBe(0);
   });

   it("keeps each material's sources on its total", () => {
      const result = data.calculateBreakdown([{ recipeId: 10, quantity: 1 }]);
      expect(result.baseMaterials.get("Ore")?.sources).toEqual(fixtureMaterials[0].sources);
   });

   it("throws instead of recursing forever when recipes form a loop", () => {
      const looped = createGameData(
         [recipe(20, "A", [[31, 1]]), recipe(21, "B", [[30, 1]])],
         [material(30, "A", 20), material(31, "B", 21)],
         { quests: [], marco: [] },
      );
      expect(() => looped.calculateBreakdown([{ recipeId: 20, quantity: 1 }])).toThrow(/Crafting loop/);
   });
});

describe("search", () => {
   it("matches case-insensitively", () => {
      expect(data.searchRecipes("IN").map((r) => r.name)).toEqual(["Ingot"]);
   });

   it("sorts suggestions by name", () => {
      const names = gameData.searchRecipes("ste").map((r) => r.name);
      expect(names.length).toBeGreaterThan(1);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
   });

   it("needs at least two characters", () => {
      expect(data.searchRecipes("i")).toEqual([]);
      expect(data.searchMaterials(" o ")).toEqual([]);
   });

   it("limits suggestions to 20", () => {
      expect(gameData.searchRecipes("an").length).toBe(20);
   });

   it("finds recipes that use a material", () => {
      expect(data.recipesUsingMaterial(INGOT).map((r) => r.name)).toEqual(["Part", "Sword"]);
   });
});

describe("presets", () => {
   it("combines quest presets without duplicates, ignoring letter case", () => {
      const ids = data.questPresetRecipes(["blacksmith"], ["fledgling", "APPRENTICE"]).map((r) => r.id);
      expect(ids).toEqual([10, 12, 13]);
   });

   it("only includes the selected lives", () => {
      expect(data.questPresetRecipes(["cook"], ["fledgling"]).map((r) => r.id)).toEqual([11]);
      expect(data.questPresetRecipes([], ["fledgling"])).toEqual([]);
   });

   it("adds Marco quantities when a recipe is needed by more than one rank", () => {
      const result = data.marcoPresetRecipes([1, 2]).map(({ recipe, quantity }) => [recipe.id, quantity]);
      expect(result).toEqual([
         [13, 5],
         [10, 1],
      ]);
   });
});

describe("real game data", () => {
   it("resolves Yarn Ball to its own recipe, not Pink Silk", () => {
      const sewingSet = recipesJson.find((r) => r.name === "Sewing Set")!;
      const result = gameData.calculateBreakdown([{ recipeId: sewingSet.id, quantity: 1 }]);
      expect(result.craftedMaterials.has("Yarn Ball")).toBe(true);
      expect(result.baseMaterials.has("Dandelion Puff")).toBe(true);
      expect(result.baseMaterials.has("Pink Silk Thread")).toBe(false);
   });

   it("calculates every recipe without errors and with at least one base material", () => {
      for (const r of recipesJson) {
         const result = gameData.calculateBreakdown([{ recipeId: r.id, quantity: 1 }]);
         expect(result.baseMaterials.size, displayName(r)).toBeGreaterThan(0);
      }
   });

   it("lists the five Marco's Shop ranks", () => {
      expect(gameData.marcoRanks).toEqual([1, 2, 3, 4, 5]);
   });
});
