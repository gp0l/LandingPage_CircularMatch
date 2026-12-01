# CircularMatch - Landing Page

Landing page del proyecto **CircularMatch**, plataforma para conectar residuos y excedentes industriales con quienes pueden reutilizarlos (economia circular).

## Estructura del repositorio

```
landing-page-solucion/
├── assets/
│   ├── images/   (imágenes de referencia de materiales)
│   ├── icons/    (íconos SVG de "¿Cómo funciona?")
│   └── fonts/    (Inter en WOFF2, alojada localmente)
├── css/
│   └── styles.css
├── js/
│   ├── data.js            (datos y sincronización con Admin, localStorage)
│   ├── rol.js             (selector de rol y control de acceso)
│   ├── comunicacion.js    (alertas, chat, solicitudes, coordinación)
│   ├── main.js            (menú, calculadora de CO2)
│   ├── catalogo.js
│   ├── publicaciones.js
│   ├── impacto.js
│   ├── ayuda.js
│   ├── registro.js
│   ├── soporte.js
│   └── admin.js
├── pages/
│   ├── index.html
│   ├── catalogo.html
│   ├── publicaciones.html
│   ├── impacto.html
│   ├── ayuda.html
│   ├── registro.html
│   ├── soporte.html
│   └── admin.html
├── docs/
│   ├── README.md
│   └── accesibilidad.md
├── favicon.ico
└── .gitignore
```

## Como ejecutarlo

No requiere instalacion. Abre `index.html` en el navegador (o usa la extension Live Server de VS Code sobre la carpeta raiz). El inicio de sesion es la primera pantalla; el registro de empresa queda disponible desde alli.

## Paginas

| Pagina | Descripcion |
|---|---|
| login.html | Inicio de sesión y acceso a cuentas autorizadas |
| index.html | Inicio y calculadora de CO2 evitado |
| catalogo.html | Catalogo de materiales |
| publicaciones.html | Mis publicaciones |
| impacto.html | Impacto ESG |
| ayuda.html | Ayuda y mesa de soporte (tickets) |
| registro.html | Registro de empresa con perfiles Vendedor y Receptor |
| soporte.html | Atención técnica independiente (personal autorizado) |
| admin.html | Administración y verificación de empresas (personal autorizado) |

## Alcance del prototipo

No hay servidor ni base de datos: el registro, las credenciales, la sesión, la verificación y los permisos se guardan en `localStorage`. Las contraseñas del prototipo se derivan con PBKDF2; las cuentas de demostración están documentadas en la pantalla de inicio de sesión. El formulario público solo permite los perfiles Vendedor y Receptor; Administración y Soporte Técnico son funciones internas y requieren cuenta activa, verificada y con permisos. Estos controles del navegador son solo una simulación y pueden modificarse localmente: antes de manejar cuentas reales, la autenticación, verificación y autorización deben validarse en un servidor. Para reiniciar los datos de prueba, borra el almacenamiento local del sitio.

## Cuentas y publicaciones

Las cuentas nuevas de Vendedor y Receptor quedan pendientes hasta que Administracion las apruebe; las solicitudes rechazadas no pueden iniciar sesion hasta que se corrijan y reenvien para una nueva aprobacion. En "Mis publicaciones", cada cuenta solo ve y gestiona sus propios lotes e invitaciones. Los lotes historicos se asignan solo cuando su propietario puede determinarse sin ambiguedad. El catalogo muestra publicaciones disponibles de empresas con cuentas publicas no eliminadas; oculta los lotes del propietario eliminado y los de una empresa cuando ya no conserva cuentas publicas no eliminadas. Al restaurar una cuenta, sus publicaciones vuelven a aparecer.

## Gestion de tickets

En "Ayuda", las cuentas Vendedor y Receptor crean y siguen los tickets de su empresa, y la cuenta Administrador puede consultar el apartado de ayuda sin acceder a la bandeja global. El personal autorizado de Soporte Tecnico es el unico que puede ver, gestionar y resolver todos los tickets desde "Soporte Tecnico".

## Creditos

- Fuente tipografica: Inter (licencia SIL OFL, alojada en assets/fonts).
- Proyecto academico - HCI.

## Cambios de la Fase 2 (auditoría + mejora visual)
- Corregido: mesa de soporte (HU-035–041) reescrita; envío de ofertas (HU-008); escape de HTML en banner de suspensión.
- Nuevo: bitácora global `CM.auditar`, validación de categoría y PDF (HU-002/048), bloqueo de cierre sin coordinación (HU-011), confirmación al eliminar, KPIs confirmado vs. potencial (HU-031/032), solo lectura por rol en seguimiento (HU-043).
- Diseño: capa «FASE 2» al final de `css/styles.css`; scroll reveal con contenido dinámico, cabecera con sombra, cierre de modales por fondo y `CMUI.confirmar` en `js/main.js`.
- Trazabilidad completa en `docs/auditoria-trazabilidad-HU.md`.

## Correcciones de pruebas de aceptación (resultados_pruebas_144)

| Prueba | HU | Corrección |
|---|---|---|
| PA-021 | HU-007 | `mostrarPerfilEmpresa` muestra «Perfil no disponible» si la empresa no existe. |
| PA-048 | HU-016 | La ficha muestra «Información técnica no disponible» en lugar de «Según ficha base». |
| PA-056 | HU-019 | La ficha muestra «Condiciones logísticas no disponibles» si el lote no tiene transporte. |
| PA-057 | HU-019 | El comparador incluye la fila «Condiciones de retiro y logística». |
| PA-092 | HU-031 | Sin lotes, los KPI muestran «Datos insuficientes para calcular». |
| PA-095 | HU-032 | Sin lotes cerrados se muestra «Aún no hay materiales aprovechados (Confirmado = 0)». |
| PA-099 | HU-033 | Sin lotes, los indicadores muestran «Sin información disponible». |
| PA-110 | HU-037 | El selector de estado tiene la opción «Selecciona un estado» y se valida al guardar. |
| PA-118 | HU-040 | «Contexto del usuario» ya no muestra RUC ni correo. |
| PA-119 | HU-040 | Si la cuenta no existe en Administración se muestra «Usuario no disponible». |
