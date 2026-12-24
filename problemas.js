// Datos de los problemas de teoria y de "escribir de memoria". Los corrige herramientas.js
{
const R = String.raw;
window.PL = window.PL || {};

/* ===== Tokens: "g" agrupa los lexemas con la misma mision sintactica ===== */
window.PL.TOKENS = [
 { id: "tk-ciclo", t: "Ejemplo 2.3 de las diapositivas", gram: "P → S P | S\nS → repeat exp S ; | while exp S ; | if exp S ; | id = exp ;\nexp → exp * exp | exp + exp | exp / exp | * exp | + exp | ( exp ) | constante | id",
   g: [["CONDCICLO", "repeat", "while", "if"], ["PYC", ";"], ["ASIGN", "="], ["MULSUM", "*", "+"], ["DIV", "/"], ["PARIZQ", "("], ["PARDCH", ")"], ["CONSTANTE", "constante"], ["ID", "id"]],
   porque: "<code>*</code> y <code>+</code> son a la vez unarios y binarios; <code>/</code>, solo binario, así que no puede ir con ellos. <code>constante</code> e <code>id</code> se parecen, pero <code>id</code> también aparece a la izquierda de <code>=</code>." },
 { id: "tk-r24", t: "Relación 2, ejercicio 4", gram: "S → repeat exp S ; | while exp S ; | if exp S ; | ε\nexp → exp * exp | exp / exp | exp + exp | ++ exp | * exp | ( exp ) | const",
   g: [["CONDCICLO", "repeat", "while", "if"], ["PYC", ";"], ["OP_UNBIN", "*"], ["OP_BIN", "/", "+"], ["OP_UN", "++"], ["PARIZQ", "("], ["PARDCH", ")"], ["CONST", "const"]],
   porque: "Tres familias de operadores: solo binarios (<code>/ +</code>), solo unario (<code>++</code>) y los dos (<code>*</code>). Aquí <code>+</code> solo es binario, al contrario que en el ejemplo 2.3: mira siempre la gramática, no la costumbre." },
 { id: "tk-r25", t: "Relación 2, ejercicio 5 (solo te dan los lexemas)", gram: "+   -   *   /   >   <   and   not   integer   end   if   float   begin   char   true   false   j",
   g: [["OP_UNBIN", "+", "-"], ["OP_BIN", "*", "/", ">", "<", "and"], ["OP_UN", "not"], ["TIPO", "integer", "float", "char"], ["BEGIN", "begin"], ["END", "end"], ["IF", "if"], ["CONST_BOOL", "true", "false"], ["ID", "j"]],
   porque: "Sin gramática, se supone un lenguaje habitual: <code>+ -</code> pueden ser unarios, y <code>and</code> es un binario más. Di en el examen qué estás suponiendo. Si después se usa YACC, los binarios se separan por precedencia, pero eso ya no es el máximo nivel de abstracción." },
 { id: "tk-r26", t: "Relación 2, ejercicio 6", gram: "Sent → repeat Exp Sent | while Exp Sent | if Exp Sent | ε\nExp → Const != Exp | Const < Exp | Const > Exp | Const + Exp | * Exp | + Exp | Const",
   g: [["CONDCICLO", "repeat", "while", "if"], ["OPREL", "!=", "<", ">"], ["MAS", "+"], ["ASTER", "*"], ["CONST", "const"]],
   porque: "<code>+</code> es binario y unario; <code>*</code>, solo unario; <code>!= &lt; &gt;</code>, solo binarios. Tres misiones distintas. Para solo análisis sintáctico salen los mismos tokens, sin atributos." },
 { id: "tk-r27", t: "Relación 2, ejercicio 7", gram: "Exp → Exp + Exp | Exp ** Exp | ** Exp | + Exp | ( Term | Num\nTerm → Exp | )",
   g: [["OP_UNBIN", "+", "**"], ["PARIZQ", "("], ["PARDCH", ")"], ["NUM", "num"]],
   porque: "<code>+</code> y <code>**</code> aparecen exactamente en los mismos sitios: binario y unario." },
 { id: "tk-r28", t: "Relación 2, ejercicio 8", gram: "programa → begin sentencias end\nsentencias → sentencias ; sentencia | sentencia\nsentencia → ident = exp | programa\nexp → exp + exp | exp - exp | - exp | const | ident",
   g: [["BEGIN", "begin"], ["END", "end"], ["PYC", ";"], ["ASIGN", "="], ["OP_BIN", "+"], ["OP_UNBIN", "-"], ["CONST", "const"], ["IDENT", "ident"]],
   porque: "Aquí no se agrupa nada: <code>-</code> también es unario y <code>+</code> no. <code>ident</code> no va con <code>const</code>, porque puede estar a la izquierda de <code>=</code>." },
];

/* ===== LEX: escribir el patron ===== */
window.PL.LEX = [
 { id: "lx-id", t: "Identificador que empieza por letra o _ y sigue con letras, cifras o _", si: ["a", "x1", "_b", "mi_var2", "Z"], no: ["1a", "a-b", "", "a b"], sol: "[a-zA-Z_][a-zA-Z0-9_]*" },
 { id: "lx-real", t: "Real de Pascal sin signo ni exponente (relación 2, ejercicio 2)", si: ["3.14", "0.5", "10.00"], no: [".5", "3.", "3", "3..4", "3a4"], sol: "[0-9]+\\.[0-9]+", nota: "El punto sin escapar significa «cualquier carácter»: 3a4 encajaría." },
 { id: "lx-par", t: "Entero sin signo par, con el 0 incluido (relación 3, ejercicio 2)", si: ["0", "234", "11112", "00078"], no: ["1", "33", "", "2a"], sol: "[0-9]*[02468]" },
 { id: "lx-cad", t: "Cadena entre comillas en una sola línea, con escapes como \\\" (la de vuestra práctica)", si: ['"hola"', '""', '"a\\"b"', '"fin\\n"'], no: ['"a"b"', '"abc', "abc", '"a\nb"', '"a\\"'], sol: '\\"([^\\"\\\\\\n]|\\\\.)*\\"', nota: "Dos opciones dentro: un carácter que no sea comilla, barra ni salto de línea, o una barra seguida de cualquier carácter." },
 { id: "lx-char", t: "Constante de carácter: 'a' o '\\n' (la de vuestra práctica)", si: ["'a'", "'\\n'", "' '", "'\\''"], no: ["'ab'", "''", "'a", "'\\'"], sol: "'([^'\\\\\\n]|\\\\.)'" },
 { id: "lx-com", t: "Comentario de una línea: // y lo que siga", si: ["// hola", "//", "//a//b"], no: ["/ hola", "a // b"], sol: '"//".*', nota: "En LEX la barra / es un operador: hay que ponerla entre comillas o escaparla." },
 { id: "lx-exp", t: "Número con decimales y exponente opcionales: 12, 1.5, 2e10, 1.5E-3", si: ["12", "1.5", "2e10", "1.5E-3", "7e+2"], no: ["1.", "e10", "1.5E", "1e2.5"], sol: "[0-9]+(\\.[0-9]+)?([eE][+-]?[0-9]+)?" },
 { id: "lx-tresb", t: "Minúsculas (quizá ninguna) sin tres o más b seguidas (tema 7, ejercicio 7)", si: ["", "xyz", "bb", "bebebe", "baobab", "bbabb"], no: ["abbbba", "xxxbbb", "Gato", "salu2", "bbb"], sol: "((b|bb)?[ac-z])*(b|bb)?", nota: "Cada letra distinta de b puede llevar delante una o dos b, y al final pueden quedar una o dos." },
];
window.PL.LEXSAL = [
 { id: "ls-1", t: "¿Qué escribe con la entrada <code>ab1c2</code> (sin salto de línea)?", c: "%%\n[a-z]+    ;", sol: "12", porque: "Los lexemas reconocidos no hacen nada; lo que ningún patrón reconoce se copia en la salida." },
 { id: "ls-2", t: "Entrada <code>el ella ella el</code>. ¿Qué escribe?", c: "%%\nel      e++;\nella    a++;\n\\n|.    ;\n%%\n... yylex(); printf(\"%d, %d\", e, a);", sol: "2, 2", porque: "En «ella» gana la coincidencia más larga, así que «el» no se cuenta." },
 { id: "ls-3", t: "Igual, pero con REJECT. Entrada <code>el ella ella el</code>.", c: "%%\nel      { e++; REJECT; }\nella    { a++; REJECT; }\n\\n|.    ;\n%%\n... yylex(); printf(\"%d, %d\", e, a);", sol: "4, 2", porque: "REJECT vuelve a explorar con la siguiente alternativa: cada «ella» suma 1 en a y también 1 en e." },
 { id: "ls-4", t: "Entrada <code>while</code>. ¿Qué escribe?", c: "%%\n[a-zA-Z][a-zA-Z0-9]*   printf(\"ID\");\n\"while\"                 printf(\"WHILE\");", sol: "ID", porque: "Las dos reglas reconocen 5 caracteres y gana la primera. Es el ejercicio 10 de la relación 2: las palabras reservadas van antes." },
 { id: "ls-5", t: "Entrada <code>acddd</code>. ¿Qué número de regla se ejecuta?", c: "%%\nend       printf(\"1\");\nendif     printf(\"2\");\na[cd]+    printf(\"3\");\na[bc]+    printf(\"4\");", sol: "3", porque: "La regla 3 reconoce los 5 caracteres; la 4, solo «ac»." },
 { id: "ls-6", t: "Entrada <code>a5(5)5</code>. ¿Qué escribe?", c: "%X P\n%%\n\"(\"        { BEGIN P; }\n<P>\")\"     { BEGIN 0; }\n<P>[0-9]    { printf(\"#\"); }\n[0-9]       { printf(\"n\"); }", sol: "an#n", porque: "P es exclusiva: dentro de los paréntesis solo valen las reglas con &lt;P&gt;. La «a» no la reconoce nadie y se copia." },
];

/* ===== Gramaticas para LL(1) y LR ===== */
window.PL.GLL = [
 ["Relación 3, ej. 5", "S -> x | ( S R\nR -> , S R | )", "( x , ( x , x ) )"],
 ["Expresiones (ej. 8)", "E -> T E'\nE' -> + T E' | ε\nT -> F T'\nT' -> * F T' | ε\nF -> id | ( E )", "id + id * id"],
 ["If-then-else (ej. 7)", "S -> i E t S S' | a\nS' -> e S | ε\nE -> c", "i c t i c t a e a"],
 ["Relación 3, ej. 9", "H -> H a b | H j c | m H j | c k | t H j | ε", "c k a b"],
 ["Expresiones con recursividad", "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id", "id + id"],
 ["Relación 3, ej. 6 (a)", "S -> a A B C\nA -> a | b b D\nB -> a | ε\nC -> b | ε\nD -> c | ε", "a b b c a b"],
 ["Relación 3, ej. 6 (b)", "S -> A D\nA -> b B | e\nB -> C a | D\nC -> a | ε\nD -> b | c", "b a a c"],
 ["Relación 3, ej. 16", "S -> A B\nA -> begin S end B theend | ε\nB -> var L : tipo | B endvar | ε\nL -> L , id | id", "var id : tipo"],
 ["Factorizar (ej. 10 a)", "Z -> b N A c | N c | b j | c A | t\nN -> x\nA -> h | z", "b j"],
];
window.PL.GLR = [
 ["Relación 3, ej. 14", "S -> X X\nX -> a X | b", "a a b b"],
 ["Expresiones", "E -> E + T | T\nT -> T * F | F\nF -> ( E ) | id", "id * id + id"],
 ["Relación 3, ej. 13 (a)", "S -> A a | b A c | B c | b B a\nA -> d\nB -> d", "b d c"],
 ["Relación 3, ej. 13 (b)", "S -> w A z | x B z | w B y | w B z | x A y\nA -> v\nB -> v", "w v y"],
 ["Relación 3, ej. 13 (c)", "S -> a S D | b\nD -> D c | ε", "a b c"],
 ["Relación 3, ej. 13 (d)", "S -> a D S | b\nD -> c D | ε", "a c b"],
 ["Relación 3, ej. 13 (h)", "S -> a S b b | a | ε", "a b b"],
 ["E+E y E*E (ej. 15)", "E -> E + E | E * E | ( E ) | id", "id + id * id"],
 ["If-then-else (ej. 17)", "S -> i E t S S' | a\nS' -> e S | ε\nE -> c", "i c t a e a"],
 ["Asignación con punteros", "S -> L = R | R\nL -> * R | id\nR -> L", "* id = id"],
 ["Llamada o asignación (6.6)", "S -> id | V = E\nV -> id\nE -> V | num", "id = num"],
];

/* ===== Codigo de tres direcciones: se corrige ejecutandolo con 40 juegos de datos ===== */
const n = [-9, 9], pos = [1, 9];
window.PL.TAC = [
 { id: "tc-1", niv: 1, t: "d := a + b * c", vars: { a: n, b: n, c: n }, ref: v => ({ d: v.a + v.b * v.c }), sol: "t1 := b * c\nt2 := a + t1\nd := t2", ter: "[1] (*, b, c)\n[2] (+, a, [1])\n[3] (=, d, [2])" },
 { id: "tc-2", niv: 1, t: "a := 3 * b + 15 - (e * 20) / 100", nota: "Ejemplo 8.1 de las diapositivas. Usa división real.", vars: { b: n, e: n }, ref: v => ({ a: 3 * v.b + 15 - v.e * 20 / 100 }), sol: "t1 := 3 * b\nt1 := t1 + 15\nt2 := e * 20\nt2 := t2 / 100\nt2 := t1 - t2\na := t2", ter: "[1] (*, 3, b)\n[2] (+, [1], 15)\n[3] (*, e, 20)\n[4] (/, [3], 100)\n[5] (-, [2], [4])\n[6] (=, a, [5])" },
 { id: "tc-3", niv: 1, t: "A := 2 * (Bee + Cee / Dee)", nota: "Relación 5, ejercicio 1.", vars: { Bee: n, Cee: n, Dee: pos }, ref: v => ({ A: 2 * (v.Bee + v.Cee / v.Dee) }), sol: "t1 := Cee / Dee\nt2 := Bee + t1\nt3 := 2 * t2\nA := t3", ter: "[1] (/, Cee, Dee)\n[2] (+, Bee, [1])\n[3] (*, 2, [2])\n[4] (=, A, [3])" },
 { id: "tc-4", niv: 1, t: "x := -(a + b) * (c - 3)", vars: { a: n, b: n, c: n }, ref: v => ({ x: -(v.a + v.b) * (v.c - 3) }), sol: "t1 := a + b\nt2 := - t1\nt3 := c - 3\nt4 := t2 * t3\nx := t4", ter: "[1] (+, a, b)\n[2] (-, [1], --)\n[3] (-, c, 3)\n[4] (*, [2], [3])\n[5] (=, x, [4])" },
 { id: "tc-5", niv: 1, t: "if a > b then m := a else m := b", vars: { a: n, b: n }, ref: v => ({ m: Math.max(v.a, v.b) }), sol: "if a > b goto s_then\ngoto s_else\ns_then:\nm := a\ngoto s_despues\ns_else:\nm := b\ns_despues:" },
 { id: "tc-6", niv: 2, t: "while (1 < P) and (P < 3) do P := P + Q", nota: "Relación 5, ejercicio 2.", vars: { P: [0, 4], Q: [1, 3] }, ref: v => { while (1 < v.P && v.P < 3) v.P += v.Q; return { P: v.P }; }, sol: "s_comienzo:\nt1 := 1 < P\nt2 := P < 3\nt3 := t1 and t2\nif t3 = 0 goto s_despues\nt4 := P + Q\nP := t4\ngoto s_comienzo\ns_despues:" },
 { id: "tc-7", niv: 2, t: "s := 0; i := 1; while i <= n do begin s := s + i * i; i := i + 1 end", vars: { n: [0, 7] }, ref: v => { let s = 0, i = 1; while (i <= v.n) { s += i * i; i++; } return { s, i }; }, sol: "s := 0\ni := 1\nL1:\nt1 := i <= n\nif t1 = 0 goto L2\nt2 := i * i\nt3 := s + t2\ns := t3\nt4 := i + 1\ni := t4\ngoto L1\nL2:" },
 { id: "tc-8", niv: 2, t: "repeat x := x - y until x < y", vars: { x: [0, 20], y: pos }, ref: v => { do v.x -= v.y; while (!(v.x < v.y)); return { x: v.x }; }, sol: "L1:\nt1 := x - y\nx := t1\nt2 := x < y\nif t2 = 0 goto L1" },
 { id: "tc-9", niv: 2, t: "m := (a < b) or (c = d)", nota: "Con representación numérica (0 y 1) o con saltos: las dos valen.", vars: { a: n, b: n, c: [0, 2], d: [0, 2] }, ref: v => ({ m: +(v.a < v.b || v.c === v.d) }), sol: "if a < b goto Lv\nif c = d goto Lv\nm := 0\ngoto L2\nLv:\nm := 1\nL2:" },
 { id: "tc-10", niv: 2, t: "for i := a to b do s := s + i", nota: "Relación 5, ejercicio 7. El límite b se evalúa una sola vez; s ya tiene valor.", vars: { a: [0, 5], b: [0, 9], s: n }, ref: v => { for (let i = v.a; i <= v.b; i++) v.s += i; return { s: v.s }; }, sol: "i := a\nt1 := b\nL1:\nif i > t1 goto L2\nt2 := s + i\ns := t2\nt3 := i + 1\ni := t3\ngoto L1\nL2:" },
 { id: "tc-11", niv: 3, t: "for (i = 0; i < n; i = i + 1) if (v[i] > m) m = v[i];", nota: "Relación 5, ejercicio 8, con un array v de 8 elementos. m ya tiene valor.", vars: { n: [0, 8], m: [-9, 0] }, arr: { v: 8 }, ref: v => { for (let i = 0; i < v.n; i++) if (v.v[i] > v.m) v.m = v.v[i]; return { m: v.m }; }, sol: "i := 0\nL1:\nif i >= n goto L2\nt1 := v[i]\nif t1 <= m goto L3\nm := t1\nL3:\nt2 := i + 1\ni := t2\ngoto L1\nL2:" },
 { id: "tc-12", niv: 3, t: "switch (E) { case 1: x := 10; case 2: x := 20; default: x := 0 }", nota: "Tema 8. Sin caída de un caso a otro.", vars: { E: [0, 3] }, ref: v => ({ x: v.E === 1 ? 10 : v.E === 2 ? 20 : 0 }), sol: "t := E\nif t != 1 goto L1\nx := 10\ngoto s_despues\nL1:\nif t != 2 goto L2\nx := 20\ngoto s_despues\nL2:\nx := 0\ns_despues:" },
 { id: "tc-13", niv: 3, t: "a[i + 1] := a[i] * 2 + b", nota: "Solo se admiten x := y[i] y x[i] := y, con un índice simple.", vars: { i: [0, 5], b: n }, arr: { a: 8 }, ref: v => { v.a[v.i + 1] = v.a[v.i] * 2 + v.b; return { r: v.a[v.i + 1] }; }, extra: "\nzz_i := i + 1\nr := a[zz_i]", sol: "t1 := a[i]\nt2 := t1 * 2\nt3 := t2 + b\nt4 := i + 1\na[t4] := t3" },
];
window.PL.CODP = [
 { id: "cp-1", t: "2 * a + (b - 3)", vars: { a: n, b: n }, ref: v => ({ resultado: 2 * v.a + (v.b - 3) }), sol: "ldc 2\nlod a\nmpi\nlod b\nldc 3\nsbi\nadi" },
 { id: "cp-2", t: "(a + b) * (a - b)", vars: { a: n, b: n }, ref: v => ({ resultado: (v.a + v.b) * (v.a - v.b) }), sol: "lod a\nlod b\nadi\nlod a\nlod b\nsbi\nmpi" },
 { id: "cp-3", t: "a - (b - c * 2)", vars: { a: n, b: n, c: n }, ref: v => ({ resultado: v.a - (v.b - v.c * 2) }), sol: "lod a\nlod b\nlod c\nldc 2\nmpi\nsbi\nsbi" },
];

/* ===== Bloques basicos y flujo de datos ===== */
window.PL.BLQ = [
 { id: "bl-1", t: "Producto escalar (ejemplo 11.1)", c: ["prod := 0", "i := 1", "L1: t1 := 4 * i", "t2 := a[t1]", "t3 := 4 * i", "t4 := b[t3]", "t5 := t2 * t4", "t6 := prod + t5", "prod := t6", "t7 := i + 1", "i := t7", "if i <= 20 goto L1"] },
 { id: "bl-2", t: "Factorial (ejemplo 11.2)", c: ["read x", "t1 := x > 0", "if false t1 goto L1", "fact := 1", "L2: t2 := fact * x", "fact := t2", "t3 := x - 1", "x := t3", "t4 := x == 0", "if false t4 goto L2", "write fact", "L1: halt"] },
 { id: "bl-3", t: "Suma de cuadrados", flujo: 1, c: ["s := 0", "i := 1", "L1: if i > n goto L2", "t1 := i * i", "s := s + t1", "i := i + 1", "goto L1", "L2: write s"] },
 { id: "bl-4", t: "Ejemplo clásico de alcance", flujo: 1, c: ["i := m - 1", "j := n", "a := u1", "L1: i := i + 1", "j := j - 1", "if i < j goto L2", "a := u2", "L2: i := u3", "if a > 0 goto L1", "write a"] },
 { id: "bl-5", t: "Partición de quicksort (tema 12)", c: ["i := m - 1", "j := n", "t1 := 4 * n", "v := a[t1]", "L5: i := i + 1", "t2 := 4 * i", "t3 := a[t2]", "if t3 < v goto L5", "L9: j := j - 1", "t4 := 4 * j", "t5 := a[t4]", "if t5 > v goto L9", "if i >= j goto L23", "t6 := 4 * i", "x := a[t6]", "t7 := 4 * i", "t8 := 4 * j", "t9 := a[t8]", "a[t7] := t9", "t10 := 4 * j", "a[t10] := x", "goto L5", "L23: t11 := 4 * i", "x := a[t11]"] },
];

/* ===== Memoria: registros de activacion con enlaces ===== */
// marcos: [nombre, enlace de control, enlace de acceso] (indices de la pila; -1 = ninguno)
window.PL.PILA = [
 { id: "me-1", t: "Referencia no local (ejemplo 9.4)", c: "program nonLocalRef;\nprocedure p;\nvar n: integer;\n  procedure q;\n  begin writeln(n) end;\n  procedure r(n: integer);\n  begin q end;\nbegin n := 1; r(2) end;\nbegin p end.",
   donde: "La pila cuando se está ejecutando q", marcos: [["nonLocalRef", -1, -1], ["p  (n = 1)", 0, 0], ["r  (n = 2)", 1, 1], ["q", 2, 1]],
   q: "¿Qué escribe writeln(n)?", r: "1", porque: "q y r están declarados dentro de p, así que los dos enlaces de acceso apuntan a p, y q ve la n de p: 1. Con ámbito dinámico (siguiendo el enlace de control) vería la de r: 2." },
 { id: "me-2", t: "Tres niveles con recursividad", c: "program main;\nprocedure a;\n  procedure b(k: integer);\n    procedure c;\n    begin if k > 0 then b(k - 1) end;\n  begin c end;\nbegin b(1) end;\nbegin a end.",
   donde: "La pila cuando se ejecuta c por segunda vez", marcos: [["main", -1, -1], ["a", 0, 0], ["b  (k = 1)", 1, 1], ["c", 2, 2], ["b  (k = 0)", 3, 1], ["c", 4, 4]],
   q: "Con display, ¿cuántos elementos de d se usan si el programa principal está en la profundidad 1?", r: "4", porque: "El enlace de control siempre apunta al marco de debajo. El de acceso, al que lo contiene: b está declarado en a, así que el segundo b apunta a a, y cada c a su b, el más reciente. Profundidades: main 1, a 2, b 3 y c 4, así que se usan d[1] a d[4]." },
 { id: "me-3", t: "Procedimientos hermanos", c: "program main;\nprocedure x;\n  procedure y;\n  begin ... end;\n  procedure z;\n  begin y end;\nbegin z end;\nprocedure w;\nbegin x end;\nbegin w end.",
   donde: "La pila cuando se está ejecutando y", marcos: [["main", -1, -1], ["w", 0, 0], ["x", 1, 0], ["z", 2, 2], ["y", 3, 2]],
   q: "¿Cuántos enlaces de acceso hay que seguir desde y para llegar a una variable de main?", r: "2", porque: "x está declarado en main aunque lo llame w: su enlace de acceso va a main y el de control a w. Desde y se siguen dos: y → x → main." },
];

/* ===== El profesor introduce un error: el motor (motor.js) calcula lo que diria el traductor ===== */
window.PL.PROFE = { base: `Program: {
    BeginVar
        int a, b, c;
        float x, y;
        boolean fin;
        list int l;
    EndVar

    float media(int total, int n) {
        BeginVar
            float r;
        EndVar
        if (n == 0) {
            return 0.0;
        }
        r = 1.0;
        while (n > 0) {
            r = r * 2.0;
            --n;
        }
        return r;
    }

    in a, b;
    c = (a + b) * 2 - a % 3;
    x = media(a, b) / 2.0;
    l = [1, 2, a + b];
    l = l @ 0 ++ c;
    fin = a > b && !(c == 0);
    if (fin || #l > 3) {
        y = x + 1.5;
        out "y = ", y;
    } else {
        y = 0.0;
    }
    repeat {
        ++a;
    } until (a >= 10);
    out l @ 1, "\\n";
}
`, cambios: [
 ["float x, y;", "fl&oat x, y;", "El & corta la palabra: llega el identificador fl donde se esperaba un tipo, y esa declaración se pierde. Por eso cada uso de x e y da después un error semántico."],
 ["int a, b, c;\n        float x, y;", "int a b, c\n        float x y;", "Es el error de las comas y el ; de la defensa de la práctica 3. Las reglas específicas detectan uno por cada omisión, y como las variables quedan declaradas no hay errores en cascada."],
 ["(int total, int n)", "(int total int n)", "Falta la coma entre los parámetros: tras un parámetro solo puede venir una coma o el paréntesis de cierre. La recuperación pierde ese parámetro."],
 ["(a + b) * 2 - a % 3", "(a + b * 2 - a % 3", "Falta cerrar el paréntesis: la expresión no puede terminar en el ; y ahí se detecta."],
 ["(a + b) * 2", "(a + b) * * 2", "Dos operadores separados por un blanco. Pegados serían el token ** (concatenar), y entonces el error sería semántico."],
 ["float r;", "float r, n;", "n es un argumento de media: sus copias están tras la marca del cuerpo, así que no se puede volver a declarar ahí."],
 ["media(a, b)", "media(a)", "El número de argumentos se comprueba al cerrar el paréntesis."],
 ["media(a, b)", "media(x, b)", "Cada argumento se compara con su parámetro formal, en TS[f + n]."],
 ["while (n > 0)", "while (n)", "No hay conversión de int a boolean, al contrario que en C."],
 ["* 2 - a % 3", "* 2.0 - a % 3", "Tipado fuerte: no se mezclan int y float. Solo hay un error, porque la expresión pasa a ser DESCONOCIDO."],
 ["[1, 2, a + b]", "[1, 2.0, a + b]", "Los elementos de un agregado deben ser del mismo tipo básico."],
 ["l @ 0 ++ c", "l @ 0 ++ x", "En el ternario, el valor debe ser del tipo base de la lista."],
 ["return r;", "return n;", "El return debe ser del tipo de la función más interna."],
 ["y = x + 1.5;", "r = x + 1.5;", "r es local de media: al cerrar su bloque se eliminó de la tabla de símbolos."],
 ["#l > 3", "#a > 3", "# solo se aplica a listas."],
 ['out "y = ", y;', 'out "y = , y;', "La cadena no se cierra en su línea: error léxico. Se descarta lo leído, así que el siguiente token es la llave de la línea 33, y ahí falla el sintáctico: a out le falta un elemento."],
 ["until (a >= 10);", "until (a >= 10)", "Falta el ; del repeat-until. Se detecta en la línea siguiente, porque el analizador necesita ver el token que viene."],
 ["} else {", "} else if (fin) {", "Tras else va siempre un bloque. Es uno de los retos del taller."],
 ["boolean fin;", "boolean fin, a;", "a ya está declarada en el mismo bloque. No se inserta, así que sigue siendo int."],
 ["in a, b;", "in a, l;", "in solo lee variables de tipo básico."],
] };

/* ===== Escribir de memoria: codigo real de las practicas. "h" son los huecos ===== */
window.PL.MEMO = [
 { id: "m-constantes", p: "P2 · P5", f: "lexico.l", t: "Reglas LEX de las constantes", pide: "Escribe las reglas que reconocen <code>true</code>, <code>false</code>, reales, enteros y caracteres. Todas devuelven <code>CONST</code>, con el tipo en el atributo (0 int, 1 float, 2 boolean, 3 char) y una copia del lexema.", h: ["atrib = 2", "[0-9]+\\.[0-9]+", "atrib = 1", "[0-9]+  ", "strdup(yytext); return CONST; }", "'([^'\\\\\\n]|\\\\.)'", "atrib = 3"], cod: "constantes",
   ok: [[/\[0-9\]\+\\\.\[0-9\]\+/, "Real: cifras, punto escapado y cifras"], [/strdup\s*\(\s*yytext\s*\)/, "Copia del lexema: yytext se reutiliza"], [/atrib\s*=\s*3/, "Cada tipo con su atributo"], [/return\s+CONST/, "Todas devuelven CONST"]] },
 { id: "m-comentarios", p: "P3", f: "lexico.l", t: "Comentarios multilínea con una condición exclusiva", pide: "Con <code>%x COMENTARIO</code> ya declarada, escribe las reglas que ignoran <code>/* ... */</code> y avisan si el fichero termina sin cerrarlo.", h: ["BEGIN(COMENTARIO)", "<COMENTARIO>\"*/\"", "BEGIN(INITIAL)", "[^*\\n]+", "<<EOF>>", "yyterminate()"], cod: "comentarios",
   ok: [[/BEGIN\s*\(?\s*COMENTARIO/, "Se activa la condición al ver /*"], [/<COMENTARIO>\s*"\*\/"\s*\{?\s*BEGIN\s*\(?\s*(INITIAL|0)/, "Se vuelve al estado inicial con */"], [/<COMENTARIO>\s*<<EOF>>/, "Se detecta el final del fichero"]] },
 { id: "m-precedencia", p: "P3", f: "sintactico.y", t: "Declaraciones de precedencia", pide: "Escribe la tabla de precedencia de los operadores, de menor a mayor.", h: ["%left  OP_OR", "%left  OP_AND", "%left  OP_IGUALDAD", "OP_MULT DECREMENTO", "%right OP_UN", "%left  OP_POSICION", "%left  INCREMENTO"], cod: "precedencia",
   ok: [[/OP_OR[\s\S]*OP_AND[\s\S]*OP_XOR[\s\S]*OP_IGUALDAD[\s\S]*OP_RELACION/, "|| && ^ == < en ese orden"], [/OP_UN_BIN[\s\S]*OP_MULT/, "* tiene más precedencia que +"], [/%right\s+OP_UN\b/, "Los unarios, asociativos a la derecha"], [/OP_POSICION[\s\S]*INCREMENTO/, "@ tiene menos precedencia que ++"]] },
 { id: "m-declaraciones", p: "P3", f: "sintactico.y", t: "Declaraciones con detección de errores", pide: "Escribe <code>cuerpo_declar_variables</code> y <code>lista_identificadores</code>, con las alternativas que detectan el <code>;</code> y la coma que faltan.", h: ["tipo lista_identificadores PUNTO_COMA", "error_sintactico(@2.last_line", "| error", "lista_identificadores COMA IDENTIFICADOR", "error_sintactico(@2.first_line"], cod: "declaraciones",
   ok: [[/tipo\s+lista_identificadores\s+PUNTO_COMA/, "La alternativa correcta"], [/tipo\s+lista_identificadores\s*\{/, "Alternativa sin ; con su mensaje"], [/lista_identificadores\s+IDENTIFICADOR\s*\{/, "Alternativa sin coma con su mensaje"], [/\|\s*error/, "Alternativa error"]] },
 { id: "m-bloque", p: "P4", f: "semantico.y", t: "La regla bloque con la tabla de símbolos", pide: "Escribe la regla <code>bloque</code> con las acciones que abren y cierran el ámbito.", h: ["TS_InsertaMARCA(@1.first_line);", "declar_variables_locales", "TS_VaciarENTRADAS("], cod: "bloque",
   ok: [[/LLAVE_IZQ\s*\{[^}]*TS_InsertaMARCA/, "La marca, justo después de {"], [/declar_variables_locales\s+declar_funciones\s+sentencias/, "Variables, funciones y sentencias"], [/LLAVE_DER\s*\{[^}]*TS_VaciarENTRADAS/, "Se vacía después de }"]] },
 { id: "m-marca", p: "P4", f: "TS.c", t: "TS_InsertaMARCA", pide: "Inserta la marca de un bloque. Si es el cuerpo de una función (<code>subProg</code>), inserta también sus parámetros como variables locales.", h: ["MARCA, NULL, NO_ASIGNADO", "if(subProg)", "TS_FuncionActual()", "TS[f].parametros", "TS[f + i].nombre", "e.esParametro = 1", "subProg = 0"], cod: "ts_marca",
   ok: [[/MARCA/, "Se inserta la marca"], [/if\s*\(\s*subProg\s*(==\s*1\s*)?\)/, "Solo copia parámetros si es el cuerpo de una función"], [/TS\[\s*f\s*\+\s*i\s*\]/, "Los formales están en TS[f + i]"], [/esParametro\s*=\s*1/, "Se marcan como copia de un parámetro"], [/subProg\s*=\s*0/, "Se pone subProg a 0"]] },
 { id: "m-vaciar", p: "P4", f: "TS.c", t: "TS_VaciarENTRADAS", pide: "Elimina las entradas del bloque que termina, con la marca incluida.", h: ["TS[TOPE].entrada != MARCA", "if(TOPE > 0)"], cod: "ts_vaciar",
   ok: [[/while\s*\([^)]*TOPE[^)]*MARCA/, "Bucle hasta la marca"], [/TOPE--[\s\S]*TOPE--/, "Y después se quita la marca"]] },
 { id: "m-buscar", p: "P4", f: "TS.c", t: "TS_Buscar", pide: "Busca un identificador visible. Devuelve su índice, o 0 si no está. Recuerda que los parámetros formales no son visibles.", h: ["i = TOPE; i > 0; i--", "TS[i].entrada == VARIABLE || TS[i].entrada == FUNCION", "strcmp(TS[i].nombre, nombre) == 0", "return 0"], cod: "ts_buscar",
   ok: [[/i\s*=\s*TOPE\s*;\s*i\s*>\s*0\s*;\s*(i--|--i)/, "De la cima hacia abajo"], [/strcmp\s*\([^)]*\)\s*==\s*0|!\s*strcmp/, "Compara los nombres con strcmp"], [/VARIABLE[\s\S]*FUNCION|FUNCION[\s\S]*VARIABLE|PARAMETRO_FORMAL/, "Se saltan los parámetros formales"], [/return\s+0/, "Devuelve 0 si no está"]] },
 { id: "m-asignacion", p: "P4", f: "SemanticoGest.c", t: "comprobar_asignacion", pide: "Comprueba <code>variable = expresion;</code>. Usa <code>buscar_variable</code> y <code>compatibles</code>, y no des errores en cascada.", h: ["buscar_variable(nombre, linea)", "i != 0", "tipo != DESCONOCIDO", "!compatibles(TS[i].tipoDato, tipo)"], cod: "asignacion",
   ok: [[/buscar_variable\s*\(/, "Se busca la variable"], [/i\s*!=\s*0|i\s*>\s*0|if\s*\(\s*i\s*&&/, "Solo si existe"], [/DESCONOCIDO/, "Sin cascada si la expresión ya era errónea"], [/!\s*compatibles\s*\(/, "Tipos incompatibles"]] },
 { id: "m-return", p: "P4", f: "SemanticoGest.c", t: "comprobar_return", pide: "Un <code>return</code> solo puede estar en una función y debe ser del tipo que devuelve.", h: ["TS_FuncionActual()", "if(f == 0)", "!compatibles(TS[f].tipoDato, tipo)"], cod: "comp_return",
   ok: [[/TS_FuncionActual\s*\(\s*\)/, "Se obtiene la función más interna"], [/f\s*==\s*0|!\s*f\b/, "Error si no hay ninguna"], [/compatibles\s*\(\s*TS\[f\]\.tipoDato/, "Se compara con el tipo de la función"]] },
 { id: "m-argumento", p: "P4", f: "SemanticoGest.c", t: "argumento_llamada", pide: "Comprueba un argumento de la llamada que está en la cima de la pila <code>llamadas</code>.", h: ["numLlamadas - 1", "++actual->argumentos", "n <= TS[f].parametros", "TS[f + n].tipoDato"], cod: "argumento",
   ok: [[/numLlamadas\s*-\s*1/, "La llamada actual es la de la cima"], [/\+\+\s*actual->argumentos|argumentos\s*\+\+|argumentos\s*\+=\s*1/, "Se cuenta el argumento"], [/TS\[\s*f\s*\+\s*n\s*\]/, "Su parámetro formal está en TS[f + n]"], [/n\s*<=\s*TS\[f\]\.parametros/, "Sin salirse si sobran argumentos"]] },
 { id: "m-llamada", p: "P5", f: "traductor.y", t: "La regla llamada_funcion", pide: "Escribe la regla con su acción a mitad de regla. Fíjate en los números: ¿qué <code>$n</code> son los argumentos?", h: ["$$.atrib = inicio_llamada($1.lexema, @1.first_line);", "fin_llamada($3.atrib, @1.first_line)", "&$4"], cod: "llamada_y",
   ok: [[/PAR_IZQ\s*\{[^}]*inicio_llamada/, "Acción al abrir el paréntesis"], [/fin_llamada\s*\(\s*\$3/, "La acción es el símbolo 3"], [/&\s*\$4/, "Los argumentos son el símbolo 4"]] },
 { id: "m-while", p: "P5", f: "traductor.y", t: "La regla sentencia_while", pide: "Escribe la regla del <code>while</code> con la comprobación de la condición y la generación de código.", h: ["comprobar_condicion(\"while\", $3.tipo, @3.first_line);", "gen_inicio_while(&$$, &$3, @1.first_line);", "gen_fin_while(&$5);"], cod: "while_y",
   ok: [[/PAR_DER\s*\{[\s\S]*comprobar_condicion/, "La condición se comprueba antes del cuerpo"], [/gen_inicio_while\s*\(\s*&\s*\$\$/, "Las etiquetas se guardan en $$ de la acción"], [/gen_fin_while\s*\(\s*&\s*\$5/, "Y se recuperan con $5"]] },
 { id: "m-calcular", p: "P5", f: "GenCodigo.c", t: "calcular", pide: "Dada una expresión compuesta, declara una temporal nueva del tipo de <code>res</code> y le asigna <code>valor</code>, después del <code>codigo</code> de sus operandos.", h: ["temporal()", "tipo_c(res->tipo), t, t, valor", "res->nombre = t"], cod: "calcular",
   ok: [[/temporal\s*\(\s*\)/, "Pide una temporal nueva"], [/res->codigo\s*=\s*cadena\s*\(/, "Acumula el código"], [/tipo_c\s*\(\s*res->tipo\s*\)/, "La declara con el tipo de la expresión"], [/res->nombre\s*=\s*t/, "El nombre de la expresión es la temporal"]] },
 { id: "m-genwhile", p: "P5", f: "GenCodigo.c", t: "gen_inicio_while y gen_fin_while", pide: "Escribe las dos funciones que generan el <code>while</code> con etiquetas y saltos.", h: ["EtiquetaEntrada = etiqueta()", "emitir_etiqueta(res->control.EtiquetaEntrada)", "saltar_si_falso(condicion, res->control.EtiquetaSalida)", "goto %s;", "emitir_etiqueta(instr->control.EtiquetaSalida)"], cod: "gen_while",
   ok: [[/EtiquetaEntrada\s*=\s*etiqueta[\s\S]*EtiquetaSalida\s*=\s*etiqueta|EtiquetaSalida\s*=\s*etiqueta[\s\S]*EtiquetaEntrada\s*=\s*etiqueta/, "Dos etiquetas nuevas"], [/emitir_etiqueta\s*\(\s*res->control\.EtiquetaEntrada\s*\)[\s\S]*saltar_si_falso/, "La etiqueta de entrada va antes que la condición"], [/goto\s+%s/, "Al final se vuelve a la entrada"], [/emitir_etiqueta\s*\(\s*instr->control\.EtiquetaSalida/, "Y se escribe la de salida"]] },
 { id: "m-genif", p: "P5", f: "GenCodigo.c", t: "Generación del if-else", pide: "Escribe <code>gen_cabecera_if</code>, <code>gen_else</code> y <code>gen_fin_if</code>.", h: ["EtiquetaElse = etiqueta()", "saltar_si_falso(condicion, res->control.EtiquetaElse)", "goto %s;", "emitir_etiqueta(instr->control.EtiquetaElse)", "conElse ? instr->control.EtiquetaSalida : instr->control.EtiquetaElse"], cod: "gen_if",
   ok: [[/saltar_si_falso\s*\(\s*condicion\s*,\s*res->control\.EtiquetaElse/, "Si es falsa, al else"], [/goto\s+%s[\s\S]*emitir_etiqueta\s*\(\s*instr->control\.EtiquetaElse/, "Al acabar el then: salto a la salida y etiqueta del else"], [/conElse/, "Sin else, la etiqueta del else es la salida"]] },
 { id: "m-corto", p: "P5", f: "GenCodigo.c", t: "Cortocircuito de && y ||", pide: "Genera <code>e1 && e2</code> y <code>e1 || e2</code> sin calcular <code>e2</code> cuando no hace falta.", h: ["etiqueta()", "strcmp(operador, \"&&\") == 0 ? \"!\" : \"\"", "if (%s%s) goto %s;", "e2->codigo, t, e2->nombre, etiq"], cod: "corto",
   ok: [[/temporal\s*\(\s*\)/, "Una temporal para el resultado"], [/etiqueta\s*\(\s*\)/, "Una etiqueta"], [/"!"/, "En && se salta si es falso; en ||, si es cierto"], [/e1->nombre[\s\S]*e2->codigo[\s\S]*e2->nombre/, "Primero e1; el código de e2, después del salto"]] },
 { id: "m-borrar", p: "P5", f: "dec_dat.c", t: "lista_borrar (l -- x)", pide: "Devuelve una copia de la lista sin el elemento de la posición <code>x</code>.", h: ["l.tam - 1, \"--\"", "lista_nueva(l.tam - 1)", "if (i != x)", "r.elem[j++] = l.elem[i]"], cod: "lista_borrar",
   ok: [[/lista_comprobar_posicion\s*\(/, "Comprueba la posición"], [/lista_nueva\s*\(\s*l\.tam\s*-\s*1\s*\)/, "Lista nueva con un elemento menos"], [/i\s*!=\s*x|i\s*<\s*x/, "Se salta el elemento x"], [/return\s+r/, "Devuelve la copia"]] },
 { id: "m-concatenar", p: "P5", f: "dec_dat.c", t: "lista_concatenar (l1 ** l2)", pide: "Devuelve una lista nueva con los elementos de <code>l1</code> seguidos de los de <code>l2</code>.", h: ["lista_nueva(l1.tam + l2.tam)", "r.elem[l1.tam + i] = l2.elem[i]"], cod: "concatenar",
   ok: [[/l1\.tam\s*\+\s*l2\.tam/, "Tamaño: la suma"], [/l1\.tam\s*\+\s*i/, "Los de l2, desplazados l1.tam posiciones"], [/return\s+r/, "Devuelve la lista nueva"]] },
];
}
