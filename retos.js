// Retos de modificación sobre la práctica 5. Cada solución ("cambios") está compilada con flex, bison y gcc
// y probada con "prueba" y "mal" por build/probar.py. a = texto original, n = texto nuevo, f = fichero.
{
const R = String.raw;
const L = "lexico.l", Y = "traductor.y", S = "SemanticoGest.c", SH = "SemanticoGest.h", G = "GenCodigo.c", GH = "GenCodigo.h", TH = "TS.h", T = "TS.c", D = "dec_dat.c";

const RETOS = [
/* ============================== NIVEL 1 ============================== */
{ id: "distinto", niv: 1, t: "Aceptar <> además de !=", fases: ["lex"],
  pide: "Haz que el lenguaje acepte también <code>&lt;&gt;</code> como operador «distinto de», con el mismo significado que <code>!=</code>.",
  pistas: ["¿Hay algún token que ya tenga esa misión sintáctica? Mira qué devuelve <code>!=</code>.", "Mismo token y mismo atributo: el sintáctico, el semántico y la generación ni se enteran."],
  porque: "Tiene la misma misión sintáctica que <code>!=</code>, así que comparte token (<code>OP_IGUALDAD</code>) y atributo (1). Es la ventaja del máximo nivel de abstracción: solo cambia una línea del léxico. No choca con <code>&lt;</code>, porque flex se queda con la coincidencia más larga.",
  cambios: [{ f: L, a: R`"!="                { yylval.atrib = 1; return OP_IGUALDAD; }`, n: R`"!="                { yylval.atrib = 1; return OP_IGUALDAD; }
"<>"                { yylval.atrib = 1; return OP_IGUALDAD; }` }],
  ok: [[0, /"<>"/, "Hay una regla con el patrón \"<>\""], [0, /"<>"[^\n]*yylval\.atrib\s*=\s*1/, "Devuelve el atributo 1, el mismo que !="], [0, /"<>"[^\n]*return\s+OP_IGUALDAD/, "Devuelve el token OP_IGUALDAD"]],
  prueba: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a = 3;
    if (a <> 3) { out "distinto\\n"; } else { out "igual\\n"; }
    if (a <> 4) { out "distinto\\n"; }
}
`, out: "igual\ndistinto\n" } },

{ id: "outln", niv: 1, t: "Sentencia outln (salida con salto de línea)", fases: ["lex", "sin", "cod"],
  pide: "Añade <code>outln e1, e2, ...;</code>, que hace lo mismo que <code>out</code> y al terminar escribe un salto de línea.",
  pistas: ["Necesitas un token nuevo: tiene la misma estructura que <code>out</code>, pero se traduce distinto. También podrías usar un único token con atributo.", "En la gramática basta otra alternativa de <code>sentencia_salida</code>.", "Ya existe una función que genera el código de escribir una cadena: <code>gen_salida_cadena</code>. El lexema que recibe lleva las comillas incluidas."],
  porque: "La acción va al final de la regla: cuando se ejecuta, los <code>elemento_salida</code> ya se han reducido y su código está escrito, así que el salto sale el último. Se reutiliza <code>gen_salida_cadena</code> con el lexema <code>\"\\n\"</code>, comillas incluidas.",
  cambios: [{ f: L, a: R`"out"               { return OUT; }`, n: R`"out"               { return OUT; }
"outln"             { return OUTLN; }` },
  { f: Y, a: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN`, n: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT OUTLN RETURN` },
  { f: Y, a: R`sentencia_salida        : OUT lista_salida PUNTO_COMA
                        ;`, n: R`sentencia_salida        : OUT lista_salida PUNTO_COMA
                        | OUTLN lista_salida PUNTO_COMA     { gen_salida_cadena("\"\\n\""); }
                        ;` }],
  ok: [[0, /"outln"[^\n]*return\s+OUTLN/, "El léxico reconoce outln"], [1, /%token[^\n]*OUTLN/, "El token está declarado con %token"], [2, /\|\s*OUTLN\s+lista_salida\s+PUNTO_COMA/, "Hay una alternativa nueva en sentencia_salida"], [2, /gen_salida_cadena\s*\(\s*"\\"\\\\n\\""\s*\)/, "La acción escribe la cadena \"\\n\" con sus comillas"]],
  prueba: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a = 3;
    outln "a = ", a;
    out a + 1;
    outln "!";
}
`, out: "a = 3\n4!\n" } },

