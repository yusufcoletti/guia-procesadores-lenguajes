import { readFileSync, writeFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import vm from "node:vm";
const c = vm.createContext({}); c.window = c; vm.runInContext(readFileSync(fileURLToPath(new URL("../yacc.js", import.meta.url)), "utf8"), c);
const limpia = s => s.replace(/\/\*[\s\S]*?\*\//g, " ");
for (const x of c.PL.YACC) x.ok.forEach(([re, t]) => { if (!re.test(limpia(x.sol))) console.log("NO ACEPTA LA SOLUCION", x.id, t); });
writeFileSync(process.argv[2], JSON.stringify(c.PL.YACC)); console.log(c.PL.YACC.length, "ejercicios");
