// =====================================================
//  PANTALLAS DEL PROGRAMA
//  Cada "vista..." dibuja una pantalla. El menú cambia la dirección (#/tareas, #/reportes...)
//  y la función irA() decide qué pantalla mostrar.
// =====================================================
import {
  auth, firebaseConfig, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail,
} from "./firebase.js";
import * as D from "./datos.js";
import * as L from "./logica.js";

const { esc } = L;
const $app = document.getElementById("app");
const $ventana = document.getElementById("ventana");

let yo = null;                 // persona que inició sesión: { uid, nombre, email, rol }
let ignorarCambioAuth = false; // se usa al crear a la primera directora
let mensajeIngreso = "";       // mensaje que se muestra en la pantalla de ingreso
const esDirectora = () => yo?.rol === L.ROLES.DIRECTORA;

// ---------- Utilidades ----------
function aviso(texto, tipo = "") {
  const caja = document.createElement("div");
  caja.className = "aviso " + tipo;
  caja.textContent = texto;
  document.getElementById("avisos").appendChild(caja);
  setTimeout(() => caja.remove(), 3500);
}

function mensajeError(e) {
  const textos = {
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/wrong-password": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "Correo o contraseña incorrectos.",
    "auth/invalid-email": "El correo no es válido.",
    "auth/missing-password": "Escribe la contraseña.",
    "auth/email-already-in-use": "Ese correo ya tiene una cuenta.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
    "auth/network-request-failed": "No hay conexión a internet.",
    "auth/operation-not-allowed": "En Firebase falta activar el acceso con correo y contraseña.",
    "permission-denied": "No tienes permiso para hacer esto. Revisa las reglas de Firestore.",
    "unavailable": "No se pudo conectar con la base de datos. Revisa tu internet.",
  };
  return textos[e?.code] || "Ocurrió un error. Intenta de nuevo.";
}

// Ejecuta una acción deshabilitando el botón y mostrando el error si falla.
async function conBoton(boton, accion) {
  boton.disabled = true;
  try { await accion(); }
  catch (e) { console.error(e); aviso(mensajeError(e), "error"); }
  finally { boton.disabled = false; }
}