{ id: "in-texto", niv: 1, t: "Mensaje dentro de in", fases: ["sin", "cod"],
  pide: "Permite cadenas en la entrada, para escribir <code>in \"Introduce n: \", n;</code> en vez de un <code>out</code> y un <code>in</code>.",
  pistas: ["Sepáralo: un no terminal <code>elemento_entrada</code> que sea un identificador o una cadena.", "La acción de la cadena es la misma que en <code>elemento_salida</code>."],
  porque: "Al sacar el elemento a su propio no terminal no hay que repetir las acciones en las dos alternativas de la lista. No hace falta tocar el léxico (<code>CADENA</code> ya existe) ni el semántico (una cadena no tiene nada que comprobar).",
  cambios: [{ f: Y, a: R`variables_entrada       : variables_entrada COMA IDENTIFICADOR  { comprobar_entrada($3.lexema, @3.first_line);
                                                                  gen_entrada($3.lexema); }
                        | IDENTIFICADOR                         { comprobar_entrada($1.lexema, @1.first_line);
                                                                  gen_entrada($1.lexema); }
                        ;`, n: R`variables_entrada       : variables_entrada COMA elemento_entrada
                        | elemento_entrada
                        ;

elemento_entrada        : IDENTIFICADOR                     { comprobar_entrada($1.lexema, @1.first_line);
                                                              gen_entrada($1.lexema); }
                        | CADENA                            { gen_salida_cadena($1.lexema); }
                        ;` }],
  ok: [[0, /CADENA[^|;]*gen_salida_cadena\s*\(\s*\$\d\.lexema\s*\)/, "Una alternativa con CADENA genera la escritura del texto"], [0, /comprobar_entrada\s*\(/, "Se mantiene la comprobación de la variable"], [0, /gen_entrada\s*\(/, "Se mantiene la lectura de la variable"]],
  prueba: { src: `Program: {
    BeginVar
        int n; float x;
    EndVar
    in "n: ", n, " x: ", x;
    out n * 2, " ", x, "\\n";
}
`, in: "21 2.5\n", out: "n:  x: 42 2.5\n" } },

{ id: "llamada-sentencia", niv: 1, t: "Llamar a una función como sentencia", fases: ["sin", "cod"],
  pide: "Ahora una función solo se puede llamar dentro de una expresión. Permite <code>saluda(3);</code> como sentencia, sin usar el valor que devuelve.",
  pistas: ["<code>llamada_funcion</code> ya comprueba los argumentos y deja en <code>$1.codigo</code> todo lo que hace falta: la temporal y la llamada.", "Solo falta escribir ese código. Mira qué hacen <code>abrir_calculo</code> y <code>cerrar_calculo</code>."],
  porque: "<code>llamada_funcion</code> sintetiza <code>codigo</code> con la llamada ya hecha sobre una temporal. <code>abrir_calculo</code> abre un bloque y lo escribe, y <code>cerrar_calculo</code> lo cierra. No hay conflicto con la asignación: tras <code>IDENTIFICADOR</code> el siguiente token (<code>=</code>, <code>(</code>, <code>&gt;&gt;</code>) decide.",
  cambios: [{ f: Y, a: R`                        | sentencia_incr_decr
                        | error
                        ;`, n: R`                        | sentencia_incr_decr
                        | llamada_funcion PUNTO_COMA        { gen_sentencia_llamada(&$1); }
                        | error
                        ;` },
  { f: GH, a: R`void gen_return(const atributos *e);`, n: R`void gen_return(const atributos *e);
void gen_sentencia_llamada(const atributos *llamada);` },
  { f: G, a: R`// lista >>;  lista <<;  $lista;  La funcion de dec_dat.c recibe la direccion de la variable`, n: R`// f(a1, a2, ...);  El codigo de la llamada ya la hace; el valor devuelto queda en una temporal sin usar
void gen_sentencia_llamada(const atributos *llamada) {
    abrir_calculo(llamada);
    cerrar_calculo(llamada);
}

// lista >>;  lista <<;  $lista;  La funcion de dec_dat.c recibe la direccion de la variable` }],
  ok: [[0, /llamada_funcion\s+PUNTO_COMA/, "sentencia admite llamada_funcion seguida de ;"], [0, /llamada_funcion\s+PUNTO_COMA\s*\{[^}]*\$1/, "La acción usa los atributos de la llamada ($1)"], [2, /abrir_calculo\s*\(|emitir_codigo\s*\(/, "Se escribe el código que calcula la llamada"]],
  prueba: { src: `Program: {
    int saluda(int veces) {
        while (veces > 0) { out "hola "; --veces; }
        out "\\n";
        return 0;
    }
    saluda(3);
    saluda(1);
}
`, out: "hola hola hola \nhola \n" },
  mal: { src: `Program: {
    int f(int n) { return n; }
    f(2.5);
    g(1);
}
`, err: ["[Linea 3] Error semantico: el argumento 1 de la llamada a 'f' es de tipo float y el parametro 'n' es de tipo int", "[Linea 4] Error semantico: funcion 'g' no declarada en este ambito"] } },

/* ============================== NIVEL 2 ============================== */
{ id: "elseif", niv: 2, t: "Encadenar else if", fases: ["sin"],
  pide: "Permite <code>if (a) {...} else if (b) {...} else {...}</code>. Ahora mismo da error sintáctico, porque tras <code>else</code> va siempre un bloque.",
  pistas: ["Lo que puede ir detrás del <code>else</code> es un bloque o… otra sentencia if.", "Las acciones no cambian: el descriptor de etiquetas de cada if está en su propio <code>$1</code>."],
  porque: "El <code>else</code> admite ahora otra <code>sentencia_if</code>. Las etiquetas del if interior no pisan las del exterior, porque cada una está en los atributos de su <code>cabecera_if</code>, en la pila de Bison. Sigue sin haber <i>else colgante</i>: la parte <code>then</code> todavía lleva llaves.",
  cambios: [{ f: Y, a: R`                        | cabecera_if bloque ELSE           { gen_else(&$1); }
                          bloque                            { gen_fin_if(&$1, 1); }
                        ;`, n: R`                        | cabecera_if bloque ELSE           { gen_else(&$1); }
                          parte_else                        { gen_fin_if(&$1, 1); }
                        ;

parte_else              : bloque
                        | sentencia_if
                        ;` }],
  ok: [[0, /:\s*bloque\s*\|\s*sentencia_if|:\s*sentencia_if\s*\|\s*bloque/, "Hay un no terminal que es un bloque o una sentencia_if"], [0, /ELSE\s*\{\s*gen_else\s*\(\s*&\$1\s*\)\s*;\s*\}/, "Se conserva la acción a mitad de regla gen_else(&$1)"], [0, /gen_fin_if\s*\(\s*&\$1\s*,\s*1\s*\)/, "Se conserva gen_fin_if(&$1, 1) al final"]],
  prueba: { src: `Program: {
    BeginVar
        int n;
    EndVar
    n = 0;
    while (n < 4) {
        if (n == 0) { out "cero "; }
        else if (n == 1) { out "uno "; }
        else if (n == 2) { out "dos "; }
        else { out "muchos\\n"; }
        ++n;
    }
}
`, out: "cero uno dos muchos\n" } },

{ id: "if-sin-llaves", niv: 2, t: "if sin llaves: el else colgante", fases: ["sin"],
  pide: "Permite que el cuerpo del <code>if</code> y del <code>else</code> sea cualquier sentencia, no solo un bloque. Bison dará un conflicto desplaza/reduce: resuélvelo como pide el guion (apartado 3.4.1).",
  pistas: ["Cambia <code>bloque</code> por <code>sentencia</code> en las dos alternativas y ejecuta bison: verás el conflicto.", "Con <code>if (a) if (b) x; else y;</code>, al llegar a <code>else</code> se puede desplazar o reducir. ¿A qué if debe pertenecer?", "Token ficticio <code>THEN</code> con menos precedencia que <code>ELSE</code>, y <code>%prec THEN</code> en la regla sin else."],
  porque: "Al ver <code>ELSE</code>, Bison compara la precedencia de la regla (la de <code>THEN</code>, por <code>%prec</code>) con la del token. Como <code>ELSE</code> tiene más, desplaza, y el else se asocia al if más cercano. Es lo que Bison haría por defecto, pero así el conflicto queda resuelto y no solo ignorado: con <code>%expect 0</code> ni siquiera compilaría.",
  cambios: [{ f: Y, a: R`/* Precedencia y asociatividad de los operadores, de menor a mayor */`, n: R`/* THEN es un token ficticio con menos precedencia que ELSE: ante un ELSE se desplaza */
%precedence THEN
%precedence ELSE

/* Precedencia y asociatividad de los operadores, de menor a mayor */` },
  { f: Y, a: R`sentencia_if            : cabecera_if bloque                { gen_fin_if(&$1, 0); }
                        | cabecera_if bloque ELSE           { gen_else(&$1); }
                          bloque                            { gen_fin_if(&$1, 1); }
                        ;`, n: R`sentencia_if            : cabecera_if sentencia %prec THEN  { gen_fin_if(&$1, 0); }
                        | cabecera_if sentencia ELSE        { gen_else(&$1); }
                          sentencia                         { gen_fin_if(&$1, 1); }
                        ;` }],
  ok: [[0, /%(precedence|nonassoc|left|right)\s+THEN[\s\S]*%(precedence|nonassoc|left|right)\s+ELSE/, "THEN se declara antes que ELSE (menos precedencia)"], [1, /cabecera_if\s+sentencia\s+%prec\s+THEN/, "La regla sin else lleva %prec THEN"], [1, /cabecera_if\s+sentencia\s+ELSE/, "La regla con else admite cualquier sentencia"]],
  prueba: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a = 5;
    if (a > 0)
        if (a > 10) out "grande\\n";
        else out "pequeno\\n";
    if (a < 0) out "negativo\\n";
    else if (a == 5) { out "cinco\\n"; }
}
`, out: "pequeno\ncinco\n" } },

{ id: "do-while", niv: 2, t: "Bucle do { } while (c);", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade <code>do { ... } while (condicion);</code>. Se parece al <code>repeat-until</code>, pero repite mientras la condición es <b>cierta</b>.",
  pistas: ["Copia la regla de <code>sentencia_repeat_until</code>: la etiqueta de entrada se genera igual.", "La diferencia está en el salto final. ¿Cuándo hay que volver arriba?", "<code>saltar_si_falso</code> no te sirve: necesitas saltar si es cierto."],
  porque: "En <code>repeat-until</code> se vuelve arriba si la condición es falsa; en <code>do-while</code>, si es cierta: solo cambia el <code>!</code> del salto. El token <code>WHILE</code> no da conflicto con el bucle while, porque aquí aparece justo detrás del bloque del <code>do</code>. Es la opción D de estructuras de control del guion (do-until sería idéntica a repeat-until).",
  cambios: [{ f: L, a: R`"repeat"            { return REPEAT; }`, n: R`"repeat"            { return REPEAT; }
"do"                { return DO; }` },
  { f: Y, a: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN`, n: R`%token IF ELSE WHILE REPEAT UNTIL DO IN OUT RETURN` },
  { f: Y, a: R`                        | sentencia_repeat_until
                        | sentencia_entrada`, n: R`                        | sentencia_repeat_until
                        | sentencia_do_while
                        | sentencia_entrada` },
  { f: Y, a: R`sentencia_entrada       : IN variables_entrada PUNTO_COMA`, n: R`sentencia_do_while      : DO                                { gen_inicio_repeat(&$$, @1.first_line); }
                          bloque WHILE PAR_IZQ expresion PAR_DER PUNTO_COMA
                          { comprobar_condicion("do-while", $6.tipo, @6.first_line); gen_fin_do(&$2, &$6); }
                        ;

sentencia_entrada       : IN variables_entrada PUNTO_COMA` },
  { f: GH, a: R`void gen_fin_repeat(const atributos *cabecera, const atributos *condicion);`, n: R`void gen_fin_repeat(const atributos *cabecera, const atributos *condicion);
void gen_fin_do(const atributos *cabecera, const atributos *condicion);` },
  { f: G, a: R`// until (condicion): si la condicion es falsa se repite el cuerpo`, n: R`// do { } while (condicion): si la condicion es cierta se repite el cuerpo
void gen_fin_do(const atributos *instr, const atributos *condicion) {
    abrir_calculo(condicion);
    emitir("if (%s) goto %s;", condicion->nombre, instr->control.EtiquetaEntrada);
    cerrar_calculo(condicion);
}

// until (condicion): si la condicion es falsa se repite el cuerpo` }],
  ok: [[0, /"do"[^\n]*return\s+DO/, "El léxico reconoce do"], [1, /%token[^\n]*\bDO\b/, "DO está declarado"], [3, /DO\s*\{[^}]*\}\s*bloque\s+WHILE\s+PAR_IZQ\s+expresion\s+PAR_DER\s+PUNTO_COMA/, "La regla tiene una acción tras DO y el orden correcto"], [3, /comprobar_condicion\s*\(/, "Se comprueba que la condición sea boolean"], [5, /if\s*\(%s\)\s*goto/, "Se salta a la entrada si la condición es cierta (sin !)"]],
  prueba: { src: `Program: {
    BeginVar
        int i;
    EndVar
    i = 0;
    do { out i, " "; ++i; } while (i < 4);
    do { out "una vez\\n"; } while (false);
}
`, out: "0 1 2 3 una vez\n" },
  mal: { src: `Program: {
    BeginVar
        int i;
    EndVar
    i = 0;
    do { ++i; } while (i);
}
`, err: ["[Linea 6] Error semantico: la condicion del do-while es de tipo int y debe ser boolean"] } },

{ id: "implica", niv: 2, t: "Operador lógico => (implica)", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade el operador <code>a =&gt; b</code> entre dos <code>boolean</code>. Vale <code>false</code> solo si <code>a</code> es cierto y <code>b</code> es falso. Debe tener menos precedencia que <code>||</code> y ser asociativo a la derecha.",
  pistas: ["Un nivel de precedencia nuevo significa un token nuevo, declarado antes de <code>OP_OR</code>.", "En el semántico basta con añadirlo a la condición de los operadores lógicos.", "C no tiene ese operador. ¿A qué equivale con <code>!</code> y <code>||</code>?"],
  porque: "En las declaraciones de precedencia, lo que va antes tiene menos. El código usa <code>a =&gt; b ≡ !a || b</code>: se genera primero <code>!a</code> en una temporal y luego se llama a <code>gen_binario</code> con <code>||</code>, así que se hereda la evaluación en cortocircuito.",
  cambios: [{ f: L, a: R`"||"                { return OP_OR; }`, n: R`"=>"                { return OP_IMPLICA; }
"||"                { return OP_OR; }` },
  { f: Y, a: R`%token OP_OR OP_AND OP_XOR`, n: R`%token OP_IMPLICA OP_OR OP_AND OP_XOR` },
  { f: Y, a: R`%left  OP_OR                    /* ||                                    */`, n: R`%right OP_IMPLICA               /* =>                                    */
%left  OP_OR                    /* ||                                    */` },
  { f: Y, a: R`                        | expresion OP_OR expresion`, n: R`                        | expresion OP_IMPLICA expresion
                          { $$.tipo = tipo_binario("=>", $1.tipo, $3.tipo, @2.first_line);
                            gen_binario(&$$, "=>", &$1, &$3); }
                        | expresion OP_OR expresion` },
  { f: S, a: R`    if(es_op(operador, "||") || es_op(operador, "&&") || es_op(operador, "^")){`, n: R`    if(es_op(operador, "=>") || es_op(operador, "||") || es_op(operador, "&&") || es_op(operador, "^")){` },
  { f: G, a: R`void gen_binario(atributos *res, const char *operador, const atributos *e1, const atributos *e2) {
    char *codigo = cadena("%s%s", e1->codigo, e2->codigo);
    char *valor;
`, n: R`void gen_binario(atributos *res, const char *operador, const atributos *e1, const atributos *e2) {
    char *codigo = cadena("%s%s", e1->codigo, e2->codigo);
    char *valor;

    if (strcmp(operador, "=>") == 0) {      // e1 => e2 equivale a !e1 || e2
        atributos negado = { .tipo = BOOLEANO };
        gen_unario(&negado, "!", e1);
        gen_binario(res, "||", &negado, e2);
        return;
    }
` }],
  ok: [[0, /"=>"[^\n]*return\s+OP_IMPLICA/, "El léxico devuelve un token propio"], [2, /%right\s+OP_IMPLICA[\s\S]*%left\s+OP_OR/, "%right y antes de OP_OR (menos precedencia)"], [3, /expresion\s+OP_IMPLICA\s+expresion/, "Hay una producción nueva en expresion"], [4, /es_op\s*\(\s*operador\s*,\s*"=>"\s*\)/, "tipo_binario lo trata como operador lógico"], [5, /gen_unario\s*\([^;]*"!"/, "Se niega el primer operando"], [5, /gen_binario\s*\([^;]*"\|\|"/, "Se combina con ||"]],
  prueba: { src: `Program: {
    BeginVar
        boolean v, f;
    EndVar
    v = true; f = false;
    out v => v, " ", v => f, " ", f => v, " ", f => f, "\\n";
    out f || v => f, " ", f => f => f, "\\n";
}
`, out: "true false true true\nfalse true\n" },
  mal: { src: `Program: {
    BeginVar
        boolean v; int n;
    EndVar
    v = v => n;
}
`, err: ["[Linea 5] Error semantico: el operador '=>' no se puede aplicar a operandos de tipo boolean y int"] } },

{ id: "coercion", niv: 2, t: "Conversión implícita de int a float", fases: ["sem"],
  pide: "Haz que el lenguaje admita la coerción de <code>int</code> a <code>float</code>: en las operaciones aritméticas y relacionales, en las asignaciones, en los argumentos y en el <code>return</code>. Nunca al revés.",
  pistas: ["Asignación, argumentos y <code>return</code> pasan todos por la misma función: <code>compatibles</code>.", "En <code>+ - * /</code>, si alguno es <code>float</code> el resultado es <code>float</code>.", "¿Hay que tocar la generación de código? Piensa de qué tipo son las temporales en C."],
  porque: "Es el ejercicio 4 de la relación 4 (con y sin coerciones) hecho sobre vuestra práctica. Tener la comparación en una sola función, <code>compatibles</code>, hace que asignación, argumentos y <code>return</code> cambien a la vez. No hace falta tocar <code>GenCodigo.c</code>: la temporal se declara <code>float</code> y C convierte solo. En una máquina real habría que generar un <code>entareal</code> explícito.",
  cambios: [{ f: S, a: R`    return tipo == esperado || (tipo == LISTA_VACIA && es_lista(esperado));`, n: R`    return tipo == esperado || (tipo == LISTA_VACIA && es_lista(esperado)) ||
           (tipo == ENTERO && esperado == REAL);    // Coercion de int a float` },
  { f: S, a: R`        if(es_basico(tipo1) && tipo1 == tipo2)
            resultado = BOOLEANO;`, n: R`        if((es_basico(tipo1) && tipo1 == tipo2) || (es_numerico(tipo1) && es_numerico(tipo2)))
            resultado = BOOLEANO;` },
  { f: S, a: R`        if(tipo1 == tipo2 && (es_numerico(tipo1) || tipo1 == CARACTER))
            resultado = BOOLEANO;`, n: R`        if((es_numerico(tipo1) && es_numerico(tipo2)) || (tipo1 == CARACTER && tipo2 == CARACTER))
            resultado = BOOLEANO;` },
  { f: S, a: R`        if(es_numerico(tipo1) && tipo1 == tipo2)
            resultado = tipo1;`, n: R`        if(es_numerico(tipo1) && es_numerico(tipo2))
            resultado = (tipo1 == REAL || tipo2 == REAL) ? REAL : ENTERO;` }],
  ok: [[0, /tipo\s*==\s*ENTERO\s*&&\s*esperado\s*==\s*REAL|esperado\s*==\s*REAL\s*&&\s*tipo\s*==\s*ENTERO/, "compatibles acepta un int donde se espera un float, y no al revés"], [1, /es_numerico\s*\(\s*tipo1\s*\)\s*&&\s*es_numerico\s*\(\s*tipo2\s*\)/, "== y != admiten dos numéricos distintos"], [2, /es_numerico\s*\(\s*tipo1\s*\)\s*&&\s*es_numerico\s*\(\s*tipo2\s*\)/, "Las relacionales admiten dos numéricos distintos"], [3, /REAL\s*:\s*ENTERO|resultado\s*=\s*REAL/, "El resultado es float si alguno lo es"]],
  prueba: { src: `Program: {
    BeginVar
        float x; int n;
    EndVar
    float mitad(float v) { return v / 2; }
    n = 3;
    x = n;
    out x + 1, " ", 1 + 2.5, " ", mitad(n), " ", 7 / 2, " ", 7 / 2.0, "\\n";
    if (x == 3) { out "igual\\n"; }
    if (n < 3.5) { out "menor\\n"; }
}
`, out: "4 3.5 1.5 3 3.5\nigual\nmenor\n" },
  mal: { src: `Program: {
    BeginVar
        int n;
    EndVar
    n = 2.5;
    n = 7 % 2.0;
}
`, err: ["[Linea 5] Error semantico: no se puede asignar una expresion de tipo float a 'n', que es de tipo int", "[Linea 6] Error semantico: el operador '%' no se puede aplicar a operandos de tipo int y float"] } },

{ id: "hexadecimal", niv: 2, t: "Constantes hexadecimales (0x1F)", fases: ["lex", "cod"],
  pide: "Admite constantes enteras en hexadecimal, como <code>0x1F</code> o <code>0XaB</code>. Ojo: el cambio del léxico no basta.",
  pistas: ["El patrón: un 0, una x (mayúscula o minúscula) y al menos un dígito hexadecimal.", "Sin la regla, flex leería <code>0</code> y luego el identificador <code>x1F</code>.", "Mira qué hace <code>gen_constante</code> con los ceros a la izquierda."],
  porque: "La trampa está en <code>gen_constante</code>: quita los ceros a la izquierda para que C no los tome por octales, y convertiría <code>0x1F</code> en <code>x1F</code>, que en C es un identificador sin declarar. Solo hay que quitar el 0 si detrás viene otra cifra. El atributo es 0 (int), así que el semántico no cambia.",
  cambios: [{ f: L, a: R`[0-9]+              { yylval.atrib = 0; yylval.lexema = strdup(yytext); return CONST; }`, n: R`0[xX][0-9a-fA-F]+   { yylval.atrib = 0; yylval.lexema = strdup(yytext); return CONST; }
[0-9]+              { yylval.atrib = 0; yylval.lexema = strdup(yytext); return CONST; }` },
  { f: G, a: R`        while (lexema[0] == '0' && lexema[1] != '\0')   // Sin ceros a la izquierda, que en C indican octal`, n: R`        // Sin ceros a la izquierda, que en C indican octal (pero sin tocar el 0 de 0x)
        while (lexema[0] == '0' && isdigit((unsigned char) lexema[1]))` }],
  ok: [[0, /0\[xX\]\[0-9a-fA-F\]\+|0\[xX\]\[0-9A-Fa-f\]\+|0\[xX\]\[a-fA-F0-9\]\+/, "Patrón 0[xX] seguido de una o más cifras hexadecimales"], [0, /0\[xX\][^\n]*atrib\s*=\s*0[^\n]*strdup\s*\(\s*yytext\s*\)[^\n]*return\s+CONST/, "Devuelve CONST con atributo 0 y una copia del lexema"], [1, /isdigit|!=\s*'x'|'x'|tolower/, "gen_constante no quita el 0 de 0x"]],
  prueba: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a = 0x1F + 0XaB;
    out a, " ", 0x0, " ", 007 + 010, "\\n";
}
`, out: "202 0 17\n" } },

{ id: "guion-bajo", niv: 2, t: "Permitir _ en los identificadores", fases: ["lex", "cod"],
  pide: "Admite el guion bajo en los identificadores (<code>mi_lista</code>, <code>_x</code>). Después busca qué se rompe en la generación de código y arréglalo.",
  pistas: ["El patrón es fácil. Lo importante es <code>nombre_c</code>: ¿por qué bastaba con añadir un <code>_</code> a los nombres reservados?", "Ahora el usuario puede llamar a una variable <code>double_</code> y a otra <code>double</code>, o llamarla <code>t_lista</code>.", "Si a <b>todos</b> los nombres que contienen <code>_</code> también se les añade uno, no pueden coincidir."],
  porque: "La memoria dice que los nombres renombrados no pueden chocar «porque los identificadores no pueden tener <code>_</code>». Al permitirlo, esa garantía desaparece: <code>double</code> y <code>double_</code> acabarían siendo el mismo nombre en C, y <code>t_lista</code> taparía el tipo. Añadiendo un <code>_</code> a todo nombre que ya lo tenga, el cambio vuelve a ser inyectivo.",
  cambios: [{ f: L, a: R`[a-zA-Z][a-zA-Z0-9]* { yylval.lexema`, n: R`[a-zA-Z_][a-zA-Z0-9_]* { yylval.lexema` },
  { f: G, a: R`    if (es_nombre_generado(id, "temp") || es_nombre_generado(id, "etiqueta"))`, n: R`    if (es_nombre_generado(id, "temp") || es_nombre_generado(id, "etiqueta") || strchr(id, '_') != NULL)` }],
  ok: [[0, /\[a-zA-Z_\]\[a-zA-Z0-9_\]\*/, "El patrón admite _ al principio y en medio"], [1, /strchr\s*\(\s*id\s*,\s*'_'\s*\)/, "nombre_c también renombra los nombres que contienen _"]],
  prueba: { src: `Program: {
    BeginVar
        int mi_var, double, double_, _x;
        list int t_lista;
    EndVar
    mi_var = 1; double = 2; double_ = 3; _x = 4;
    t_lista = [5, 6];
    out mi_var, double, double_, _x, t_lista, "\\n";
}
`, out: "1234[5, 6]\n" } },

{ id: "no-usada", niv: 2, t: "Aviso de variable declarada y no usada", fases: ["sem"],
  pide: "Al cerrar un bloque, muestra un aviso (no un error: se debe seguir generando código) por cada variable declarada en él que no se haya usado: <code>[Linea n] Aviso: la variable 'x' no se usa</code>. No avises de los parámetros.",
  pistas: ["Necesitas un campo nuevo en <code>entradaTS</code>. Al crear una entrada, el resto de campos vale 0.", "Todas las sentencias y expresiones que usan una variable pasan por <code>buscar_variable</code>.", "El momento de avisar es justo antes de sacar las entradas de la pila."],
  porque: "El campo se marca en <code>buscar_variable</code>, el único punto por el que pasan todos los usos. <code>TS_VaciarENTRADAS</code> es el último momento en que la entrada existe. No se llama a <code>error_semantico</code>, porque sumaría en <code>num_errores</code> y el traductor borraría el código.",
  cambios: [{ f: TH, a: R`    int linea;                  // Linea de la declaracion (en las marcas, la del inicio del bloque)`, n: R`    int usada;                  // 1 si la variable aparece en alguna sentencia o expresion
    int linea;                  // Linea de la declaracion (en las marcas, la del inicio del bloque)` },
  { f: T, a: R`    while(TOPE > 0 && TS[TOPE].entrada != MARCA)
        TOPE--;`, n: R`    while(TOPE > 0 && TS[TOPE].entrada != MARCA){
        if(TS[TOPE].entrada == VARIABLE && !TS[TOPE].esParametro && !TS[TOPE].usada)
            fprintf(stderr, "[Linea %d] Aviso: la variable '%s' no se usa\n", TS[TOPE].linea, TS[TOPE].nombre);
        TOPE--;
    }` },
  { f: S, a: R`        error_semantico(linea, "'%s' es una funcion y no se puede usar como variable", nombre);
        i = 0;
    }`, n: R`        error_semantico(linea, "'%s' es una funcion y no se puede usar como variable", nombre);
        i = 0;
    }
    else
        TS[i].usada = 1;` }],
  ok: [[0, /int\s+\w*usad\w*\s*;/, "entradaTS tiene un campo para saber si se ha usado"], [1, /entrada\s*==\s*VARIABLE/, "Solo se avisa de variables"], [1, /!\s*TS\[TOPE\]\.esParametro|esParametro\s*==\s*0/, "Se excluyen los parámetros"], [1, /TOPE--/, "Se siguen eliminando las entradas"], [2, /TS\[i\]\.\w*usad\w*\s*=\s*1/, "Se marca al buscar la variable"]],
  prueba: { src: `Program: {
    BeginVar
        int a, b;
    EndVar
    int f(int n) { return 1; }
    a = f(2);
    { BeginVar char c; EndVar a = 2; }
    out a, "\\n";
}
`, out: "2\n", avisos: ["[Linea 7] Aviso: la variable 'c' no se usa", "[Linea 3] Aviso: la variable 'b' no se usa"] } },

{ id: "sin-return", niv: 2, t: "Función sin ningún return", fases: ["sem"],
  pide: "Da un error semántico si en el cuerpo de una función no aparece ningún <code>return</code>: <code>la funcion 'f' no tiene ningun return</code>, en la línea de su declaración.",
  pistas: ["¿Dónde se comprueba ya cada <code>return</code>? Ahí sabes a qué función pertenece.", "Un campo en la entrada de la función y una comprobación cuando termina su declaración: <code>TS_FinSUBPROG</code>.", "En <code>TS_FinSUBPROG</code> la función sigue en la TS: lo que se ha eliminado es el bloque de su cuerpo."],
  porque: "Al cerrar el cuerpo se borran sus variables, pero la entrada de la función sigue en la TS, porque pertenece al bloque exterior. Con funciones anidadas funciona solo: <code>TS_FuncionActual</code> da la más interna, así que un <code>return</code> de la anidada no cuenta para la de fuera. No comprueba que <i>todos</i> los caminos devuelvan algo: eso pide análisis de flujo (tema 12).",
  cambios: [{ f: TH, a: R`    int linea;                  // Linea de la declaracion (en las marcas, la del inicio del bloque)`, n: R`    int tieneReturn;            // 1 si en el cuerpo de la funcion hay algun return
    int linea;                  // Linea de la declaracion (en las marcas, la del inicio del bloque)` },
  { f: S, a: R`    long int f = TS_FuncionActual();

    if(f == 0)
        error_semantico(linea, "'return' fuera del cuerpo de una funcion");`, n: R`    long int f = TS_FuncionActual();

    if(f != 0)
        TS[f].tieneReturn = 1;

    if(f == 0)
        error_semantico(linea, "'return' fuera del cuerpo de una funcion");` },
  { f: T, a: R`void TS_FinSUBPROG(void){
    if(numFunciones > 0)
        numFunciones--;`, n: R`void TS_FinSUBPROG(void){
    long int f = TS_FuncionActual();

    if(f != 0 && !TS[f].tieneReturn)
        error_semantico(TS[f].linea, "la funcion '%s' no tiene ningun return", TS[f].nombre);
    if(numFunciones > 0)
        numFunciones--;` }],
  ok: [[0, /int\s+\w*[rR]eturn\w*\s*;/, "Campo nuevo en entradaTS"], [1, /TS\[f\]\.\w*[rR]eturn\w*\s*=\s*1/, "comprobar_return marca la función actual"], [2, /!\s*TS\[\w+\]\.\w*[rR]eturn/, "TS_FinSUBPROG comprueba la marca"], [2, /error_semantico\s*\(/, "Se informa con error_semantico"], [2, /numFunciones--/, "Se sigue desapilando la función"]],
  prueba: { src: `Program: {
    int f(int n) {
        int g(int m) { return m + 1; }
        return g(n);
    }
    out f(1), "\\n";
}
`, out: "2\n" },
  mal: { src: `Program: {
    int f(int n) {
        int g(int m) { return m + 1; }
        n = g(n);
    }
    out f(1);
}
`, err: ["[Linea 2] Error semantico: la funcion 'f' no tiene ningun return"] } },

/* ============================== NIVEL 3 ============================== */
{ id: "asig-op", niv: 3, t: "Asignación compuesta: += -= *= /=", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade <code>v += e;</code>, <code>v -= e;</code>, <code>v *= e;</code> y <code>v /= e;</code>, equivalentes a <code>v = v + e;</code>, etc. Deben funcionar también con listas (<code>l += 1;</code>).",
  pistas: ["Los cuatro tienen la misma misión sintáctica: un token (<code>ASIG_OP</code>) con cuatro atributos.", "La acción es la de un operador binario seguida de la de una asignación. Construye tú los atributos del operando izquierdo.", "Si la variable no existe, <code>tipo_identificador</code> ya informa. Evita que <code>comprobar_asignacion</code> repita el error."],
  porque: "Se reutiliza todo: <code>tipo_binario</code> comprueba los tipos (y por eso las listas funcionan sin hacer nada más) y <code>gen_binario</code> más <code>gen_asignacion</code> generan el código. Hay que crear a mano los atributos de <code>v</code> porque la regla empieza por un <code>IDENTIFICADOR</code>, no por una <code>expresion</code>.",
  cambios: [{ f: L, a: R`"="                 { return ASIG; }`, n: R`"="                 { return ASIG; }
"+="                { yylval.atrib = 0; return ASIG_OP; }
"-="                { yylval.atrib = 1; return ASIG_OP; }
"*="                { yylval.atrib = 2; return ASIG_OP; }
"/="                { yylval.atrib = 3; return ASIG_OP; }` },
  { f: Y, a: R`static const char *lexema_un[]       = { "#", "?", "!" };`, n: R`static const char *lexema_un[]       = { "#", "?", "!" };
static const char *lexema_asig_op[]  = { "+", "-", "*", "/" };` },
  { f: Y, a: R`OP_DESPLAZAMIENTO OP_INICIO_LISTA ASIG`, n: R`OP_DESPLAZAMIENTO OP_INICIO_LISTA ASIG ASIG_OP` },
  { f: Y, a: R`                          { comprobar_asignacion($1.lexema, $3.tipo, @2.first_line); gen_asignacion($1.lexema, &$3); }
                        ;`, n: R`                          { comprobar_asignacion($1.lexema, $3.tipo, @2.first_line); gen_asignacion($1.lexema, &$3); }
                        | IDENTIFICADOR ASIG_OP expresion PUNTO_COMA
                          { atributos v, r;     // v op= e  es  v = v op e
                            v.tipo = tipo_identificador($1.lexema, @1.first_line);
                            gen_identificador(&v, $1.lexema);
                            r.tipo = tipo_binario(lexema_asig_op[$2.atrib], v.tipo, $3.tipo, @2.first_line);
                            gen_binario(&r, lexema_asig_op[$2.atrib], &v, &$3);
                            if(r.tipo != DESCONOCIDO)
                                comprobar_asignacion($1.lexema, r.tipo, @2.first_line);
                            gen_asignacion($1.lexema, &r); }
                        ;` }],
  ok: [[0, /"\+="[^\n]*return\s+ASIG_OP/, "Los operadores comparten un token"], [0, /"\/="[^\n]*atrib\s*=\s*3/, "Cada uno con su atributo"], [2, /ASIG_OP/, "El token está declarado"], [3, /IDENTIFICADOR\s+ASIG_OP\s+expresion\s+PUNTO_COMA/, "Producción nueva"], [3, /tipo_binario\s*\(/, "Se comprueban los tipos con tipo_binario"], [3, /gen_binario\s*\([\s\S]*gen_asignacion\s*\(/, "Se genera la operación y después la asignación"]],
  prueba: { src: `Program: {
    BeginVar
        int a; float x; list int l;
    EndVar
    a = 10; a += 5; a -= 3; a *= 2; a /= 5;
    x = 1.5; x *= 2.0;
    l = [1, 2, 3]; l += 10; l *= a;
    out a, " ", x, " ", l, "\\n";
}
`, out: "4 3 [44, 48, 52]\n" },
  mal: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a += 2.5;
    b += 1;
}
`, err: ["[Linea 5] Error semantico: el operador '+' no se puede aplicar a operandos de tipo int y float", "[Linea 6] Error semantico: identificador 'b' no declarado en este ambito"] } },

{ id: "inicializar", niv: 3, t: "Inicializar variables al declararlas", fases: ["sin", "sem", "cod"],
  pide: "Permite <code>int a = 5, b;</code> y <code>boolean v = true;</code> en las declaraciones. El valor inicial es una constante, que debe ser del tipo de la variable.",
  pistas: ["Dos alternativas nuevas en <code>lista_identificadores</code>: al principio de la lista y tras una coma.", "Para comprobar el tipo te vale <code>comprobar_asignacion</code>, pero la variable ya tiene que estar en la TS.", "¿Por qué solo constantes? Las variables del bloque principal son globales en C."],
  porque: "Primero se inserta en la TS y luego se comprueba, porque <code>comprobar_asignacion</code> la busca. Se limita a constantes porque las variables del bloque principal se traducen a globales de C, cuyo valor inicial tiene que ser constante: con una expresión habría que emitir el cálculo dentro de <code>main</code>.",
  cambios: [{ f: Y, a: R`                        | IDENTIFICADOR
                          { TS_InsertaIDENT($1.lexema, @1.first_line); gen_variable($1.lexema, tipoTmp); }
                        ;`, n: R`                        | IDENTIFICADOR
                          { TS_InsertaIDENT($1.lexema, @1.first_line); gen_variable($1.lexema, tipoTmp); }
                        | lista_identificadores COMA IDENTIFICADOR ASIG CONST
                          { TS_InsertaIDENT($3.lexema, @3.first_line);
                            comprobar_asignacion($3.lexema, $5.atrib, @4.first_line);
                            gen_variable_inicial($3.lexema, tipoTmp, $5.lexema, $5.atrib); }
                        | IDENTIFICADOR ASIG CONST
                          { TS_InsertaIDENT($1.lexema, @1.first_line);
                            comprobar_asignacion($1.lexema, $3.atrib, @2.first_line);
                            gen_variable_inicial($1.lexema, tipoTmp, $3.lexema, $3.atrib); }
                        ;` },
  { f: GH, a: R`void gen_variable(const char *nombre, dtipo tipo);`, n: R`void gen_variable(const char *nombre, dtipo tipo);
void gen_variable_inicial(const char *nombre, dtipo tipo, const char *constante, dtipo tipoConst);` },
  { f: G, a: R`// Al empezar la declaracion de una funcion. Las del bloque principal se escriben en dec_fun.c; las demas,`, n: R`// tipo variable = constante;  gen_constante traduce true y false y quita los ceros a la izquierda
void gen_variable_inicial(const char *nombre, dtipo tipo, const char *constante, dtipo tipoConst) {
    atributos valor;

    gen_constante(&valor, constante, tipoConst);
    emitir("%s %s = %s;", tipo_c(tipo), nombre_c(nombre), valor.nombre);
}

// Al empezar la declaracion de una funcion. Las del bloque principal se escriben en dec_fun.c; las demas,` }],
  ok: [[0, /lista_identificadores\s+COMA\s+IDENTIFICADOR\s+ASIG\s+CONST/, "Alternativa tras una coma"], [0, /\|\s*IDENTIFICADOR\s+ASIG\s+CONST/, "Alternativa para la primera variable"], [0, /TS_InsertaIDENT[\s\S]*comprobar_asignacion/, "Se inserta en la TS antes de comprobar el tipo"], [2, /gen_constante\s*\(/, "La constante se traduce con gen_constante (true → 1)"], [2, /emitir\s*\(\s*"%s %s = %s;"/, "Se emite la declaración con su valor"]],
  prueba: { src: `Program: {
    BeginVar
        int a = 007, b, c = 3;
        boolean v = true;
        char k = 'z';
    EndVar
    b = a + c;
    { BeginVar float x = 2.5; EndVar out x, " "; }
    out a, " ", b, " ", v, " ", k, "\\n";
}
`, out: "2.5 7 10 true z\n" },
  mal: { src: `Program: {
    BeginVar
        int a = 2.5;
        list int l = 3;
    EndVar
    a = 1;
}
`, err: ["[Linea 3] Error semantico: no se puede asignar una expresion de tipo float a 'a', que es de tipo int", "[Linea 4] Error semantico: no se puede asignar una expresion de tipo int a 'l', que es de tipo list int"] } },

{ id: "invertir", niv: 3, t: "Operador de listas nuevo: ~l (invertir)", fases: ["lex", "sin", "sem", "cod", "dat"],
  pide: "Añade el operador unario <code>~l</code>, que devuelve una copia de la lista con los elementos en orden inverso. Vale para listas de cualquier tipo base.",
  pistas: ["Es un operador unario más: mismo token que <code># ? !</code> con un atributo nuevo. La gramática no cambia.", "El tipo del resultado es el mismo que el del operando.", "La función de <code>dec_dat.c</code> no depende del tipo base (copia elementos enteros), como <code>lista_borrar</code>: no hace falta macro.", "No olvides que <code>dec_dat.c</code> se incrusta en el traductor: hay que volver a hacer <code>make</code>."],
  porque: "Recorre las cuatro fases sin tocar la gramática, solo la tabla de lexemas. <code>lista_invertir</code> copia uniones <code>t_elemento</code> completas, así que vale para los cuatro tipos base. Crea una lista nueva y no modifica la original, como exige el apéndice A.1. Ojo al usarlo: <code>@</code> tiene más precedencia que los unarios, así que <code>~l @ 0</code> es <code>~(l @ 0)</code> y da error de tipos; hay que escribir <code>(~l) @ 0</code>.",
  cambios: [{ f: L, a: R`"!"                 { yylval.atrib = 2; return OP_UN; }`, n: R`"!"                 { yylval.atrib = 2; return OP_UN; }
"~"                 { yylval.atrib = 3; return OP_UN; }` },
  { f: Y, a: R`static const char *lexema_un[]       = { "#", "?", "!" };`, n: R`static const char *lexema_un[]       = { "#", "?", "!", "~" };` },
  { f: S, a: R`    else if(es_op(operador, "!")){          // Negacion logica`, n: R`    else if(es_op(operador, "~")){          // Lista invertida
        if(es_lista(tipo))
            resultado = tipo;
    }
    else if(es_op(operador, "!")){          // Negacion logica` },
  { f: G, a: R`    else if (strcmp(operador, "?") == 0)`, n: R`    else if (strcmp(operador, "~") == 0)
        valor = cadena("lista_invertir(%s)", e->nombre);
    else if (strcmp(operador, "?") == 0)` },
  { f: D, a: R`// l1 ** l2   Elementos de l1 seguidos de los de l2`, n: R`// ~l   Copia de l con los elementos en orden inverso
t_lista lista_invertir(t_lista l) {
    t_lista r = lista_nueva(l.tam);
    int i;

    for (i = 0; i < l.tam; i++)
        r.elem[i] = l.elem[l.tam - 1 - i];
    return r;
}

// l1 ** l2   Elementos de l1 seguidos de los de l2` }],
  ok: [[0, /"~"[^\n]*atrib\s*=\s*3[^\n]*return\s+OP_UN\b/, "Mismo token OP_UN con el atributo 3"], [1, /"!"\s*,\s*"~"/, "El lexema está en la posición 3 de la tabla"], [2, /es_op\s*\(\s*operador\s*,\s*"~"\s*\)[\s\S]*es_lista\s*\(\s*tipo\s*\)[\s\S]*resultado\s*=\s*tipo\s*;/, "Solo se aplica a listas y devuelve el mismo tipo"], [3, /lista_invertir\s*\(/, "Se traduce en una llamada"], [4, /lista_nueva\s*\(\s*l\.tam\s*\)/, "Crea una lista nueva (no modifica la original)"], [4, /l\.tam\s*-\s*1\s*-\s*i|l\.tam\s*-\s*i\s*-\s*1/, "Índice inverso correcto: tam - 1 - i"]],
  prueba: { src: `Program: {
    BeginVar
        list int l; list char c;
    EndVar
    l = [1, 2, 3];
    c = ['a', 'b'];
    out ~l, ~c, l, (~(l ** [4])) @ 0, #~[], "\\n";
}
`, out: "[3, 2, 1][b, a][1, 2, 3]40\n" },
  mal: { src: `Program: {
    BeginVar
        int a;
    EndVar
    a = ~a;
}
`, err: ["[Linea 5] Error semantico: el operador '~' no se puede aplicar a un operando de tipo int"] } },

{ id: "break", niv: 3, t: "Sentencia break", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade <code>break;</code>, que sale del bucle (<code>while</code> o <code>repeat</code>) más interno que lo contiene. Fuera de un bucle es un error semántico: <code>'break' fuera de un bucle</code>.",
  pistas: ["Al generar el <code>goto</code> necesitas la etiqueta de salida del bucle más interno, que está en otra regla: guárdala en una pila.", "El <code>while</code> ya tiene etiqueta de salida. ¿Y el <code>repeat</code>?", "Si la pila está vacía, el <code>break</code> está fuera de un bucle."],
  porque: "Es el ejercicio 10 de la relación 5. La etiqueta de salida es información que baja del bucle a la sentencia (un atributo heredado), y Bison trabaja con sintetizados: la pila es la forma habitual de pasarla. El <code>repeat</code> no tenía etiqueta de salida, así que hay que crearla y escribirla al final.",
  cambios: [{ f: L, a: R`"return"            { return RETURN; }`, n: R`"return"            { return RETURN; }
"break"             { return BREAK; }` },
  { f: Y, a: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN`, n: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN BREAK` },
  { f: Y, a: R`                        | sentencia_incr_decr
                        | error
                        ;`, n: R`                        | sentencia_incr_decr
                        | BREAK PUNTO_COMA                  { gen_break(@1.first_line); }
                        | error
                        ;` },
  { f: GH, a: R`void gen_inicio_repeat(atributos *res, int linea);`, n: R`void gen_break(int linea);
void gen_inicio_repeat(atributos *res, int linea);` },
  { f: G, a: R`// while (condicion): la condicion se evalua tras la etiqueta de entrada y si es falsa se salta a la salida`, n: R`// Etiquetas de salida de los bucles abiertos, del mas externo al mas interno: break salta a la ultima
static char *salidas[MAX_ANIDAMIENTO];
static int numBucles = 0;

void gen_break(int linea) {
    if (numBucles == 0)
        error_semantico(linea, "'break' fuera de un bucle");
    else
        emitir("goto %s;", salidas[numBucles - 1]);
}

// while (condicion): la condicion se evalua tras la etiqueta de entrada y si es falsa se salta a la salida` },
  { f: G, a: R`    saltar_si_falso(condicion, res->control.EtiquetaSalida);
}`, n: R`    saltar_si_falso(condicion, res->control.EtiquetaSalida);
    salidas[numBucles++] = res->control.EtiquetaSalida;
}` },
  { f: G, a: R`void gen_fin_while(const atributos *instr) {`, n: R`void gen_fin_while(const atributos *instr) {
    numBucles--;` },
  { f: G, a: R`    emitir("// repeat-until (linea %d)", linea);`, n: R`    res->control.EtiquetaSalida = etiqueta();
    salidas[numBucles++] = res->control.EtiquetaSalida;
    emitir("// repeat-until (linea %d)", linea);` },
  { f: G, a: R`    saltar_si_falso(condicion, instr->control.EtiquetaEntrada);
}`, n: R`    saltar_si_falso(condicion, instr->control.EtiquetaEntrada);
    emitir_etiqueta(instr->control.EtiquetaSalida);
    numBucles--;
}` }],
  ok: [[0, /"break"[^\n]*return\s+BREAK/, "Palabra reservada break"], [2, /BREAK\s+PUNTO_COMA/, "Sentencia nueva"], [4, /error_semantico\s*\(/, "Error si no hay ningún bucle abierto"], [4, /emitir\s*\(\s*"goto %s;"/, "Genera un goto a la salida"], [5, /EtiquetaSalida/, "El while apila su etiqueta de salida"], [6, /--/, "El while la desapila al terminar"], [7, /EtiquetaSalida\s*=\s*etiqueta\s*\(\s*\)/, "El repeat crea su etiqueta de salida"], [8, /emitir_etiqueta\s*\(\s*instr->control\.EtiquetaSalida\s*\)/, "El repeat escribe la etiqueta de salida al final"]],
  prueba: { src: `Program: {
    BeginVar
        int i, j;
    EndVar
    i = 0;
    while (true) {
        ++i;
        j = 0;
        repeat { ++j; if (j == i) { break; } } until (j == 10);
        out j, " ";
        if (i == 4) { break; }
    }
    out "fin\\n";
}
`, out: "1 2 3 4 fin\n" },
  mal: { src: `Program: {
    BeginVar
        int i;
    EndVar
    i = 0;
    while (i < 3) { ++i; }
    break;
}
`, err: ["[Linea 7] Error semantico: 'break' fuera de un bucle"] } },

{ id: "for", niv: 3, t: "Bucle for al estilo de Pascal", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade <code>for i = e1 to e2 { ... }</code>: <code>i</code> toma los valores de <code>e1</code> a <code>e2</code>, de uno en uno. La variable y los dos límites son <code>int</code>, y <code>e2</code> se evalúa una sola vez, antes de empezar. Es la opción B del guion.",
  pistas: ["Esquema del guion (5.8.3): asignar, guardar el límite, etiqueta de entrada, comparar y saltar a la salida, cuerpo, incrementar, volver.", "El límite se guarda en una temporal que debe vivir durante todo el bucle: abre un bloque de C alrededor.", "La cabecera va en una acción a mitad de regla, antes de <code>bloque</code>. Cuenta bien su posición: esa acción también ocupa un <code>$n</code>."],
  porque: "La acción a mitad de regla es el símbolo 7, así que las etiquetas se recuperan con <code>$7</code> al final. Es donde el guion usa <code>NombreVarControl</code>; aquí no hace falta, porque <code>$2</code> sigue en la pila de Bison. Guardar el límite en una temporal garantiza que solo se evalúa una vez aunque sea una llamada a función.",
  cambios: [{ f: L, a: R`"repeat"            { return REPEAT; }`, n: R`"repeat"            { return REPEAT; }
"for"               { return FOR; }
"to"                { return TO; }` },
  { f: Y, a: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN`, n: R`%token IF ELSE WHILE REPEAT UNTIL FOR TO IN OUT RETURN` },
  { f: Y, a: R`                        | sentencia_repeat_until
                        | sentencia_entrada`, n: R`                        | sentencia_repeat_until
                        | sentencia_for
                        | sentencia_entrada` },
  { f: Y, a: R`sentencia_entrada       : IN variables_entrada PUNTO_COMA`, n: R`/* Las etiquetas del for se guardan en los atributos de la accion a mitad de regla ($7) */
sentencia_for           : FOR IDENTIFICADOR ASIG expresion TO expresion
                                                            { comprobar_for($2.lexema, $4.tipo, $6.tipo, @1.first_line);
                                                              gen_inicio_for(&$$, $2.lexema, &$4, &$6, @1.first_line); }
                          bloque                            { gen_fin_for(&$7, $2.lexema); }
                        ;

sentencia_entrada       : IN variables_entrada PUNTO_COMA` },
  { f: SH, a: R`void comprobar_condicion(const char *sentencia, dtipo tipo, int linea);`, n: R`void comprobar_condicion(const char *sentencia, dtipo tipo, int linea);
void comprobar_for(const char *variable, dtipo inicial, dtipo final, int linea);` },
  { f: S, a: R`// in v1, v2, ...;  Solo se leen variables de tipo basico`, n: R`// for variable = inicial to final  La variable y los limites deben ser int
void comprobar_for(const char *variable, dtipo inicial, dtipo final, int linea){
    long int i = buscar_variable(variable, linea);

    if(i != 0 && TS[i].tipoDato != ENTERO)
        error_semantico(linea, "la variable '%s' del for es de tipo %s y debe ser int", variable, nombre_tipo(TS[i].tipoDato));
    if(inicial != DESCONOCIDO && inicial != ENTERO)
        error_semantico(linea, "el valor inicial del for es de tipo %s y debe ser int", nombre_tipo(inicial));
    if(final != DESCONOCIDO && final != ENTERO)
        error_semantico(linea, "el valor final del for es de tipo %s y debe ser int", nombre_tipo(final));
}

// in v1, v2, ...;  Solo se leen variables de tipo basico` },
  { f: GH, a: R`void gen_inicio_repeat(atributos *res, int linea);`, n: R`void gen_inicio_for(atributos *res, const char *variable, const atributos *inicial, const atributos *final, int linea);
void gen_fin_for(const atributos *instr, const char *variable);
void gen_inicio_repeat(atributos *res, int linea);` },
  { f: G, a: R`// repeat: el cuerpo empieza en la etiqueta de entrada`, n: R`// for variable = inicial to final: el limite se guarda en una temporal, que vive en un bloque que rodea al bucle
void gen_inicio_for(atributos *res, const char *variable, const atributos *inicial, const atributos *final, int linea) {
    char *limite = temporal(), *seguir = temporal();

    res->control.EtiquetaEntrada = etiqueta();
    res->control.EtiquetaSalida = etiqueta();
    emitir("// for (linea %d)", linea);
    gen_asignacion(variable, inicial);
    emitir("{");
    salida->sangria++;
    emitir_codigo(final->codigo);
    emitir("int %s;", limite);
    emitir("%s = %s;", limite, final->nombre);
    emitir("int %s;", seguir);
    emitir_etiqueta(res->control.EtiquetaEntrada);
    emitir("%s = %s <= %s;", seguir, nombre_c(variable), limite);
    emitir("if (!%s) goto %s;", seguir, res->control.EtiquetaSalida);
}

// Tras el cuerpo del for: se incrementa la variable y se vuelve a la entrada
void gen_fin_for(const atributos *instr, const char *variable) {
    gen_incremento(variable, "+");
    emitir("goto %s;", instr->control.EtiquetaEntrada);
    emitir_etiqueta(instr->control.EtiquetaSalida);
    salida->sangria--;
    emitir("}");
}

// repeat: el cuerpo empieza en la etiqueta de entrada` }],
  ok: [[0, /"for"[\s\S]*"to"|"to"[\s\S]*"for"/, "Palabras reservadas for y to"], [3, /FOR\s+IDENTIFICADOR\s+ASIG\s+expresion\s+TO\s+expresion\s*\{/, "Acción a mitad de regla antes del bloque"], [3, /bloque\s*\{[^}]*\$7/, "La acción final recupera las etiquetas con $7"], [5, /ENTERO/, "Se comprueba que todo sea int"], [7, /gen_asignacion\s*\(/, "Se asigna el valor inicial"], [7, /<=/, "Se compara con el límite"], [7, /gen_incremento\s*\(|=\s*%s\s*\+\s*1/, "Se incrementa la variable al final"], [7, /goto %s;[\s\S]*EtiquetaEntrada|EtiquetaEntrada[\s\S]*goto/, "Se vuelve a la entrada"]],
  prueba: { src: `Program: {
    BeginVar
        int i, j;
    EndVar
    int tres(int n) { out "(limite)"; return n; }
    for i = 1 to tres(3) {
        for j = i to 3 { out i * j, " "; }
    }
    for i = 5 to 1 { out "nunca"; }
    out i, "\\n";
}
`, out: "(limite)1 2 3 4 6 9 5\n" },
  mal: { src: `Program: {
    BeginVar
        float x; int i;
    EndVar
    for x = 1 to 3 { out "a"; }
    for i = 1 to 2.5 { out "a"; }
}
`, err: ["[Linea 5] Error semantico: la variable 'x' del for es de tipo float y debe ser int", "[Linea 6] Error semantico: el valor final del for es de tipo float y debe ser int"] } },

{ id: "switch", niv: 3, t: "Sentencia switch / case", fases: ["lex", "sin", "sem", "cod"],
  pide: "Añade <code>switch (e) { case 1: {...} case 2: {...} default: {...} }</code>, sin caída de un caso a otro. Las constantes deben ser del tipo de la expresión, que tiene que ser <code>int</code> o <code>char</code>. El <code>default</code> es obligatorio. Es la opción A del guion.",
  pistas: ["Traducción del tema 8: cada caso es <code>if (t != Vi) goto Li;</code>, su bloque, <code>goto salida;</code> y <code>Li:</code>.", "Cada <code>case</code> necesita el nombre de la temporal, su tipo y la etiqueta de salida del <code>switch</code> que lo contiene: otra vez una pila.", "Los dos puntos no son ningún token todavía (<code>Program:</code> es un lexema entero)."],
  porque: "La expresión se evalúa una vez y se guarda en una temporal, dentro de un bloque que rodea a toda la sentencia. La etiqueta del caso siguiente se guarda en la acción a mitad de regla del propio <code>case</code>, y lo que es común a todos los casos, en una pila, porque los <code>switch</code> se pueden anidar.",
  cambios: [{ f: L, a: R`"repeat"            { return REPEAT; }`, n: R`"repeat"            { return REPEAT; }
"switch"            { return SWITCH; }
"case"              { return CASE; }
"default"           { return DEFAULT; }
":"                 { return DOS_PUNTOS; }` },
  { f: Y, a: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN`, n: R`%token IF ELSE WHILE REPEAT UNTIL IN OUT RETURN SWITCH CASE DEFAULT DOS_PUNTOS` },
  { f: Y, a: R`                        | sentencia_repeat_until
                        | sentencia_entrada`, n: R`                        | sentencia_repeat_until
                        | sentencia_switch
                        | sentencia_entrada` },
  { f: Y, a: R`sentencia_entrada       : IN variables_entrada PUNTO_COMA`, n: R`sentencia_switch        : SWITCH PAR_IZQ expresion PAR_DER  { gen_inicio_switch(&$3, @1.first_line); }
                          LLAVE_IZQ casos DEFAULT DOS_PUNTOS bloque LLAVE_DER
                                                            { gen_fin_switch(); }
                        ;

casos                   : casos caso
                        | caso
                        ;

/* La etiqueta del caso siguiente se guarda en los atributos de la accion a mitad de regla ($4) */
caso                    : CASE CONST DOS_PUNTOS             { gen_inicio_caso(&$$, $2.lexema, $2.atrib, @2.first_line); }
                          bloque                            { gen_fin_caso(&$4); }
                        ;

sentencia_entrada       : IN variables_entrada PUNTO_COMA` },
  { f: GH, a: R`void gen_inicio_repeat(atributos *res, int linea);`, n: R`void gen_inicio_switch(const atributos *e, int linea);
void gen_inicio_caso(atributos *res, const char *constante, dtipo tipo, int linea);
void gen_fin_caso(const atributos *instr);
void gen_fin_switch(void);
void gen_inicio_repeat(atributos *res, int linea);` },
  { f: G, a: R`// repeat: el cuerpo empieza en la etiqueta de entrada`, n: R`// switch abiertos: temporal con el valor de la expresion, su tipo y etiqueta de salida
static struct { char *valor; dtipo tipo; char *salida; } switches[MAX_ANIDAMIENTO];
static int numSwitches = 0;

void gen_inicio_switch(const atributos *e, int linea) {
    if (e->tipo != DESCONOCIDO && e->tipo != ENTERO && e->tipo != CARACTER)
        error_semantico(linea, "la expresion del switch es de tipo %s y debe ser int o char", nombre_tipo(e->tipo));
    switches[numSwitches].valor = temporal();
    switches[numSwitches].tipo = e->tipo;
    switches[numSwitches].salida = etiqueta();
    emitir("// switch (linea %d)", linea);
    emitir("{");
    salida->sangria++;
    emitir_codigo(e->codigo);
    emitir("%s %s;", tipo_c(e->tipo), switches[numSwitches].valor);
    emitir("%s = %s;", switches[numSwitches].valor, e->nombre);
    numSwitches++;
}

// case constante: si el valor es distinto se salta al caso siguiente
void gen_inicio_caso(atributos *res, const char *constante, dtipo tipo, int linea) {
    dtipo esperado = switches[numSwitches - 1].tipo;
    char *t = temporal();
    atributos c;

    if (esperado != DESCONOCIDO && tipo != esperado)
        error_semantico(linea, "la constante del case es de tipo %s y el switch es de tipo %s", nombre_tipo(tipo), nombre_tipo(esperado));
    gen_constante(&c, constante, tipo);
    res->control.EtiquetaElse = etiqueta();
    emitir("int %s;", t);
    emitir("%s = %s == %s;", t, switches[numSwitches - 1].valor, c.nombre);
    emitir("if (!%s) goto %s;", t, res->control.EtiquetaElse);
}

void gen_fin_caso(const atributos *instr) {
    emitir("goto %s;", switches[numSwitches - 1].salida);
    emitir_etiqueta(instr->control.EtiquetaElse);
}

void gen_fin_switch(void) {
    emitir_etiqueta(switches[--numSwitches].salida);
    salida->sangria--;
    emitir("}");
}

// repeat: el cuerpo empieza en la etiqueta de entrada` }],
  ok: [[0, /"switch"[\s\S]*"case"[\s\S]*"default"/, "Palabras reservadas switch, case y default"], [0, /":"/, "Token para los dos puntos"], [3, /casos\s*:\s*casos\s+caso\s*\|\s*caso/, "Lista de casos con recursividad a la izquierda"], [3, /CASE\s+CONST\s+DOS_PUNTOS\s*\{/, "Acción a mitad de regla antes del bloque del caso"], [5, /error_semantico\s*\(/, "Se comprueban los tipos"], [5, /goto %s;/, "Cada caso salta a la salida: no hay caída"], [5, /\[\s*MAX_ANIDAMIENTO\s*\]/, "Una pila permite anidarlos"]],
  prueba: { src: `Program: {
    BeginVar
        int i; char c;
    EndVar
    i = 0;
    while (i < 4) {
        switch (i * 2) {
            case 0: { out "cero "; }
            case 2: { c = 'b'; switch (c) { case 'a': { out "A "; } default: { out "otra "; } } }
            case 4: { out "cuatro "; }
            default: { out "resto\\n"; }
        }
        ++i;
    }
}
`, out: "cero otra cuatro resto\n" },
  mal: { src: `Program: {
    BeginVar
        float x;
    EndVar
    x = 1.0;
    switch (x) { case 1.0: { out "a"; } default: { out "b"; } }
    switch (2) { case 'a': { out "a"; } default: { out "b"; } }
}
`, err: ["[Linea 6] Error semantico: la expresion del switch es de tipo float y debe ser int o char", "[Linea 7] Error semantico: la constante del case es de tipo char y el switch es de tipo int"] } },
];

const G0 = typeof window !== "undefined" ? window : globalThis;
G0.PL = G0.PL || {};
G0.PL.RETOS = RETOS;
}
