import { useState, useEffect } from "react";
import { Box, Paper } from "@mui/material";
import RecipeRow from "./RecipeRow";
import { gameData } from "../../../lib/calculator";

const generateEmptyRow = () => ({
   key: crypto.randomUUID(),
   id: "",
   name: "",
   quantity: 1,
});

const RecipeForm = ({ setResults, presetRows }) => {
   const [rows, setRows] = useState([generateEmptyRow()]);

   useEffect(() => {
      if (presetRows && presetRows.length > 0) {
         setRows(presetRows);
      } else {
         setRows([generateEmptyRow()]);
      }
   }, [presetRows]);

   const addRow = (afterIndex) => {
      const newRow = generateEmptyRow();
      const updated = [...rows];
      updated.splice(afterIndex + 1, 0, newRow);
      setRows(updated);
   };

   const removeRow = (indexToRemove) => {
      const updated = rows.filter((_, i) => i !== indexToRemove);
      setRows(updated.length ? updated : [generateEmptyRow()]);
   };

   const updateRow = (index, updatedValues) => {
      const updated = [...rows];
      updated[index] = { ...updated[index], ...updatedValues };
      setRows(updated);
   };

   useEffect(() => {
      setResults(
         gameData.calculateBreakdown(
            rows.map((row) => ({ recipeId: row.id, quantity: row.quantity || 1 }))
         )
      );
   }, [rows, setResults]);

   return (
      <Box>
         {rows.map((row, idx) => (
            <Paper
               key={row.key}
               elevation={3}
               sx={{
                  p: 1.5,
                  mb: 2.5,
                  borderRadius: 2,
                  backgroundColor: "#fff1b5",
               }}
            >
               <RecipeRow
                  index={idx}
                  row={row}
                  updateRow={updateRow}
                  onAddRow={() => addRow(idx)}
                  onRemoveRow={() => removeRow(idx)}
                  showRemove={rows.length > 1}
               />
            </Paper>
         ))}
      </Box>
   );
};

export default RecipeForm;
