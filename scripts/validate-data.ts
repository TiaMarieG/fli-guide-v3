import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Material, Meta, Presets, Recipe } from "../src/data/game/types.ts";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../src/data/game");
const errors: string[] = [];
const warnings: string[] = [];

const load = (file: string): unknown => JSON.parse(readFileSync(join(dataDir, file), "utf8"));
const isObject = (v: unknown): v is Record<string, unknown> =>
   typeof v === "object" && v !== null && !Array.isArray(v);
const isPositiveInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const isNullableString = (v: unknown) => v === null || typeof v === "string";

// Checks that each record has the fields and types the app expects, so a hand edit can't silently break it.
function checkShape<T>(file: string, items: unknown, check: (item: Record<string, unknown>) => string | null): T[] {
   if (!Array.isArray(items)) {
      errors.push(`${file}: expected an array`);
      return [];
   }
   items.forEach((item, index) => {
      const problem = isObject(item) ? check(item) : "not an object";
      if (problem) errors.push(`${file}[${index}]: ${problem}`);
   });
   return items as T[];
}

// Reports every value that appears more than once in a list, labelled for the error message.
function findDuplicates(label: string, values: string[]) {
   const seen = new Set<string>();
   for (const value of values) {
      if (seen.has(value)) errors.push(`Duplicate ${label}: ${value}`);
      seen.add(value);
   }
}

const meta = load("meta.json") as Meta;
const presetsRaw = load("presets.json");

const recipes = checkShape<Recipe>("recipes.json", load("recipes.json"), (r) => {
   if (!isPositiveInt(r.id)) return "id must be a positive integer";
   if (typeof r.name !== "string" || !r.name.trim()) return "name must be a non-empty string";
   if (typeof r.life !== "string" || typeof r.category !== "string") return "life and category must be strings";
   if (!isNullableString(r.rank)) return "rank must be a string or null";
   if (!Array.isArray(r.materials)) return "materials must be an array";
   const bad = r.materials.find((m) => !isObject(m) || !isPositiveInt(m.materialId) || !isPositiveInt(m.quantity));
   return bad ? `material entry ${JSON.stringify(bad)} needs positive integer materialId and quantity` : null;
});

const materials = checkShape<Material>("materials.json", load("materials.json"), (m) => {
   if (!isPositiveInt(m.id)) return "id must be a positive integer";
   if (typeof m.name !== "string" || !m.name.trim()) return "name must be a non-empty string";
   if (m.craftedRecipeId !== null && !isPositiveInt(m.craftedRecipeId)) return "craftedRecipeId must be a positive integer or null";
   if (!Array.isArray(m.sources)) return "sources must be an array";
   const bad = m.sources.find(
      (s) => !isObject(s) || typeof s.type !== "string" || !isNullableString(s.life) || !isNullableString(s.location) || !isNullableString(s.target),
   );
   return bad ? `source ${JSON.stringify(bad)} has missing or mistyped fields` : null;
});

const presets: Presets = isObject(presetsRaw) ? (presetsRaw as unknown as Presets) : { quests: [], marco: [] };
checkShape("presets.json quests", presets.quests, (q) =>
   typeof q.life === "string" && typeof q.questRank === "string" && Array.isArray(q.recipeIds) && q.recipeIds.every(isPositiveInt)
      ? null
      : "needs life, questRank and an array of recipe ids",
);
checkShape("presets.json marco", presets.marco, (m) =>
   isPositiveInt(m.rank) && Array.isArray(m.recipes) && m.recipes.every((r) => isObject(r) && isPositiveInt(r.recipeId) && isPositiveInt(r.quantity))
      ? null
      : "needs a rank and recipes with positive recipeId and quantity",
);

