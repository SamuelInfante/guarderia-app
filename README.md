# 🧸 Guardería · Gestión de tareas (versión web y celular)

Programa para organizar **actividades, responsables y plazos** de los proyectos de una guardería, con **seguimiento de avance** y **reportes de cumplimiento**.

- Se programa en **Visual Studio Code**, con HTML, CSS y JavaScript (sin instalar frameworks ni compilar).
- Los datos viven en **Firebase** (Firestore y Authentication).
- Funciona en **computadora y celular**, y se puede **instalar en el celular** como una app (PWA).

## Qué puede hacer cada persona

| | Directora | Docente |
|---|---|---|
| Ver tareas | Todas | Solo las suyas |
| Crear, editar y eliminar tareas | ✅ | ❌ |
| Actualizar avance (0–100 %) con comentario | ✅ | ✅ (solo sus tareas) |
| Crear proyectos y cuentas del personal | ✅ | ❌ |
| Reportes de cumplimiento y descarga CSV | ✅ | ❌ |

**Cumplimiento** = tareas completadas a tiempo ÷ (tareas completadas + tareas vencidas sin completar) × 100.

---

## Puesta en marcha (paso a paso)

### Lo que necesitas
- [Visual Studio Code](https://code.visualstudio.com/)
- La extensión **Live Server** (VS Code te la sugerirá al abrir la carpeta)
- Una cuenta de Google

### Paso 1. Crear el proyecto en Firebase
1. Entra a la [consola de Firebase](https://console.firebase.google.com/) y pulsa **Agregar proyecto**.
2. **Authentication → Comenzar → Sign-in method →** activa **Correo electrónico/contraseña**.
3. **Firestore Database → Crear base de datos →** modo **producción**.
4. En **Firestore Database → Reglas**, borra lo que haya, pega **todo el contenido del archivo `firestore.rules`** y pulsa **Publicar**.
   Estas reglas son lo que protege los datos: sin ellas, cualquiera podría leer o cambiar la base.
5. **Configuración del proyecto (⚙️) → General → Tus apps →** pulsa el icono web **`</>`**, ponle un nombre y copia el bloque `firebaseConfig`.

### Paso 2. Pegar la configuración
Abre `public/js/config.js` y reemplaza los valores de ejemplo por los tuyos:

```js
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "mi-guarderia.firebaseapp.com",
  projectId: "mi-guarderia",
  appId: "1:123:web:abc",
};
```
(La `apiKey` de Firebase para web no es una contraseña; lo que protege tus datos son las reglas del paso 1.)

### Paso 3. Abrir el programa
1. En VS Code: **Archivo → Abrir carpeta…** y elige la carpeta `guarderia-app`.
2. Acepta instalar la extensión **Live Server**.
3. Pulsa **Go Live** (abajo a la derecha). Se abre `http://localhost:5500`.

### Paso 4. Crear a la directora (hazlo primero)
En la pantalla de ingreso aparece **“¿Primera vez? Crear la cuenta de la directora”**. Complétalo.
Solo se puede hacer **una vez**; después ese botón desaparece. Hazlo de inmediato, antes de compartir el sitio.

### Paso 5. Empezar a usar
1. **Proyectos** → crea los proyectos (Fiesta de Navidad, Matrículas…).
2. **Personal** → crea las cuentas de las docentes.
3. **Tareas → + Nueva tarea** → asigna actividades con responsable, fecha límite y prioridad.
4. Cada docente ingresa, abre **Avance** y actualiza sus tareas.
5. La directora revisa **Reportes**.

---

## Usarlo en el celular

**Opción recomendada: publicarlo en Firebase Hosting (gratis, con HTTPS).**

```bash
npm install -g firebase-tools
firebase login
firebase use --add        # elige tu proyecto
firebase deploy           # publica la página y las reglas
```
Firebase te da una dirección como `https://mi-guarderia.web.app`. Ábrela en el celular:
- **Android (Chrome):** menú ⋮ → **Instalar aplicación** o **Agregar a la pantalla principal**.
- **iPhone (Safari):** botón Compartir → **Agregar a inicio**.

**Solo para probar:** con el celular en la misma red Wi-Fi, abre `http://IP-de-tu-computadora:5500`. Funciona la página, pero no se podrá instalar como app (eso requiere HTTPS).

---

## Cómo está organizado

```
guarderia-app/
├── public/                 ← todo lo que ve el usuario
│   ├── index.html          página única
│   ├── css/estilos.css     colores y diseño (los colores están al inicio)
│   ├── js/config.js        ⚙️ TU configuración de Firebase
│   ├── js/firebase.js      carga Firebase
│   ├── js/logica.js        reglas: estados, plazos, cumplimiento, CSV
│   ├── js/datos.js         lee y guarda en Firestore
│   ├── js/app.js           las pantallas
│   ├── sw.js, manifest…    lo que permite instalarla en el celular
│   └── icons/              iconos
├── firestore.rules         reglas de seguridad de la base de datos
├── firebase.json           configuración para publicar
└── test/logica.test.mjs    pruebas de las reglas del programa
```

Para ubicarte: **logica.js** = “las reglas”, **datos.js** = “la base de datos”, **app.js** = “las pantallas”.

## Pruebas
Con Node.js instalado: `node --test` (comprueba estados, plazos, cumplimiento y CSV).

## Antes de usarlo con datos reales — lista de verificación

Probé la lógica (10 pruebas automáticas) y las pantallas completas con un Firebase **simulado** en celular y escritorio. **No pude probarlo contra un proyecto real de Firebase ni validar las reglas de seguridad**, así que comprueba esto tú:

- [ ] Se carga la pantalla de ingreso sin errores (si la consola del navegador, tecla F12, dice que falla un archivo de `gstatic.com`, cambia el número de versión `10.14.1` en `public/js/firebase.js` por el vigente en la documentación de Firebase).
- [ ] Se crea la directora y se puede ingresar.
- [ ] Se crea una docente y **la directora sigue con su sesión**.
- [ ] Ingresando como docente: solo ve sus tareas, no ve Reportes, y puede actualizar su avance.
- [ ] Como docente, escribir `#/reportes` en la barra de direcciones no muestra nada de la directora.
- [ ] En Firestore → Reglas → **Simulador de reglas**, una lectura de `tareas` sin sesión iniciada es **rechazada**.
- [ ] Después de crear a la directora, el botón “¿Primera vez?” ya no aparece.

## Límites de esta versión
- Necesita internet para guardar y leer datos.
- No envía avisos automáticos por correo.
- No guarda datos de los niños: solo el trabajo del personal.
- Las contraseñas las gestiona Firebase; “Olvidé mi contraseña” envía un correo para cambiarla.
