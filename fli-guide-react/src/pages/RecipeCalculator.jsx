import { useState, useEffect, useCallback } from "react";
import { Container, Grid, Box, Button } from "@mui/material";
import { gameData } from "../lib/calculator";

// Data and component imports
import BaseLayout from "../components/layout/templates/BaseLayout";
import WingWrapper from "../components/ui/WingWrapper";
import Presets from "../components/layout/recipe_calculator/Presets";
import RecipeForm from "../components/layout/recipe_calculator/RecipeForm";
import Results from "../components/layout/recipe_calculator/Results";
import MaterialSources from "../components/layout/recipe_calculator/MaterialSources";
import headerImage from "../assets/images/banners/world_crafting_icons.jpg";

const toRow = (recipe, quantity) => ({
   key: crypto.randomUUID(),
   id: recipe.id,
   name: recipe.name,
   rank: recipe.rank,
   quantity,
});

const RecipeCalculator = () => {
   const [results, setResults] = useState({
      craftedMaterials: new Map(),
      baseMaterials: new Map(),
   });

   const [recipeRows, setRecipeRows] = useState([]);
   const [selectedMaterial, setSelectedMaterial] = useState(null);

   // State for presets
   const [selectedRanks, setSelectedRanks] = useState([]);
   const [selectedLife, setSelectedLife] = useState([]);
   const [selectedMarco, setSelectedMarco] = useState([]);
   const [tabIndex, setTabIndex] = useState(0);

   const onRankChange = useCallback((newRanks) => {
      setSelectedRanks(newRanks);
   }, []);

   // State for the material search autocomplete
   const [selectedSearchMaterial, setSelectedSearchMaterial] = useState(null);

   const handleResetAll = () => {
      setRecipeRows([]);
      setSelectedLife([]);
      setSelectedRanks([]);
      setSelectedMarco([]);
      setSelectedSearchMaterial(null);
      setTabIndex(0);
   };

   // EFFECT 1: Handles the preset tabs (Quests, Marco's)
   useEffect(() => {
      if (tabIndex === 0) {
         setRecipeRows(
            gameData
               .questPresetRecipes(selectedLife, selectedRanks)
               .map((recipe) => toRow(recipe, 1))
         );
      } else if (tabIndex === 1) {
         setRecipeRows(
            gameData
               .marcoPresetRecipes(selectedMarco)
               .map(({ recipe, quantity }) => toRow(recipe, quantity))
         );
      }
   }, [selectedLife, selectedRanks, selectedMarco, tabIndex]);

   // EFFECT 2: Handles the material search
   // This will ADD to the current list of recipes.
   useEffect(() => {
      if (!selectedSearchMaterial) return;

      const newRows = gameData
         .recipesUsingMaterial(selectedSearchMaterial.id)
         .map((recipe) => toRow(recipe, 1));

      setRecipeRows((prevRows) => {
         const existingIds = new Set(prevRows.map((r) => r.id));
         return [...prevRows, ...newRows.filter((r) => !existingIds.has(r.id))];
      });
      setSelectedSearchMaterial(null);
   }, [selectedSearchMaterial]);

   return (
      <BaseLayout headerImage={headerImage}>
         <Container sx={{ py: 2.5 }}>
            <WingWrapper>Recipe Calculator</WingWrapper>
            <Grid container spacing={2}>
               <Grid size={{ xs: 12, md: 6 }}>
                  <Grid container spacing={2} direction="column">
                     <Grid>
                        <Presets
                           selectedRanks={selectedRanks}
                           onRankChange={onRankChange}
                           selectedQuestLives={selectedLife}
                           onQuestLivesChange={setSelectedLife}
                           selectedMarcoRanks={selectedMarco}
                           onMarcoRanksChange={setSelectedMarco}
                           tabIndex={tabIndex}
                           onTabChange={setTabIndex}
                           selectedMaterial={selectedSearchMaterial}
                           onMaterialSelect={setSelectedSearchMaterial}
                        />
                     </Grid>
                     <Grid size={{ xs: 12, md: 6 }}>
                        <Box display="flex" justifyContent="flex-start">
                           <Button
                              variant="outlined"
                              onClick={handleResetAll}
                              sx={{
                                 backgroundColor: "#2196f3",
                                 color: "#fff",
                                 "&:hover": {
                                    backgroundColor: "#1976d2",
                                 },
                              }}
                           >
                              Reset All
                           </Button>
                        </Box>
                     </Grid>
                     <Grid>
                        <RecipeForm
                           setResults={setResults}
                           presetRows={recipeRows}
                           setSelectedMaterial={setSelectedMaterial}
                        />
                     </Grid>
                  </Grid>
               </Grid>
               <Grid size={{ xs: 12, md: 6 }}>
                  <Results
                     results={results}
                     onSelectMaterial={setSelectedMaterial}
                  />
               </Grid>
            </Grid>
            {selectedMaterial && (
               <MaterialSources
                  material={selectedMaterial}
                  onClose={() => setSelectedMaterial(null)}
               />
            )}
         </Container>
      </BaseLayout>
   );
};

export default RecipeCalculator;