if (errors.length === 0) {
   const recipeById = new Map(recipes.map((r) => [r.id, r]));
   const materialById = new Map(materials.map((m) => [m.id, m]));
   const categoryKeys = new Map(meta.categories.map((c) => [`${c.life}/${c.category}`, c]));

   findDuplicates("recipe id", recipes.map((r) => String(r.id)));
   findDuplicates("material id", materials.map((m) => String(m.id)));
   findDuplicates("recipe name + rank", recipes.map((r) => `${r.name} [${r.rank ?? "-"}]`));
   findDuplicates("material name", materials.map((m) => m.name.toLowerCase()));

   for (const r of recipes) {
      const label = `Recipe ${r.id} "${r.name}"`;
      const category = categoryKeys.get(`${r.life}/${r.category}`);
      if (!category) errors.push(`${label}: unknown life/category ${r.life}/${r.category}`);
      if (r.rank !== null && !meta.recipeRanks.includes(r.rank)) errors.push(`${label}: unknown rank "${r.rank}"`);
      if (category && category.hasRanks !== (r.rank !== null)) {
         errors.push(`${label}: rank is ${r.rank ?? "null"} but ${r.life}/${r.category} hasRanks is ${category.hasRanks}`);
      }
      if (r.materials.length === 0) errors.push(`${label}: has no materials`);
      findDuplicates(`material in ${label}`, r.materials.map((m) => String(m.materialId)));
      for (const m of r.materials) {
         if (!materialById.has(m.materialId)) errors.push(`${label}: unknown materialId ${m.materialId}`);
      }
   }

   const usedMaterialIds = new Set(recipes.flatMap((r) => r.materials.map((m) => m.materialId)));
   for (const m of materials) {
      const label = `Material ${m.id} "${m.name}"`;
      if (m.craftedRecipeId !== null) {
         const recipe = recipeById.get(m.craftedRecipeId);
         if (!recipe) errors.push(`${label}: unknown craftedRecipeId ${m.craftedRecipeId}`);
         else if (recipe.name !== m.name) errors.push(`${label}: craftedRecipeId points to "${recipe.name}"`);
      } else if (m.sources.length === 0) {
         errors.push(`${label}: not craftable and has no sources`);
      }
      findDuplicates(`source on ${label}`, m.sources.map((s) => JSON.stringify(s)));
      if (!usedMaterialIds.has(m.id)) warnings.push(`${label}: not used by any recipe`);
   }

   const visiting = new Set<number>();
   const done = new Set<number>();
   // Depth-first walk through crafted materials; revisiting a recipe on the current path means a crafting loop.
   const walk = (recipeId: number, path: string[]) => {
      if (done.has(recipeId)) return;
      if (visiting.has(recipeId)) {
         errors.push(`Crafting loop: ${path.join(" -> ")}`);
         return;
      }
      visiting.add(recipeId);
      for (const { materialId } of recipeById.get(recipeId)?.materials ?? []) {
         const material = materialById.get(materialId);
         if (material?.craftedRecipeId != null) walk(material.craftedRecipeId, [...path, material.name]);
      }
      visiting.delete(recipeId);
      done.add(recipeId);
   };
   for (const r of recipes) walk(r.id, [r.name]);

   for (const q of presets.quests) {
      const label = `Quest preset ${q.life} ${q.questRank}`;
      if (!meta.lives.includes(q.life)) errors.push(`${label}: unknown life`);
      if (!meta.questRanks.includes(q.questRank)) errors.push(`${label}: unknown quest rank`);
      for (const id of q.recipeIds) if (!recipeById.has(id)) errors.push(`${label}: unknown recipe ${id}`);
      findDuplicates(`recipe in ${label}`, q.recipeIds.map(String));
   }
   findDuplicates("quest preset", presets.quests.map((q) => `${q.life} ${q.questRank}`));
   for (const m of presets.marco) {
      for (const { recipeId } of m.recipes) {
         if (!recipeById.has(recipeId)) errors.push(`Marco rank ${m.rank}: unknown recipe ${recipeId}`);
      }
   }
   findDuplicates("Marco rank", presets.marco.map((m) => String(m.rank)));
}

for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(
   `${recipes.length} recipes, ${materials.length} materials, ${presets.quests.length} quest presets, ` +
      `${presets.marco.length} Marco presets: ${errors.length} errors, ${warnings.length} warnings`,
);
process.exit(errors.length > 0 ? 1 : 0);
