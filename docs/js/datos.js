// =====================================================
//  ACCESO A LA BASE DE DATOS (Firestore) Y A LOS USUARIOS (Authentication)
//  Las pantallas nunca hablan con Firebase directamente: usan estas funciones.
//
//  Colecciones:
//    usuarios/{uid}   -> nombre, email, rol, activo
//    proyectos/{id}   -> nombre, descripcion, activo
//    tareas/{id}      -> titulo, descripcion, proyectoId, proyectoNombre,
//                        responsableUid, responsableNombre, fechaLimite, prioridad,
//                        estado, avance, fechaCompletada, seguimiento[]
//    config/inicializado -> existe cuando ya se creó la primera directora
// =====================================================
import {
  auth, db, firebaseConfig, initializeApp, deleteApp, getAuth,
  createUserWithEmailAndPassword, signOut,
  collection, doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc,
  query, where, arrayUnion, writeBatch, serverTimestamp,
} from "./firebase.js";
import { calcularEstado, ROLES } from "./logica.js";

// Convierte los documentos de Firestore en objetos comunes con su "id".
const aLista = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// ---------- Usuarios ----------
export async function obtenerUsuario(uid) {
  const snap = await getDoc(doc(db, "usuarios", uid));
  return snap.exists() ? { uid, ...snap.data() } : null;
}

export async function listarUsuarios() {
  const lista = aLista(await getDocs(collection(db, "usuarios")));
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export const cambiarEstadoUsuario = (uid, activo) =>
  updateDoc(doc(db, "usuarios", uid), { activo });

// ¿Ya se creó la primera directora?
export async function hayConfiguracionInicial() {
  const snap = await getDoc(doc(db, "config", "inicializado"));
  return snap.exists();
}

// Crea la cuenta de la primera directora. Las reglas solo lo permiten UNA vez.
export async function crearPrimeraDirectora({ nombre, email, password }) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const lote = writeBatch(db);
  lote.set(doc(db, "usuarios", cred.user.uid), { nombre, email, rol: ROLES.DIRECTORA, activo: true });
  lote.set(doc(db, "config", "inicializado"), { fecha: serverTimestamp(), por: cred.user.uid });
  await lote.commit();
  return cred.user;
}

// La directora crea cuentas del personal.
// Se usa una "segunda conexión" para no cerrar la sesión de la directora.
export async function crearCuentaPersonal({ nombre, email, password, rol }) {
  const appExtra = initializeApp(firebaseConfig, "extra-" + Date.now());
  try {
    const authExtra = getAuth(appExtra);
    const cred = await createUserWithEmailAndPassword(authExtra, email, password);
    await setDoc(doc(db, "usuarios", cred.user.uid), { nombre, email, rol, activo: true });
    await signOut(authExtra);
  } finally {
    await deleteApp(appExtra);
  }
}

// ---------- Proyectos ----------
export async function listarProyectos() {
  const lista = aLista(await getDocs(collection(db, "proyectos")));
  return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

export async function guardarProyecto(p) {
  const datos = { nombre: p.nombre, descripcion: p.descripcion || "", activo: p.activo !== false };
  if (p.id) await setDoc(doc(db, "proyectos", p.id), datos);
  else await addDoc(collection(db, "proyectos"), datos);
}

// ---------- Tareas ----------
// Si se indica "uid", solo trae las tareas de esa persona (así lo exigen las reglas para las docentes).
export async function listarTareas(uid = null) {
  const origen = collection(db, "tareas");
  const consulta = uid ? query(origen, where("responsableUid", "==", uid)) : origen;
  const lista = aLista(await getDocs(consulta));
  return lista.sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite));
}

export async function obtenerTarea(id) {
  const snap = await getDoc(doc(db, "tareas", id));
  return snap.exists() ? { id, ...snap.data() } : null;
}

export async function guardarTarea(t) {
  const datos = {
    titulo: t.titulo, descripcion: t.descripcion || "",
    proyectoId: t.proyectoId, proyectoNombre: t.proyectoNombre,
    responsableUid: t.responsableUid, responsableNombre: t.responsableNombre,
    fechaLimite: t.fechaLimite, prioridad: t.prioridad,
  };
  if (t.id) {
    // Al editar solo se cambian estos campos; el avance y el historial se conservan.
    await updateDoc(doc(db, "tareas", t.id), datos);
  } else {
    await addDoc(collection(db, "tareas"), {
      ...datos, estado: "Pendiente", avance: 0, fechaCompletada: null,
      seguimiento: [], fechaCreacion: serverTimestamp(),
    });
  }
}

export const eliminarTarea = (id) => deleteDoc(doc(db, "tareas", id));

// Guarda un nuevo avance, ajusta el estado y agrega una línea al historial.
export async function registrarAvance(tarea, avance, comentario, autor) {
  const nuevo = calcularEstado(avance, tarea.fechaCompletada);
  await updateDoc(doc(db, "tareas", tarea.id), {
    avance: nuevo.avance,
    estado: nuevo.estado,
    fechaCompletada: nuevo.fechaCompletada,
    seguimiento: arrayUnion({
      fecha: new Date().toISOString(), autor, avance: nuevo.avance, comentario: comentario || "",
    }),
  });
}
