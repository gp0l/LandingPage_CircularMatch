/* ==========================================================
   CircularMatch - Lógica interactiva del Catálogo
   Cubre: HU-013 a HU-015 (catálogo, búsqueda y filtros)
          HU-020 (empresas verificadas)
          HU-016 a HU-019 (ficha técnica, comparador, precio y transporte)
          HU-022 a HU-024 (contacto, chat y coordinación desde ficha)
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('grid-catalogo');
    if (!grid || !window.CM) return;

     const materiales = CM.leerMateriales().filter(m => !m.suspendida);
    const empresas = CM.leerEmpresas();
    const categorias = CM.leerCategoriasActivas();

    const buscador = document.getElementById('buscador');
    const formBuscar = document.getElementById('form-buscar');
    const filtroCatsContainer = document.getElementById('filtro-categorias');
    const chkDisponible = document.getElementById('filtro-disponible');
    const chkVerificada = document.getElementById('filtro-verificada');
    const chkDonacion = document.getElementById('filtro-donacion');
    const selectUbicacion = document.getElementById('filtro-ubicacion');
    const rangoDistancia = document.getElementById('distancia');
    const salidaDistancia = document.getElementById('distancia-valor');
    const selectOrden = document.getElementById('ordenar');
    const resumenResultados = document.getElementById('resumen-resultados');
    const chipsContainer = document.getElementById('chips-filtros');
    const vacioBox = document.getElementById('catalogo-vacio');

    // Sincronizar radio máximo con configuración del Administrador (HU-048)
    const cfgAdmin = CM.leerConfigAdmin();
    if (rangoDistancia && cfgAdmin.radioMax) {
        rangoDistancia.max = String(cfgAdmin.radioMax);
        rangoDistancia.value = String(cfgAdmin.radioMax);
        if (salidaDistancia) salidaDistancia.textContent = `${cfgAdmin.radioMax} km`;
    }

    // Renderizar categorías dinámicas desde Admin (HU-044)
    if (filtroCatsContainer && categorias.length) {
        filtroCatsContainer.innerHTML = `<legend>Categoría</legend>` +
            categorias.map(c => `<label><input type="checkbox" name="cat" value="${CM.esc(c.id)}"> ${CM.iconoCategoria(c.id)} ${CM.esc(c.nombre)}</label>`).join('');
    }
       // Ubicaciones disponibles, tomadas de los lotes publicados (HU-015)
    if (selectUbicacion) {
        const ubicaciones = [...new Set(materiales.map(m => m.ubicacion))].sort((a, b) => a.localeCompare(b, 'es'));
        selectUbicacion.innerHTML = '<option value="">Todas las ubicaciones</option>' +
            ubicaciones.map(u => `<option value="${CM.esc(u)}">${CM.esc(u)}</option>`).join('');
    }

    // Comparador
    const seleccionados = new Set();
    const barraComparar = document.getElementById('barra-comparar');
    const textoComparar = document.getElementById('texto-comparar');
    const btnAbrirComparar = document.getElementById('btn-abrir-comparar');
    const btnLimpiarComparar = document.getElementById('btn-limpiar-comparar');

    // Modales
    const modalFicha = document.getElementById('modal-ficha');
    const fichaTitulo = document.getElementById('ficha-titulo');
    const fichaCuerpo = document.getElementById('ficha-cuerpo');
    const btnCerrarFicha = document.getElementById('btn-cerrar-ficha');

    const modalComparar = document.getElementById('modal-comparar');
    const compararCuerpo = document.getElementById('comparar-cuerpo');
    const btnCerrarComparar = document.getElementById('btn-cerrar-comparar');

    function getEmpresa(id) {
        return empresas.find(e => e.id === id) || {
            nombre: 'Empresa registrada', ruc: '—', rubro: '—', ubicacion: 'Lima', validada: false, descripcion: ''
        };
    }

    function obtenerFiltros() {
        const catsMarcadas = Array.from(document.querySelectorAll('input[name="cat"]:checked')).map(cb => cb.value);
        return {
            texto: CM.normalizar(buscador ? buscador.value : ''),
            categorias: catsMarcadas,
            soloDisponible: chkDisponible ? chkDisponible.checked : false,
            soloVerificada: chkVerificada ? chkVerificada.checked : false,
            soloDonacion: chkDonacion ? chkDonacion.checked : false,
            ubicacion: selectUbicacion ? selectUbicacion.value : '',
            distanciaMax: rangoDistancia ? Number(rangoDistancia.value) : 50,
            orden: selectOrden ? selectOrden.value : 'distancia'
        };
    }

    function filtrarYOrdenar() {
        const f = obtenerFiltros();

        const filtrados = materiales.filter(m => {
            const emp = getEmpresa(m.empresaId);

            if (f.categorias.length > 0 && !f.categorias.includes(m.categoria)) return false;
            if (f.soloDisponible && m.estado !== 'disponible') return false;
            if (f.soloVerificada && !emp.validada) return false;
            if (f.soloDonacion && (!m.precio || m.precio.tipo !== 'donacion')) return false;
            if (f.ubicacion && m.ubicacion !== f.ubicacion) return false;
            if (Number(m.distanciaKm) > f.distanciaMax) return false;

            if (f.texto) {
                const bolsa = CM.normalizar([
                    m.nombre, m.tipo, m.ubicacion, m.infoAdicional, emp.nombre, emp.rubro,
                    ...(m.caracteristicas || []).flat()
                ].join(' '));
                if (!bolsa.includes(f.texto)) return false;
            }
            return true;
        });

        filtrados.sort((a, b) => {
            if (f.orden === 'distancia') return Number(a.distanciaKm) - Number(b.distanciaKm);
            if (f.orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es');
            const pa = CM.valorPrecio(a);
            const pb = CM.valorPrecio(b);
            if (f.orden === 'precio-asc') {
                return (pa === null ? Infinity : pa) - (pb === null ? Infinity : pb);
            }
            if (f.orden === 'precio-desc') {
                return (pb === null ? -Infinity : pb) - (pa === null ? -Infinity : pa);
            }
            return 0;
        });

        return { filtrados, f };
    }

    function renderChips(f) {
        if (!chipsContainer) return;
        const chips = [];
        if (f.texto) chips.push({ tipo: 'texto', valor: '', label: `Búsqueda: "${buscador.value.trim()}"` });
        f.categorias.forEach(cId => {
            const catObj = categorias.find(c => c.id === cId);
            chips.push({ tipo: 'cat', valor: cId, label: `Categoría: ${catObj ? catObj.nombre : cId}` });
        });
        if (f.soloDisponible) chips.push({ tipo: 'disp', valor: '', label: 'Solo disponibles' });
        if (f.soloVerificada) chips.push({ tipo: 'verif', valor: '', label: 'Empresas verificadas' });
        if (f.soloDonacion) chips.push({ tipo: 'don', valor: '', label: 'Solo donación' });
        if (f.ubicacion) chips.push({ tipo: 'ubic', valor: '', label: `Ubicación: ${f.ubicacion}` });
        const maxDefault = Number(rangoDistancia ? rangoDistancia.max : 50);
        if (f.distanciaMax < maxDefault) chips.push({ tipo: 'dist', valor: '', label: `Máx. ${f.distanciaMax} km` });

        chipsContainer.innerHTML = chips.map(ch => `
            <li class="chip">
                <span>${CM.esc(ch.label)}</span>
                <button type="button" data-chip-tipo="${ch.tipo}" data-chip-val="${CM.esc(ch.valor)}"
                        aria-label="Quitar filtro ${CM.esc(ch.label)}">✕</button>
            </li>
        `).join('');

        chipsContainer.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                const t = btn.dataset.chipTipo;
                if (t === 'texto' && buscador) buscador.value = '';
                if (t === 'cat') {
                    const cb = document.querySelector(`input[name="cat"][value="${btn.dataset.chipVal}"]`);
                    if (cb) cb.checked = false;
                }
                if (t === 'disp' && chkDisponible) chkDisponible.checked = false;
                if (t === 'verif' && chkVerificada) chkVerificada.checked = false;
                if (t === 'don' && chkDonacion) chkDonacion.checked = false;
                if (t === 'ubic' && selectUbicacion) selectUbicacion.value = '';
                if (t === 'dist' && rangoDistancia) {
                    rangoDistancia.value = rangoDistancia.max;
                    if (salidaDistancia) salidaDistancia.textContent = `${rangoDistancia.max} km`;
                }
                renderCatalogo();
            });
        });
    }

    function renderCatalogo() {
        const { filtrados, f } = filtrarYOrdenar();
        renderChips(f);

        if (resumenResultados) {
            resumenResultados.textContent = `Mostrando ${filtrados.length} de ${materiales.length} materiales`;
        }

        if (filtrados.length === 0) {
            grid.innerHTML = '';
            if (vacioBox) vacioBox.hidden = false;
            return;
        }
        if (vacioBox) vacioBox.hidden = true;

        grid.innerHTML = filtrados.map(m => {
            const emp = getEmpresa(m.empresaId);
            const estadoBadge = m.estado === 'disponible'
                ? '<span class="tag-status success">Disponible</span>'
                : '<span class="tag-status warning">En negociación</span>';
            const verifBadge = emp.validada
                ? '<span class="tag-verified">✓ Verificada</span>'
                : '<span class="tag-unverified">En validación</span>';

            const mediaHtml = m.imagen
                ? `<img class="card-img" src="../${CM.esc(m.imagen)}" alt="${CM.esc(m.imagenAlt || m.nombre)}">`
                : `<div class="card-img img-placeholder" aria-hidden="true">${CM.esc(m.icono || '♻')}</div>`;

            const catObjCard = categorias.find(c => c.id === m.categoria);
            const checked = seleccionados.has(m.id) ? 'checked' : '';
            const disabledCheck = !seleccionados.has(m.id) && seleccionados.size >= 3 ? 'disabled' : '';

            return `
                <li class="product-card">
                    ${mediaHtml}
                    <div class="card-body">
                        <div class="tags">${estadoBadge} ${verifBadge}</div>
                        ${catObjCard ? `<p class="card-categoria"><span aria-hidden="true">${CM.iconoCategoria(catObjCard.id)}</span> ${CM.esc(catObjCard.nombre)}</p>` : ''}
                        <h3>${CM.esc(m.nombre)}</h3>
                        <p class="location">📍 ${CM.esc(m.ubicacion)} (${Number(m.distanciaKm).toFixed(1)} km)</p>
                        <p class="details"><strong>${CM.esc(CM.formatoCantidad(m))}</strong> • ${CM.esc(CM.formatoPrecio(m))}</p>
                        <p class="text-sm card-proveedor">Proveedor: <strong>${CM.esc(emp.nombre)}</strong></p>

                        <button type="button" class="btn-secondary block" data-ver-ficha="${CM.esc(m.id)}">
                            Ver ficha técnica y contactar
                        </button>

                        <label class="compare-check">
                            <input type="checkbox" data-comparar="${CM.esc(m.id)}" ${checked} ${disabledCheck}>
                            <span>Comparar este material</span>
                        </label>
                    </div>
                </li>
            `;
        }).join('');

        grid.querySelectorAll('[data-ver-ficha]').forEach(btn => {
            btn.addEventListener('click', () => abrirFicha(btn.dataset.verFicha));
        });

        grid.querySelectorAll('[data-comparar]').forEach(chk => {
            chk.addEventListener('change', () => {
                const id = chk.dataset.comparar;
                if (chk.checked) {
                    if (seleccionados.size < 3) seleccionados.add(id);
                } else {
                    seleccionados.delete(id);
                }
                actualizarBarraComparar();
                renderCatalogo();
                // Conservar el foco del teclado tras volver a pintar la grilla
                const nuevo = grid.querySelector(`[data-comparar="${CSS.escape(id)}"]`);
                if (nuevo) nuevo.focus();
            });
        });
    }

    function actualizarBarraComparar() {
        if (!barraComparar) return;
        const n = seleccionados.size;
        barraComparar.hidden = n === 0;
        if (textoComparar) {
            textoComparar.textContent = `${n} ${n === 1 ? 'material seleccionado' : 'materiales seleccionados'} para comparar`;
        }
        if (btnAbrirComparar) {
            btnAbrirComparar.disabled = n < 2;
            btnAbrirComparar.textContent = n >= 2 ? `Comparar (${n} materiales)` : 'Selecciona al menos 2';
        }
    }

    function abrirFicha(materialId) {
        const m = materiales.find(item => item.id === materialId);
        if (!m || !modalFicha || !fichaCuerpo) return;
        const emp = getEmpresa(m.empresaId);

        if (fichaTitulo) fichaTitulo.textContent = m.nombre;

        const imgHtml = m.imagen
            ? `<img class="ficha-img" src="../${CM.esc(m.imagen)}" alt="${CM.esc(m.imagenAlt || m.nombre)}">`
            : '';

        const specsHtml = (m.caracteristicas || []).map(([k, v]) => `
            <div><dt>${CM.esc(k)}</dt><dd>${CM.esc(v)}</dd></div>
        `).join('');

        const transpHtml = (m.transporte || []).map(([k, v]) => `
            <li><strong>${CM.esc(k)}:</strong> ${CM.esc(v)}</li>
        `).join('');

        const contactoHtml = typeof window.renderSeccionContactoFicha === 'function'
            ? window.renderSeccionContactoFicha(m.id, m.nombre, emp.nombre)
            : '';

        fichaCuerpo.innerHTML = `
            ${imgHtml}
            <div class="tags ficha-tags">
                <span class="tag-status ${m.estado === 'disponible' ? 'success' : 'warning'}">
                    ${m.estado === 'disponible' ? 'Disponible' : 'En negociación'}
                </span>
                ${emp.validada ? '<span class="tag-verified">✓ Empresa verificada</span>' : '<span class="tag-unverified">En validación</span>'}
            </div>

            <dl class="ficha-dl">
                <div><dt>Cantidad disponible</dt><dd>${CM.esc(CM.formatoCantidad(m))}</dd></div>
                <div><dt>Condición económica</dt><dd>${CM.esc(CM.formatoPrecio(m))}</dd></div>
                <div><dt>Ubicación del lote</dt><dd>${CM.esc(m.ubicacion)} (${Number(m.distanciaKm).toFixed(1)} km)</dd></div>
                <div><dt>Tipo de material</dt><dd>${CM.esc(m.tipo)}</dd></div>
                ${(() => { const c = categorias.find(x => x.id === m.categoria); return c ? `<div><dt>Categoría</dt><dd>${CM.esc(c.nombre)}</dd></div>` : ''; })()}
            </dl>
            ${m.fichaPdf ? `<p class="ficha-nota"><strong>Ficha técnica PDF:</strong> 📄 ${CM.esc(m.fichaPdf.nombre)} (${CM.esc(String(m.fichaPdf.mb).replace('.', ','))} MB)</p>` : ''}

            ${m.infoAdicional ? `<p class="ficha-nota"><strong>Observaciones técnicas:</strong> ${CM.esc(m.infoAdicional)}</p>` : ''}

            <h3>Empresa oferente</h3>
            <p class="ficha-empresa">
                <strong>${CM.esc(emp.nombre)}</strong> (RUC ${CM.esc(emp.ruc)}) — ${CM.esc(emp.rubro)} • ${CM.esc(emp.ubicacion)}
            </p>
            ${emp.descripcion ? `<p class="text-sm">${CM.esc(emp.descripcion)}</p>` : ''}

            <h3>Especificaciones técnicas</h3>
            <dl class="ficha-dl">${specsHtml || '<div><dt>Detalle</dt><dd>Según ficha base</dd></div>'}</dl>

            <h3>Condiciones de retiro y logística</h3>
            <ul class="lista-simple">${transpHtml}</ul>

            <div id="ficha-contacto-slot">${contactoHtml}</div>
        `;

        const slot = fichaCuerpo.querySelector('#ficha-contacto-slot');
        if (slot && typeof window.bindEventosContactoFicha === 'function') {
            window.bindEventosContactoFicha(slot, m.id, m.nombre, emp.nombre);
        }

        if (typeof modalFicha.showModal === 'function') {
            modalFicha.showModal();
        } else {
            modalFicha.setAttribute('open', '');
        }
    }

    function abrirComparador() {
        const items = Array.from(seleccionados).map(id => materiales.find(m => m.id === id)).filter(Boolean);
        if (items.length < 2 || !modalComparar || !compararCuerpo) return;

        const minDist = Math.min(...items.map(i => Number(i.distanciaKm)));
        const preciosValidos = items.map(i => CM.valorPrecio(i)).filter(v => v !== null);
        const minPrecio = preciosValidos.length ? Math.min(...preciosValidos) : null;

        compararCuerpo.innerHTML = `
            <div class="table-container">
                <table class="data-table tabla-comparar">
                    <caption>Comparación lado a lado de ${items.length} subproductos seleccionados</caption>
                    <thead>
                        <tr>
                            <th scope="col">Criterio</th>
                            ${items.map(i => `<th scope="col">${CM.esc(i.nombre)}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th scope="row">Empresa oferente</th>
                            ${items.map(i => {
                                const e = getEmpresa(i.empresaId);
                                return `<td>${CM.esc(e.nombre)} ${e.validada ? '<br><span class="tag-verified">✓ Verificada</span>' : ''}</td>`;
                            }).join('')}
                        </tr>
                        <tr>
                            <th scope="row">Cantidad disponible</th>
                            ${items.map(i => `<td><strong>${CM.esc(CM.formatoCantidad(i))}</strong></td>`).join('')}
                        </tr>
                        <tr>
                            <th scope="row">Precio / Modalidad</th>
                            ${items.map(i => {
                                const val = CM.valorPrecio(i);
                                const esMejor = minPrecio !== null && val === minPrecio;
                                return `<td class="${esMejor ? 'mejor' : ''}"><strong>${CM.esc(CM.formatoPrecio(i))}</strong>${esMejor ? ' ★' : ''}</td>`;
                            }).join('')}
                        </tr>
                        <tr>
                            <th scope="row">Ubicación y distancia</th>
                            ${items.map(i => {
                                const esCercano = Number(i.distanciaKm) === minDist;
                                return `<td class="${esCercano ? 'mejor' : ''}">${CM.esc(i.ubicacion)} (${Number(i.distanciaKm).toFixed(1)} km)${esCercano ? ' ★' : ''}</td>`;
                            }).join('')}
                        </tr>
                        <tr>
                            <th scope="row">Características</th>
                            ${items.map(i => `<td>${(i.caracteristicas || []).map(([k, v]) => `${CM.esc(k)}: ${CM.esc(v)}`).join('<br>')}</td>`).join('')}
                        </tr>
                    </tbody>
                </table>
            </div>
        `;

        if (typeof modalComparar.showModal === 'function') {
            modalComparar.showModal();
        } else {
            modalComparar.setAttribute('open', '');
        }
    }

    function limpiarTodosLosFiltros() {
        if (buscador) buscador.value = '';
        document.querySelectorAll('input[name="cat"]').forEach(cb => { cb.checked = false; });
        if (chkDisponible) chkDisponible.checked = false;
        if (chkVerificada) chkVerificada.checked = false;
        if (chkDonacion) chkDonacion.checked = false;
        if (selectUbicacion) selectUbicacion.value = '';
        if (rangoDistancia) {
            rangoDistancia.value = rangoDistancia.max;
            if (salidaDistancia) salidaDistancia.textContent = `${rangoDistancia.max} km`;
        }
        renderCatalogo();
    }

    formBuscar?.addEventListener('submit', (e) => { e.preventDefault(); renderCatalogo(); });
    buscador?.addEventListener('input', renderCatalogo);
    document.querySelectorAll('input[name="cat"]').forEach(cb => cb.addEventListener('change', renderCatalogo));
    chkDisponible?.addEventListener('change', renderCatalogo);
    chkVerificada?.addEventListener('change', renderCatalogo);
    chkDonacion?.addEventListener('change', renderCatalogo);
    selectUbicacion?.addEventListener('change', renderCatalogo);
    rangoDistancia?.addEventListener('input', renderCatalogo);
    selectOrden?.addEventListener('change', renderCatalogo);

    document.getElementById('btn-limpiar-filtros')?.addEventListener('click', limpiarTodosLosFiltros);
    document.getElementById('btn-reset-vacio')?.addEventListener('click', limpiarTodosLosFiltros);

    btnAbrirComparar?.addEventListener('click', abrirComparador);
    btnLimpiarComparar?.addEventListener('click', () => {
        seleccionados.clear();
        actualizarBarraComparar();
        renderCatalogo();
    });

    btnCerrarFicha?.addEventListener('click', () => modalFicha.close());
    btnCerrarComparar?.addEventListener('click', () => modalComparar.close());

    renderCatalogo();

    // Si viene desde una alerta con ?ver=m1, abrir automáticamente la ficha
    const params = new URLSearchParams(window.location.search);
    const verId = params.get('ver');
    if (verId && materiales.some(m => m.id === verId)) {
        abrirFicha(verId);
    }
});