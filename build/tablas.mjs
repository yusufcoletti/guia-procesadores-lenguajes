// Genera tablas.js (tablas LALR de Bison) y codigo.js (trozos de las practicas para "escribir de memoria").
// Uso: node build/tablas.mjs <traductor.tab.c> <traductor.output> <carpeta Practicas>
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const [tabc, output, prac] = process.argv.slice(2);
const lee = p => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const c = lee(tabc);
const tabla = n => c.match(new RegExp("static const yytype_\\w+ " + n + "\\[\\] =\\s*\\{([^}]*)\\}"))[1].match(/-?\d+/g).map(Number);
const def = n => +c.match(new RegExp("#define " + n + "\\s+\\(?(-?\\d+)"))[1];
const nombres = [...c.match(/yytname\[\] =\s*\{([\s\S]*?)YY_NULLPTR/)[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m => m[1].replace(/\\"/g, ""));
const reglas = [];
let izq = "";
for (const l of lee(output).split(/^Terminals, with/m)[0].split("\n")) {
  const m = l.match(/^\s+(\d+) (?:(\S+):|\s+\|) (.*)$/);
  if (m) { if (m[2]) izq = m[2]; reglas[+m[1]] = izq + " → " + m[3].trim(); }
}
const T = { final: def("YYFINAL"), last: def("YYLAST"), ntokens: def("YYNTOKENS"), ninf: def("YYPACT_NINF"), nombres, reglas };
for (const n of ["yypact", "yydefact", "yypgoto", "yydefgoto", "yytable", "yycheck", "yyr1", "yyr2"]) T[n] = tabla(n);
const aqui = f => fileURLToPath(new URL("../" + f, import.meta.url));
writeFileSync(aqui("tablas.js"), "// Generado por build/tablas.mjs a partir de P5/traductor.y: no editar\nwindow.PL = window.PL || {};\nwindow.PL.TABLAS = " + JSON.stringify(T) + ";\n");

/* ---- trozos de codigo reales ---- */
const f = { lex: lee(prac + "/P5/lexico.l"), y: lee(prac + "/P5/traductor.y"), y3: lee(prac + "/P3/sintactico.y"), y4: lee(prac + "/P4/semantico.y"), ts: lee(prac + "/P5/TS.c"), sem: lee(prac + "/P5/SemanticoGest.c"), gen: lee(prac + "/P5/GenCodigo.c"), dat: lee(prac + "/P5/dec_dat.c") };
const func = (src, ...ns) => ns.map(n => { const m = src.match(new RegExp("^(?:static )?[\\w ]+[ *]" + n + "\\([^;{]*\\)\\s*\\{[\\s\\S]*?^\\}", "m")); if (!m) throw new Error("No encuentro " + n); return m[0]; }).join("\n\n");
const regla = (src, n) => { const m = src.match(new RegExp("^" + n + "\\s*:[\\s\\S]*?^\\s+;$", "m")); if (!m) throw new Error("No encuentro la regla " + n); return m[0]; };
const entre = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("No encuentro " + a); return src.slice(i, j).trimEnd(); };
const C = {
  comentarios: entre(f.lex, '"/*"', '"Program:"'),
  constantes: entre(f.lex, '"true"', "\\\"([^\\\"\\\\\\n]|\\\\.)*  "),
  precedencia: entre(f.y3, "%left  OP_OR", "%start"),
  bloque: regla(f.y4, "bloque"),
  declaraciones: regla(f.y3, "cuerpo_declar_variables") + "\n\n" + regla(f.y3, "lista_identificadores"),
  ternario: entre(f.y, "                        | expresion OP_POSICION expresion INCREMENTO", "                        | IDENTIFICADOR                     { $$.tipo"),
  while_y: regla(f.y, "sentencia_while"),
  llamada_y: regla(f.y, "llamada_funcion"),
  ts_marca: func(f.ts, "TS_InsertaMARCA"),
  ts_vaciar: func(f.ts, "TS_VaciarENTRADAS"),
  ts_buscar: func(f.ts, "TS_Buscar"),
  ts_paramf: func(f.ts, "TS_InsertaPARAMF"),
  asignacion: func(f.sem, "comprobar_asignacion"),
  comp_return: func(f.sem, "comprobar_return"),
  argumento: func(f.sem, "argumento_llamada"),
  calcular: func(f.gen, "calcular"),
  gen_if: func(f.gen, "gen_cabecera_if", "gen_else", "gen_fin_if"),
  gen_while: func(f.gen, "gen_inicio_while", "gen_fin_while"),
  corto: func(f.gen, "gen_cortocircuito"),
  lista_borrar: func(f.dat, "lista_borrar"),
  concatenar: func(f.dat, "lista_concatenar"),
};
writeFileSync(aqui("codigo.js"), "// Generado por build/tablas.mjs a partir de las practicas: no editar\nwindow.PL = window.PL || {};\nwindow.PL.CODIGO = " + JSON.stringify(C, null, 1) + ";\n");
console.log(reglas.length, "reglas,", nombres.length, "simbolos,", Object.keys(C).length, "trozos");
