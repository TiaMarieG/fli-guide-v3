import { useState, useEffect, useCallback, useMemo } from "react";
import { Container, Grid, Box, Button } from "@mui/material";
import { gameData } from "../lib/calculator";
import { emptyRow, toRow, withPlaceholder } from "../lib/rows";

// Data and component imports
import BaseLayout from "../components/layout/templates/BaseLayout";
import WingWrapper from "../components/ui/WingWrapper";
import Presets from "../components/layout/recipe_calculator/Presets";
import RecipeForm from "../components/layout/recipe_calculator/RecipeForm";
import Results from "../components/layout/recipe_calculator/Results";
import MaterialSources from "../components/layout/recipe_calculator/MaterialSources";
import headerImage from "../assets/images/banners/world_crafting_icons.jpg";

const RecipeCalculator = () => {
   const [rows, setRows] = useState(() => [emptyRow()]);
   const [selectedMaterial, setSelectedMaterial] = useState(null);

   const results = useMemo(
      () =>
         gameData.calculateBreakdown(
            rows.map((row) => ({ recipeId: row.id, quantity: row.quantity || 1 }))
         ),
      [rows]
   );

   // State for presets
   const [selectedRanks, setSelectedRanks] = useState([]);
   const [selectedLife, setSelectedLife] = useState([]);
   const [selectedMarco, setSelectedMarco] = useState([]);
   const [tabIndex, setTabIndex] = useState(0);

   const onRankChange = useCallback((newRanks) => {
      setSelectedRanks(newRanks);
   }, []);

   const handleResetAll = () => {
      setRows([emptyRow()]);
      setSelectedLife([]);
      setSelectedRanks([]);
      setSelectedMarco([]);
      setTabIndex(0);
   };

   // Adds every recipe that uses the chosen material, keeping the rows already in the calculator.
   const handleMaterialSelect = (material) => {
      const newRows = gameData
         .recipesUsingMaterial(material.id)
         .map((recipe) => toRow(recipe, 1));

      setRows((prevRows) => {
         const filled = prevRows.filter((r) => r.id);
         const existingIds = new Set(filled.map((r) => r.id));
         return withPlaceholder([
            ...filled,
            ...newRows.filter((r) => !existingIds.has(r.id)),
         ]);
      });
   };

   // Selecting a preset replaces the calculator's rows with that preset's recipes.
   useEffect(() => {
      if (tabIndex === 0) {
         setRows(
            withPlaceholder(
               gameData
                  .questPresetRecipes(selectedLife, selectedRanks)
                  .map((recipe) => toRow(recipe, 1))
            )
         );
      } else if (tabIndex === 1) {
         setRows(
            withPlaceholder(
               gameData
                  .marcoPresetRecipes(selectedMarco)
                  .map(({ recipe, quantity }) => toRow(recipe, quantity))
            )
         );
      }
   }, [selectedLife, selectedRanks, selectedMarco, tabIndex]);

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
                           onMaterialSelect={handleMaterialSelect}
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
                        <RecipeForm rows={rows} setRows={setRows} />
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
