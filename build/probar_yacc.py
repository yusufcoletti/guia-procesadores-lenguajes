#!/usr/bin/env python3
"""Compila con bison y gcc cada ejercicio de yacc.js y lo prueba. Uso: python3 build/probar_yacc.py yacc.json"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
ej = json.load(open(sys.argv[1], encoding="utf-8")); d = tempfile.mkdtemp(prefix="yacc-")
def sh(c, e=None): r = subprocess.run(c, cwd=d, input=e, capture_output=True, text=True, timeout=30); return r.returncode, r.stdout, r.stderr
def probar(x):
    y, f = x["id"] + ".y", []
    cab = "" if "#include <stdio.h>" in x["sol"] or "antes" in x else "%{\n#include <stdio.h>\n%}\n"
    open(f"{d}/{y}", "w").write("%code top { int yylex(void); void yyerror(const char *); }\n".replace("%code top", "%code top ") + x.get("antes", cab) + x["sol"] + "\n%%\n" + x["fin"])
    rc, o, e = sh(["bison", "-o", x["id"] + ".c", y])
    if rc: return x["id"], ["bison: " + e]
    if "conflict" in e: f.append(("(esperado) " if x.get("conflictos") else "") + e[:900])
    rc, o, e = sh(["gcc", "-w", "-o", x["id"], x["id"] + ".c", "-lm"])
    if rc: return x["id"], ["gcc: " + e[:900]]
    for en, sa in x["casos"]:
        rc, o, e = sh(["./" + x["id"]], en)
        if o != sa: f.append(f"con {en!r} da {o!r} y se esperaba {sa!r}")
    return x["id"], f
with ThreadPoolExecutor(8) as p: r = list(p.map(probar, ej))
for i, f in r: print("BIEN" if not f else "MAL ", i, *f, sep="\n   " if f else " ")
