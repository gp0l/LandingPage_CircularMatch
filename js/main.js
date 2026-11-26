/* ==========================================================
   CircularMatch - Comportamiento de la interfaz
   Accesibilidad aplicada aquí:
- Menú móvil operable con teclado (aria-expanded, Escape)
- Resultado de la calculadora anunciado (aria-live en el HTML)
- Validación con mensaje de error asociado al campo
- Valor del control de distancia actualizado en texto
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
    iniciarMenuMovil();
    iniciarCalculadora();
    iniciarFiltroDistancia();
    iniciarAparicionScroll();
    iniciarEncabezado();
    iniciarDialogos();
});

/* ---------- Menú móvil ---------- */
function iniciarMenuMovil() {
    const boton = document.getElementById('menu-toggle');
    const menu = document.getElementById('menu-principal');
    if (!boton || !menu) return;

    function abrir(abierto) {
        menu.classList.toggle('is-open', abierto);
        boton.setAttribute('aria-expanded', String(abierto));
    }

    boton.addEventListener('click', () => {
        abrir(boton.getAttribute('aria-expanded') !== 'true');
    });

    // Escape cierra el menú y devuelve el foco al botón
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && boton.getAttribute('aria-expanded') === 'true') {
            abrir(false);
            boton.focus();
        }
    });
}

/* ---------- Calculadora de CO2 (solo existe en index.html) ---------- */
function iniciarCalculadora() {
    const materialSelect = document.getElementById('material');
    const toneladasInput = document.getElementById('toneladas');
    const resultadoCo2 = document.getElementById('resultado-co2');
    const errorToneladas = document.getElementById('toneladas-error');
    if (!materialSelect || !toneladasInput || !resultadoCo2) return;

    // Sincronizar opciones con las categorías dinámicas configuradas en Admin (HU-044)
    if (window.CM && typeof window.CM.leerCategoriasActivas === 'function') {
        const catsActivas = window.CM.leerCategoriasActivas();
        if (catsActivas.length > 0) {
            const valorPrevio = materialSelect.value;
            materialSelect.innerHTML = catsActivas.map(c => {
                const factorStr = Number(c.factor).toFixed(2);
                const selected = factorStr === valorPrevio ? 'selected' : '';
                return `<option value="${factorStr}" ${selected}>${window.CM.esc(c.nombre)} (${factorStr} t CO₂e/t)</option>`;
            }).join('');
        }
    }

    const MIN_TONELADAS = 0.1;
    const MAX_TONELADAS = 10000;

    function animarResultado() {
        const caja = resultadoCo2.closest('.result-value');
        if (!caja) return;
        caja.classList.remove('pulse');
        void caja.offsetWidth;
        caja.classList.add('pulse');
    }

    function obtenerMensajeError(toneladas) {
        if (isNaN(toneladas) || toneladas < MIN_TONELADAS) {
            return 'Ingresa una cantidad de al menos 0.1 toneladas.';
        }
        if (toneladas > MAX_TONELADAS) {
            return 'El máximo permitido es 10,000 toneladas. Para volúmenes mayores, contáctanos.';
        }
        return '';
    }

    function calcularCO2() {
        const factorConversion = parseFloat(materialSelect.value);
        const toneladas = parseFloat(toneladasInput.value);
        const mensaje = obtenerMensajeError(toneladas);
        const valido = mensaje === '';

        toneladasInput.setAttribute('aria-invalid', String(!valido));
        if (errorToneladas) {
            errorToneladas.textContent = mensaje;
        }
        if (!valido) {
            resultadoCo2.textContent = '0.0 t CO₂e';
            resultadoCo2.dataset.valor = '0';
            return;
        }

        const co2Evitado = factorConversion * toneladas;
        const fmt = (n) => n.toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
        // Transición numérica suave desde el valor anterior (se omite con movimiento reducido)
        const previo = parseFloat(resultadoCo2.dataset.valor || '0');
        resultadoCo2.dataset.valor = String(co2Evitado);
        cancelAnimationFrame(calcularCO2.raf);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !isFinite(previo)) {
            resultadoCo2.textContent = `${fmt(co2Evitado)} t CO₂e`;
        } else {
            const t0 = performance.now(), dur = 450;
            const paso = (t) => {
                const k = Math.min(1, (t - t0) / dur);
                const e = 1 - Math.pow(1 - k, 3);
                resultadoCo2.textContent = `${fmt(previo + (co2Evitado - previo) * e)} t CO₂e`;
                if (k < 1) calcularCO2.raf = requestAnimationFrame(paso);
            };
            calcularCO2.raf = requestAnimationFrame(paso);
        }
        animarResultado();
    }

    materialSelect.addEventListener('change', calcularCO2);
    toneladasInput.addEventListener('input', calcularCO2);
    calcularCO2();
}

