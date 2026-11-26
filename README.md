# Sistema del Distrito (Ionic + Firebase)

Sistema web para que el Secretario General del distrito y los secretarios de cada fraternidad
(Varones, Dorcas, Jóvenes, Adolescentes, Niños y UNEPA) lleven las estadísticas de miembros por iglesia:
miembros base, entradas y salidas.

## Cómo funciona

| Rol | Qué ve y qué puede hacer |
| --- | --- |
| **Secretario General del distrito** (`admin`) | Todo: dashboard con todas las fraternidades, los 6 módulos, crear sectores e iglesias, crear usuarios. |
| **Secretario de fraternidad** (`secretario`) | Solo su fraternidad: dashboard filtrado, su módulo, y registrar entradas/salidas en cada iglesia. |

- **Inicio**: dashboard con tarjetas y gráficos (miembros por sector, entradas/salidas por mes, distribución, top 10 iglesias, tabla por sector). Filtro por año y por fraternidad.
- **Módulo por fraternidad**: sectores e iglesias con sus miembros; al tocar una iglesia se abre su módulo.
- **Módulo de iglesia**: miembros base, entradas y salidas **por cantidad** (cuántos miembros, fecha, motivo, nota), sin nombres.
- **Registro mensual por año**: en el dashboard, en cada fraternidad y en cada iglesia hay una tabla enero–diciembre con entradas, salidas, balance y miembros al cierre de cada mes, con selector de año.
- **Bautizados con el Espíritu Santo**: en cada iglesia se registra la cantidad de bautizados (fecha y nota). Se analizan en el dashboard, en cada fraternidad y en la tabla mensual. **Importante:** hay que volver a publicar `firestore.rules` (incluye la colección `bautismos`).
- **Iglesias** (solo admin): crear sectores (botón para crear los 6 de una vez), agregar iglesias a cada sector, renombrar, mover de sector y eliminar.
- **Usuarios** (solo admin): crear secretarios, asignarles su fraternidad, desactivarlos, enviarles correo para cambiar contraseña.
- **Menú lateral**: aparece solo en vista móvil (pantallas menores a 992 px). En escritorio hay una barra de navegación horizontal.

Miembros actuales = miembros base + todas las entradas − todas las salidas.
Las entradas/salidas del año del dashboard cuentan solo los movimientos de ese año.

## Instalación

Necesitas Node.js 18.19+ o 20+.

```bash
npm install
```

### 1. Crear el proyecto en Firebase

1. Entra a https://console.firebase.google.com y crea un proyecto.
2. **Authentication** → Comenzar → habilita **Correo electrónico/Contraseña**.
3. **Firestore Database** → Crear base de datos (modo producción).
4. **Configuración del proyecto** → Tus apps → agrega una **app web** y copia la configuración.
5. Pega esa configuración en `src/environments/environment.ts`.

### 2. Subir las reglas de seguridad

Las reglas (`firestore.rules`) son las que garantizan que cada secretario solo vea su fraternidad.

```bash
npm install -g firebase-tools
firebase login
firebase use --add        # elige tu proyecto
firebase deploy --only firestore:rules
```

(También puedes copiar el contenido de `firestore.rules` en Firestore → Reglas y publicar.)

### 3. Crear el primer usuario (Secretario General)

1. En Firebase → Authentication → Usuarios → **Agregar usuario** (correo y contraseña).
2. Copia el **UID** de ese usuario.
3. En Firestore → **Iniciar colección** `users` → ID del documento = ese **UID**, con estos campos:

| Campo | Tipo | Valor |
| --- | --- | --- |
| `nombre` | string | Tu nombre |
| `email` | string | El mismo correo |
| `rol` | string | `admin` |
| `fraternidad` | null | (vacío) |
| `activo` | boolean | `true` |

Los demás secretarios los creas desde el sistema, en la pantalla **Usuarios**.

### 4. Ejecutar

```bash
npm start
```

Abre http://localhost:4200, entra con el usuario admin, ve a **Iglesias**, crea los 6 sectores y agrega las iglesias.
Después, en cada iglesia, registra los **miembros base** de cada fraternidad y luego las entradas y salidas.

### 5. Publicar en internet (Firebase Hosting)

```bash
npm run build
firebase deploy --only hosting
```

## Estructura de datos (Firestore)

- `users/{uid}`: `nombre, email, rol, fraternidad, activo`
- `sectores/{id}`: `nombre, orden`
- `iglesias/{id}`: `nombre, sectorId`
- `bases/{iglesiaId}_{fraternidad}`: `iglesiaId, fraternidad, cantidad`
- `bautismos/{id}`: `iglesiaId, fraternidad, cantidad, fecha, anio, mes, nota`
- `movimientos/{id}`: `iglesiaId, fraternidad, tipo (entrada|salida), cantidad, motivo, fecha, anio, mes, nota`

## Notas

- Un usuario desactivado no puede entrar. Firebase no permite borrar cuentas desde el navegador; para borrar una definitivamente hazlo en la consola de Firebase.
- Para convertirlo en app de celular se puede agregar Capacitor (`npm i @capacitor/core @capacitor/cli`, `npx cap init`).
