// Pasa retos.js a JSON y comprueba que las pistas automaticas ("ok") aceptan la solucion y rechazan el original
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const aqui = f => fileURLToPath(new URL("../" + f, import.meta.url));
const ctx = vm.createContext({}); ctx.window = ctx;
vm.runInContext(readFileSync(aqui("retos.js"), "utf8"), ctx);
const limpia = s => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"])\/\/[^\n]*/g, "$1");
let mal = 0;
for (const r of ctx.PL.RETOS) {
  r.ok.forEach(([i, re, txt]) => {
    if (!r.cambios[i]) { console.log("SIN CAMBIO", r.id, i); mal++; }
    else if (!re.test(limpia(r.cambios[i].n))) { console.log("NO ACEPTA LA SOLUCION", r.id, txt); mal++; }
  });
  if (r.ok.every(([i, re]) => re.test(limpia(r.cambios[i].a)))) { console.log("ACEPTA EL ORIGINAL", r.id); mal++; }
}
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(ctx.PL.RETOS));
console.log(ctx.PL.RETOS.length, "retos exportados,", mal, "problemas");