function descargarCsv(nombre, texto) {
  const blob = new Blob([String.fromCharCode(0xFEFF) + texto], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- Arranque ----------
if (firebaseConfig.apiKey.startsWith("TU-")) {
  $app.innerHTML = `<div class="ingreso"><div class="caja">
    <div class="oso">⚙️</div><h1>Falta configurar Firebase</h1>
    <p>Abre el archivo <strong>public/js/config.js</strong> y reemplaza los valores de ejemplo por los de tu proyecto de Firebase.</p>
    <p class="suave">Los pasos están en el archivo README.md.</p></div></div>`;
} else {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  onAuthStateChanged(auth, (user) => { if (!ignorarCambioAuth) entrar(user); });
  window.addEventListener("hashchange", irA);
  $ventana.addEventListener("click", (e) => { if (e.target === $ventana) $ventana.close(); });
}

// Se ejecuta cada vez que alguien inicia o cierra sesión.
async function entrar(user) {
  if (!user) { yo = null; return pantallaIngreso(); }
  try {
    const perfil = await D.obtenerUsuario(user.uid);
    if (!perfil || !perfil.activo) {
      mensajeIngreso = "Tu usuario no está habilitado. Consulta con la dirección.";
      return signOut(auth);   // al cerrar sesión se vuelve a la pantalla de ingreso
    }
    yo = perfil;
    armarMarco();
    irA();
  } catch (e) {
    console.error(e);
    mensajeIngreso = mensajeError(e);
    signOut(auth);
  }
}

// ---------- Pantalla de ingreso ----------
async function pantallaIngreso() {
  const mensaje = mensajeIngreso;
  mensajeIngreso = "";
  $app.innerHTML = `
    <div class="ingreso"><div class="caja">
      <div class="oso">🧸</div>
      <h1>Guardería</h1>
      <p class="suave" style="text-align:center;margin:0">Actividades, responsables y plazos</p>
      <form id="formIngreso" class="formulario" style="border:0;padding:0">
        <label>Correo<input type="email" id="correo" autocomplete="username" required></label>
        <label>Contraseña<input type="password" id="clave" autocomplete="current-password" required></label>
        <p class="error" id="errorIngreso">${esc(mensaje)}</p>
        <button class="btn" type="submit">Ingresar</button>
        <button class="enlace" type="button" id="olvide">Olvidé mi contraseña</button>
      </form>
      <div id="zonaPrimera"></div>
    </div></div>`;

  const $error = document.getElementById("errorIngreso");
  document.getElementById("formIngreso").addEventListener("submit", async (e) => {
    e.preventDefault();
    const boton = e.target.querySelector("button[type=submit]");
    boton.disabled = true; $error.textContent = "";
    try { await signInWithEmailAndPassword(auth, correo.value.trim(), clave.value); }
    catch (err) { $error.textContent = mensajeError(err); boton.disabled = false; }
  });
  document.getElementById("olvide").addEventListener("click", async () => {
    if (!correo.value.trim()) { $error.textContent = "Escribe tu correo y vuelve a pulsar este botón."; return; }
    try { await sendPasswordResetEmail(auth, correo.value.trim()); aviso("Te enviamos un correo para cambiar la contraseña."); }
    catch (err) { $error.textContent = mensajeError(err); }
  });

  // Si todavía no existe la directora, se ofrece crearla.
  try {
    if (!(await D.hayConfiguracionInicial())) mostrarPrimeraVez();
  } catch (e) { console.error(e); }
}

function mostrarPrimeraVez() {
  const zona = document.getElementById("zonaPrimera");
  if (!zona) return;
  zona.innerHTML = `<button class="enlace" type="button" id="abrirPrimera">¿Primera vez? Crear la cuenta de la directora</button>`;
  document.getElementById("abrirPrimera").addEventListener("click", () => {
    zona.innerHTML = `
      <form id="formPrimera" class="formulario" style="border:0;padding:0">
        <h2 style="margin:0">Cuenta de la directora</h2>
        <p class="suave" style="margin:0">Se puede crear una sola vez. Después, la directora crea las cuentas del personal.</p>
        <label>Nombre<input id="pNombre" required maxlength="60"></label>
        <label>Correo<input type="email" id="pCorreo" required></label>
        <label>Contraseña (mínimo 6 caracteres)<input type="password" id="pClave" minlength="6" required autocomplete="new-password"></label>
        <p class="error" id="errorPrimera"></p>
        <button class="btn" type="submit">Crear y entrar</button>
      </form>`;
    document.getElementById("formPrimera").addEventListener("submit", async (e) => {
      e.preventDefault();
      const boton = e.target.querySelector("button[type=submit]");
      const $err = document.getElementById("errorPrimera");
      boton.disabled = true; $err.textContent = "";
      ignorarCambioAuth = true;   // evita que se cierre la sesión antes de guardar el perfil
      try {
        await D.crearPrimeraDirectora({ nombre: pNombre.value.trim(), email: pCorreo.value.trim(), password: pClave.value });
        ignorarCambioAuth = false;
        await entrar(auth.currentUser);
      } catch (err) {
        console.error(err);
        ignorarCambioAuth = false;
        $err.textContent = mensajeError(err);
        boton.disabled = false;
        if (auth.currentUser) { mensajeIngreso = mensajeError(err); signOut(auth); }
      }
    });
  });
}

// ---------- Marco general (barra, menú y zona de contenido) ----------
function armarMarco() {
  const opciones = [["inicio", "🏠", "Inicio"], ["tareas", "📋", "Tareas"], ["seguimiento", "📈", "Avance"]];
  if (esDirectora()) opciones.push(["reportes", "📊", "Reportes"], ["proyectos", "📁", "Proyectos"], ["personal", "👥", "Personal"]);
  $app.innerHTML = `
    <div class="app">
      <header class="barra">
        <strong>🧸 Guardería</strong>
        <span class="yo">${esc(yo.nombre)}<br>${esc(yo.rol)}</span>
        <button class="btn sec chico" id="btnSalir">Salir</button>
      </header>
      <nav class="menu">
        ${opciones.map(([id, icono, texto]) => `<a href="#/${id}" data-ruta="${id}"><span class="icono">${icono}</span><span>${texto}</span></a>`).join("")}
      </nav>
      <main id="contenido"></main>
    </div>`;
  document.getElementById("btnSalir").addEventListener("click", () => { location.hash = ""; signOut(auth); });
}

async function irA() {
  if (!yo) return;
  const partes = location.hash.replace(/^#\/?/, "").split("/");
  let ruta = partes[0] || "inicio";
  if (["reportes", "proyectos", "personal", "tarea"].includes(ruta) && !esDirectora()) ruta = "inicio";

  const vistas = {
    inicio: vistaInicio, tareas: vistaTareas, seguimiento: vistaSeguimiento,
    reportes: vistaReportes, proyectos: vistaProyectos, personal: vistaPersonal, tarea: vistaTareaForm,
  };
  const vista = vistas[ruta] || vistaInicio;

  document.querySelectorAll(".menu a").forEach((a) => {
    a.classList.toggle("activa", a.dataset.ruta === (ruta === "tarea" ? "tareas" : ruta));
  });

  // Cada pantalla se dibuja en un contenedor nuevo; así una pantalla lenta no pisa a la siguiente.
  const cont = document.createElement("div");
  cont.innerHTML = '<p class="cargando">Cargando…</p>';
  document.getElementById("contenido").replaceChildren(cont);
  window.scrollTo(0, 0);
  try { await vista(cont, partes[1]); }
  catch (e) { console.error(e); cont.innerHTML = `<p class="error">${esc(mensajeError(e))}</p>`; }
}

// ---------- Piezas que se repiten ----------
function tarjetaTarea(t, acciones = "") {
  const s = L.situacion(t);
  const marca = ["vencida", "por-vencer"].includes(s) || t.estado === "Completada"
    ? `<span class="etiqueta ${s}">${L.ETIQUETA_SITUACION[s]}</span>` : "";
  return `
    <article class="tarjeta ${s}">
      <div class="titulo"><strong>${esc(t.titulo)}</strong><span class="etiqueta ${esc(t.prioridad)}">${esc(t.prioridad)}</span></div>
      <small>${esc(t.proyectoNombre)} · ${esc(t.responsableNombre)}</small>
      <small>Límite: ${L.formatearFecha(t.fechaLimite)} ${marca}</small>
      <div class="progreso"><div style="width:${Number(t.avance) || 0}%"></div></div>
      <small>${esc(t.estado)} · ${Number(t.avance) || 0} %</small>
      ${acciones}
    </article>`;
}

// Ventana para actualizar el avance de una tarea y ver su historial.
function abrirAvance(t, alGuardar) {
  const historial = (t.seguimiento || []).slice().reverse().map((h) => `
    <li><strong>${Number(h.avance)} %</strong> · ${L.formatearFechaHora(h.fecha)} · ${esc(h.autor)}
    ${h.comentario ? `<br>${esc(h.comentario)}` : ""}</li>`).join("");

  $ventana.innerHTML = `
    <form id="formAvance">
      <h2 style="margin:0">${esc(t.titulo)}</h2>
      <p class="suave" style="margin:0">${esc(t.descripcion)}</p>
      <label>Avance: <strong id="valorAvance">${Number(t.avance) || 0} %</strong>
        <input type="range" id="rango" min="0" max="100" step="5" value="${Number(t.avance) || 0}"></label>
      <label>Comentario
        <textarea id="comentario" rows="3" maxlength="300" placeholder="¿Qué hiciste? ¿Hay algo que te frena?"></textarea></label>
      <div class="acciones">
        <button class="btn" type="submit">Guardar avance</button>
        <button class="btn sec" type="button" id="cerrarVentana">Cerrar</button>
      </div>
      <h3>Historial</h3>
      ${historial ? `<ul class="historial">${historial}</ul>` : '<p class="suave">Aún no hay actualizaciones.</p>'}
    </form>`;
  const rango = document.getElementById("rango");
  rango.addEventListener("input", () => { document.getElementById("valorAvance").textContent = rango.value + " %"; });
  document.getElementById("cerrarVentana").addEventListener("click", () => $ventana.close());
  document.getElementById("formAvance").addEventListener("submit", (e) => {
    e.preventDefault();
    conBoton(e.target.querySelector("button[type=submit]"), async () => {
      await D.registrarAvance(t, Number(rango.value), document.getElementById("comentario").value.trim(), yo.nombre);
      $ventana.close();
      aviso("Avance guardado ✅");
      if (alGuardar) await alGuardar();
    });
  });
  $ventana.showModal();
}

// ---------- Inicio ----------
async function vistaInicio(cont) {
  const tareas = await D.listarTareas(esDirectora() ? null : yo.uid);
  const r = L.resumir(tareas);
  const proximas = tareas.filter((t) => t.estado !== "Completada").slice(0, 8);
  cont.innerHTML = `
    <h1>Hola, ${esc(yo.nombre.split(" ")[0])} 👋</h1>
    <p class="suave">${esDirectora() ? "Resumen de todas las tareas de la guardería." : "Resumen de tus tareas."}</p>
    <div class="resumen">
      <div class="dato"><span class="numero">${r.total}</span><span>Tareas</span></div>
      <div class="dato aviso"><span class="numero">${r.porVencer}</span><span>Vencen en 7 días</span></div>
      <div class="dato mal"><span class="numero">${r.vencidas}</span><span>Vencidas</span></div>
      <div class="dato ok"><span class="numero">${r.cumplimiento} %</span><span>Cumplimiento</span></div>
    </div>
    <h2>Próximos plazos</h2>
    ${proximas.length ? `<div class="lista">${proximas.map((t) => tarjetaTarea(t)).join("")}</div>` : '<p class="vacio">No hay tareas pendientes 🎉</p>'}`;
}

// ---------- Tareas (lista) ----------
async function vistaTareas(cont) {
  let tareas = await D.listarTareas(esDirectora() ? null : yo.uid);
  const proyectos = [...new Map(tareas.map((t) => [t.proyectoId, t.proyectoNombre]))];

  cont.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;flex-wrap:wrap">
      <h1>Tareas</h1>
      ${esDirectora() ? '<a class="btn" href="#/tarea/nueva">+ Nueva tarea</a>' : ""}
    </div>
    <div class="filtros">
      <input type="search" id="buscar" placeholder="Buscar tarea…" aria-label="Buscar tarea">
      <select id="fProyecto" aria-label="Filtrar por proyecto"><option value="">Todos los proyectos</option>
        ${proyectos.map(([id, nombre]) => `<option value="${esc(id)}">${esc(nombre)}</option>`).join("")}</select>
      <select id="fEstado" aria-label="Filtrar por estado"><option value="">Todos los estados</option>
        ${L.ESTADOS.map((e) => `<option>${e}</option>`).join("")}</select>
    </div>
    <div id="lista" class="lista"></div>`;

  const $lista = cont.querySelector("#lista");
  const pintar = () => {
    const texto = cont.querySelector("#buscar").value.trim().toLowerCase();
    const proy = cont.querySelector("#fProyecto").value;
    const est = cont.querySelector("#fEstado").value;
    const visibles = tareas.filter((t) =>
      (!texto || t.titulo.toLowerCase().includes(texto)) &&
      (!proy || t.proyectoId === proy) && (!est || t.estado === est));
    $lista.innerHTML = visibles.length
      ? visibles.map((t) => tarjetaTarea(t, `
          <div class="acciones">
            <button class="btn chico" data-avance="${esc(t.id)}">Actualizar avance</button>
            ${esDirectora() ? `<a class="btn sec chico" href="#/tarea/${esc(t.id)}">Editar</a>
              <button class="btn sec chico peligro" data-eliminar="${esc(t.id)}">Eliminar</button>` : ""}
          </div>`)).join("")
      : '<p class="vacio">No hay tareas que coincidan.</p>';
  };
  const recargar = async () => { tareas = await D.listarTareas(esDirectora() ? null : yo.uid); pintar(); };

  cont.querySelectorAll("#buscar, #fProyecto, #fEstado").forEach((el) => el.addEventListener("input", pintar));
  $lista.addEventListener("click", (e) => {
    const bAvance = e.target.closest("[data-avance]");
    const bEliminar = e.target.closest("[data-eliminar]");
    if (bAvance) abrirAvance(tareas.find((t) => t.id === bAvance.dataset.avance), recargar);
    if (bEliminar && confirm("¿Eliminar esta tarea? No se puede deshacer.")) {
      conBoton(bEliminar, async () => {
        await D.eliminarTarea(bEliminar.dataset.eliminar);
        aviso("Tarea eliminada");
        await recargar();
      });
    }
  });
  pintar();
}

// ---------- Crear o editar una tarea (solo directora) ----------
async function vistaTareaForm(cont, id) {
  const editando = id && id !== "nueva";
  const [proyectos, personal, tarea] = await Promise.all([
    D.listarProyectos(), D.listarUsuarios(), editando ? D.obtenerTarea(id) : null,
  ]);
  if (editando && !tarea) { cont.innerHTML = '<p class="error">No se encontró la tarea.</p><a class="btn sec" href="#/tareas">Volver</a>'; return; }

  const listaProyectos = proyectos.filter((p) => p.activo !== false || p.id === tarea?.proyectoId);
  const listaPersonal = personal.filter((u) => u.activo || u.id === tarea?.responsableUid);
  if (!listaProyectos.length || !listaPersonal.length) {
    cont.innerHTML = `<h1>${editando ? "Editar tarea" : "Nueva tarea"}</h1>
      <p class="vacio">Antes de crear tareas necesitas al menos un <a href="#/proyectos">proyecto</a> y una persona en <a href="#/personal">Personal</a>.</p>`;
    return;
  }

  const t = tarea || { titulo: "", descripcion: "", proyectoId: "", responsableUid: "", fechaLimite: L.sumarDias(L.hoy(), 7), prioridad: "Media" };
  cont.innerHTML = `
    <h1>${editando ? "Editar tarea" : "Nueva tarea"}</h1>
    <form id="formTarea" class="formulario">
      <label>Título<input id="titulo" required maxlength="120" value="${esc(t.titulo)}" placeholder="Ej. Comprar decoración navideña"></label>
      <label>Descripción<textarea id="descripcion" rows="3" maxlength="500">${esc(t.descripcion)}</textarea></label>
      <div class="dos-col">
        <label>Proyecto<select id="proyecto" required><option value="">— Elige —</option>
          ${listaProyectos.map((p) => `<option value="${esc(p.id)}" ${p.id === t.proyectoId ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select></label>
        <label>Responsable<select id="responsable" required><option value="">— Elige —</option>
          ${listaPersonal.map((u) => `<option value="${esc(u.id)}" ${u.id === t.responsableUid ? "selected" : ""}>${esc(u.nombre)} (${esc(u.rol)})</option>`).join("")}</select></label>
      </div>
      <div class="dos-col">
        <label>Fecha límite<input type="date" id="fecha" required value="${esc(t.fechaLimite)}"></label>
        <label>Prioridad<select id="prioridad">
          ${L.PRIORIDADES.map((p) => `<option ${p === t.prioridad ? "selected" : ""}>${p}</option>`).join("")}</select></label>
      </div>
      <div class="acciones">
        <button class="btn" type="submit">Guardar tarea</button>
        <a class="btn sec" href="#/tareas">Cancelar</a>
      </div>
    </form>`;

  cont.querySelector("#formTarea").addEventListener("submit", (e) => {
    e.preventDefault();
    conBoton(e.target.querySelector("button[type=submit]"), async () => {
      const proy = proyectos.find((p) => p.id === cont.querySelector("#proyecto").value);
      const resp = personal.find((u) => u.id === cont.querySelector("#responsable").value);
      await D.guardarTarea({
        id: editando ? id : null,
        titulo: cont.querySelector("#titulo").value.trim(),
        descripcion: cont.querySelector("#descripcion").value.trim(),
        proyectoId: proy.id, proyectoNombre: proy.nombre,
        responsableUid: resp.id, responsableNombre: resp.nombre,
        fechaLimite: cont.querySelector("#fecha").value,
        prioridad: cont.querySelector("#prioridad").value,
      });
      aviso("Tarea guardada ✅");
      location.hash = "#/tareas";
    });
  });
}

// ---------- Seguimiento de avance (tablero) ----------
async function vistaSeguimiento(cont) {
  let tareas = await D.listarTareas(esDirectora() ? null : yo.uid);
  const recargar = async () => { tareas = await D.listarTareas(esDirectora() ? null : yo.uid); pintar(); };

  const pintar = () => {
    cont.innerHTML = `
      <h1>Seguimiento de avance</h1>
      <p class="suave">${esDirectora() ? "Todas las tareas, por estado." : "Tus tareas, por estado. Toca una para actualizar tu avance."}</p>
      <div class="tablero">
        ${L.ESTADOS.map((estado) => {
          const col = tareas.filter((t) => t.estado === estado);
          return `<section class="columna"><h2>${estado} <span class="etiqueta">${col.length}</span></h2>
            <div class="lista">${col.length ? col.map((t) => tarjetaTarea(t,
              `<button class="btn sec chico" data-avance="${esc(t.id)}">Actualizar / ver historial</button>`)).join("")
              : '<p class="suave">Sin tareas.</p>'}</div></section>`;
        }).join("")}
      </div>`;
  };
  cont.addEventListener("click", (e) => {
    const b = e.target.closest("[data-avance]");
    if (b) abrirAvance(tareas.find((t) => t.id === b.dataset.avance), recargar);
  });
  pintar();
}

// ---------- Reportes de cumplimiento (solo directora) ----------
async function vistaReportes(cont) {
  const [todas, proyectos] = await Promise.all([D.listarTareas(), D.listarProyectos()]);
  cont.innerHTML = `
    <h1>Reportes de cumplimiento</h1>
    <div class="filtros">
      <label>Fecha límite desde<input type="date" id="desde"></label>
      <label>hasta<input type="date" id="hasta"></label>
      <label>Proyecto<select id="proyecto"><option value="">Todos</option>
        ${proyectos.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("")}</select></label>
    </div>
    <div class="acciones" style="margin:0 0 .5rem"><button class="btn sec" id="btnCsv">⬇️ Descargar CSV (Excel)</button></div>
    <div id="resultado"></div>`;

  const tablaResumen = (filas) => `
    <div class="desliza"><table>
      <thead><tr><th>Nombre</th><th>Total</th><th>A tiempo</th><th>Tardías</th><th>Vencidas</th><th>En plazo</th><th>Avance prom.</th><th>Cumplimiento</th></tr></thead>
      <tbody>${filas.map((f) => `<tr><td>${esc(f.nombre)}</td><td>${f.total}</td><td>${f.aTiempo}</td><td>${f.tardias}</td>
        <td>${f.vencidas}</td><td>${f.enPlazo}</td><td>${f.avancePromedio} %</td>
        <td><div class="progreso" style="width:80px;display:inline-block;vertical-align:middle"><div style="width:${f.cumplimiento}%"></div></div> ${f.cumplimiento} %</td></tr>`).join("")}
      </tbody></table></div>`;

  const filtradas = () => {
    const d = cont.querySelector("#desde").value, h = cont.querySelector("#hasta").value, p = cont.querySelector("#proyecto").value;
    return todas.filter((t) => (!p || t.proyectoId === p) && (!d || t.fechaLimite >= d) && (!h || t.fechaLimite <= h));
  };

  const pintar = () => {
    const lista = filtradas();
    const r = L.resumir(lista);
    cont.querySelector("#resultado").innerHTML = lista.length ? `
      <div class="resumen">
        <div class="dato"><span class="numero">${r.total}</span><span>Tareas</span></div>
        <div class="dato ok"><span class="numero">${r.aTiempo}</span><span>Completadas a tiempo</span></div>
        <div class="dato aviso"><span class="numero">${r.tardias}</span><span>Completadas tarde</span></div>
        <div class="dato mal"><span class="numero">${r.vencidas}</span><span>Vencidas sin completar</span></div>
        <div class="dato ok"><span class="numero">${r.cumplimiento} %</span><span>Cumplimiento</span></div>
      </div>
      <p class="suave">Cumplimiento = completadas a tiempo ÷ (completadas + vencidas sin completar).</p>
      <h2>Por responsable</h2>${tablaResumen(L.resumirPor(lista, "responsableNombre", "(Sin responsable)"))}
      <h2>Por proyecto</h2>${tablaResumen(L.resumirPor(lista, "proyectoNombre", "(Sin proyecto)"))}
      <h2>Detalle</h2>
      <div class="desliza"><table>
        <thead><tr><th>Tarea</th><th>Proyecto</th><th>Responsable</th><th>Límite</th><th>Estado</th><th>Avance</th><th>Cumplimiento</th></tr></thead>
        <tbody>${lista.map((t) => { const s = L.situacion(t); return `<tr><td>${esc(t.titulo)}</td><td>${esc(t.proyectoNombre)}</td>
          <td>${esc(t.responsableNombre)}</td><td>${L.formatearFecha(t.fechaLimite)}</td><td>${esc(t.estado)}</td>
          <td>${Number(t.avance) || 0} %</td><td><span class="etiqueta ${s}">${L.ETIQUETA_SITUACION[s]}</span></td></tr>`; }).join("")}
        </tbody></table></div>`
      : '<p class="vacio">No hay tareas para esos filtros.</p>';
  };

  cont.querySelectorAll("#desde, #hasta, #proyecto").forEach((el) => el.addEventListener("input", pintar));
  cont.querySelector("#btnCsv").addEventListener("click", () => {
    descargarCsv(`cumplimiento-${L.hoy()}.csv`, L.aCsv(filtradas()));
  });
  pintar();
}

// ---------- Proyectos (solo directora) ----------
async function vistaProyectos(cont) {
  let lista = await D.listarProyectos();
  let editando = null;

  const pintar = () => {
    const p = editando || { nombre: "", descripcion: "" };
    cont.innerHTML = `
      <h1>Proyectos</h1>
      <p class="suave">Agrupan las tareas. Ejemplos: Fiesta de Navidad, Matrículas 2027, Mantenimiento del patio.</p>
      <form id="formProyecto" class="formulario">
        <label>Nombre<input id="nombre" required maxlength="80" value="${esc(p.nombre)}"></label>
        <label>Descripción<input id="descripcion" maxlength="200" value="${esc(p.descripcion)}"></label>
        <div class="acciones">
          <button class="btn" type="submit">${editando ? "Guardar cambios" : "Crear proyecto"}</button>
          ${editando ? '<button class="btn sec" type="button" id="cancelar">Cancelar</button>' : ""}
        </div>
      </form>
      <h2>Lista</h2>
      <div class="lista">${lista.length ? lista.map((x) => `
        <article class="tarjeta"><div class="titulo"><strong>${esc(x.nombre)}</strong>
          <span class="etiqueta ${x.activo !== false ? "ok" : ""}">${x.activo !== false ? "Activo" : "Archivado"}</span></div>
          <small>${esc(x.descripcion)}</small>
          <div class="acciones"><button class="btn sec chico" data-editar="${esc(x.id)}">Editar</button>
            <button class="btn sec chico" data-alternar="${esc(x.id)}">${x.activo !== false ? "Archivar" : "Reactivar"}</button></div>
        </article>`).join("") : '<p class="vacio">Todavía no hay proyectos.</p>'}</div>`;

    cont.querySelector("#formProyecto").addEventListener("submit", (e) => {
      e.preventDefault();
      conBoton(e.target.querySelector("button[type=submit]"), async () => {
        await D.guardarProyecto({
          id: editando?.id, activo: editando ? editando.activo : true,
          nombre: cont.querySelector("#nombre").value.trim(), descripcion: cont.querySelector("#descripcion").value.trim(),
        });
        aviso("Proyecto guardado ✅");
        editando = null; lista = await D.listarProyectos(); pintar();
      });
    });
    cont.querySelector("#cancelar")?.addEventListener("click", () => { editando = null; pintar(); });
    cont.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => {
      editando = lista.find((x) => x.id === b.dataset.editar); pintar(); window.scrollTo(0, 0);
    }));
    cont.querySelectorAll("[data-alternar]").forEach((b) => b.addEventListener("click", () => conBoton(b, async () => {
      const x = lista.find((y) => y.id === b.dataset.alternar);
      await D.guardarProyecto({ ...x, activo: x.activo === false });
      lista = await D.listarProyectos(); pintar();
    })));
  };
  pintar();
}

// ---------- Personal (solo directora) ----------
async function vistaPersonal(cont) {
  let lista = await D.listarUsuarios();

  const pintar = () => {
    cont.innerHTML = `
      <h1>Personal</h1>
      <p class="suave">Crea las cuentas de docentes y administrativos. Podrán ingresar con su correo y contraseña.</p>
      <form id="formPersonal" class="formulario">
        <label>Nombre<input id="nombre" required maxlength="60"></label>
        <label>Correo<input type="email" id="correo" required autocomplete="off"></label>
        <div class="dos-col">
          <label>Contraseña inicial (mínimo 6)<input type="password" id="clave" minlength="6" required autocomplete="new-password"></label>
          <label>Rol<select id="rol"><option>${L.ROLES.DOCENTE}</option><option>${L.ROLES.DIRECTORA}</option></select></label>
        </div>
        <button class="btn" type="submit">Crear usuario</button>
      </form>
      <h2>Lista</h2>
      <div class="lista">${lista.map((u) => `
        <article class="tarjeta"><div class="titulo"><strong>${esc(u.nombre)}</strong>
          <span class="etiqueta ${u.activo ? "ok" : "mal"}">${u.activo ? "Activo" : "Deshabilitado"}</span></div>
          <small>${esc(u.email)} · ${esc(u.rol)}</small>
          ${u.id === yo.uid ? "" : `<div class="acciones"><button class="btn sec chico" data-alternar="${esc(u.id)}">${u.activo ? "Deshabilitar" : "Habilitar"}</button></div>`}
        </article>`).join("")}</div>`;

    cont.querySelector("#formPersonal").addEventListener("submit", (e) => {
      e.preventDefault();
      const formulario = e.target;
      conBoton(formulario.querySelector("button[type=submit]"), async () => {
        await D.crearCuentaPersonal({
          nombre: cont.querySelector("#nombre").value.trim(), email: cont.querySelector("#correo").value.trim(),
          password: cont.querySelector("#clave").value, rol: cont.querySelector("#rol").value,
        });
        aviso("Usuario creado ✅");
        lista = await D.listarUsuarios(); pintar();
      });
    });
    cont.querySelectorAll("[data-alternar]").forEach((b) => b.addEventListener("click", () => conBoton(b, async () => {
      const u = lista.find((x) => x.id === b.dataset.alternar);
      await D.cambiarEstadoUsuario(u.id, !u.activo);
      lista = await D.listarUsuarios(); pintar();
    })));
  };
  pintar();
}