/* ---------- Filtro de distancia (solo en catalogo.html) ---------- */
function iniciarFiltroDistancia() {
    const rango = document.getElementById('distancia');
    const salida = document.getElementById('distancia-valor');
    if (!rango || !salida) return;

    function actualizar() {
        salida.textContent = `${rango.value} km`;
        rango.setAttribute('aria-valuetext', `${rango.value} kilómetros`);
    }
    rango.addEventListener('input', actualizar);
    actualizar();
}

/* ---------- Aparición suave al hacer scroll (incluye contenido dinámico) ---------- */
const SELECTOR_REVEAL = '.step, .product-card, .kpi-card, .ticket-card, .how-it-works h2, .impact-section, .faq-item, .admin-card, .panel-card';

function iniciarAparicionScroll() {
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (sinMovimiento || !('IntersectionObserver' in window)) return;

    const observador = new IntersectionObserver((entradas) => {
        entradas.forEach((entrada) => {
            if (entrada.isIntersecting) {
                const el = entrada.target;
                el.classList.add('is-visible');
                observador.unobserve(el);
                // Liberar la transición de entrada para que el :hover responda sin retraso
                setTimeout(() => { el.classList.remove('reveal', 'is-visible'); el.style.transitionDelay = ''; }, 900);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

    function registrar(raiz) {
        const nodos = [];
        if (raiz.matches && raiz.matches(SELECTOR_REVEAL)) nodos.push(raiz);
        if (raiz.querySelectorAll) nodos.push(...raiz.querySelectorAll(SELECTOR_REVEAL));
        nodos.forEach((el, i) => {
            if (el.dataset.revealListo) return;
            el.dataset.revealListo = '1';
            el.classList.add('reveal');
            el.style.transitionDelay = `${(i % 4) * 80}ms`;
            observador.observe(el);
        });
    }

    registrar(document.body);

    // Tarjetas y tickets se renderizan por JS: se observan al aparecer
    new MutationObserver((muts) => {
        muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) registrar(n); }));
    }).observe(document.body, { childList: true, subtree: true });
}

/* ---------- Encabezado: sombra al desplazarse ---------- */
function iniciarEncabezado() {
    const header = document.querySelector('.site-header, header');
    if (!header) return;
    const actualizar = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', actualizar, { passive: true });
    actualizar();
}

/* ---------- Diálogos: cierre por fondo y [data-cerrar] ---------- */
function iniciarDialogos() {
    let origenClic = null;
    document.addEventListener('mousedown', (e) => { origenClic = e.target; });
    document.addEventListener('click', (e) => {
        const cerrar = e.target.closest && e.target.closest('[data-cerrar]');
        if (cerrar) {
            const d = cerrar.closest('dialog');
            if (d) d.close();
            return;
        }
        // Clic sobre el fondo (backdrop) = el propio <dialog> es el objetivo, y el clic empezó allí también
        if (e.target instanceof HTMLDialogElement && e.target.open && origenClic === e.target) {
            e.target.close();
        }
    });
}

/* ---------- CMUI.confirmar: diálogo de confirmación accesible ---------- */
window.CMUI = {
    confirmar({ titulo = 'Confirmar', mensaje = '', confirmar = 'Confirmar', cancelar = 'Cancelar' } = {}) {
        return new Promise((resolve) => {
            const d = document.createElement('dialog');
            d.className = 'modal modal-confirmar';
            d.setAttribute('aria-labelledby', 'cmui-conf-titulo');
            const esc = (window.CM && CM.esc) ? CM.esc : (x) => String(x);
            d.innerHTML = `
                <div class="modal-content">
                    <h2 id="cmui-conf-titulo">${esc(titulo)}</h2>
                    <p>${esc(mensaje)}</p>
                    <div class="modal-acciones">
                        <button type="button" class="btn-secondary" data-res="no">${esc(cancelar)}</button>
                        <button type="button" class="btn-primary" data-res="si">${esc(confirmar)}</button>
                    </div>
                </div>`;
            let resultado = false;
            d.addEventListener('click', (e) => {
                const b = e.target.closest('[data-res]');
                if (b) { resultado = b.dataset.res === 'si'; d.close(); }
            });
            d.addEventListener('close', () => { d.remove(); resolve(resultado); });
            document.body.appendChild(d);
            d.showModal();
            d.querySelector('[data-res="no"]').focus();
        });
    }
};
