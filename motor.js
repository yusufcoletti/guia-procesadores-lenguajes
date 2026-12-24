// Traductor de la practica 5 para el navegador: el mismo analizador LALR con LAC que genera Bison (usa sus tablas,
// en tablas.js) y las mismas acciones de TS.c, SemanticoGest.c y GenCodigo.c. build/comparar.mjs comprueba que da
// los mismos errores y el mismo codigo que el traductor real.
window.PL = window.PL || {};
window.PL.traducir = function (fuente, nombre = "programa", ruta = "pruebas/programa.txt") {
  const T = window.PL.TABLAS, ENT = 0, REA = 1, BOO = 2, CAR = 3, LE = 4, VACIA = 8, DESC = 9, NOAS = 10;
  const R = { tokens: [], traza: [], errores: [], ts: [], pasos: 0 };
  const COD = Object.fromEntries(T.nombres.slice(0, T.ntokens).map((n, i) => [n, i]));
  const err = (fase, linea, m) => R.errores.push({ fase, linea, m });
  const sem = (linea, m) => err("semantico", linea, m);

  /* ---------------- lexico ---------------- */
  const FIJAS = [["Program:", "PROGRAM"], ["BeginVar", "BEGINVAR"], ["EndVar", "ENDVAR"], ["int", "TIPO_BASICO", 0], ["float", "TIPO_BASICO", 1], ["boolean", "TIPO_BASICO", 2], ["char", "TIPO_BASICO", 3], ["list", "LIST"], ["if", "IF"], ["else", "ELSE"], ["while", "WHILE"], ["repeat", "REPEAT"], ["until", "UNTIL"], ["in", "IN"], ["out", "OUT"], ["return", "RETURN"], ["true", "CONST", 2], ["false", "CONST", 2]];
  const OPS = [["||", "OP_OR"], ["&&", "OP_AND"], ["^", "OP_XOR"], ["==", "OP_IGUALDAD", 0], ["!=", "OP_IGUALDAD", 1], ["<", "OP_RELACION", 0], [">", "OP_RELACION", 1], ["<=", "OP_RELACION", 2], [">=", "OP_RELACION", 3], ["-", "OP_UN_BIN", 0], ["+", "OP_UN_BIN", 1], ["*", "OP_MULT", 0], ["/", "OP_MULT", 1], ["%", "OP_MULT", 2], ["**", "OP_MULT", 3], ["#", "OP_UN", 0], ["?", "OP_UN", 1], ["!", "OP_UN", 2], ["@", "OP_POSICION"], ["++", "INCREMENTO"], ["--", "DECREMENTO"], ["<<", "OP_DESPLAZAMIENTO", 0], [">>", "OP_DESPLAZAMIENTO", 1], ["$", "OP_INICIO_LISTA"], ["=", "ASIG"], ["{", "LLAVE_IZQ"], ["}", "LLAVE_DER"], ["(", "PAR_IZQ"], [")", "PAR_DER"], ["[", "CORCHETE_IZQ"], ["]", "CORCHETE_DER"], [",", "COMA"], [";", "PUNTO_COMA"]];
  const PAT = [[/[ \t\r\n]+/y, "-"], [/\/\/[^\n]*/y, "-"], [/\/\*/y, "/*"], ...FIJAS.map(([s, t, a]) => [s, t, a]),
    [/[0-9]+\.[0-9]+/y, "CONST", 1], [/[0-9]+/y, "CONST", 0], [/'([^'\\\n]|\\[^\n])'/y, "CONST", 3], [/[a-zA-Z][a-zA-Z0-9]*/y, "IDENTIFICADOR"],
    [/"([^"\\\n]|\\[^\n])*"/y, "CADENA"], [/"([^"\\\n]|\\[^\n])*/y, "!cadena"], ...OPS];
  let p = 0, linea = 1, yylval = {}, yylloc = { a: 1, b: 1 };
  function yylex() {
    for (;;) {
      if (p >= fuente.length) return 0;
      let mejor = "", quien = null;
      for (const q of PAT) {
        let m = "";
        if (typeof q[0] === "string") { if (fuente.startsWith(q[0], p)) m = q[0]; }
        else { q[0].lastIndex = p; const r = q[0].exec(fuente); if (r) m = r[0]; }
        if (m.length > mejor.length) { mejor = m; quien = q; }
      }
      if (!quien) {
        const ch = String.fromCodePoint(fuente.codePointAt(p));
        if (ch === "\n") { p++; linea++; continue; }
        p += ch.length; yylloc = { a: linea, b: linea };
        err("lexico", linea, "caracter no reconocido '" + ch + "'"); continue;
      }
      p += mejor.length; linea += mejor.split("\n").length - 1; yylloc = { a: linea, b: linea };
      if (quien[1] === "-") continue;
      if (quien[1] === "/*") {
        const ini = linea, f = fuente.indexOf("*/", p);
        if (f < 0) { linea += fuente.slice(p).split("\n").length - 1; p = fuente.length; yylloc = { a: linea, b: linea }; err("lexico", ini, "comentario sin cerrar"); return 0; }
        linea += fuente.slice(p, f).split("\n").length - 1; p = f + 2; yylloc = { a: linea, b: linea }; continue;
      }
      if (quien[1] === "!cadena") { err("lexico", linea, "cadena sin cerrar " + mejor); continue; }
      if (quien[2] !== undefined) yylval.atrib = quien[2];
      if (/^(IDENT|CONST|CADENA)/.test(quien[1])) yylval.lexema = mejor;
      R.tokens.push({ lexema: mejor, token: quien[1], atrib: quien[2], linea });
      return COD[quien[1]];
    }
  }

  /* ---------------- tabla de simbolos ---------------- */
  const TS = [null], funcs = []; let subProg = 0, tipoTmp = NOAS;
  const NT = ["int", "float", "boolean", "char", "list int", "list float", "list boolean", "list char", "[]", "desconocido", "sin tipo"];
  const basico = t => t >= 0 && t <= 3, lista = t => t >= LE && t <= VACIA, num = t => t === ENT || t === REA;
  const tope = () => TS.length - 1, fact = () => funcs.length ? funcs[funcs.length - 1] : 0;
  const buscar = n => { for (let i = tope(); i > 0; i--) if ((TS[i].e === "VARIABLE" || TS[i].e === "FUNCION") && TS[i].nombre === n) return i; return 0; };
  function noDeclarado(n, l) {
    for (let i = tope(); i > 0 && TS[i].e !== "MARCA"; i--) if (TS[i].e !== "PARAMETRO" && TS[i].nombre === n) {
      sem(l, TS[i].esPar ? `'${n}' es un argumento de la funcion '${TS[fact()].nombre}' y no se puede declarar en su cuerpo` : `'${n}' ya esta declarado en este bloque (linea ${TS[i].linea})`);
      return false;
    }
    return true;
  }
  function marca(l) {
    TS.push({ e: "MARCA", linea: l });
    if (subProg) { const f = fact(); for (let i = 1; i <= TS[f].npar; i++) TS.push({ e: "VARIABLE", nombre: TS[f + i].nombre, tipo: TS[f + i].tipo, linea: TS[f + i].linea, esPar: 1 }); subProg = 0; }
  }
  function vaciar(l) {
    let m = tope(); while (m > 0 && TS[m].e !== "MARCA") m--;
    R.ts.push({ desde: m > 0 ? TS[m].linea : 0, hasta: l, filas: TS.slice(1).map((e, i) => ({ i: i + 1, e: e.e, nombre: e.nombre, tipo: e.e === "MARCA" ? "" : NT[e.tipo], npar: e.npar, esPar: e.esPar, linea: e.linea, propio: i + 1 >= m })) });
    TS.length = Math.max(1, m);
  }
  const ident = (n, l) => { if (noDeclarado(n, l)) TS.push({ e: "VARIABLE", nombre: n, tipo: tipoTmp, linea: l }); };
  const subprog = (n, t, l) => { noDeclarado(n, l); TS.push({ e: "FUNCION", nombre: n, tipo: t, npar: 0, linea: l }); funcs.push(tope()); };
  function paramf(n, t, l) {
    const f = fact(); if (!f) return;
    for (let i = f + 1; i <= tope(); i++) if (TS[i].nombre === n) { sem(l, `el parametro '${n}' esta repetido en la cabecera de la funcion '${TS[f].nombre}'`); break; }
    TS.push({ e: "PARAMETRO", nombre: n, tipo: t, linea: l }); TS[f].npar++;
  }

  /* ---------------- comprobaciones semanticas ---------------- */
  const compat = (esp, t) => t === esp || (t === VACIA && lista(esp));
  const conValor = (l, v) => l === VACIA ? LE + v : l - LE === v ? l : DESC;
  function variable(n, l) {
    let i = buscar(n);
    if (!i) sem(l, `identificador '${n}' no declarado en este ambito`);
    else if (TS[i].e === "FUNCION") { sem(l, `'${n}' es una funcion y no se puede usar como variable`); i = 0; }
    return i;
  }
  const cAsig = (n, t, l) => { const i = variable(n, l); if (i && t !== DESC && !compat(TS[i].tipo, t)) sem(l, `no se puede asignar una expresion de tipo ${NT[t]} a '${n}', que es de tipo ${NT[TS[i].tipo]}`); };
  const cCond = (s, t, l) => { if (t !== DESC && t !== BOO) sem(l, `la condicion del ${s} es de tipo ${NT[t]} y debe ser boolean`); };
  const cEnt = (n, l) => { const i = variable(n, l); if (i && !basico(TS[i].tipo)) sem(l, `'in' solo lee variables de tipo basico y '${n}' es de tipo ${NT[TS[i].tipo]}`); };
  const cRet = (t, l) => { const f = fact(); if (!f) sem(l, "'return' fuera del cuerpo de una funcion"); else if (t !== DESC && !compat(TS[f].tipo, t)) sem(l, `la funcion '${TS[f].nombre}' devuelve ${NT[TS[f].tipo]} y el return es de tipo ${NT[t]}`); };
  const cLista = (n, s, l) => { const i = variable(n, l); if (i && !lista(TS[i].tipo)) sem(l, `la sentencia '${s}' solo se aplica a listas y '${n}' es de tipo ${NT[TS[i].tipo]}`); };
  const cInc = (n, o, l) => { const i = variable(n, l); if (i && !num(TS[i].tipo)) sem(l, `'${o}' solo se aplica a variables int o float y '${n}' es de tipo ${NT[TS[i].tipo]}`); };
  const tIdent = (n, l) => { const i = variable(n, l); return i ? TS[i].tipo : DESC; };
  function tUn(o, t, l) {
    let r = DESC; if (t === DESC) return DESC;
    if (o === "#") { if (lista(t)) r = ENT; } else if (o === "?") { if (lista(t) && t !== VACIA) r = t - LE; } else if (o === "!") { if (t === BOO) r = BOO; } else if (num(t)) r = t;
    if (r === DESC) sem(l, `el operador '${o}' no se puede aplicar a un operando de tipo ${NT[t]}`);
    return r;
  }
  function tBin(o, a, b, l) {
    let r = DESC; if (a === DESC || b === DESC) return DESC;
    if (["||", "&&", "^"].includes(o)) { if (a === BOO && b === BOO) r = BOO; }
    else if (o === "==" || o === "!=") { if (basico(a) && a === b) r = BOO; }
    else if (["<", ">", "<=", ">="].includes(o)) { if (a === b && (num(a) || a === CAR)) r = BOO; }
    else if (o === "@") { if (lista(a) && a !== VACIA && b === ENT) r = a - LE; }
    else if (o === "**") { if (lista(a) && lista(b)) r = a === VACIA ? b : b === VACIA ? a : a === b ? a : DESC; }
    else if (o === "--") { if (lista(a) && b === ENT) r = a; }
    else if (o === "%") { if (lista(a) && b === ENT) r = a; else if (a === ENT && b === ENT) r = ENT; }
    else if (num(a) && a === b) r = a;
    else if (lista(a) && num(b)) r = conValor(a, b);
    else if ((o === "+" || o === "*") && num(a) && lista(b)) r = conValor(b, a);
    if (r === DESC) sem(l, `el operador '${o}' no se puede aplicar a operandos de tipo ${NT[a]} y ${NT[b]}`);
    return r;
  }
  function tTer(a, x, v, l) {
    let r = DESC; if ([a, x, v].includes(DESC)) return DESC;
    if (lista(a) && x === ENT && basico(v)) r = conValor(a, v);
    if (r === DESC) sem(l, `el operador '@ ++' no se puede aplicar a operandos de tipo ${NT[a]}, ${NT[x]} y ${NT[v]}`);
    return r;
  }
  function tElem(ant, n, l) {
    if (ant === DESC || n === DESC) return DESC;
    if (!basico(n)) { sem(l, `los elementos de una lista deben ser de tipo basico y este es de tipo ${NT[n]}`); return DESC; }
    if (ant !== NOAS && n !== ant) { sem(l, `los elementos de una lista deben ser del mismo tipo: ${NT[ant]} y ${NT[n]}`); return DESC; }
    return n;
  }
  const llamadas = [];
  function iniLlamada(n, l) {
    let f = buscar(n);
    if (!f) sem(l, `funcion '${n}' no declarada en este ambito`); else if (TS[f].e !== "FUNCION") { sem(l, `'${n}' no es una funcion`); f = 0; }
    llamadas.push({ f, n: 0 }); return llamadas.length - 1;
  }
  function argLlamada(t, l) {
    if (!llamadas.length) return; const c = llamadas[llamadas.length - 1], n = ++c.n, f = c.f;
    if (f && n <= TS[f].npar && t !== DESC && !compat(TS[f + n].tipo, t)) sem(l, `el argumento ${n} de la llamada a '${TS[f].nombre}' es de tipo ${NT[t]} y el parametro '${TS[f + n].nombre}' es de tipo ${NT[TS[f + n].tipo]}`);
  }
  function finLlamada(k, l) {
    const c = llamadas[k]; llamadas.length = k; if (!c.f) return DESC;
    if (c.n !== TS[c.f].npar) sem(l, `la funcion '${TS[c.f].nombre}' tiene ${TS[c.f].npar} parametro(s) y se llama con ${c.n} argumento(s)`);
    return TS[c.f].tipo;
  }

  /* ---------------- generacion de codigo ---------------- */
  const prin = { l: [], s: 0 }, fun = { l: [], s: 0 }; let sal = prin, nt = 0, ne = 0;
  const bloques = [], antes = []; let cab = "", cabF = "", npar = 0;
  const RES = new Set("auto break case const continue default do double enum extern for goto inline long register restrict short signed sizeof static struct switch typedef union unsigned void volatile bool alignas alignof constexpr nullptr typeof asm main printf scanf fprintf sprintf snprintf sscanf fscanf vprintf vfprintf vsprintf vsnprintf dprintf fopen fclose freopen fdopen fflush fgets fputs fgetc fputc getc putc getchar putchar gets puts ungetc fread fwrite fseek ftell rewind feof ferror clearerr perror remove rename tmpfile tmpnam setbuf setvbuf getline getdelim fileno popen pclose stdin stdout stderr malloc calloc realloc free exit abort atexit system getenv setenv unsetenv putenv atoi atol atof strtol strtod strtof strtoul abs labs div ldiv rand srand random srandom qsort bsearch mkstemp mktemp realpath NULL EOF FILE".split(" "));
  const nc = id => RES.has(id) || /^(temp|etiqueta)\d+$/.test(id) ? id + "_" : id;
  const tc = t => t === REA ? "float" : t === CAR ? "char" : lista(t) ? "t_lista" : "int";
  const suf = t => ["entero", "real", "booleano", "caracter"][t] || "entero";
  const em = s => sal.l.push(s === "" ? "" : " ".repeat(4 * sal.s) + s);
  const temp = () => "temp" + nt++, etq = () => "etiqueta" + ne++;
  const emEt = e => em(e + ": ;");
  const abrir = e => { if (e.codigo) { em("{"); sal.s++; e.codigo.split("\n").slice(0, -1).forEach(em); } };
  const cerrar = e => { if (e.codigo) { sal.s--; em("}"); } };
  const oper = (r, n) => { r.nombre = n; r.codigo = ""; };
  const calc = (r, cod, v) => { const t = temp(); r.codigo = `${cod}${tc(r.tipo)} ${t};\n${t} = ${v};\n`; r.nombre = t; };
  const iniBloque = f => {
    const t = !bloques.length ? "P" : f ? "F" : "S"; bloques.push(t);
    if (t === "P") { em(""); em("// Variables del programa principal: son globales para que los subprogramas puedan usarlas"); } else { em("{"); sal.s++; }
  };
  const iniSent = () => { if (bloques[bloques.length - 1] === "P") { em(""); em('#include "dec_fun.c"'); em(""); em("int main(void)"); em("{"); sal.s++; } };
  const finBloque = () => { if (!bloques.length) return; if (bloques.pop() === "P") em("return 0;"); if (sal.s > 0) sal.s--; em("}"); };
  const gVar = (n, t) => em(lista(t) ? `t_lista ${nc(n)} = LISTA_INICIAL;    // ${NT[t]}` : t === BOO ? `int ${nc(n)};    // boolean` : `${tc(t)} ${nc(n)};`);
  const iniFun = (n, t) => { antes.push(sal); if (bloques[bloques.length - 1] === "P") sal = fun; cab = `${tc(t)} ${nc(n)}(`; cabF = `${NT[t]} ${n}(`; npar = 0; };
  const gPar = (n, t) => { const s = npar ? ", " : ""; cab += `${s}${tc(t)} ${nc(n)}`; cabF += `${s}${NT[t]} ${n}`; npar++; };
  const cabFun = () => { em(""); if (cab !== cabF) em(`// ${cabF})`); em(`${cab}${npar ? "" : "void"})`); };
  const finFun = () => { em(""); if (antes.length) sal = antes.pop(); };
  const gConst = (r, x, t) => oper(r, t === BOO ? (x === "true" ? "1" : "0") : t === ENT ? x.replace(/^0+(?=.)/, "") : x);
  const gUn = (r, o, e) => calc(r, e.codigo, o === "#" ? `lista_longitud(${e.nombre})` : o === "?" ? `lista_actual_${suf(r.tipo)}(${e.nombre})` : o + e.nombre);
  function gBin(r, o, a, b) {
    if ((o === "&&" || o === "||") && b.codigo) {
      const t = temp(), e = etq();
      r.codigo = `${a.codigo}${tc(r.tipo)} ${t};\n${t} = ${a.nombre};\nif (${o === "&&" ? "!" : ""}${t}) goto ${e};\n${b.codigo}${t} = ${b.nombre};\n${e}: ;\n`; r.nombre = t; return;
    }
    let v;
    if (!lista(a.tipo) && !lista(b.tipo)) v = `${a.nombre} ${o} ${b.nombre}`;
    else if (o === "@") v = `lista_elemento_${suf(r.tipo)}(${a.nombre}, ${b.nombre})`;
    else if (o === "**") v = `lista_concatenar(${a.nombre}, ${b.nombre})`;
    else if (o === "--") v = `lista_borrar(${a.nombre}, ${b.nombre})`;
    else if (o === "%") v = `lista_truncar(${a.nombre}, ${b.nombre})`;
    else { const l = lista(a.tipo) ? a : b, x = lista(a.tipo) ? b : a; v = `lista_${{ "+": "sumar", "-": "restar", "*": "multiplicar" }[o] || "dividir"}_${suf(x.tipo)}(${l.nombre}, ${x.nombre})`; }
    calc(r, a.codigo + b.codigo, v);
  }
  const gElem = (r, ant, e) => { r.codigo = (ant ? ant.codigo : "") + e.codigo; r.nombre = ant ? ant.nombre + ", " + e.nombre : e.nombre; r.atrib = ant ? ant.atrib + 1 : 1; };
  const tVar = n => { const i = buscar(n); return i && TS[i].e === "VARIABLE" ? TS[i].tipo : DESC; };
  const gAsig = (n, e) => { abrir(e); em(lista(tVar(n)) ? `${nc(n)} = lista_asignar(${e.nombre});` : `${nc(n)} = ${e.nombre};`); cerrar(e); };
  const gIn = n => { const v = nc(n), t = tVar(n); em(`scanf("${t === REA ? "%f" : t === CAR ? " %c" : "%d"}", &${v});`); if (t === BOO) em(`${v} = ${v} != 0;`); };
  const gOut = e => { abrir(e); const t = e.tipo, n = e.nombre; em(lista(t) ? `lista_escribir_${suf(t === VACIA ? ENT : t - LE)}(${n});` : t === REA ? `printf("%g", ${n});` : t === CAR ? `printf("%c", ${n});` : t === BOO ? `printf("%s", ${n} ? "true" : "false");` : `printf("%d", ${n});`); cerrar(e); };
  const gCad = x => { if (x !== '""') em(`printf(${x.replace(/%/g, "%%")});`); };
  const falso = (c, e) => { abrir(c); em(`if (!${c.nombre}) goto ${e};`); cerrar(c); };

  /* ---------------- acciones de la gramatica ($n = v(n), @n = lo(n)) ---------------- */
  const IG = ["==", "!="], RE = ["<", ">", "<=", ">="], UB = ["-", "+"], MU = ["*", "/", "%", "**"], UN = ["#", "?", "!"];
  function accion(n, $$, v, lo) {
    const bin = o => { $$.tipo = tBin(o, v(1).tipo, v(3).tipo, lo(2).a); gBin($$, o, v(1), v(3)); };
    const un = o => { $$.tipo = tUn(o, v(2).tipo, lo(1).a); gUn($$, o, v(2)); };
    switch (n) {
      case 2: iniBloque(subProg); marca(lo(1).a); break;
      case 3: iniSent(); break;
      case 4: vaciar(lo(7).a); finBloque(); break;
      case 10: err("sintactico", lo(2).b, "falta ';' al final de la declaracion de variables"); break;
      case 12: tipoTmp = v(1).tipo; break;
      case 13: $$.tipo = v(1).atrib; break;
      case 14: $$.tipo = LE + v(2).atrib; break;
      case 15: ident(v(3).lexema, lo(3).a); gVar(v(3).lexema, tipoTmp); break;
      case 16: err("sintactico", lo(2).a, "falta una ',' entre identificadores"); ident(v(2).lexema, lo(2).a); break;
      case 17: ident(v(1).lexema, lo(1).a); gVar(v(1).lexema, tipoTmp); break;
      case 20: funcs.pop(); finFun(); break;
      case 21: subProg = 1; cabFun(); break;
      case 22: subprog(v(2).lexema, v(1).tipo, lo(2).a); iniFun(v(2).lexema, v(1).tipo); break;
      case 27: paramf(v(2).lexema, v(1).tipo, lo(2).a); gPar(v(2).lexema, v(1).tipo); break;
      case 42: cAsig(v(1).lexema, v(3).tipo, lo(2).a); gAsig(v(1).lexema, v(3)); break;
      case 43: emEt(v(1).els); break;
      case 44: em(`goto ${v(1).sal};`); emEt(v(1).els); break;
      case 45: emEt(v(1).sal); break;
      case 46: cCond("if", v(3).tipo, lo(3).a); $$.els = etq(); $$.sal = etq(); em(`// if (linea ${lo(1).a})`); falso(v(3), $$.els); break;
      case 47: cCond("while", v(3).tipo, lo(3).a); $$.ent = etq(); $$.sal = etq(); em(`// while (linea ${lo(1).a})`); emEt($$.ent); falso(v(3), $$.sal); break;
      case 48: em(`goto ${v(5).ent};`); emEt(v(5).sal); break;
      case 49: $$.ent = etq(); em(`// repeat-until (linea ${lo(1).a})`); emEt($$.ent); break;
      case 50: cCond("repeat-until", v(6).tipo, lo(6).a); falso(v(6), v(2).ent); break;
      case 52: cEnt(v(3).lexema, lo(3).a); gIn(v(3).lexema); break;
      case 53: cEnt(v(1).lexema, lo(1).a); gIn(v(1).lexema); break;
      case 57: gOut(v(1)); break;
      case 58: gCad(v(1).lexema); break;
      case 59: cRet(v(2).tipo, lo(1).a); abrir(v(2)); em(`return ${v(2).nombre};`); cerrar(v(2)); break;
      case 60: cLista(v(1).lexema, v(2).atrib === 0 ? "<<" : ">>", lo(1).a); em(`${v(2).atrib === 0 ? "lista_retroceder" : "lista_avanzar"}(&${nc(v(1).lexema)});`); break;
      case 61: cLista(v(2).lexema, "$", lo(2).a); em(`lista_inicio(&${nc(v(2).lexema)});`); break;
      case 62: cInc(v(2).lexema, "++", lo(2).a); em(`${nc(v(2).lexema)} = ${nc(v(2).lexema)} + 1;`); break;
      case 63: cInc(v(2).lexema, "--", lo(2).a); em(`${nc(v(2).lexema)} = ${nc(v(2).lexema)} - 1;`); break;
      case 64: Object.assign($$, v(2)); break;
      case 65: un(UN[v(1).atrib]); break;
      case 66: un(UB[v(1).atrib]); break;
      case 67: bin("||"); break; case 68: bin("&&"); break; case 69: bin("^"); break;
      case 70: bin(IG[v(2).atrib]); break; case 71: bin(RE[v(2).atrib]); break; case 72: bin(UB[v(2).atrib]); break; case 73: bin(MU[v(2).atrib]); break;
      case 74: bin("--"); break; case 75: bin("@"); break;
      case 76: $$.tipo = tTer(v(1).tipo, v(3).tipo, v(5).tipo, lo(2).a); calc($$, v(1).codigo + v(3).codigo + v(5).codigo, `lista_insertar_${suf(v(5).tipo)}(${v(1).nombre}, ${v(3).nombre}, ${v(5).nombre})`); break;
      case 77: $$.tipo = tIdent(v(1).lexema, lo(1).a); oper($$, nc(v(1).lexema)); break;
      case 78: $$.tipo = v(1).atrib; gConst($$, v(1).lexema, v(1).atrib); break;
      case 81: $$.tipo = DESC; oper($$, "0"); break;
      case 82: $$.tipo = v(2).tipo === DESC ? DESC : LE + v(2).tipo; calc($$, v(2).codigo, `lista_agregado_${suf(v(2).tipo)}(${v(2).atrib}, ${v(2).nombre})`); break;
      case 83: $$.tipo = VACIA; calc($$, "", "lista_vacia()"); break;
      case 84: $$.tipo = tElem(v(1).tipo, v(3).tipo, lo(3).a); gElem($$, v(1), v(3)); break;
      case 85: $$.tipo = tElem(NOAS, v(1).tipo, lo(1).a); gElem($$, null, v(1)); break;
      case 86: $$.atrib = iniLlamada(v(1).lexema, lo(1).a); break;
      case 87: $$.tipo = finLlamada(v(3).atrib, lo(1).a); calc($$, v(4).codigo, `${nc(v(1).lexema)}(${v(4).nombre})`); break;
      case 89: oper($$, ""); break;
      case 90: argLlamada(v(3).tipo, lo(3).a); gElem($$, v(1), v(3)); break;
      case 91: argLlamada(v(1).tipo, lo(1).a); gElem($$, null, v(1)); break;
    }
  }
  // Simbolos que hay en la pila por debajo de una accion a mitad de regla
  const BAJO = { 2: 1, 3: 4, 44: 3, 47: 4, 49: 1, 86: 2 };

  /* ---------------- analizador LALR(1) con LAC (esqueleto yacc.c de Bison) ---------------- */
  const { yypact, yydefact, yypgoto, yydefgoto, yytable, yycheck, yyr1, yyr2 } = T;
  const ir = (est, reg) => { const nt = yyr1[reg] - T.ntokens, i = yypgoto[nt] + est; return i >= 0 && i <= T.last && yycheck[i] === est ? yytable[i] : yydefgoto[nt]; };
  function lac(tok) { // ¿se podria desplazar tok tras las reducciones por defecto?
    const p2 = E.slice();
    for (;;) {
      const s = p2[p2.length - 1]; let r = yypact[s];
      if (r === T.ninf || (r += tok) < 0 || r > T.last || yycheck[r] !== tok) { r = yydefact[s]; if (r === 0) return false; }
      else { r = yytable[r]; if (r === 0) return false; if (r > 0) return true; r = -r; }
      p2.length -= yyr2[r]; p2.push(ir(p2[p2.length - 1], r));
    }
  }
  const E = [0], V = [{}], LO = [{ a: 1, b: 1 }], SI = ["$"];
  let car = -1, lval = {}, lloc = yylloc, recup = 0, lacOK = false, rango = null, fin = null, tokTxt = "";
  const nota = (tipo, txt) => { if (R.traza.length < 6000) R.traza.push({ tipo, txt, pila: E.map((e, i) => i ? SI[i] : "").filter(Boolean).slice(-14), n: E.length - 1, est: E[E.length - 1], ent: car < 0 ? "" : tokTxt, linea }); };
  const mete = (e, v, l, s) => { E.push(e); V.push(v); LO.push(l); SI.push(s); };
  function error() {
    if (!recup) {
      if (car !== -1) { if (!lacOK) lacOK = true; }
      const esp = []; for (let t = 0; t < T.ntokens && esp.length <= 4; t++) if (t !== 1 && t !== 2 && lac(t)) esp.push(T.nombres[t]);
      err("sintactico", linea, "syntax error" + (car === -1 ? "" : ", unexpected " + T.nombres[car] + (esp.length && esp.length <= 4 ? ", expecting " + esp.join(" or ") : "")));
      nota("error", "Error: no hay acción para " + (car === -1 ? "la entrada" : T.nombres[car]));
    }
    rango = lloc;
    if (recup === 3) { if (car === 0) { fin = 1; return; } if (car !== -1) { nota("descarta", "Descarta " + T.nombres[car]); car = -1; } }
    recup = 3; let y;
    for (;;) {
      y = yypact[E[E.length - 1]];
      if (y !== T.ninf) { y += 1; if (y >= 0 && y <= T.last && yycheck[y] === 1) { y = yytable[y]; if (y > 0) break; } }
      if (E.length === 1) { fin = 1; return; }
      rango = LO[LO.length - 1]; const q = SI.pop(); E.pop(); V.pop(); LO.pop(); nota("saca", "Saca " + q + " de la pila");
    }
    lacOK = false; mete(y, { ...lval }, { a: rango.a, b: lloc.b }, "error"); nota("desplaza", "Desplaza error y pasa al estado " + y);
  }
  while (fin === null && R.pasos++ < 400000) {
    const s = E[E.length - 1];
    if (s === T.final) { fin = 0; nota("acepta", "Acepta"); break; }
    let y = yypact[s], reg = 0;
    if (y !== T.ninf) {
      if (car === -1) { car = yylex(); lval = { ...yylval }; lloc = yylloc; tokTxt = car === 0 ? "$" : T.nombres[car]; }
      y += car;
      if (y < 0 || y > T.last || yycheck[y] !== car) { if (!lacOK) { lacOK = true; if (!lac(car)) { error(); continue; } } reg = yydefact[s]; }
      else {
        y = yytable[y];
        if (y > 0) { if (recup) recup--; const q = T.nombres[car]; mete(y, lval, lloc, q); car = -1; lacOK = false; nota("desplaza", "Desplaza " + q + " y pasa al estado " + y); continue; }
        if (y === 0) { error(); continue; }
        if (!lacOK) { lacOK = true; if (!lac(car)) { error(); continue; } }
        reg = -y;
      }
    } else reg = yydefact[s];
    if (reg === 0) { error(); continue; }
    const n = reg - 1, k = yyr2[reg], top = E.length - 1, base = BAJO[n] !== undefined ? top - BAJO[n] : top - k; // n: numero de regla en traductor.output
    const val = k ? { ...V[top - k + 1] } : {}, loc = k ? { a: LO[top - k + 1].a, b: LO[top].b } : { a: LO[top].b, b: LO[top].b };
    accion(n, val, i => V[base + i], i => LO[base + i]);
    E.length -= k; V.length -= k; LO.length -= k; SI.length -= k;
    const e2 = ir(E[E.length - 1], reg); mete(e2, val, loc, T.nombres[yyr1[reg]]); nota("reduce", "Reduce por " + n + ": " + T.reglas[n]);
  }
  R.ok = fin === 0 && !R.errores.length; R.temporales = nt; R.etiquetas = ne;
  R.c = [`// Codigo intermedio generado por el traductor a partir de '${ruta}'`, `// Compilar con: gcc ${nombre}.c -o ${nombre}`, "", "#include <stdio.h>", "#include <stdlib.h>", '#include "dec_dat.c"', ...prin.l].join("\n") + "\n";
  R.fun = [`// Subprogramas declarados en el bloque principal de '${ruta}'`, `// (codigo intermedio generado por el traductor, que se incluye en ${nombre}.c)`, ...fun.l].join("\n") + "\n";
  R.lineas = R.errores.map(e => `[Linea ${e.linea}] Error ${e.fase}: ${e.m}`);
  return R;
};
