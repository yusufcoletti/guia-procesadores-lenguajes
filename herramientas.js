// Algoritmos de los temas 2 a 12: gramaticas (LL(1), SLR, LR(1), LALR), codigo de tres direcciones, tercetos,
// codigo P, bloques basicos y flujo de datos. Sin interfaz: los usa app.js y los prueba build/pruebas.mjs
window.PL = window.PL || {};
{
const EPS = "ε", FIN = "$";
const H = window.PL.H = { EPS, FIN };

/* ================= Gramaticas ================= */
// Texto: una linea por no terminal, "S -> a A | b"; simbolos separados por espacios; ε, λ o nada para la cadena vacia
H.gramatica = txt => {
  const P = [], N = [];
  for (const l of txt.split("\n").map(s => s.trim()).filter(Boolean)) {
    const m = l.match(/^(\S+)\s*(?:->|→|::=)\s*(.*)$/);
    if (!m) throw new Error(`No entiendo la línea «${l}». Escribe, por ejemplo: S -> a A | b`);
    if (!N.includes(m[1])) N.push(m[1]);
    for (const alt of m[2].split("|")) P.push({ i: m[1], d: alt.trim().split(/\s+/).filter(s => s && s !== EPS && s !== "λ") });
  }
  if (!P.length) throw new Error("Escribe al menos una producción.");
  const ter = []; P.forEach(p => p.d.forEach(s => { if (!N.includes(s) && !ter.includes(s)) ter.push(s); }));
  return { P, N, T: ter, S: P[0].i };
};
H.prod = p => p.i + " → " + (p.d.join(" ") || EPS);
H.iniciales = G => {
  const I = {}; G.T.forEach(t => I[t] = new Set([t])); G.N.forEach(n => I[n] = new Set());
  for (let c = true; c;) { c = false; for (const p of G.P) for (const s of H.iniDe(I, p.d)) if (!I[p.i].has(s)) { I[p.i].add(s); c = true; } }
  return I;
};
H.iniDe = (I, sec) => { // INICIALES de una secuencia
  const r = new Set();
  for (const s of sec) { let vacia = false; for (const x of I[s] || [s]) if (x === EPS) vacia = true; else r.add(x); if (!vacia) return r; }
  return r.add(EPS);
};
H.seguidores = (G, I = H.iniciales(G)) => {
  const F = {}; G.N.forEach(n => F[n] = new Set()); F[G.S].add(FIN);
  for (let c = true; c;) { c = false; for (const p of G.P) p.d.forEach((s, k) => { if (!F[s]) return;
    const r = H.iniDe(I, p.d.slice(k + 1)); const add = x => { if (!F[s].has(x)) { F[s].add(x); c = true; } };
    r.forEach(x => { if (x !== EPS) add(x); }); if (r.has(EPS)) F[p.i].forEach(add); }); }
  return F;
};
H.recursivaIzq = G => { // no terminales A con A =>+ A...
  const I = H.iniciales(G), dir = {};
  G.N.forEach(n => dir[n] = new Set());
  for (const p of G.P) for (const s of p.d) { if (dir[s]) dir[p.i].add(s); if (!(I[s] && I[s].has(EPS))) break; }
  return G.N.filter(n => { const v = new Set(), pila = [...dir[n]]; while (pila.length) { const x = pila.pop(); if (x === n) return true; if (!v.has(x)) { v.add(x); pila.push(...dir[x]); } } return false; });
};
H.quitarRecursividad = G => { // recursividad directa: A -> A a | b  =>  A -> b A'  ;  A' -> a A' | ε
  const l = [];
  for (const n of G.N) {
    const ps = G.P.filter(p => p.i === n), rec = ps.filter(p => p.d[0] === n && p.d.length > 1), no = ps.filter(p => p.d[0] !== n);
    if (!rec.length) { l.push(n + " -> " + ps.map(p => p.d.join(" ") || EPS).join(" | ")); continue; }
    let q = n + "'"; while (G.N.includes(q)) q += "'";
    l.push(n + " -> " + (no.length ? no.map(p => [...p.d, q].join(" ")).join(" | ") : q));
    l.push(q + " -> " + rec.map(p => [...p.d.slice(1), q].join(" ")).join(" | ") + " | " + EPS);
  }
  return l.join("\n");
};
H.factorizar = G => {
  let g = G;
  for (let v = 0; v < 20; v++) {
    let hecho = false; const l = [];
    for (const n of g.N) {
      const ps = g.P.filter(p => p.i === n).map(p => p.d), usados = new Set(), alt = [], extra = [];
      ps.forEach((d, i) => {
        if (usados.has(i)) return;
        const gr = ps.map((e, j) => j).filter(j => !usados.has(j) && d.length && ps[j][0] === d[0]);
        if (gr.length < 2) { alt.push(d.join(" ") || EPS); return; }
        gr.forEach(j => usados.add(j)); hecho = true;
        let k = 0; while (gr.every(j => ps[j][k] !== undefined && ps[j][k] === d[k])) k++;
        let q = n + "'"; while (g.N.includes(q) || extra.some(x => x.startsWith(q + " "))) q += "'";
        alt.push([...d.slice(0, k), q].join(" ")); extra.push(q + " -> " + gr.map(j => ps[j].slice(k).join(" ") || EPS).join(" | "));
      });
      l.push(n + " -> " + [...new Set(alt)].join(" | "), ...extra);
    }
    if (!hecho) return l.join("\n");
    g = H.gramatica(l.join("\n"));
  }
  return g.N.map(n => n + " -> " + g.P.filter(p => p.i === n).map(p => p.d.join(" ") || EPS).join(" | ")).join("\n");
};
H.ll1 = G => {
  const I = H.iniciales(G), F = H.seguidores(G, I), M = {}, conf = [];
  G.N.forEach(n => M[n] = {});
  G.P.forEach((p, k) => {
    const ini = H.iniDe(I, p.d), en = a => { (M[p.i][a] = M[p.i][a] || []).includes(k) || M[p.i][a].push(k); };
    ini.forEach(a => { if (a !== EPS) en(a); }); if (ini.has(EPS)) F[p.i].forEach(en);
  });
  G.N.forEach(n => Object.entries(M[n]).forEach(([a, v]) => { if (v.length > 1) conf.push([n, a, v]); }));
  return { I, F, M, conf, cols: [...G.T, FIN], es: !conf.length };
};
H.trazaLL = (G, L, ent) => {
  const e = [...ent.trim().split(/\s+/).filter(Boolean), FIN], pila = [FIN, G.S], r = []; let i = 0;
  for (let n = 0; n < 200; n++) {
    const X = pila[pila.length - 1], a = e[i], f = { pila: pila.join(" "), ent: e.slice(i).join(" ") }; r.push(f);
    if (X === FIN && a === FIN) { f.ac = "Acepta"; f.ok = true; break; }
    if (!G.N.includes(X)) { if (X === a) { f.ac = `Empareja ${a}`; pila.pop(); i++; continue; } f.ac = `Error: esperaba ${X} y llega ${a}`; f.mal = true; break; }
    const c = (L.M[X] || {})[a];
    if (!c) { f.ac = `Error: M[${X}, ${a}] está vacía`; f.mal = true; break; }
    f.ac = H.prod(G.P[c[0]]) + (c.length > 1 ? "  (celda con conflicto: se toma la primera)" : ""); pila.pop(); pila.push(...G.P[c[0]].d.slice().reverse());
  }
  return r;
};

// tipo: "SLR", "LR1" o "LALR". Items [produccion, punto, anticipacion]; la produccion 0 es la aumentada
H.lr = (G0, tipo) => {
  let S2 = G0.S + "'"; while (G0.N.includes(S2)) S2 += "'";
  const G = { P: [{ i: S2, d: [G0.S] }, ...G0.P], N: [S2, ...G0.N], T: G0.T, S: S2 }, I = H.iniciales(G), F = H.seguidores(G, I), con = tipo !== "SLR";
  const cl = its => {
    const m = new Map(its.map(x => [x.join("|"), x])), q = [...its];
    while (q.length) { const [p, k, a] = q.shift(), B = G.P[p].d[k]; if (!G.N.includes(B)) continue;
      const an = con ? H.iniDe(I, [...G.P[p].d.slice(k + 1), a]) : [""];
      G.P.forEach((x, j) => { if (x.i === B) an.forEach(b => { const it = [j, 0, b], c = it.join("|"); if (!m.has(c)) { m.set(c, it); q.push(it); } }); }); }
    return [...m.values()];
  };
  const clave = its => its.map(x => x.join("|")).sort().join(" "), nucleo = its => [...new Set(its.map(x => x[0] + "." + x[1]))].sort().join(" ");
  let E = [cl([[0, 0, con ? FIN : ""]])], ir = [{}]; const ind = new Map([[clave(E[0]), 0]]);
  for (let i = 0; i < E.length && E.length < 400; i++) {
    const sim = []; E[i].forEach(([p, k]) => { const s = G.P[p].d[k]; if (s !== undefined && !sim.includes(s)) sim.push(s); });
    for (const s of sim) { const n = cl(E[i].filter(([p, k]) => G.P[p].d[k] === s).map(([p, k, a]) => [p, k + 1, a])), c = clave(n);
      if (!ind.has(c)) { ind.set(c, E.length); E.push(n); ir.push({}); } ir[i][s] = ind.get(c); }
  }
  let unidos = null;
  if (tipo === "LALR") {
    const nuc = new Map(), de = []; unidos = [];
    E.forEach((e, i) => { const c = nucleo(e); if (!nuc.has(c)) { nuc.set(c, unidos.length); unidos.push([]); } de[i] = nuc.get(c); unidos[de[i]].push(i); });
    const E2 = unidos.map(g => { const m = new Map(); g.forEach(i => E[i].forEach(x => m.set(x.join("|"), x))); return [...m.values()]; });
    const ir2 = unidos.map(g => Object.fromEntries(Object.entries(ir[g[0]]).map(([s, d]) => [s, de[d]])));
    E = E2; ir = ir2;
  }
  const cols = [...G.T, FIN], A = E.map(() => ({})), conf = [];
  const pon = (e, a, x) => { const c = A[e][a] = A[e][a] || []; if (!c.includes(x)) c.push(x); };
  E.forEach((its, e) => {
    for (const s in ir[e]) if (!G.N.includes(s)) pon(e, s, "d" + ir[e][s]);
    its.forEach(([p, k, a]) => { if (k !== G.P[p].d.length) return; if (p === 0) return pon(e, FIN, "acc"); (con ? [a] : [...F[G.P[p].i]]).forEach(b => pon(e, b, "r" + p)); });
    for (const a of cols) if (A[e][a] && A[e][a].length > 1) conf.push([e, a, A[e][a], A[e][a].some(x => x[0] === "d") ? "desplaza/reduce" : "reduce/reduce"]);
  });
  const items = e => { const m = new Map(); E[e].forEach(([p, k, a]) => { const c = p + "." + k; if (!m.has(c)) m.set(c, [p, k, []]); if (a) m.get(c)[2].push(a); });
    return [...m.values()].map(([p, k, an]) => G.P[p].i + " → " + [...G.P[p].d.slice(0, k), "·", ...G.P[p].d.slice(k)].join(" ") + (an.length ? ", " + an.sort().join("/") : "")); };
  return { G, E, ir, A, cols, nt: G0.N, conf, items, unidos, F, es: !conf.length };
};
H.trazaLR = (L, ent) => {
  const e = [...ent.trim().split(/\s+/).filter(Boolean), FIN], est = [0], sim = [""], r = []; let i = 0;
  for (let n = 0; n < 300; n++) {
    const s = est[est.length - 1], a = e[i], c = L.A[s][a], f = { pila: est.map((x, j) => (sim[j] ? sim[j] + " " : "") + x).join(" "), ent: e.slice(i).join(" ") }; r.push(f);
    if (!c) { const v = Object.keys(L.A[s]); f.ac = `Error: el estado ${s} esperaba ${v.join(", ")}`; f.mal = true; break; }
    const x = c[0]; const nota = c.length > 1 ? `  (conflicto ${c.join("/")}: se toma ${x})` : "";
    if (x === "acc") { f.ac = "Acepta"; f.ok = true; break; }
    if (x[0] === "d") { f.ac = `Desplaza ${a} (${x})` + nota; est.push(+x.slice(1)); sim.push(a); i++; continue; }
    const p = L.G.P[+x.slice(1)]; f.ac = `Reduce ${x}: ${H.prod(p)}` + nota; est.length -= p.d.length; sim.length -= p.d.length; est.push(L.ir[est[est.length - 1]][p.i]); sim.push(p.i);
  }
  return r;
};

/* ================= Codigo de tres direcciones ================= */
const ID = "[A-Za-z_][A-Za-z0-9_.']*", OPD = `(?:${ID}|\\d+(?:\\.\\d+)?)`;
const REL = { "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b, "=": (a, b) => a === b, "==": (a, b) => a === b, "!=": (a, b) => a !== b, "<>": (a, b) => a !== b, "≠": (a, b) => a !== b };
const OPS = { "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a % b, mod: (a, b) => a % b, and: (a, b) => +(a !== 0 && b !== 0), or: (a, b) => +(a !== 0 || b !== 0), "&&": (a, b) => +(a !== 0 && b !== 0), "||": (a, b) => +(a !== 0 || b !== 0), ...Object.fromEntries(Object.entries(REL).map(([k, f]) => [k, (a, b) => +f(a, b)])) };
const rOP = "\\+|-|\\*|/|%|mod|and|or|&&|\\|\\||<=|>=|==|!=|<>|≠|<|>|=";
// Convierte el texto en instrucciones; lanza un error que explica que linea no es de tres direcciones
H.tac = txt => {
  const ins = [], et = {}; let n = 0;
  for (let l of txt.split("\n")) {
    n++; l = l.replace(/\/\/.*$/, "").trim().replace(/;$/, "").trim(); if (!l) continue;
    let m; while ((m = l.match(new RegExp(`^(${ID})\\s*:(?!=)\\s*`)))) { et[m[1]] = ins.length; l = l.slice(m[0].length); }
    if (!l) continue;
    const I = o => ins.push({ ...o, n, txt: l }), o = `(${OPD})`, neg = "(?:!|not |if ?false )";
    if ((m = l.match(new RegExp(`^goto\\s+(${ID})$`)))) I({ k: "goto", L: m[1] });
    else if ((m = l.match(new RegExp(`^if\\s+(!|not\\s|false\\s)\\s*${o}\\s+goto\\s+(${ID})$`)))) I({ k: "ifn", a: m[2], L: m[3] });
    else if ((m = l.match(new RegExp(`^if\\s*\\(?\\s*${o}\\s*(<=|>=|==|!=|<>|≠|<|>|=)\\s*${o}\\s*\\)?\\s*goto\\s+(${ID})$`)))) I({ k: "if", a: m[1], op: m[2], b: m[3], L: m[4] });
    else if ((m = l.match(new RegExp(`^if\\s+${o}\\s+goto\\s+(${ID})$`)))) I({ k: "ifv", a: m[1], L: m[2] });
    else if ((m = l.match(/^\(\s*([^,]+?)\s*,\s*([^,]+?)\s*,\s*([^,]*?)\s*,\s*([^,]+?)\s*\)$/))) { // cuarteto (op, a, b, r)
      const [, op, a, b, r] = m, un = !b || /^[-–—_ø]+$/.test(b);
      if (op === "=" || op === ":=") I({ k: "copia", r, a }); else if (!OPS[op] && !(un && /^(-|not|!|~|menos)$/.test(op))) throw new Error(`Línea ${n}: no conozco el operador «${op}».`); else I(un ? { k: "un", op, a, r } : { k: "bin", op, a, b, r });
    }
    else if ((m = l.match(new RegExp(`^(${ID})\\s*:?=\\s*(${ID})\\s*\\[\\s*${o}\\s*\\]$`)))) I({ k: "carga", r: m[1], v: m[2], a: m[3] });
    else if ((m = l.match(new RegExp(`^(${ID})\\s*\\[\\s*${o}\\s*\\]\\s*:?=\\s*${o}$`)))) I({ k: "guarda", v: m[1], a: m[2], b: m[3] });
    else if ((m = l.match(new RegExp(`^(${ID})\\s*:?=\\s*(-|not\\s|!)\\s*${o}$`)))) I({ k: "un", r: m[1], op: m[2].trim(), a: m[3] });
    else if ((m = l.match(new RegExp(`^(${ID})\\s*:?=\\s*${o}\\s*(${rOP})\\s*${o}$`)))) I({ k: "bin", r: m[1], a: m[2], op: m[3], b: m[4] });
    else if ((m = l.match(new RegExp(`^(${ID})\\s*:?=\\s*${o}$`)))) I({ k: "copia", r: m[1], a: m[2] });
    else throw new Error(`Línea ${n}: «${l}» no es una instrucción de tres direcciones. Como mucho un operador y un destino, por ejemplo t1 := a + b.`);
  }
  for (const i of ins) if (i.L && !(i.L in et)) throw new Error(`Línea ${i.n}: la etiqueta ${i.L} no está en ningún sitio.`);
  return { ins, et };
};
H.correr = ({ ins, et }, env, max = 5000) => {
  const v = structuredClone(env), val = x => { if (/^\d/.test(x)) return +x; if (x === "true") return 1; if (x === "false") return 0; if (!(x in v)) throw new Error(`«${x}» se usa sin tener valor.`); return v[x]; };
  let p = 0, k = 0;
  while (p < ins.length) {
    if (++k > max) throw new Error("Parece un bucle infinito.");
    const i = ins[p++];
    switch (i.k) {
      case "goto": p = et[i.L]; break;
      case "if": if (REL[i.op](val(i.a), val(i.b))) p = et[i.L]; break;
      case "ifv": if (val(i.a) !== 0) p = et[i.L]; break;
      case "ifn": if (val(i.a) === 0) p = et[i.L]; break;
      case "copia": v[i.r] = val(i.a); break;
      case "un": v[i.r] = /^(-|menos)$/.test(i.op) ? -val(i.a) : +(val(i.a) === 0); break;
      case "bin": v[i.r] = OPS[i.op](val(i.a), val(i.b)); break;
      case "carga": { const a = v[i.v]; if (!Array.isArray(a)) throw new Error(`«${i.v}» no es un array.`); v[i.r] = a[val(i.a)]; break; }
      case "guarda": { const a = v[i.v]; if (!Array.isArray(a)) throw new Error(`«${i.v}» no es un array.`); a[val(i.a)] = val(i.b); break; }
    }
  }
  return v;
};
// ej: { vars: {a:[min,max]}, arr: {A:[tam]}, ref: env => {x: valor} }. Devuelve null si es correcto o el motivo del fallo
H.corregir = (txt, ej, leer = H.tac, correr = H.correr) => {
  let prog; try { prog = leer(txt); } catch (e) { return e.message; }
  if (!(prog.ins || prog).length) return "Escribe el código.";
  let s = 12345; const az = (a, b) => { s = (s * 1103515245 + 12345) % 2147483648; return a + Math.floor(s / 2147483648 * (b - a + 1)); };
  for (let k = 0; k < 40; k++) {
    const env = {}; for (const x in ej.vars) env[x] = az(...ej.vars[x]); for (const x in ej.arr || {}) env[x] = Array.from({ length: ej.arr[x] }, () => az(-9, 9));
    const desc = Object.entries(env).map(([a, b]) => `${a} = ${Array.isArray(b) ? "[" + b.join(", ") + "]" : b}`).join(", ");
    let r; try { r = correr(prog, env); } catch (e) { return `Con ${desc}: ${e.message}`; }
    const esp = ej.ref(structuredClone(env));
    for (const x in esp) if (r[x] === undefined || Math.abs(r[x] - esp[x]) > 1e-6 || Number.isNaN(r[x]) !== Number.isNaN(esp[x])) return `Con ${desc}, ${x} acaba valiendo ${r[x] === undefined ? "nada (no se le asigna)" : +(+r[x]).toFixed(4)} y debería valer ${+(+esp[x]).toFixed(4)}.`;
  }
  return null;
};
// Tercetos: una linea por terceto, "[1] (*, b, c)"; los resultados se citan con [n]
H.tercetos = txt => txt.split("\n").map(l => l.trim()).filter(Boolean).map((l, k) => {
  const m = l.match(/^(?:\[?(\d+)\]?[.:]?\s*)?\(\s*([^,]+?)\s*,\s*([^,]+?)\s*(?:,\s*([^,]*?)\s*)?\)$/);
  if (!m) throw new Error(`Línea ${k + 1}: «${l}» no es un terceto. Formato: [1] (*, b, c)`);
  if (m[1] && +m[1] !== k + 1) throw new Error(`Línea ${k + 1}: numera los tercetos seguidos, empezando en [1].`);
  return { op: m[2], a: m[3], b: m[4] || "" };
});
H.correrTercetos = (ts, env) => {
  const v = structuredClone(env), r = [];
  const val = x => { const m = x.match(/^[[(](\d+)[\])]$/); if (m) { if (!(m[1] - 1 in r)) throw new Error(`el terceto ${x} todavía no se ha calculado.`); return r[m[1] - 1]; } if (/^\d/.test(x)) return +x; if (!(x in v)) throw new Error(`«${x}» se usa sin tener valor.`); return v[x]; };
  ts.forEach((t, i) => { const un = !t.b || /^[-–—_]+$/.test(t.b);
    if (t.op === "=" || t.op === ":=") r[i] = v[t.a] = val(t.b); else if (un) r[i] = -val(t.a); else { if (!OPS[t.op]) throw new Error(`no conozco el operador «${t.op}».`); r[i] = OPS[t.op](val(t.a), val(t.b)); } });
  return v;
};
// Codigo P: ldc, lod, adi, sbi, mpi, dvi, ngi; el resultado queda en la cima de la pila
H.codigoP = txt => txt.split("\n").map(l => l.replace(/;.*$/, "").trim().toLowerCase()).filter(Boolean).map((l, k) => {
  const [o, a, x] = l.split(/\s+/); if (x || !/^(ldc|lod|adi|sbi|mpi|dvi|ngi)$/.test(o) || (/^l/.test(o) ? !a : a)) throw new Error(`Línea ${k + 1}: «${l}» no es válida. Usa ldc 2, lod a, adi, sbi, mpi, dvi o ngi.`); return { o, a };
});
H.correrP = (is, env) => {
  const p = [], e = Object.fromEntries(Object.entries(env).map(([k, v]) => [k.toLowerCase(), v]));
  for (const { o, a } of is) {
    if (o === "ldc") p.push(+a); else if (o === "lod") { if (!(a in e)) throw new Error(`no existe la variable ${a}.`); p.push(e[a]); }
    else if (o === "ngi") { if (!p.length) throw new Error("ngi con la pila vacía."); p.push(-p.pop()); }
    else { if (p.length < 2) throw new Error(`${o} necesita dos valores en la pila.`); const b = p.pop(), x = p.pop(); p.push({ adi: x + b, sbi: x - b, mpi: x * b, dvi: x / b }[o]); }
  }
  if (p.length !== 1) throw new Error(`al final quedan ${p.length} valores en la pila y debe quedar uno.`);
  return { resultado: p[0] };
};

/* ================= Bloques basicos y flujo de datos ================= */
H.bloques = lineas => { // lineas de codigo intermedio; las etiquetas van en su linea: "L1: t1 := 4 * i"
  const et = {}, salto = [], ins = lineas.map((l, i) => { const m = l.match(/^(\w+):(?!=)\s*(.*)$/); if (m) et[m[1]] = i; const c = m ? m[2] : l, g = c.match(/goto (\w+)$/); salto[i] = g && { L: g[1], cond: /^if/.test(c) }; return c; });
  const lid = new Map([[0, "es la primera proposición"]]);
  salto.forEach((s, i) => { if (!s) return; if (!lid.has(et[s.L])) lid.set(et[s.L], `es el destino de un salto (${s.L})`); if (i + 1 < ins.length && !lid.has(i + 1)) lid.set(i + 1, "va justo después de un salto"); });
  const ini = [...lid.keys()].sort((a, b) => a - b), B = ini.map((a, k) => ({ n: k + 1, a, b: (ini[k + 1] ?? ins.length) - 1 })), de = i => B.findIndex(b => i >= b.a && i <= b.b);
  B.forEach((b, k) => { const s = salto[b.b]; b.suc = []; if (s) b.suc.push(de(et[s.L])); if ((!s || s.cond) && B[k + 1]) b.suc.push(k + 1); b.suc = [...new Set(b.suc)]; });
  B.forEach((b, k) => b.pred = B.map((x, j) => j).filter(j => B[j].suc.includes(k)));
  return { B, lid, ins };
};
const usoDef = c => { // [variable definida, variables usadas]
  const m = c.match(/^([A-Za-z_]\w*)(\[[^\]]*\])?\s*:?=\s*(.*)$/), vs = s => (s.replace(/goto \w+$/, "").match(/[A-Za-z_]\w*/g) || []).filter(x => !/^(if|goto|not|and|or|write|read|halt|false|true)$/.test(x));
  if (/^read /.test(c)) return [c.slice(5).trim(), []];
  return m ? (m[2] ? [null, [m[1], ...vs(m[2]), ...vs(m[3])]] : [m[1], vs(m[3])]) : [null, vs(c)];
};
H.alcance = ({ B, ins }) => { // definiciones d1, d2... que alcanzan cada bloque
  const defs = []; ins.forEach((c, i) => { const v = usoDef(c)[0]; if (v) defs.push({ d: "d" + (defs.length + 1), v, i }); });
  const r = B.map(b => { const mias = defs.filter(x => x.i >= b.a && x.i <= b.b), gen = mias.filter(x => !mias.some(y => y.v === x.v && y.i > x.i)), vs = new Set(mias.map(x => x.v));
    return { gen: new Set(gen.map(x => x.d)), des: new Set(defs.filter(x => vs.has(x.v) && !gen.includes(x)).map(x => x.d)), ent: new Set(), sal: new Set(gen.map(x => x.d)) }; });
  const it = []; for (let c = true; c;) { c = false; B.forEach((b, k) => { const e = new Set(b.pred.flatMap(p => [...r[p].sal])), s = new Set([...r[k].gen, ...[...e].filter(x => !r[k].des.has(x))]);
    if (s.size !== r[k].sal.size || e.size !== r[k].ent.size) c = true; r[k].ent = e; r[k].sal = s; }); it.push(r.map(x => ({ ent: [...x.ent], sal: [...x.sal] }))); }
  return { defs, r, it };
};
H.activas = ({ B, ins }) => { // variables activas: analisis hacia atras
  const r = B.map(b => { const uso = new Set(), def = new Set(); for (let i = b.a; i <= b.b; i++) { const [d, u] = usoDef(ins[i]); u.forEach(x => { if (!def.has(x)) uso.add(x); }); if (d) def.add(d); } return { gen: uso, des: def, ent: new Set(uso), sal: new Set() }; });
  for (let c = true; c;) { c = false; for (let k = B.length - 1; k >= 0; k--) { const s = new Set(B[k].suc.flatMap(p => [...r[p].ent])), e = new Set([...r[k].gen, ...[...s].filter(x => !r[k].des.has(x))]); if (s.size !== r[k].sal.size || e.size !== r[k].ent.size) c = true; r[k].sal = s; r[k].ent = e; } }
  return { r };
};

/* ================= Expresiones regulares y precedencia ================= */
// Patron LEX -> RegExp de JavaScript (literales entre comillas y las definiciones {letra} y {digito})
H.lex = pat => new RegExp("^(?:" + pat.replace(/"((?:[^"\\]|\\.)*)"/g, (_, s) => s.replace(/\\(.)/g, "$1").replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&")).replace(/\{letra\}/g, "[a-zA-Z]").replace(/\{digito\}/g, "[0-9]") + ")$");
// Conflicto del ejercicio 18: que hacer en el estado "E -> E r E ." cuando llega el operador t
H.conflicto = (prec, asoc, r, t) => prec[t] > prec[r] ? "d" : prec[t] < prec[r] ? "r" : asoc[t] === "izq" ? "r" : asoc[t] === "der" ? "d" : "e";
}
