import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
   Category,
   Material,
   MaterialSource,
   Meta,
   Presets,
   Recipe,
} from "../src/data/game/types.ts";

type Value = string | number | null;
type Row = Record<string, Value>;

const here = dirname(fileURLToPath(import.meta.url));
const sqlDir = join(here, "../../fli-guide-backend/seeders/raw_sql");
const outDir = join(here, "../src/data/game");

// Parses a single "INSERT INTO t (cols) VALUES (...), (...);" file into rows keyed by column name.
function readInsert(file: string): Row[] {
   const sql = readFileSync(join(sqlDir, file), "utf8");
   const tokens: (Value | "(" | ")" | ",")[] = [];
   let columns: string[] | null = null;
   let i = 0;

   while (i < sql.length) {
      const ch = sql[i];
      if (ch === "-" && sql[i + 1] === "-") {
         while (i < sql.length && sql[i] !== "\n") i++;
      } else if (ch === "'") {
         let str = "";
         i++;
         while (i < sql.length) {
            if (sql[i] === "'" && sql[i + 1] === "'") {
               str += "'";
               i += 2;
            } else if (sql[i] === "'") {
               i++;
               break;
            } else {
               str += sql[i++];
            }
         }
         tokens.push(str);
      } else if (ch === "(" || ch === ")" || ch === ",") {
         tokens.push(ch);
         i++;
      } else if (/[-\d]/.test(ch)) {
         const match = /^-?\d+/.exec(sql.slice(i))!;
         tokens.push(Number(match[0]));
         i += match[0].length;
      } else if (/[A-Za-z_]/.test(ch)) {
         const word = /^[A-Za-z_]\w*/.exec(sql.slice(i))![0];
         i += word.length;
         if (word.toLowerCase() === "null") {
            tokens.push(null);
         } else if (columns === null && sql.slice(i).trimStart().startsWith("(")) {
            const close = sql.indexOf(")", i);
            columns = sql
               .slice(sql.indexOf("(", i) + 1, close)
               .split(",")
               .map((c) => c.trim());
            i = close + 1;
         }
      } else {
         i++;
      }
   }

   if (!columns) throw new Error(`${file}: no column list found`);
   const rows: Row[] = [];
   let current: Value[] | null = null;
   for (const token of tokens) {
      if (token === "(") current = [];
      else if (token === ")") {
         if (!current || current.length !== columns.length) {
            throw new Error(`${file}: row has ${current?.length} values, expected ${columns.length}`);
         }
         rows.push(Object.fromEntries(columns.map((c, idx) => [c, current![idx]])));
         current = null;
      } else if (token !== "," && current) current.push(token);
   }
   return rows;
}

const byId = <T extends Row>(rows: T[]) => new Map(rows.map((r) => [r.id as number, r]));
const nullIf = (value: Value, ...empty: string[]) =>
   value === null || empty.includes(String(value)) ? null : String(value);

const professions = byId(readInsert("professions.sql"));
const questRanks = byId(readInsert("quest_ranks.sql"));
const recipeRanks = byId(readInsert("recipe_ranks.sql"));
const categories = byId(readInsert("recipe_categories.sql"));
const lifeRanks = readInsert("life_ranks.sql");
const marcoRanks = byId(readInsert("marco_ranks.sql"));

const sortedNames = (map: Map<number, Row>) =>
   [...map.entries()].sort(([a], [b]) => a - b).map(([, r]) => String(r.name));

const meta: Meta = {
   lives: sortedNames(professions),
   questRanks: sortedNames(questRanks),
   recipeRanks: sortedNames(recipeRanks),
   categories: [...categories.values()]
      .sort((a, b) => (a.id as number) - (b.id as number))
      .map(
         (c): Category => ({
            life: String(professions.get(c.profession_id as number)!.name),
            category: String(c.name),
            hasRanks: c.has_ranks === 1,
         }),
      ),
};

