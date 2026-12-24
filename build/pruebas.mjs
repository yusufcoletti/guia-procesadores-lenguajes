// Comprueba los datos de la guia: soluciones de los problemas, huecos y resultados conocidos. node build/pruebas.mjs
import { readFileSync } from "node:fs"; import { fileURLToPath } from "node:url"; import vm from "node:vm";
const c = vm.createContext({ structuredClone, console }); c.window = c;
for (const f of ["herramientas", "teoria", "preguntas", "problemas", "codigo", "retos", "yacc", "tablas", "motor"]) vm.runInContext(readFileSync(fileURLToPath(new URL(`../${f}.js`, import.meta.url)), "utf8"), c, { filename: f });
const { PL } = c, H = PL.H; let mal = 0, n = 0; const ok = (b, t) => { n++; if (!b) { mal++; console.log("MAL", t); } };
const limpia = s => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"])\/\/[^\n]*/g, "$1");
for (const x of PL.TAC) { const e = H.corregir(x.sol + (x.extra || ""), x); ok(e === null, x.id + ": " + e); if (x.ter) { const t = H.corregir(x.ter, x, H.tercetos, H.correrTercetos); ok(t === null, x.id + " tercetos: " + t); } ok(H.corregir("t1 := 1", x) !== null, x.id + " acepta basura"); }
for (const x of PL.CODP) { const e = H.corregir(x.sol, x, H.codigoP, H.correrP); ok(e === null, x.id + ": " + e); }
for (const x of PL.LEX) { const r = H.lex(x.sol); x.si.forEach(s => ok(r.test(s), x.id + " no acepta " + s)); x.no.forEach(s => ok(!r.test(s), x.id + " acepta " + s)); }
for (const x of PL.MEMO) { const s = PL.CODIGO[x.cod]; ok(s, x.id + " sin codigo"); let p = 0; x.h.forEach(h => { const i = s.indexOf(h, p); ok(i >= 0, x.id + " hueco no encontrado en orden: " + h); if (i >= 0) p = i + h.length; }); x.ok.forEach(([re, t]) => ok(re.test(limpia(s)) || re.test(s), x.id + " no acepta el original: " + t)); }
for (const [t, g, e] of PL.GLL) { const G = H.gramatica(g), rec = H.recursivaIzq(G).length; const G2 = H.gramatica(H.factorizar(H.gramatica(H.quitarRecursividad(G)))), L = H.ll1(G2), tr = H.trazaLL(G2, L, e).at(-1); console.log("LL", t.padEnd(30), rec ? "recursiva" : "         ", H.ll1(G).es ? "LL(1)" : "no LL(1)", "| transformada", L.es ? "LL(1)" : "no: " + L.conf.map(x => x[0] + "," + x[1]).join(" "), "|", tr.ac); }
for (const [t, g, e] of PL.GLR) { const G = H.gramatica(g); console.log("LR", t.padEnd(30), ["SLR", "LALR", "LR1"].map(k => { const l = H.lr(G, k); return k + (l.es ? " si" : " NO") + "/" + l.E.length; }).join("  "), "|", H.trazaLR(H.lr(G, "LR1"), e).at(-1).ac); }
const est = x => H.lr(H.gramatica(PL.GLR.find(g => g[0].includes(x))[1]), "SLR");
ok(est("Expresiones").E.length === 12, "expresiones: 12 estados SLR"); ok(!H.lr(H.gramatica(PL.GLR[2][1]), "LALR").es && H.lr(H.gramatica(PL.GLR[2][1]), "LR1").es, "13a");
const B = H.bloques(PL.BLQ[3].c), A = H.alcance(B); ok(A.r.map(x => [...x.sal].sort().join("")).join("|") === "d1d2d3|d3d4d5d6|d4d5d6|d3d5d6d7|d3d5d6d7", "alcance clasico: " + A.r.map(x => [...x.sal].sort().join("")).join("|"));
ok(H.bloques(PL.BLQ[1].c).B.length === 5, "11.2 tiene 5 bloques"); ok([...H.bloques(PL.BLQ[4].c).lid.keys()].sort((a, b) => a - b).map(x => x + 1).join() === "1,5,9,13,14,23", "lideres quicksort");
for (const x of PL.PILA) x.marcos.forEach(([m, ec, ea], i) => ok(i === 0 ? ec === -1 : ec === i - 1 && ea < i, x.id + " marco " + m));
const ids = [...PL.RETOS, ...PL.YACC, ...PL.MEMO, ...PL.PREG, ...PL.TAC, ...PL.CODP, ...PL.LEX, ...PL.LEXSAL, ...PL.TOKENS, ...PL.BLQ, ...PL.PILA].map(x => x.id); ok(new Set(ids).size === ids.length, "ids repetidos");
console.log(n - mal, "de", n, "comprobaciones |", PL.RETOS.length, "retos,", PL.MEMO.length, "de memoria,", PL.YACC.length, "YACC,", PL.PREG.length, "preguntas (", PL.PREG.filter(p => p.c).length, "han caido ),", PL.TEORIA.flatMap(t => t.sec).length, "apartados,", ids.length, "ejercicios"); process.exit(mal ? 1 : 0);
