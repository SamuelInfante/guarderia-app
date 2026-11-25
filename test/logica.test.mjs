// Pruebas de las reglas del programa. Se ejecutan con:  node --test
import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../public/js/logica.js";

const HOY = "2026-11-16";
const tarea = (extra) => ({ titulo: "t", estado: "Pendiente", avance: 0, fechaLimite: "2026-12-31", fechaCompletada: null, ...extra });

test("el avance define el estado", () => {
  assert.deepEqual(L.calcularEstado(0, null, HOY), { avance: 0, estado: "Pendiente", fechaCompletada: null });
  assert.equal(L.calcularEstado(50, null, HOY).estado, "En curso");
  assert.deepEqual(L.calcularEstado(100, null, HOY), { avance: 100, estado: "Completada", fechaCompletada: HOY });
});

test("la fecha de cierre original se conserva y se borra al bajar de 100", () => {
  assert.equal(L.calcularEstado(100, "2026-11-01", HOY).fechaCompletada, "2026-11-01");
  assert.equal(L.calcularEstado(60, "2026-11-01", HOY).fechaCompletada, null);
});

test("el avance se limita entre 0 y 100", () => {
  assert.equal(L.calcularEstado(150, null, HOY).avance, 100);
  assert.equal(L.calcularEstado(-5, null, HOY).avance, 0);
});

test("situación de cada tarea", () => {
  assert.equal(L.situacion(tarea({ estado: "Completada", fechaLimite: "2026-11-20", fechaCompletada: "2026-11-20" }), HOY), "a-tiempo");
  assert.equal(L.situacion(tarea({ estado: "Completada", fechaLimite: "2026-11-20", fechaCompletada: "2026-11-21" }), HOY), "tardia");
  assert.equal(L.situacion(tarea({ fechaLimite: "2026-11-15" }), HOY), "vencida");
  assert.equal(L.situacion(tarea({ fechaLimite: HOY }), HOY), "por-vencer");
  assert.equal(L.situacion(tarea({ fechaLimite: "2026-11-23" }), HOY), "por-vencer");
  assert.equal(L.situacion(tarea({ fechaLimite: "2026-11-24" }), HOY), "en-plazo");
});

test("cumplimiento: 5 a tiempo, 1 tarde, 2 vencidas, 2 en plazo = 62,5 %", () => {
  const ok = { estado: "Completada", avance: 100, fechaLimite: "2026-11-10", fechaCompletada: "2026-11-09" };
  const tarde = { estado: "Completada", avance: 100, fechaLimite: "2026-11-10", fechaCompletada: "2026-11-12" };
  const lista = [...Array(5).fill(ok), tarde, tarea({ fechaLimite: "2026-11-01" }), tarea({ fechaLimite: "2026-11-02" }),
    tarea({ fechaLimite: "2026-12-30" }), tarea({ fechaLimite: "2027-01-30" })].map((t) => tarea(t));
  const r = L.resumir(lista, HOY);
  assert.equal(r.total, 10);
  assert.equal(r.aTiempo, 5);
  assert.equal(r.tardias, 1);
  assert.equal(r.vencidas, 2);
  assert.equal(r.enPlazo, 2);
  assert.equal(r.cumplimiento, 62.5);
});

test("sin tareas completadas ni vencidas el cumplimiento es 0 (sin dividir por cero)", () => {
  assert.equal(L.resumir([tarea({})], HOY).cumplimiento, 0);
  assert.equal(L.resumir([], HOY).cumplimiento, 0);
});

test("resumen por responsable agrupa y ordena", () => {
  const lista = [tarea({ responsableNombre: "Zoe" }), tarea({ responsableNombre: "Ana" }), tarea({ responsableNombre: "Ana" }), tarea({})];
  const filas = L.resumirPor(lista, "responsableNombre", "(Sin responsable)", HOY);
  assert.deepEqual(filas.map((f) => [f.nombre, f.total]), [["(Sin responsable)", 1], ["Ana", 2], ["Zoe", 1]]);
});

test("fechas", () => {
  assert.equal(L.sumarDias("2026-12-28", 7), "2027-01-04");
  assert.equal(L.formatearFecha("2026-11-16"), "16/11/2026");
});

test("esc neutraliza HTML", () => {
  assert.equal(L.esc('<img src=x onerror="a()">'), "&lt;img src=x onerror=&quot;a()&quot;&gt;");
});

test("CSV: comillas duplicadas y fórmulas neutralizadas", () => {
  const csv = L.aCsv([tarea({ titulo: '=SUMA(1,2) "x"', proyectoNombre: "P, Q", responsableNombre: "Ana", prioridad: "Alta" })], HOY);
  const [cabecera, fila] = csv.split("\r\n");
  assert.ok(cabecera.startsWith('"Tarea","Proyecto"'));
  assert.ok(fila.startsWith(`"'=SUMA(1,2) ""x""","P, Q"`));
});