const materialsByRecipe = new Map<number, Recipe["materials"]>();
for (const rm of readInsert("recipe_materials.sql")) {
   const list = materialsByRecipe.get(rm.recipe_id as number) ?? [];
   list.push({ materialId: rm.material_id as number, quantity: rm.quantity as number });
   materialsByRecipe.set(rm.recipe_id as number, list);
}

const recipes: Recipe[] = readInsert("recipes.sql")
   .sort((a, b) => (a.id as number) - (b.id as number))
   .map((r) => {
      const category = categories.get(r.category_id as number)!;
      return {
         id: r.id as number,
         name: String(r.name),
         life: String(professions.get(category.profession_id as number)!.name),
         category: String(category.name),
         rank: r.rank_id === null ? null : String(recipeRanks.get(r.rank_id as number)!.name),
         materials: materialsByRecipe.get(r.id as number) ?? [],
      };
   });

const sourcesByMaterial = new Map<number, MaterialSource[]>();
for (const s of readInsert("material_sources.sql").sort((a, b) => (a.id as number) - (b.id as number))) {
   const list = sourcesByMaterial.get(s.material_id as number) ?? [];
   list.push({
      type: s.collection_type === "Woodcutting" ? "Gathering" : String(s.collection_type),
      life: nullIf(s.profession_name, "N/A"),
      location: nullIf(s.map_name, "N/A")?.replace("Ginomorsia", "Ginormosia") ?? null,
      target: nullIf(s.target_name, "None"),
   });
   sourcesByMaterial.set(s.material_id as number, list);
}

const materials: Material[] = readInsert("materials.sql")
   .sort((a, b) => (a.id as number) - (b.id as number))
   .map((m) => ({
      id: m.id as number,
      name: String(m.name),
      craftedRecipeId: m.crafted_recipe_id as number | null,
      sources: sourcesByMaterial.get(m.id as number) ?? [],
   }));

const recipeIdsByLifeRank = new Map<number, number[]>();
for (const x of readInsert("recipe_life_ranks.sql")) {
   const list = recipeIdsByLifeRank.get(x.life_rank_id as number) ?? [];
   list.push(x.recipe_id as number);
   recipeIdsByLifeRank.set(x.life_rank_id as number, list);
}

const marcoByRank = new Map<number, Presets["marco"][number]["recipes"]>();
for (const x of readInsert("recipe_marco.sql")) {
   const rank = marcoRanks.get(x.marco_rank_id as number)!.rank_number as number;
   const list = marcoByRank.get(rank) ?? [];
   list.push({ recipeId: x.recipe_id as number, quantity: x.quantity as number });
   marcoByRank.set(rank, list);
}

const presets: Presets = {
   quests: lifeRanks
      .sort((a, b) => (a.id as number) - (b.id as number))
      .filter((l) => recipeIdsByLifeRank.has(l.id as number))
      .map((l) => ({
         life: String(professions.get(l.profession_id as number)!.name),
         questRank: String(questRanks.get(l.quest_rank_id as number)!.name),
         recipeIds: recipeIdsByLifeRank.get(l.id as number)!,
      })),
   marco: [...marcoByRank.entries()]
      .sort(([a], [b]) => a - b)
      .map(([rank, list]) => ({ rank, recipes: list })),
};

// Writes arrays with one element per line so git diffs show exactly which record changed.
function writeLines(file: string, value: unknown) {
   const body = Array.isArray(value)
      ? `[\n${value.map((v) => `  ${JSON.stringify(v)}`).join(",\n")}\n]\n`
      : `{\n${Object.entries(value as Record<string, unknown[]>)
           .map(([k, list]) => `  "${k}": [\n${list.map((v) => `    ${JSON.stringify(v)}`).join(",\n")}\n  ]`)
           .join(",\n")}\n}\n`;
   writeFileSync(join(outDir, file), body);
}

writeLines("recipes.json", recipes);
writeLines("materials.json", materials);
writeLines("presets.json", presets);
writeFileSync(join(outDir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);

console.log(
   `Wrote ${recipes.length} recipes, ${materials.length} materials, ` +
      `${presets.quests.length} quest presets, ${presets.marco.length} Marco presets.`,
);
