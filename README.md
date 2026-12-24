# Guía de Procesadores de Lenguajes

Guía interactiva para preparar los exámenes de teoría y de prácticas de **Procesadores de Lenguajes** (Universidad de Granada, curso 2026/27). Es HTML, CSS y JavaScript, sin compilación ni dependencias.

**Abrir la guía:** https://yusufcoletti.github.io/guia-procesadores-lenguajes/

## Qué tiene

- **Taller de código:** 19 cambios sobre el traductor de la práctica 5 (operadores, `for`, `switch`, `break`, coerción…) y 19 trozos de las prácticas para escribir de memoria.
- **Traductor en vivo:** el analizador de la práctica 5 en el navegador, con las tablas LALR de Bison: tokens, pila paso a paso, tabla de símbolos, errores y código C.
- **Caza el error:** errores como los de la defensa; hay que decir en qué línea y de qué tipo avisa el traductor.
- **Teoría** de los temas 1 a 12 y 70 **preguntas** de desarrollo, 29 de ellas del recopilatorio de exámenes.
- **Problemas** que se corrigen solos: tokens, LEX, LL(1), SLR/LALR/LR(1), YACC, cuartetos, tercetos, código P, memoria y bloques básicos.
- **Simulacros** de 90 minutos y **chuleta**.

El progreso se guarda en el navegador (localStorage). En claude.ai se guarda también en la cuenta, y Claude puede corregir las respuestas escritas.

## Archivos

| Ruta | Qué es |
|---|---|
| `index.html`, `styles.css`, `app.js` | Página, diseño e interfaz |
| `retos.js`, `problemas.js`, `yacc.js`, `preguntas.js`, `teoria.js` | Contenido |
| `motor.js`, `tablas.js` | Traductor de la práctica 5 en JavaScript y tablas generadas por Bison |
| `herramientas.js` | Algoritmos de gramáticas, código de tres direcciones y flujo de datos |
| `codigo.js` | Trozos de las prácticas (generado) |
| `build/` | Generación de `tablas.js` y `codigo.js`, y pruebas |

## Pruebas

```bash
node build/pruebas.mjs                       # soluciones de los problemas y resultados conocidos
node build/exportar.mjs retos.json           # y en WSL: python3 build/probar.py retos.json ../P5
node build/exportar_yacc.mjs yacc.json       # y en WSL: python3 build/probar_yacc.py yacc.json
```

`build/comparar.mjs` compara `motor.js` con el traductor real sobre una carpeta de programas.

Hecha con ayuda de IA (Claude) a partir de las prácticas y los apuntes de la asignatura.
