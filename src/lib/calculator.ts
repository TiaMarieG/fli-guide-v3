import recipesJson from "../data/game/recipes.json";
import materialsJson from "../data/game/materials.json";
import presetsJson from "../data/game/presets.json";
import type { Material, MaterialSource, Presets, Recipe } from "../data/game/types.ts";

export interface CalculatorRow {
   recipeId: number;
   quantity: number;
}

export interface MaterialTotal {
   amount: number;
   sources: MaterialSource[];
}

export interface Breakdown {
   craftedMaterials: Map<string, MaterialTotal>;
   baseMaterials: Map<string, MaterialTotal>;
}

export interface RecipeWithQuantity {
   recipe: Recipe;
   quantity: number;
}

const MIN_QUERY_LENGTH = 2;
const SUGGESTION_LIMIT = 20;

// Formats a recipe the way it appears in the calculator, e.g. "Iron Sword (Fine)".
export const displayName = (recipe: Pick<Recipe, "name" | "rank">) =>
   recipe.rank ? `${recipe.name} (${recipe.rank})` : recipe.name;

// Builds lookups over the game data and returns every query the calculator needs.
export function createGameData(recipes: Recipe[], materials: Material[], presets: Presets) {
   const recipeById = new Map(recipes.map((r) => [r.id, r]));
   const materialById = new Map(materials.map((m) => [m.id, m]));

   // Case-insensitive name search shared by the recipe and material autocompletes.
   const searchByName = <T extends { name: string }>(items: T[], query: string) => {
      const needle = query.trim().toLowerCase();
      if (needle.length < MIN_QUERY_LENGTH) return [];
      return items
         .filter((item) => item.name.toLowerCase().includes(needle))
         .sort((a, b) => a.name.localeCompare(b.name))
         .slice(0, SUGGESTION_LIMIT);
   };

   // Expands each row's recipe into every crafted intermediate and base material, multiplying quantities down the tree.
   const calculateBreakdown = (rows: CalculatorRow[]): Breakdown => {
      const craftedMaterials = new Map<string, MaterialTotal>();
      const baseMaterials = new Map<string, MaterialTotal>();

      const add = (totals: Map<string, MaterialTotal>, material: Material, amount: number) => {
         const existing = totals.get(material.name);
         if (existing) existing.amount += amount;
         else totals.set(material.name, { amount, sources: material.sources });
      };

      const expand = (recipeId: number, multiplier: number, path: Set<number>) => {
         const recipe = recipeById.get(recipeId);
         if (!recipe) throw new Error(`Unknown recipe ${recipeId}`);
         if (path.has(recipeId)) throw new Error(`Crafting loop at recipe ${recipeId} "${recipe.name}"`);
         path.add(recipeId);
         for (const { materialId, quantity } of recipe.materials) {
            const material = materialById.get(materialId);
            if (!material) throw new Error(`Unknown material ${materialId} in recipe ${recipeId}`);
            const amount = quantity * multiplier;
            if (material.craftedRecipeId === null) {
               add(baseMaterials, material, amount);
            } else {
               add(craftedMaterials, material, amount);
               expand(material.craftedRecipeId, amount, path);
            }
         }
         path.delete(recipeId);
      };

      for (const { recipeId, quantity } of rows) {
         if (recipeId && quantity > 0) expand(recipeId, quantity, new Set());
      }
      return { craftedMaterials, baseMaterials };
   };

   // Collects the recipes for every selected Life and quest rank, without duplicates, in recipe id order.
   const questPresetRecipes = (lives: string[], questRanks: string[]): Recipe[] => {
      const wantedLives = new Set(lives.map((l) => l.toLowerCase()));
      const wantedRanks = new Set(questRanks.map((r) => r.toLowerCase()));
      const ids = new Set(
         presets.quests
            .filter((q) => wantedLives.has(q.life.toLowerCase()) && wantedRanks.has(q.questRank.toLowerCase()))
            .flatMap((q) => q.recipeIds),
      );
      return [...ids].sort((a, b) => a - b).map((id) => recipeById.get(id)!);
   };

   // Collects the recipes for the selected Marco's Shop ranks, adding quantities when a recipe is needed by more than one rank.
   const marcoPresetRecipes = (ranks: number[]): RecipeWithQuantity[] => {
      const totals = new Map<number, number>();
      for (const preset of presets.marco) {
         if (!ranks.includes(preset.rank)) continue;
         for (const { recipeId, quantity } of preset.recipes) {
            totals.set(recipeId, (totals.get(recipeId) ?? 0) + quantity);
         }
      }
      return [...totals.entries()].map(([id, quantity]) => ({ recipe: recipeById.get(id)!, quantity }));
   };

   return {
      calculateBreakdown,
      questPresetRecipes,
      marcoPresetRecipes,
      marcoRanks: presets.marco.map((m) => m.rank),
      searchRecipes: (query: string) => searchByName(recipes, query),
      searchMaterials: (query: string) => searchByName(materials, query),
      recipesUsingMaterial: (materialId: number) =>
         recipes.filter((r) => r.materials.some((m) => m.materialId === materialId)),
   };
}

const recipes: Recipe[] = recipesJson;
const materials: Material[] = materialsJson;
const presets: Presets = presetsJson;

export const gameData = createGameData(recipes, materials, presets);
