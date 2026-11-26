# Evidencia de accesibilidad – CircularMatch

Nivel objetivo: **WCAG 2.1 AA**. Cada criterio indica dónde está implementado y cómo comprobarlo en la Landing Page.

## 1. Contraste y legibilidad

| Elemento | Colores | Ratio | Mínimo |
|---|---|---|---|
| Texto principal | `#212121` / `#FFFFFF` | 16.10:1 | 4.5:1 |
| Texto secundario | `#595959` / `#FFFFFF` | 7.00:1 | 4.5:1 |
| Texto secundario sobre gris claro | `#595959` / `#F4F6F8` | 6.47:1 | 4.5:1 |
| Texto del header | `#FFFFFF` / `#1565C0` | 5.75:1 | 4.5:1 |
| Botón primario | `#FFFFFF` / `#2E7D32` | 5.13:1 | 4.5:1 |
| Botón secundario / enlaces | `#1565C0` / `#FFFFFF` | 5.75:1 | 4.5:1 |
| Etiqueta "Disponible" | `#1B5E20` / `#E8F5E9` | 7.00:1 | 4.5:1 |
| Etiqueta "En negociación" | `#7A4100` / `#FFF3E0` | 7.41:1 | 4.5:1 |
| Etiqueta "Verificada" | `#0D47A1` / `#E3F2FD` | 7.56:1 | 4.5:1 |
| Acciones destructivas | `#B71C1C` / `#FFFFFF` | 6.57:1 | 4.5:1 |
| Borde de campos (componente) | `#757575` / `#FFFFFF` | 4.61:1 | 3:1 |
| Anillo de foco | `#0D47A1` / `#FFFFFF` | 8.63:1 | 3:1 |

**Correcciones respecto a la versión inicial:** el gris secundario `#757575` sobre `#F4F6F8` daba 4.25:1 (no cumplía) y los bordes `#E0E0E0` daban 1.32:1. Ambos se corrigieron.

**Legibilidad:** tamaños en `rem` (escalan con el zoom del navegador), interlineado 1.5, líneas de texto limitadas a ~65 caracteres, fuente Inter con alternativas del sistema.

**Cómo verificar:** DevTools → seleccionar un texto → pestaña *Accessibility* muestra el ratio, o usar la extensión *WAVE* / *axe DevTools*. Con zoom al 200 % no se pierde contenido.

## 2. Jerarquía visual y estructura

- Un único `<h1>` por página, seguido de `<h2>` y `<h3>` sin saltos de nivel.
- Puntos de referencia (*landmarks*): `header`, `nav` (con `aria-label`), `main`, `footer`, `aside` y `section` con nombre.
- Listas reales (`ul`/`ol`) para pasos, tarjetas, KPIs y tickets.
- Enlace **"Saltar al contenido principal"**: pulsar `Tab` una vez al cargar cualquier página.
- Cada página tiene `<title>` único y `lang="es"`.

## 3. Textos alternativos

- Las fotos del catálogo y de la ficha técnica se cargan con `<img src="../assets/images/..." alt="...">`; el texto alternativo sale del campo `imagenAlt` de cada material en `js/data.js` (si falta, se usa el nombre del material).
- Logo SVG y emojis decorativos: `aria-hidden="true"` (el texto adyacente ya transmite el significado).
- Íconos que sí comunican algo (🔔): el botón tiene `aria-label="Notificaciones"`.
- Al agregar un material nuevo con foto, completar siempre `imagenAlt` en `js/data.js`.

## 4. Formularios

- Todo campo tiene `<label for="...">` asociado (nunca solo `placeholder`).
- Buscador: `role="search"` + etiqueta oculta visualmente (`.sr-only`).
- Grupos de casillas: `<fieldset>` + `<legend>` (Categoría, Disponibilidad).
- Calculadora: ayuda (`aria-describedby`), validación con mensaje de texto (`role="alert"`) y `aria-invalid`. Probar escribiendo `-5` o dejando vacío el campo de toneladas.
- Resultado de la calculadora anunciado a lectores de pantalla (`aria-live="polite"`).
- Control de distancia con valor en texto (`<output>`) y `aria-valuetext`.

