// Creates a calculator row for a recipe at the given quantity.
export const toRow = (recipe, quantity) => ({
   key: crypto.randomUUID(),
   id: recipe.id,
   name: recipe.name,
   rank: recipe.rank,
   quantity,
});

// Creates the blank row shown when the calculator has no recipes.
export const emptyRow = () => ({
   key: crypto.randomUUID(),
   id: "",
   name: "",
   rank: null,
   quantity: 1,
});

// Keeps one blank row on screen when a list of rows is empty.
export const withPlaceholder = (rows) => (rows.length > 0 ? rows : [emptyRow()]);
