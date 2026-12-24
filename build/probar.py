#!/usr/bin/env python3
"""Compila y prueba la solucion de cada reto sobre una copia de P5 (necesita flex, bison, make y gcc).
Uso (en WSL o Linux):  node build/exportar.mjs retos.json && python3 build/probar.py retos.json ../P5"""
import json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor

retos, p5 = json.load(open(sys.argv[1], encoding="utf-8")), os.path.abspath(sys.argv[2])
base = tempfile.mkdtemp(prefix="retos-")

def sh(cmd, cwd, entrada=None):
    r = subprocess.run(cmd, cwd=cwd, input=entrada, capture_output=True, text=True, timeout=60)
    return r.returncode, r.stdout, r.stderr

def probar(r):
    d, fallos = os.path.join(base, r["id"]), []
    shutil.copytree(p5, d)
    sh(["make", "clean"], d)
    for i, c in enumerate(r["cambios"]):
        p = os.path.join(d, c["f"]); t = open(p, encoding="utf-8").read()
        if t.count(c["a"]) != 1: return r["id"], [f"cambio {i} ({c['f']}): el texto original aparece {t.count(c['a'])} veces"]
        open(p, "w", encoding="utf-8").write(t.replace(c["a"], c["n"]))
    rc, out, err = sh(["make"], d)
    if rc or "warning" in err or "conflict" in err: return r["id"], ["make: " + err[-1500:]]
    def traducir(nombre, src):
        open(os.path.join(d, nombre + ".txt"), "w", encoding="utf-8").write(src)
        return sh(["./traductor", nombre + ".txt", "gen/" + nombre], d)
    p = r["prueba"]
    rc, out, err = traducir("prueba", p["src"])
    if rc: fallos.append("prueba no traduce: " + err)
    else:
        av = [l for l in err.split("\n") if l]
        if av != p.get("avisos", []): fallos.append(f"avisos {av}")
        rc, o, e = sh(["gcc", "-Wall", "-Wextra", "-Wno-unused", "-Wno-unused-parameter", "-o", "prueba", "gen/prueba/prueba.c"], d)
        if rc or e: fallos.append("gcc: " + e[:800])
        if not rc:
            rc, o, e = sh(["./prueba"], d, p.get("in", ""))
            if o != p["out"]: fallos.append(f"salida {o!r} y se esperaba {p['out']!r} {e}")
    if "mal" in r:
        rc, out, err = traducir("mal", r["mal"]["src"])
        got = [l for l in err.split("\n") if l]
        if rc == 0 or got != r["mal"]["err"]: fallos.append(f"errores {got} y se esperaba {r['mal']['err']}")
    rc, out, err = sh(["make", "test"], d)
    if "5 de 5 ejemplos correctos" not in out: fallos.append("make test: " + out[-400:] + err[-400:])
    return r["id"], fallos

with ThreadPoolExecutor(8) as ex: res = list(ex.map(probar, retos))
for i, f in res: print(("BIEN " if not f else "MAL  ") + i, *f, sep="\n     " if f else "")
print(sum(not f for _, f in res), "de", len(res), "retos correctos")
shutil.rmtree(base)
sys.exit(any(f for _, f in res))
