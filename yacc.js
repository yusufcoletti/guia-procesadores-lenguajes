// Ejercicios de YACC y gramaticas con atributos (relaciones 3, 4 y 5 y ejercicios del tema 7).
// Cada solucion esta compilada con bison y probada por build/probar_yacc.py ("fin" es el lexico y el main de la prueba)
{
const R = String.raw;
// Lexico minimo para las pruebas: cada caracter es un token, sin blancos
const CAR = R`
int yylex(void) { int c; do c = getchar(); while (c == ' ' || c == '\n'); return c == EOF ? 0 : c; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`;

const YACC = [
{ id: "y-cuenta", parte: 2, t: "Contar las letras a", origen: "Relación 4, ejercicio 1", niv: 1,
  pide: "Dada <code>L → A L | A</code>, <code>A → a</code>, escribe la gramática con atributos que calcule cuántas letras hay en la cadena.",
  pistas: ["¿El número sale de los hijos o del padre? Eso decide si el atributo es sintetizado.", "En la recursión: lo que aporta A más lo que ya cuenta la otra L."],
  sol: R`%%
S : L           { printf("%d\n", $1); } ;
L : A L         { $$ = $1 + $2; }
  | A           { $$ = $1; } ;
A : 'a'         { $$ = 1; } ;`,
  porque: "Un solo atributo sintetizado (el número), así que la gramática es <b>S-atribuida</b> y se evalúa al reducir. Se añade <code>S → L</code> para mostrar el resultado una sola vez, en la raíz.",
  ok: [[/L\s*:\s*A\s+L\s*\{[^}]*\$\$\s*=\s*(\$1\s*\+\s*\$2|\$2\s*\+\s*(\$1|1)|1\s*\+\s*\$2)/, "En L → A L se suman los dos"], [/'?a'?\s*\{[^}]*\$\$\s*=\s*1|\|\s*A\s*\{[^}]*\$\$\s*=\s*(1|\$1)/, "El caso base vale 1"]],
  fin: CAR, casos: [["aaaa", "4\n"], ["a", "1\n"]] },

{ id: "y-binario", parte: 2, t: "Número binario a decimal", origen: "Relación 4, ejercicio 2", niv: 2,
  pide: "Con <code>S → L . L | L</code>, <code>L → L B | B</code>, <code>B → 0 | 1</code>, calcula el valor decimal (por ejemplo, <code>101.01</code> es 5,25).",
  pistas: ["Al añadir un bit por la derecha, el valor se duplica y se suma el bit.", "La parte decimal es el mismo número dividido entre 2 elevado a su número de bits: necesitas un segundo atributo."],
  sol: R`%{
#include <stdio.h>
typedef struct { double val; double peso; } atributos;   /* peso = 2^(numero de bits) */
#define YYSTYPE atributos
%}
%%
S : L '.' L     { printf("%g\n", $1.val + $3.val / $3.peso); }
  | L           { printf("%g\n", $1.val); } ;
L : L B         { $$.val = 2 * $1.val + $2.val; $$.peso = 2 * $1.peso; }
  | B           { $$.val = $1.val; $$.peso = 2; } ;
B : '0'         { $$.val = 0; }
  | '1'         { $$.val = 1; } ;`,
  porque: "Dos atributos sintetizados, valor y peso. Para tener más de un atributo por símbolo se redefine <code>YYSTYPE</code> como una estructura, igual que en la práctica 4. La alternativa con <code>%union</code> no sirve aquí tal cual, porque hacen falta los dos a la vez.",
  ok: [[/2\s*\*\s*\$1(\.\w+)?\s*\+\s*\$2/, "L → L B: valor = 2 · L + B"], [/\$3(\.\w+)?\s*\/|\/\s*pow/, "La parte decimal se divide entre 2^bits"], [/struct|union/, "Hay más de un atributo por símbolo"]],
  fin: CAR, casos: [["101.01", "5.25\n"], ["1101", "13\n"], ["0.1", "0.5\n"]] },

{ id: "y-dimensiones", parte: 2, t: "Número de dimensiones de un array", origen: "Relación 4, ejercicio 11", niv: 1,
  pide: "Con <code>L → id | id [ E ]</code>, <code>E → E , R | R</code>, <code>R → id</code>, define <code>numDim</code> para obtener cuántas dimensiones se usan. ¿De qué tipo es el atributo? ¿Para qué más sirve?",
  pistas: ["Una variable simple tiene 0 dimensiones.", "Cada coma añade una."],
  sol: R`%token ID
%%
S : L               { printf("%d\n", $1); } ;
L : ID              { $$ = 0; }
  | ID '[' E ']'    { $$ = $3; } ;
E : E ',' R         { $$ = $1 + 1; }
  | R               { $$ = 1; } ;
R : ID ;`,
  porque: "<code>numDim</code> es <b>sintetizado</b>: sube de los hijos al padre. Sirve para comprobar que la referencia usa tantos índices como dimensiones se declararon (está en la tabla de símbolos) y para generar el cálculo de la dirección del elemento.",
  ok: [[/E\s*:\s*E\s*(','|COMA)\s*R\s*\{[^}]*\$1\s*\+\s*1/, "Cada coma suma una dimensión"], [/\|\s*R\s*\{[^}]*=\s*1/, "Un solo índice: 1"], [/=\s*\$3/, "L toma el valor de E ($3)"]],
  fin: R`
int yylex(void) { int c; do c = getchar(); while (c == ' ' || c == '\n'); if (c == EOF) return 0; return c >= 'a' && c <= 'z' ? ID : c; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["a[i,j,k]", "3\n"], ["a", "0\n"], ["a[i]", "1\n"]] },

{ id: "y-super", parte: 2, t: "La caja del supermercado", origen: "Relación 4, ejercicio 10", niv: 2,
  pide: "Gramática: <code>L → L P | P</code>, <code>P → V importetotal</code>, <code>V → V D | D</code>, <code>D → cantidad preventa precompra importe</code>. Escribe en YACC: (a) comprobar el importe de cada línea y el total de cada ticket; (b) el dinero final de la caja, partiendo de <code>METALICO</code>; (c) el beneficio neto.",
  pistas: ["El importe de la línea sube por D y se acumula en V.", "METALICO y el beneficio son acumulados de todo el proceso: variables globales.", "Con reales, compara con una tolerancia, no con <code>==</code>."],
  sol: R`%{
#include <stdio.h>
#include <math.h>
double METALICO = 100.0, beneficio = 0.0;
#define DISTINTOS(a, b) (fabs((a) - (b)) > 0.005)
%}
%union { double num; }
%token <num> CANTIDAD PREVENTA PRECOMPRA IMPORTE TOTAL
%type  <num> V D
%%
S : L           { printf("Caja: %.2f  Beneficio: %.2f\n", METALICO, beneficio); } ;
L : L P
  | P ;
P : V TOTAL     { if (DISTINTOS($1, $2)) printf("Total incorrecto: %.2f y suma %.2f\n", $2, $1);
                  METALICO += $1; } ;
V : V D         { $$ = $1 + $2; }
  | D           { $$ = $1; } ;
D : CANTIDAD PREVENTA PRECOMPRA IMPORTE
                { $$ = $1 * $2;
                  if (DISTINTOS($$, $4)) printf("Importe incorrecto: %.2f y son %.2f\n", $4, $$);
                  beneficio += $1 * ($2 - $3); } ;`,
  porque: "Lo que pertenece a una línea o a un ticket se <b>sintetiza</b> (<code>D → V → P</code>); lo que es de toda la caja se guarda en variables globales. Se suman los importes calculados, no los leídos, para que un error de una línea no se arrastre al total.",
  ok: [[/\$1\s*\*\s*\$2/, "Importe de la línea = cantidad · precio de venta"], [/V\s*:\s*V\s+D\s*\{[^}]*\$1\s*\+\s*\$2/, "V acumula los importes"], [/METALICO\s*(\+=|=\s*METALICO\s*\+)/, "La caja aumenta con cada ticket"], [/\$2\s*-\s*\$3/, "Beneficio = cantidad · (venta − compra)"]],
  fin: R`
int yylex(void) { static int n = 0; char c; double x; int k = scanf(" %c", &c); if (k != 1) return 0;
  if (c == 'T') { scanf("%lf", &x); yylval.num = x; n = 0; return TOTAL; }
  ungetc(c, stdin); scanf("%lf", &x); yylval.num = x; { int t[] = { CANTIDAD, PREVENTA, PRECOMPRA, IMPORTE }; int r = t[n]; n = (n + 1) % 4; return r; } }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["2 3 1 6  1 5 4 5 T 11  4 1 0.5 4 T 4", "Caja: 115.00  Beneficio: 7.00\n"], ["2 3 1 7 T 6", "Importe incorrecto: 7.00 y son 6.00\nCaja: 106.00  Beneficio: 4.00\n"]] },

{ id: "y-for", parte: 2, t: "Comprobación de tipos de un for", origen: "Relación 4, ejercicio 3", niv: 3,
  pide: "Con <code>S → for id = E to E step E do S | S ; S | o</code> y <code>E → E op_aritmetico E | E op_logico E | num.num | num | true | false | id</code>, comprueba los tipos. El lenguaje <b>no admite coerciones</b>. Di qué necesitas de la tabla de símbolos.",
  pistas: ["De la TS solo necesitas una función que dé el tipo de un identificador (o un tipo de error si no está).", "Un tipo ERROR que se propague evita los mensajes en cascada.", "Ojo con los conflictos: ¿a quién pertenece el <code>;</code> en <code>for ... do o ; o</code>?"],
  sol: R`%{
#include <stdio.h>
enum { ENTERO, REAL, BOOLEANO, ERROR };
int tipo_de(char *id);              /* Consulta la TS: tipo de la variable, o ERROR si no esta declarada */
void error_sem(const char *m);
int num(int t) { return t == ENTERO || t == REAL; }
%}
%union { char *lex; int tipo; }
%token FOR TO STEP DO OTRA
%token <lex> ID
%token <tipo> CONST                 /* num: ENTERO, num.num: REAL, true y false: BOOLEANO */
%type <tipo> E
%left ';'
%nonassoc DO
%left OP_LOGICO
%left OP_ARITMETICO
%%
S : FOR ID '=' E TO E STEP E DO S
        { int t = tipo_de($2);
          if (t != ERROR && $4 != ERROR && $6 != ERROR && $8 != ERROR) {
              if (!num(t)) error_sem("la variable del for debe ser numerica");
              else if ($4 != t || $6 != t || $8 != t) error_sem("los limites y el paso deben ser del tipo de la variable");
          } }
  | S ';' S
  | OTRA ;
E : E OP_ARITMETICO E
        { if ($1 == ERROR || $3 == ERROR) $$ = ERROR;
          else if (num($1) && $1 == $3) $$ = $1;
          else { error_sem("operador aritmetico con tipos incompatibles"); $$ = ERROR; } }
  | E OP_LOGICO E
        { if ($1 == ERROR || $3 == ERROR) $$ = ERROR;
          else if ($1 == BOOLEANO && $3 == BOOLEANO) $$ = BOOLEANO;
          else { error_sem("operador logico con operandos no booleanos"); $$ = ERROR; } }
  | CONST       { $$ = $1; }
  | ID          { $$ = tipo_de($1); } ;`,
  porque: "<code>E.tipo</code> es sintetizado y <code>ERROR</code> se propaga sin volver a avisar (es vuestro <code>DESCONOCIDO</code>). <code>DO</code> se declara después de <code>;</code> para que tenga más precedencia: al ver <code>;</code> tras el cuerpo del for se reduce, y la siguiente sentencia queda fuera del bucle.",
  ok: [[/tipo_de|busca|consulta|TS/i, "Se consulta el tipo del identificador en la TS"], [/BOOLEANO\s*&&\s*\$3\s*==\s*BOOLEANO|\$1\s*==\s*\$3\s*&&\s*\$1\s*==\s*BOOLEANO/, "Los lógicos exigen dos booleanos"], [/\$1\s*==\s*\$3/, "Los aritméticos exigen el mismo tipo (sin coerción)"], [/\$4[\s\S]*\$6[\s\S]*\$8/, "Se comprueban los tres límites ($4, $6 y $8)"]],
  fin: R`
#include <string.h>
#include <stdlib.h>
int tipo_de(char *id) { if (!strcmp(id, "i")) return ENTERO; if (!strcmp(id, "x")) return REAL; if (!strcmp(id, "b")) return BOOLEANO; error_sem("identificador no declarado"); return ERROR; }
void error_sem(const char *m) { printf("%s\n", m); }
int yylex(void) { char s[50]; if (scanf(" %49s", s) != 1) return 0;
  if (!strcmp(s, "for")) return FOR; if (!strcmp(s, "to")) return TO; if (!strcmp(s, "step")) return STEP; if (!strcmp(s, "do")) return DO; if (!strcmp(s, "o")) return OTRA;
  if (!strcmp(s, "+") || !strcmp(s, "*")) return OP_ARITMETICO; if (!strcmp(s, "and")) return OP_LOGICO; if (!strcmp(s, "=") || !strcmp(s, ";")) return s[0];
  if (!strcmp(s, "true") || !strcmp(s, "false")) { yylval.tipo = BOOLEANO; return CONST; }
  if (s[0] >= '0' && s[0] <= '9') { yylval.tipo = strchr(s, '.') ? REAL : ENTERO; return CONST; }
  yylval.lex = strdup(s); return ID; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["for i = 1 to 10 + i step 1 do o ; o", ""], ["for i = 1 to 2.5 step 1 do o", "los limites y el paso deben ser del tipo de la variable\n"], ["for b = 1 to 2 step 1 do o", "la variable del for debe ser numerica\n"], ["for i = z + 1 to true and 1 step 1 do o", "identificador no declarado\noperador logico con operandos no booleanos\n"]] },

{ id: "y-delimitadores", parte: 2, t: "Delimitadores del mismo tipo (ascendente)", origen: "Tema 7, ejercicio 2", niv: 1,
  pide: "Con <code>Lis → Ini elem Mas Fin</code>, <code>Mas → sep elem Mas | λ</code>, <code>Ini → ( | [</code>, <code>Fin → ) | ]</code>, calcula <code>Lis.ok</code>: 1 si se abre y se cierra con el mismo tipo de delimitador. Solo atributos enteros y acciones al final de las reglas.",
  pistas: ["Codifica cada tipo de delimitador con un entero.", "En <code>Lis</code> tienes a la vez <code>Ini</code> ($1) y <code>Fin</code> ($4)."],
  sol: R`%token ELEM
%%
S   : Lis               { printf("%d\n", $1); } ;
Lis : Ini ELEM Mas Fin  { $$ = ($1 == $4); } ;
Mas : ',' ELEM Mas
    | ;
Ini : '('               { $$ = 0; }
    | '['               { $$ = 1; } ;
Fin : ')'               { $$ = 0; }
    | ']'               { $$ = 1; } ;`,
  porque: "<code>Ini</code> y <code>Fin</code> sintetizan un código y se comparan en el padre, que los ve a los dos. <code>Mas</code> no necesita atributos.",
  ok: [[/\$1\s*==\s*\$4|\$4\s*==\s*\$1/, "Se comparan $1 (Ini) y $4 (Fin)"], [/'\('\s*\{[^}]*=\s*0[\s\S]*'\)'\s*\{[^}]*=\s*0|'\('\s*\{[^}]*=\s*1[\s\S]*'\)'\s*\{[^}]*=\s*1/, "Apertura y cierre del mismo tipo tienen el mismo código"]],
  fin: R`
int yylex(void) { int c; do c = getchar(); while (c == ' ' || c == '\n'); if (c == EOF) return 0; return c >= 'a' && c <= 'z' ? ELEM : c; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["(a,b)", "1\n"], ["[a,b,c)", "0\n"], ["[a]", "1\n"]] },

{ id: "y-contexto", parte: 2, t: "Contexto izquierdo: $0 y $-1", origen: "Tema 7, ejercicio 3", niv: 3,
  pide: "Ahora <code>Lis → Ini elem Mas</code>, <code>Mas → sep elem Mas | Fin</code>, y también hay llaves. Llama a <code>trata_error()</code> <b>desde la producción <code>Mas → Fin</code></b> si el cierre no es del tipo de la apertura.",
  pistas: ["Al reducir <code>Mas → Fin</code>, <code>Ini</code> está enterrado en la pila a una distancia que depende del número de elementos.", "Usa no terminales vacíos (marcadores) que vayan copiando el valor, para que siempre esté justo debajo de <code>Mas</code>.", "<code>$0</code> es el símbolo que hay justo antes en la pila; <code>$-1</code>, el anterior a ese."],
  sol: R`%token ELEM
%%
Lis : Ini ELEM M1 Mas ;
M1  :                   { $$ = $-1; } ;     /* En la pila: Ini ELEM  ->  $0 = ELEM, $-1 = Ini */
Mas : ',' ELEM M2 Mas
    | Fin               { if ($0 != $1) trata_error(); } ;   /* $0 = el marcador que hay debajo */
M2  :                   { $$ = $-2; } ;     /* En la pila: marcador ',' ELEM  ->  $-2 = marcador */
Ini : '(' { $$ = 0; }  | '[' { $$ = 1; }  | '{' { $$ = 2; } ;
Fin : ')' { $$ = 0; }  | ']' { $$ = 1; }  | '}' { $$ = 2; } ;`,
  porque: "El tipo de apertura es un atributo <b>heredado</b> por <code>Mas</code>. Un analizador ascendente no tiene heredados, pero la gramática es <b>L-atribuida</b>, así que se puede evaluar: los marcadores copian el valor para que siempre quede en <code>$0</code>. Es lo que hace Bison por dentro con las acciones a mitad de regla.",
  ok: [[/\$0/, "Mas → Fin usa el contexto izquierdo ($0)"], [/\$-1/, "El primer marcador copia Ini con $-1"], [/\$-2/, "El marcador de la recursión copia el anterior con $-2"], [/trata_error/, "Se llama a trata_error()"]],
  antes: R`%{
#include <stdio.h>
void trata_error(void) { printf("delimitadores distintos\n"); }
%}
`, fin: R`
int yylex(void) { int c; do c = getchar(); while (c == ' ' || c == '\n'); if (c == EOF) return 0; return c >= 'a' && c <= 'z' ? ELEM : c; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["(a,b,c)", ""], ["{a,b,c]", "delimitadores distintos\n"], ["[a]", ""], ["[a)", "delimitadores distintos\n"]] },

{ id: "y-profundidad", parte: 2, t: "Nivel de profundidad de paréntesis", origen: "Tema 7, ejercicio 5", niv: 3,
  pide: "Con <code>S → ( A )</code>, <code>A → ( A A ) | x</code>: (A) calcula en <code>S.mnp</code> el máximo nivel de profundidad; (B) muestra, en cada <code>x</code>, el nivel en el que está. Escribe las dos versiones en una sola gramática.",
  pistas: ["(A) es sintetizado: 1 + el máximo de los hijos.", "(B) es heredado: el nivel baja del padre a los hijos. Marcadores otra vez.", "Debajo de cada <code>A</code> en la pila tiene que haber siempre un marcador con su nivel."],
  sol: R`%%
S  : '(' M1 A ')'           { printf("maximo %d\n", $3 + 1); } ;
A  : '(' M2 A M3 A ')'      { $$ = 1 + ($3 > $5 ? $3 : $5); }
   | 'x'                    { printf("x a nivel %d\n", $0); $$ = 0; } ;
M1 :                        { $$ = 1; } ;           /* Dentro del primer parentesis: nivel 1 */
M2 :                        { $$ = $-1 + 1; } ;     /* marcador '('  ->  un nivel mas */
M3 :                        { $$ = $-1; } ;         /* M2 A  ->  el mismo nivel para el segundo A */`,
  porque: "Resume la diferencia entre los dos tipos: el máximo <b>sube</b> (sintetizado, en <code>$$</code>) y el nivel <b>baja</b> (heredado, en los marcadores, y se lee con <code>$0</code>). Al meter marcadores, la numeración cambia: el segundo <code>A</code> pasa a ser <code>$5</code>.",
  ok: [[/\$0/, "El nivel se lee del contexto izquierdo en A → x"], [/1\s*\+\s*\(?|\+\s*1/, "Cada paréntesis suma 1"], [/>|max/i, "Se toma el máximo de los dos hijos"], [/\$-1/, "Los marcadores heredan el nivel"]],
  fin: CAR, casos: [["((xx))", "x a nivel 2\nx a nivel 2\nmaximo 2\n"], ["((x(xx)))", "x a nivel 2\nx a nivel 3\nx a nivel 3\nmaximo 3\n"]] },

{ id: "y-tipos", parte: 2, t: "Tipos con operadores asociativos por la derecha", origen: "Tema 7, ejercicio 9", niv: 3,
  pide: "Con <code>E → X M</code>, <code>X → litV | litW | ( E )</code>, <code>M → O E | λ</code>, <code>O → opA | opB</code>, calcula <code>E.t</code> (V, W o ERROR). <code>opA</code> exige dos operandos iguales y ese es el tipo; <code>opB</code> da siempre W, salvo que un operando sea ERROR. Acciones solo al final.",
  pistas: ["<code>M</code> necesita dos atributos: qué operador hay (o ninguno) y el tipo de lo que queda a la derecha.", "La comprobación se hace en <code>E → X M</code>, donde están los dos operandos."],
  sol: R`%{
#include <stdio.h>
enum { V, W, ERROR };                       /* Tipos */
enum { NADA, OPA, OPB };                    /* Operador que precede al segundo operando */
typedef struct { int t, op; } atributos;
#define YYSTYPE atributos
%}
%%
S : E           { printf("%s\n", $1.t == V ? "V" : $1.t == W ? "W" : "ERROR"); } ;
E : X M         { if ($2.op == NADA) $$.t = $1.t;
                  else if ($1.t == ERROR || $2.t == ERROR) $$.t = ERROR;
                  else if ($2.op == OPB) $$.t = W;
                  else $$.t = ($1.t == $2.t) ? $1.t : ERROR; } ;
X : 'v'         { $$.t = V; }
  | 'w'         { $$.t = W; }
  | '(' E ')'   { $$.t = $2.t; } ;
M : O E         { $$.op = $1.op; $$.t = $2.t; }
  |             { $$.op = NADA; } ;
O : 'A'         { $$.op = OPA; }
  | 'B'         { $$.op = OPB; } ;`,
  porque: "La gramática ya da la asociatividad por la derecha: a la derecha del operador hay una <code>E</code> completa. <code>M</code> sube el operador y el tipo, y se decide en <code>E → X M</code>. Con <code>litW opA litV opB litV</code> se calcula primero <code>litV opB litV</code> = W, y luego W opA W = W.",
  ok: [[/M\s*:\s*O\s+E\s*\{[\s\S]*?\$1[\s\S]*?\$2/, "M sintetiza el operador y el tipo"], [/ERROR/, "ERROR se propaga"], [/\$1(\.\w+)?\s*==\s*\$2(\.\w+)?/, "opA exige tipos iguales"]],
  fin: CAR, casos: [["vAv", "V\n"], ["wAvBv", "W\n"], ["(wAv)Bv", "ERROR\n"], ["v", "V\n"]] },

{ id: "y-errores", parte: 1, t: "Producciones de error", origen: "Relación 3, ejercicio 20", niv: 2,
  pide: "Sobre la gramática del ejercicio 20 (<code>programa : PRINCIPAL bloque</code>, <code>bloque : INICIOBLOQUE sentencias FINBLOQUE</code>…), escribe las producciones de error para recuperarse de: (a) un error en <code>expresion</code>; (b) un error en el token <code>COMA</code>; (c) un error en el token <code>PCOMA</code>.",
  pistas: ["La producción de error se pone en el no terminal que contiene el fallo.", "Si el token mal escrito es <code>COMA</code>, <code>error</code> ocupa su sitio."],
  sol: R`%token PRINCIPAL INICIOBLOQUE FINBLOQUE PCOMA IDENTIFICADOR ABREPARENT CIERRAPARENT COMA ASIGNACION CONSTANTE
%left OPBIN
%left OPUNABIN
%%
programa       : PRINCIPAL bloque ;
bloque         : INICIOBLOQUE sentencias FINBLOQUE ;
sentencias     : sentencias sentencia PCOMA
               | sentencia PCOMA
               | sentencias sentencia error PCOMA   { yyerrok; }    /* (c) */
               | sentencia error PCOMA              { yyerrok; } ;  /* (c) */
sentencia      : bloque | sentencia_asig | subprograma ;
subprograma    : IDENTIFICADOR ABREPARENT lista_expr CIERRAPARENT ;
lista_expr     : lista_expr COMA expresion
               | lista_expr error expresion     { yyerrok; }    /* (b) */
               | expresion ;
sentencia_asig : IDENTIFICADOR ASIGNACION expresion ;
expresion      : ABREPARENT expresion CIERRAPARENT
               | expresion OPUNABIN expresion
               | expresion OPBIN expresion
               | OPUNABIN expresion
               | IDENTIFICADOR
               | CONSTANTE
               | error ;                                        /* (a) */`,
  porque: "<code>expresion : error</code> no lleva símbolo de sincronización, así que se reanuda con un seguidor de <code>expresion</code>. En (b), <code>error</code> ocupa el sitio del token equivocado y se reanuda con la siguiente expresión. En (c) se descarta la entrada hasta el siguiente <code>PCOMA</code>: con <code>sentencia error</code> a secas, el token equivocado seguiría en la entrada y el análisis abortaría (comprobado con bison). <code>yyerrok</code> termina el modo de recuperación: sin él, Bison no avisa de otro error hasta desplazar tres tokens. En (a) no se pone a propósito: allí todavía no se ha consumido el token que falla, así que el mismo error se mostraría dos veces. Con (a) y (b) a la vez, un fallo en la coma puede dar dos mensajes, porque las dos producciones pueden recogerlo. Se ha quitado <code>sentencia : expresion</code> para no añadir conflictos que no vienen al caso.",
  ok: [[/expresion\s*:[^;]*\|\s*error/, "(a) expresion : error"], [/lista_expr\s+error\s+expresion/, "(b) lista_expr : lista_expr error expresion"], [/sentencia\s+error/, "(c) error tras sentencia, donde debería estar PCOMA"]],
  conflictos: true, fin: R`
#include <stdio.h>
int yylex(void) { int c; do c = getchar(); while (c == ' ' || c == '\n'); switch (c) { case EOF: return 0; case 'P': return PRINCIPAL; case '{': return INICIOBLOQUE; case '}': return FINBLOQUE; case ';': return PCOMA; case '(': return ABREPARENT; case ')': return CIERRAPARENT; case ',': return COMA; case '=': return ASIGNACION; case '*': return OPBIN; case '+': return OPUNABIN; } return c >= '0' && c <= '9' ? CONSTANTE : c >= 'a' && c <= 'z' ? IDENTIFICADOR : 999; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { printf("fin %d\n", yyparse()); return 0; }`, casos: [["P { a = 1 + 2 ; f ( a , 3 ) ; }", "fin 0\n"], ["P { a = 1 + * ; b = 2 ; }", "syntax error\nfin 0\n"], ["P { f ( a . 3 ) ; b = 2 ; }", "syntax error\nsyntax error\nfin 0\n"], ["P { a = 1 . b = 2 ; c = 3 ; }", "syntax error\nfin 0\n"]] },

{ id: "y-log", parte: 2, t: "El log del firewall", origen: "Relación 4, ejercicio 8", niv: 2,
  pide: "Cada entrada es <code>IPSOURCE fechahora HOSTNAME MESSAGE ACCESS</code>. (a) Recupérate de un error en cualquier valor de <code>fechahora</code>, <code>HOSTNAME</code> o <code>MESSAGE</code>. (b) Cuenta las entradas erróneas. (c) Para cada IP, cuenta los accesos denegados.",
  pistas: ["Un <code>ACCESS</code> cierra cada entrada: es el símbolo de sincronización natural.", "Las funciones sobre la lista de IP solo hay que declararlas, no implementarlas."],
  sol: R`%{
#include <stdio.h>
int erroneas = 0;
void apunta_denegado(char *ip);     /* Busca la IP en la lista (la inserta si no esta) y suma 1 */
void muestra_ips(void);             /* Recorre la lista: IP y numero de accesos denegados */
%}
%union { char *cad; int permitido; }
%token <cad> IPSOURCE
%token <permitido> ACCESS           /* 1: ACCEPT, 0: DENY */
%token HOSTNAME MESSAGE MONTH DAY YEAR HOUR MIN
%%
inicio      : archivo_log                       { printf("Erroneas: %d\n", erroneas); muestra_ips(); } ;
archivo_log : archivo_log datos_log
            | datos_log ;
datos_log   : IPSOURCE fechahora HOSTNAME MESSAGE ACCESS
                                                { if (!$5) apunta_denegado($1); }
            | IPSOURCE error ACCESS             { erroneas++; yyerrok; } ;
fechahora   : MONTH DAY YEAR HOUR MIN ;`,
  porque: "<code>A : α error w</code>: Bison saca símbolos hasta el estado que puede desplazar <code>error</code> (el que viene tras <code>IPSOURCE</code>) y descarta la entrada hasta <code>ACCESS</code>. Una sola producción cubre los tres campos. Las entradas erróneas no se cuentan como denegadas porque su contenido no es fiable; si el profesor quiere lo contrario, basta con usar <code>$3</code>.",
  ok: [[/IPSOURCE\s+error\s+ACCESS/, "Se sincroniza con ACCESS"], [/\+\+|\+=\s*1/, "Se cuentan las erróneas"], [/yyerrok/, "yyerrok cierra la recuperación"], [/\$5/, "Solo se apunta la IP si el acceso ($5) es DENY"]],
  fin: R`
#include <string.h>
#include <stdlib.h>
static struct { char *ip; int n; } l[50]; static int nl = 0;
void apunta_denegado(char *ip) { for (int i = 0; i < nl; i++) if (!strcmp(l[i].ip, ip)) { l[i].n++; return; } l[nl].ip = ip; l[nl++].n = 1; }
void muestra_ips(void) { for (int i = 0; i < nl; i++) printf("%s %d\n", l[i].ip, l[i].n); }
int yylex(void) { char s[50]; if (scanf(" %49s", s) != 1) return 0; switch (s[0]) { case 'I': yylval.cad = strdup(s); return IPSOURCE; case 'h': return HOSTNAME; case 'm': return MESSAGE; case 'M': return MONTH; case 'D': return DAY; case 'Y': return YEAR; case 'H': return HOUR; case 'N': return MIN; } yylval.permitido = s[2] == 'k'; return s[0] == '!' ? ACCESS : 999; }
void yyerror(const char *s) { (void) s; }
int main(void) { return yyparse(); }`, casos: [["I1 M D Y H N h m !no I2 M D Y H N h m !ok I1 M D Y H N h m !no I2 M D h m !no I2 M D Y H N h m !no", "Erroneas: 1\nI1 2\nI2 1\n"]] },

{ id: "y-cuartetos", parte: 2, t: "Traducir asignaciones a cuartetos", origen: "Relación 5, ejercicio 3", niv: 2,
  pide: "Con <code>S → id := E</code>, <code>E → E + T | T</code>, <code>T → T * F | F</code>, <code>F → id | num | ( E )</code>, genera cuartetos: (a) normales; (b) sin sobrecarga, con <code>sum_ent</code>, <code>mul_ent</code>, <code>sum_real</code> y <code>mul_real</code> según el tipo. No hay coerciones.",
  pistas: ["Cada expresión sintetiza <code>lugar</code>: dónde está su valor.", "Para (b) hace falta también <code>tipo</code>.", "Es lo mismo que <code>nombre</code> en vuestra práctica 5."],
  sol: R`%{
#include <stdio.h>
#include <stdlib.h>
typedef struct { char *lugar; int real; } atributos;    /* real: 0 = entero, 1 = real */
#define YYSTYPE atributos
char *tempnuevo(void);
void emite(const char *op, char *a, char *b, char *r) { printf("(%s, %s, %s, %s)\n", op, a, b, r); }
void opera(atributos *res, const char *ent, const char *real, atributos a, atributos b) {
    if (a.real != b.real) printf("error: tipos distintos\n");
    res->lugar = tempnuevo();
    res->real = a.real;
    emite(a.real ? real : ent, a.lugar, b.lugar, res->lugar);
}
%}
%token ID NUM ASIG
%%
S : ID ASIG E       { emite(":=", $3.lugar, "--", $1.lugar); } ;
E : E '+' T         { opera(&$$, "sum_ent", "sum_real", $1, $3); }
  | T ;
T : T '*' F         { opera(&$$, "mul_ent", "mul_real", $1, $3); }
  | F ;
F : ID
  | NUM
  | '(' E ')'       { $$ = $2; } ;`,
  porque: "Al reducir <code>E → E + T</code> los dos operandos ya tienen su valor en <code>lugar</code>, así que basta con emitir un cuarteto. Las reglas sin acción copian <code>$1</code>. Para (a) se emite directamente <code>+</code> o <code>*</code>. Aquí los cuartetos se escriben en el momento; en las diapositivas se acumulan en <code>codigo</code>, que es más flexible.",
  ok: [[/tempnuevo\s*\(|temporal\s*\(/, "Cada operación guarda su resultado en una temporal nueva"], [/ASIG\s+E\s*\{|:=\s*E\s*\{/, "La asignación emite el cuarteto final"], [/'\('\s*E\s*'\)'\s*\{\s*\$\$[\w.]*\s*=\s*\$2/, "( E ) copia $2"], [/_real|real/, "Se elige la operación según el tipo"]],
  fin: R`
#include <string.h>
#include <ctype.h>
char *tempnuevo(void) { static int n = 0; char *s = malloc(12); sprintf(s, "t%d", ++n); return s; }
int yylex(void) { char s[50]; if (scanf(" %49s", s) != 1) return 0; if (!strcmp(s, ":=")) return ASIG; if (isalpha(s[0])) { yylval.lugar = strdup(s); yylval.real = s[0] == 'x'; return ID; } if (isdigit(s[0])) { yylval.lugar = strdup(s); yylval.real = strchr(s, '.') != NULL; return NUM; } return s[0]; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["a := 2 * ( b + c )", "(sum_ent, b, c, t1)\n(mul_ent, 2, t1, t2)\n(:=, t2, --, a)\n"], ["x := x + 2.5 * x2", "(mul_real, 2.5, x2, t1)\n(sum_real, x, t1, t2)\n(:=, t2, --, x)\n"]] },

{ id: "y-forc", parte: 2, t: "Traducir el for de C", origen: "Relación 5, ejercicio 8", niv: 3,
  pide: "Traduce <code>for (e1; e2; e3) S</code> a código de tres direcciones, sabiendo que equivale a <code>e1; while (e2) { S; e3; }</code>. Las expresiones tienen los atributos <code>lugar</code> y <code>codigo</code>.",
  pistas: ["Escribe primero el esquema en papel: e1, etiqueta, e2, salto si falso, S, e3, volver, etiqueta de salida.", "<code>e3</code> se lee antes que <code>S</code>, pero se ejecuta después. ¿Qué método lo permite: emitir directamente o acumular en <code>codigo</code>?"],
  sol: R`%{
#include <stdio.h>
typedef struct { char *lugar, *codigo; } atributos;
#define YYSTYPE atributos
char *etiqnueva(void);
char *gen(const char *formato, ...);        /* Como printf, pero devuelve la cadena */
%}
%token FOR EXP OTRAS
%%
P : S               { printf("%s", $1.codigo); } ;
S : FOR '(' EXP ';' EXP ';' EXP ')' S
        { char *comienzo = etiqnueva(), *despues = etiqnueva();
          $$.codigo = gen("%s%s:\n%sif %s = 0 goto %s\n%s%sgoto %s\n%s:\n",
                          $3.codigo,                            /* e1 */
                          comienzo, $5.codigo,                  /* e2 */
                          $5.lugar, despues,
                          $9.codigo,                            /* S */
                          $7.codigo,                            /* e3 */
                          comienzo, despues); }
  | OTRAS ;`,
  porque: "Es el motivo de que las diapositivas usen el atributo <code>codigo</code>: con el código guardado en una cadena se puede escribir <code>e3</code> <b>después</b> de <code>S</code>, aunque se haya leído antes. Emitiendo sobre la marcha harían falta saltos de más. En vuestra P5 las expresiones también llevan <code>codigo</code> por algo parecido: el <code>while</code> escribe la etiqueta antes que la condición.",
  ok: [[/etiqnueva\s*\(\)[\s\S]*etiqnueva\s*\(\)|etiqueta\s*\(\)[\s\S]*etiqueta\s*\(\)/, "Dos etiquetas nuevas"], [/\$9(\.\w+)?[\s\S]*\$7/, "El código de S ($9) va antes que el de e3 ($7)"], [/goto[\s\S]*goto/, "Salto de salida y salto de vuelta"], [/\$5\.lugar/, "Se comprueba el valor de e2"]],
  fin: R`
#include <string.h>
#include <stdlib.h>
#include <stdarg.h>
char *gen(const char *f, ...) { va_list a; char *s = malloc(4000); va_start(a, f); vsnprintf(s, 4000, f, a); va_end(a); return s; }
char *etiqnueva(void) { static int n = 0; return gen("L%d", ++n); }
int yylex(void) { static const char *l[] = { "t1", "t2", "t3" }, *c[] = { "i := 0\n", "t2 := i < n\n", "i := i + 1\n" }; static int k = 0; int x; do x = getchar(); while (x == ' ' || x == '\n'); if (x == EOF) return 0; if (x == 'F') return FOR; if (x == 'e') { yylval.lugar = (char *) l[k]; yylval.codigo = (char *) c[k++]; return EXP; } if (x == 'S') { yylval.codigo = "s := s + i\n"; return OTRAS; } return x; }
void yyerror(const char *s) { printf("%s\n", s); }
int main(void) { return yyparse(); }`, casos: [["F(e;e;e)S", "i := 0\nL1:\nt2 := i < n\nif t2 = 0 goto L2\ns := s + i\ni := i + 1\ngoto L1\nL2:\n"]] },
];
const g = typeof window !== "undefined" ? window : globalThis;
g.PL = g.PL || {}; g.PL.YACC = YACC;
}