## 5. Navegación por teclado

- Todo es operable con `Tab`, `Shift+Tab`, `Enter`, `Espacio`; no hay trampas de foco.
- **Foco siempre visible**: contorno de 3 px (azul oscuro; blanco sobre el header azul). Ya no se elimina el contorno de los campos.
- Menú móvil (botón "Menú"): `aria-expanded` + `aria-controls`; `Escape` lo cierra y devuelve el foco al botón. Antes, en móvil el menú desaparecía por completo.
- Páginas sin JavaScript: el menú se mantiene visible.
- Orden de tabulación = orden visual (no se usa `tabindex` positivo).
- La tabla desplazable es enfocable para poder moverla con las flechas.

## 6. Identificación de elementos interactivos

- Acciones usan `<button type="button">`; navegación usa `<a href>`.
- Página actual marcada con `aria-current="page"` y con subrayado + negrita (no solo color).
- Botones repetidos tienen nombre único para lectores de pantalla: *"Ver ficha técnica de Viruta de aluminio"*, *"Cancelar Scrap de PET industrial"*.
- Áreas táctiles mínimas de **44 × 44 px**.
- Los estados ("Disponible", "En negociación", "Verificada") siempre llevan texto; el color no es la única señal.
- Tabla con `<caption>`, `<th scope="col">` y `<th scope="row">`.
- `prefers-reduced-motion` respetado (se desactivan transiciones).

## 7. Cómo comprobarlo (checklist rápido para el revisor)

1. **Tab desde el inicio**: aparece "Saltar al contenido principal"; el foco se ve en cada elemento.
2. **Reducir la ventana a < 768 px**: aparece el botón "Menú" y se abre con teclado.
3. **Lighthouse** (Chrome DevTools → Lighthouse → *Accessibility*) en cada página.
4. **axe DevTools / WAVE**: 0 errores.
5. **Lector de pantalla** (NVDA en Windows, VoiceOver en Mac): recorrer `index.html` y cambiar el material en la calculadora; se anuncia el resultado.
6. Zoom del navegador al 200 %: sin pérdida de contenido ni scroll horizontal (excepto la tabla, que se desplaza dentro de su contenedor).

**Verificación automática realizada:** análisis con *axe-core* sobre las páginas del prototipo (pendiente de repetir sobre las 6 páginas tras agregar `admin.html` y sus formularios; registrar aquí el resultado real) y pruebas de comportamiento del JavaScript (menú, validación, calculadora, filtro).

## 8. Coherencia con los criterios definidos en Figma

Tabla de coherencia entre la guía de estilos del informe (sección 4.1) y la implementación.

| Criterio definido en Figma | ¿Implementado? | Dónde |
|---|---|---|
| Paleta de colores con contraste AA | Sí (ver sección 1) | `css/styles.css` |
| Tipografía legible (Inter) | Sí | `css/styles.css` |
| Tamaño mínimo de objetivos táctiles | Sí (44 px) | botones y enlaces |
| Estados de foco / hover | Sí | `:focus-visible`, `:hover` |
| Botón principal en verde y secundario en azul | Sí | `.btn-primary`, `.btn-secondary` |
| Tarjetas y tablas con jerarquía visual clara | Sí | `.data-table`, `.calculator-card` |
| Navegación principal consistente en todas las páginas | Sí | `<nav class="nav">` |
| Diseño responsive (breakpoints 992 px y 768 px) | Sí | `@media` en `css/styles.css` |
| Mensajes de error junto al campo y anunciados | Sí | `.field-error` con `role="alert"` |
| Vista de impresión / PDF del reporte de impacto | Sí | `@media print` y botón "Descargar reporte (PDF)" |
