// Regenerates src/lib/knowledge-data.ts from the SFY knowledge base markdown files.
// Run from the repo root:  node app/sfy-coach/scripts/build-knowledge.js
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");

// Knowledge base source docs live at the project root (two levels up from app/sfy-coach).
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SRC = {
  training: path.join(ROOT, "SFY_Training_Knowledge_Base.md"),
  nutrition: path.join(ROOT, "SFY_Nutrition_Knowledge_Base.md"),
};
const OUT = path.resolve(__dirname, "..", "src", "lib", "knowledge-data.ts");

const training = fs.readFileSync(SRC.training, "utf8");
const nutrition = fs.readFileSync(SRC.nutrition, "utf8");

const out = `// AUTO-GENERATED from SFY_Training_Knowledge_Base.md and SFY_Nutrition_Knowledge_Base.md
// Do not edit by hand. Regenerate with: node scripts/build-knowledge.js
/* eslint-disable */

export const TRAINING_KB: string = ${JSON.stringify(training)};

export const NUTRITION_KB: string = ${JSON.stringify(nutrition)};
`;

fs.writeFileSync(OUT, out);
console.log(`Wrote ${OUT} (${out.length} bytes)`);
