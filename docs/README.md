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
│   └── admin.js
├── pages/
│   ├── index.html
│   ├── catalogo.html
│   ├── publicaciones.html
│   ├── impacto.html
│   ├── ayuda.html
│   └── admin.html
├── docs/
│   ├── README.md
│   └── accesibilidad.md
├── favicon.ico
└── .gitignore
```

## Como ejecutarlo

No requiere instalacion. Abre `pages/index.html` en el navegador (o usa la extension Live Server de VS Code sobre la carpeta raiz).

## Paginas

| Pagina | Descripcion |
|---|---|
| index.html | Inicio y calculadora de CO2 evitado |
| catalogo.html | Catalogo de materiales |
| publicaciones.html | Mis publicaciones |
| impacto.html | Impacto ESG |
| ayuda.html | Ayuda y mesa de soporte (tickets) |
| admin.html | Panel de administración (solo rol Administrador) |

## Alcance del prototipo

No hay servidor ni base de datos: los datos se guardan en el `localStorage` del navegador y los roles (Generador, Receptor, Soporte, Administrador) se cambian con un selector de demostración. Para reiniciar los datos de prueba, borra el almacenamiento local del sitio.

## Creditos

- Fuente tipografica: Inter (licencia SIL OFL, alojada en assets/fonts).
- Proyecto academico - HCI.

## Cambios de la Fase 2 (auditoría + mejora visual)
- Corregido: mesa de soporte (HU-035–041) reescrita; envío de ofertas (HU-008); escape de HTML en banner de suspensión.
- Nuevo: bitácora global `CM.auditar`, validación de categoría y PDF (HU-002/048), bloqueo de cierre sin coordinación (HU-011), confirmación al eliminar, KPIs confirmado vs. potencial (HU-031/032), solo lectura por rol en seguimiento (HU-043).
- Diseño: capa «FASE 2» al final de `css/styles.css`; scroll reveal con contenido dinámico, cabecera con sombra, cierre de modales por fondo y `CMUI.confirmar` en `js/main.js`.
- Trazabilidad completa en `docs/auditoria-trazabilidad-HU.md`.
