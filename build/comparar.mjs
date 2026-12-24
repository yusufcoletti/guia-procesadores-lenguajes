// Compara motor.js con el traductor real: node build/comparar.mjs <carpeta con casos> donde cada caso tiene x.txt, x.err, x.c y x.fun
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
const aqui = f => fileURLToPath(new URL("../" + f, import.meta.url));
const ctx = vm.createContext({}); ctx.window = ctx;
for (const f of ["tablas.js", "motor.js"]) vm.runInContext(readFileSync(aqui(f), "utf8"), ctx);
const d = process.argv[2], casos = readdirSync(d).filter(f => f.endsWith(".txt")).map(f => f.slice(0, -4));
let mal = 0, conErr = 0;
for (const c of casos) {
  const src = readFileSync(`${d}/${c}.txt`, "utf8"), r = ctx.PL.traducir(src, c, c + ".txt");
  const lee = e => existsSync(`${d}/${c}.${e}`) ? readFileSync(`${d}/${c}.${e}`, "utf8") : null;
  const err = r.lineas.map(l => l + "\n").join(""), f = [];
  if (err) conErr++;
  if (err !== lee("err")) f.push("ERRORES\n--- real\n" + lee("err") + "--- motor\n" + err);
  if (lee("c") !== null && r.ok) { if (r.c !== lee("c")) f.push("CODIGO"); if (r.fun !== lee("fun")) f.push("FUNCIONES"); }
  if ((lee("c") !== null) !== r.ok) f.push("ok distinto");
  if (f.length && mal++ < 6) console.log("DISTINTO", c, f.join("\n").slice(0, 1200));
}
console.log(casos.length - mal, "de", casos.length, "programas iguales (", conErr, "con errores )");
