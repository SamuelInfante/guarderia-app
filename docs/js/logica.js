// =====================================================
//  LÓGICA DEL PROGRAMA (sin Firebase, sin pantalla)
//  Aquí están las reglas: estados, plazos, cumplimiento y CSV.
//  Las fechas se guardan como texto "AAAA-MM-DD" (ej. "2026-12-24").
// =====================================================

export const ROLES = { DIRECTORA: "Directora", DOCENTE: "Docente" };
export const ESTADOS = ["Pendiente", "En curso", "Completada"];
export const PRIORIDADES = ["Alta", "Media", "Baja"];

// ---------- Fechas ----------
export function hoy() {
  const d = new Date();
  return aTexto(d);
}

function aTexto(d) {
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export function sumarDias(fecha, dias) {
  const [a, m, d] = fecha.split("-").map(Number);
  return aTexto(new Date(a, m - 1, d + dias));
}

export function formatearFecha(fecha) {
  if (!fecha) return "";
  const [a, m, d] = fecha.split("-");
  return `${d}/${m}/${a}`;
}

export function formatearFechaHora(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${formatearFecha(aTexto(d))} ${hh}:${mm}`;
}

// ---------- Seguridad al mostrar texto ----------
// Convierte símbolos como < > & en texto inofensivo antes de ponerlo en la pantalla.
export function esc(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------- Avance y estado ----------
// Regla: 0 % = Pendiente, 1-99 % = En curso, 100 % = Completada (y se guarda el día de cierre).
export function calcularEstado(avance, fechaCompletadaActual, fechaHoy = hoy()) {
  const a = Math.min(100, Math.max(0, Number(avance) || 0));
  if (a >= 100) return { avance: 100, estado: "Completada", fechaCompletada: fechaCompletadaActual || fechaHoy };
  if (a > 0) return { avance: a, estado: "En curso", fechaCompletada: null };
  return { avance: 0, estado: "Pendiente", fechaCompletada: null };
}

// ---------- Plazos ----------
// Devuelve: "a-tiempo" | "tardia" | "vencida" | "por-vencer" | "en-plazo"
export function situacion(t, fechaHoy = hoy()) {
  if (t.estado === "Completada") {
    return t.fechaCompletada && t.fechaCompletada <= t.fechaLimite ? "a-tiempo" : "tardia";
  }
  if (t.fechaLimite < fechaHoy) return "vencida";
  if (t.fechaLimite <= sumarDias(fechaHoy, 7)) return "por-vencer";
  return "en-plazo";
}

export const ETIQUETA_SITUACION = {
  "a-tiempo": "A tiempo",
  "tardia": "Tardía",
  "vencida": "Vencida",
  "por-vencer": "Por vencer",
  "en-plazo": "En plazo",
};

// ---------- Cumplimiento ----------
// Cumplimiento = completadas a tiempo ÷ (completadas + vencidas sin completar) × 100
export function resumir(tareas, fechaHoy = hoy()) {
  const r = { total: tareas.length, completadas: 0, aTiempo: 0, tardias: 0, vencidas: 0, porVencer: 0, enPlazo: 0, avancePromedio: 0, cumplimiento: 0 };
  let suma = 0;
  for (const t of tareas) {
    suma += Number(t.avance) || 0;
    const s = situacion(t, fechaHoy);
    if (s === "a-tiempo") { r.completadas++; r.aTiempo++; }
    else if (s === "tardia") { r.completadas++; r.tardias++; }
    else if (s === "vencida") r.vencidas++;
    else if (s === "por-vencer") { r.porVencer++; r.enPlazo++; }
    else r.enPlazo++;
  }
  r.avancePromedio = tareas.length ? Math.round((suma / tareas.length) * 10) / 10 : 0;
  const base = r.completadas + r.vencidas;
  r.cumplimiento = base === 0 ? 0 : Math.round((r.aTiempo * 1000) / base) / 10;
  return r;
}

// Agrupa tareas (por responsable o por proyecto) y calcula el resumen de cada grupo.
export function resumirPor(tareas, campo, sinNombre, fechaHoy = hoy()) {
  const grupos = new Map();
  for (const t of tareas) {
    const nombre = t[campo] || sinNombre;
    if (!grupos.has(nombre)) grupos.set(nombre, []);
    grupos.get(nombre).push(t);
  }
  return [...grupos.entries()]
    .map(([nombre, lista]) => ({ nombre, ...resumir(lista, fechaHoy) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// ---------- CSV (para abrir en Excel) ----------
function celdaCsv(valor) {
  let texto = String(valor ?? "");
  // Evita que Excel ejecute un texto que empieza con = + - @ como si fuera una fórmula.
  if (/^[=+\-@]/.test(texto)) texto = "'" + texto;
  return '"' + texto.replace(/"/g, '""') + '"';
}

export function aCsv(tareas, fechaHoy = hoy()) {
  const filas = [["Tarea", "Proyecto", "Responsable", "Prioridad", "Fecha límite", "Estado", "Avance %", "Cumplimiento"]];
  for (const t of tareas) {
    filas.push([t.titulo, t.proyectoNombre, t.responsableNombre, t.prioridad, t.fechaLimite, t.estado, t.avance, ETIQUETA_SITUACION[situacion(t, fechaHoy)]]);
  }
  return filas.map((f) => f.map(celdaCsv).join(",")).join("\r\n");
}
