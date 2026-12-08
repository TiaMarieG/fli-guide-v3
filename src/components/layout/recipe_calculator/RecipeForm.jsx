import { Box, Paper } from "@mui/material";
import RecipeRow from "./RecipeRow";
import { emptyRow } from "../../../lib/rows";

const RecipeForm = ({ rows, setRows }) => {
   const addRow = (afterIndex) => {
      setRows((prev) => [
         ...prev.slice(0, afterIndex + 1),
         emptyRow(),
         ...prev.slice(afterIndex + 1),
      ]);
   };

   const removeRow = (indexToRemove) => {
      setRows((prev) => {
         const updated = prev.filter((_, i) => i !== indexToRemove);
         return updated.length ? updated : [emptyRow()];
      });
   };

   const updateRow = (index, updatedValues) => {
      setRows((prev) =>
         prev.map((row, i) => (i === index ? { ...row, ...updatedValues } : row))
      );
   };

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
