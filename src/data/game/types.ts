export interface RecipeMaterial {
   materialId: number;
   quantity: number;
}

export interface Recipe {
   id: number;
   name: string;
   life: string;
   category: string;
   rank: string | null;
   materials: RecipeMaterial[];
}

export interface MaterialSource {
   type: string;
   life: string | null;
   location: string | null;
   target: string | null;
}

export interface Material {
   id: number;
   name: string;
   craftedRecipeId: number | null;
   sources: MaterialSource[];
}

export interface QuestPreset {
   life: string;
   questRank: string;
   recipeIds: number[];
}

export interface MarcoPreset {
   rank: number;
   recipes: { recipeId: number; quantity: number }[];
}

export interface Presets {
   quests: QuestPreset[];
   marco: MarcoPreset[];
}

export interface Category {
   life: string;
   category: string;
   hasRanks: boolean;
}

export interface Meta {
   lives: string[];
   questRanks: string[];
   recipeRanks: string[];
   categories: Category[];
}
