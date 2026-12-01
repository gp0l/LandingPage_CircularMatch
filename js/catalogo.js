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

    const cuentas = window.CMAuth.leerUsuarios();
    const cuentasComerciales = cuentas.filter(cuenta =>
       ['comprador', 'receptor'].includes(cuenta.rol)
    );
    const propietariosEliminados = new Set(
       cuentas.filter(cuenta => cuenta.eliminado === true).map(cuenta => cuenta.id)
    );
    const empresasConCuentasNoEliminadas = new Set(
       cuentasComerciales
           .filter(cuenta => cuenta.eliminado !== true && cuenta.empresaId)
           .map(cuenta => cuenta.empresaId)
    );
    const empresasSinCuentasActivas = new Set(
       cuentasComerciales
           .filter(cuenta =>
               cuenta.eliminado === true &&
               cuenta.empresaId &&
               !empresasConCuentasNoEliminadas.has(cuenta.empresaId)
           )
           .map(cuenta => cuenta.empresaId)
    );
    const materiales = CM.leerMateriales().filter(material => {
       if (material.suspendida) return false;
       if (material.propietarioId && propietariosEliminados.has(material.propietarioId)) return false;
       return !material.empresaId || !empresasSinCuentasActivas.has(material.empresaId);
    });
    const empresas = CM.leerEmpresas();
    const categorias = CM.leerCategoriasActivas();

    window.addEventListener('storage', event => {
       if (event.key === 'cm_adm_usuarios_v1') window.location.reload();
    });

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
    const vacioTitulo = document.getElementById('catalogo-vacio-titulo');
    const vacioMensaje = document.getElementById('catalogo-vacio-mensaje');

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

    function renderPerfilEmpresa(emp) {
        const publicaciones = materiales.filter(m => m.empresaId === emp.id).length;
        const estadoValidacion = emp.validada
            ? '<span class="tag-verified">✓ Empresa verificada</span>'
            : '<span class="tag-unverified">En validación</span>';
        const detalleValidacion = emp.validada
            ? 'CircularMatch validó el perfil de esta empresa.'
            : 'La información del perfil está disponible, pero la empresa aún no cuenta con validación de CircularMatch.';

        return `
            <section class="ficha-perfil-empresa" id="perfil-empresa-ficha" hidden aria-label="Perfil de empresa oferente">
                <h3>Perfil de empresa oferente</h3>
                <p>${estadoValidacion}</p>
                <p>${detalleValidacion}</p>
                <dl class="ficha-dl">
                    <div><dt>Empresa</dt><dd>${datoVisible(emp.nombre, 'No informada')}</dd></div>
                    <div><dt>RUC</dt><dd>${datoVisible(emp.ruc, 'No informado')}</dd></div>
                    <div><dt>Rubro</dt><dd>${datoVisible(emp.rubro, 'No informado')}</dd></div>
                    <div><dt>Ubicación</dt><dd>${datoVisible(emp.ubicacion, 'No informada')}</dd></div>
                    <div><dt>Publicaciones en el catálogo</dt><dd>${publicaciones}</dd></div>
                </dl>
                <p>${datoVisible(emp.descripcion, 'La empresa no registró una descripción de perfil.')}</p>
            </section>
        `;
    }

    function obtenerPares(datos) {
        return Array.isArray(datos)
            ? datos.filter(dato => Array.isArray(dato) && dato.length > 0)
            : [];
    }

    function datoVisible(valor, noInformado = 'No informado') {
        return valor == null || String(valor).trim() === ''
            ? noInformado
            : CM.esc(valor);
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
                        m.destino ? m.destino.texto : '',
                    ...obtenerPares(m.caracteristicas).flat()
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
            if (vacioTitulo && vacioMensaje) {
                if (f.texto) {
                    vacioTitulo.textContent = 'No hay publicaciones afines';
                    vacioMensaje.textContent = `Con la búsqueda y los filtros aplicados, no hay publicaciones afines disponibles para "${buscador.value.trim()}". Prueba con otro término o ajusta los filtros.`;
                } else if (f.soloDisponible) {
                    vacioTitulo.textContent = 'No hay materiales disponibles con estos criterios';
                    vacioMensaje.textContent = 'No encontramos lotes disponibles que coincidan con los filtros seleccionados. Puedes ampliar la ubicación o quitar filtros.';
                } else {
                    vacioTitulo.textContent = 'No encontramos materiales con esos criterios';
                    vacioMensaje.textContent = 'Prueba ampliando el radio de distancia o quitando alguno de los filtros activos.';
                }
            }
            if (vacioBox) vacioBox.hidden = false;
            return;
        }
        if (vacioBox) vacioBox.hidden = true;

        grid.innerHTML = filtrados.map(m => {
            const emp = getEmpresa(m.empresaId);
            const estadoBadge = m.estado === 'cerrado'
                ? '<span class="tag-status success">Entrega confirmada</span>'
                : m.estado === 'negociacion'
                    ? '<span class="tag-status warning">En negociación</span>'
                    : '<span class="tag-status success">Disponible</span>';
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
                            ${m.estado === 'cerrado' ? 'Consultar material entregado' : 'Ver ficha técnica y contactar'}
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
        const distancia = m.distanciaKm == null || String(m.distanciaKm).trim() === ''
            ? null
            : Number(m.distanciaKm);

        if (fichaTitulo) fichaTitulo.textContent = m.nombre;

        const imgHtml = m.imagen
            ? `<img class="ficha-img" src="../${CM.esc(m.imagen)}" alt="${CM.esc(m.imagenAlt || m.nombre)}">`
            : '';

        const caracteristicas = obtenerPares(m.caracteristicas);
        const specsHtml = caracteristicas.map(([k, v]) => `
            <div><dt>${datoVisible(k, 'Dato técnico')}</dt><dd>${datoVisible(v, 'Dato técnico no informado')}</dd></div>
        `).join('');

        const condicionesTransporte = obtenerPares(m.transporte);
        const transpHtml = condicionesTransporte.map(([k, v]) => `
            <li><strong>${datoVisible(k, 'Condición')}:</strong> ${datoVisible(v, 'No registrada')}</li>
        `).join('');
        const entregaHtml = m.estado === 'cerrado' ? `
            <h3>Entrega confirmada</h3>
            <dl class="ficha-dl">
                <div><dt>Fecha de entrega</dt><dd>${CM.esc(m.fechaEntrega || 'No disponible')}</dd></div>
                <div><dt>Empresa receptora</dt><dd>${CM.esc(m.confirmacionEntrega ? m.confirmacionEntrega.empresa : 'No disponible')}</dd></div>
                <div><dt>Destino informado</dt><dd>${CM.esc(m.destino ? m.destino.texto : 'Aún no informado')}</dd></div>
                ${m.destino ? `<div><dt>Destino registrado el</dt><dd>${CM.esc(m.destino.fecha)}</dd></div>` : ''}
            </dl>
        ` : '';

        const contactoHtml = typeof window.renderSeccionContactoFicha === 'function'
            ? window.renderSeccionContactoFicha(m.id, m.nombre, emp.nombre)
            : '';

        fichaCuerpo.innerHTML = `
            ${imgHtml}
            <div class="tags ficha-tags">
                <span class="tag-status ${m.estado === 'negociacion' ? 'warning' : 'success'}">
                    ${m.estado === 'cerrado' ? 'Entrega confirmada' : m.estado === 'negociacion' ? 'En negociación' : 'Disponible'}
                </span>
                ${emp.validada ? '<span class="tag-verified">✓ Empresa verificada</span>' : '<span class="tag-unverified">En validación</span>'}
            </div>

            <dl class="ficha-dl">
                <div><dt>${m.estado === 'cerrado' ? 'Cantidad entregada' : 'Cantidad disponible'}</dt><dd>${CM.esc(CM.formatoCantidad(m))}</dd></div>
                <div><dt>Condición económica</dt><dd>${CM.esc(CM.formatoPrecio(m))}</dd></div>
                <div><dt>Ubicación del lote</dt><dd>${datoVisible(m.ubicacion, 'No registrada')}${Number.isFinite(distancia) ? ` (${distancia.toFixed(1)} km)` : ''}</dd></div>
                <div><dt>Tipo de material</dt><dd>${datoVisible(m.tipo, 'Dato técnico no informado')}</dd></div>
                ${(() => { const c = categorias.find(x => x.id === m.categoria); return c ? `<div><dt>Categoría</dt><dd>${CM.esc(c.nombre)}</dd></div>` : ''; })()}
            </dl>
            ${m.fichaPdf ? `<p class="ficha-nota"><strong>Ficha técnica PDF:</strong> 📄 ${CM.esc(m.fichaPdf.nombre)} (${CM.esc(String(m.fichaPdf.mb).replace('.', ','))} MB)</p>` : ''}

            <p class="ficha-nota"><strong>Observaciones técnicas:</strong> ${datoVisible(m.infoAdicional, 'No se proporcionaron observaciones técnicas.')}</p>

            <h3>Empresa oferente</h3>
            <p class="ficha-empresa">
                <strong>${CM.esc(emp.nombre)}</strong> (RUC ${CM.esc(emp.ruc)}) — ${CM.esc(emp.rubro)} • ${CM.esc(emp.ubicacion)}
            </p>
            ${emp.descripcion ? `<p class="text-sm">${CM.esc(emp.descripcion)}</p>` : ''}
            <div class="ficha-empresa-acciones">
               <button type="button" class="btn-secondary" id="btn-ver-perfil-empresa" aria-expanded="false" aria-controls="perfil-empresa-ficha">
                   Consultar perfil de empresa
               </button>
               ${m.estado === 'cerrado' ? '' : `
                   <button type="button" class="btn-primary" id="btn-seleccionar-oferente">
                       Seleccionar empresa oferente
                   </button>
               `}
            </div>
            ${renderPerfilEmpresa(emp)}
            <p class="cm-coord-resumen" id="aviso-empresa-seleccionada" role="status" hidden></p>

            <h3>Especificaciones técnicas</h3>
            ${specsHtml
                ? `<dl class="ficha-dl">${specsHtml}</dl>`
                : '<p class="cm-empty-msg">Información técnica adicional no disponible para este material.</p>'}

            <h3>Condiciones de retiro y logística</h3>
            ${transpHtml
                ? `<ul class="lista-simple">${transpHtml}</ul>`
                : '<p class="cm-empty-msg"><strong>Aviso:</strong> No hay información disponible; las condiciones logísticas no están registradas para este material. Consulta con la empresa antes de coordinar el retiro.</p>'}

            ${entregaHtml}
            <div id="ficha-contacto-slot">${contactoHtml}</div>
        `;

        const slot = fichaCuerpo.querySelector('#ficha-contacto-slot');
        if (slot && typeof window.bindEventosContactoFicha === 'function') {
            window.bindEventosContactoFicha(slot, m.id, m.nombre, emp.nombre);
        }

        const btnPerfil = fichaCuerpo.querySelector('#btn-ver-perfil-empresa');
        const perfilEmpresa = fichaCuerpo.querySelector('#perfil-empresa-ficha');
        btnPerfil?.addEventListener('click', () => {
            perfilEmpresa.hidden = !perfilEmpresa.hidden;
            btnPerfil.setAttribute('aria-expanded', String(!perfilEmpresa.hidden));
            btnPerfil.textContent = perfilEmpresa.hidden ? 'Consultar perfil de empresa' : 'Ocultar perfil de empresa';
        });

        const btnSeleccionarOferente = fichaCuerpo.querySelector('#btn-seleccionar-oferente');
        const avisoEmpresaSeleccionada = fichaCuerpo.querySelector('#aviso-empresa-seleccionada');
        btnSeleccionarOferente?.addEventListener('click', () => {
            btnSeleccionarOferente.disabled = true;
            btnSeleccionarOferente.textContent = 'Empresa oferente seleccionada';
            avisoEmpresaSeleccionada.textContent = `Seleccionaste a ${emp.nombre} para este material. Puedes continuar desde las opciones de contacto y coordinación.`;
            avisoEmpresaSeleccionada.hidden = false;
            const tabSolicitud = slot && slot.querySelector('[data-tab="solicitud"]');
            if (tabSolicitud) {
                tabSolicitud.click();
                slot.scrollIntoView({ block: 'nearest' });
            }
        });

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
                            <th scope="row">Condiciones de retiro y logística</th>
                            ${items.map(i => {
                                const condiciones = obtenerPares(i.transporte);
                                return `<td>${condiciones.length
                                    ? condiciones.map(([k, v]) => `${datoVisible(k, 'Condición')}: ${datoVisible(v, 'No registrada')}`).join('<br>')
                                    : 'Aviso: no hay información disponible sobre las condiciones logísticas.'}</td>`;
                            }).join('')}
                        </tr>
                        <tr>
                            <th scope="row">Características</th>
                            ${items.map(i => {
                                const caracteristicas = obtenerPares(i.caracteristicas);
                                return `<td>${caracteristicas.length
                                    ? caracteristicas.map(([k, v]) => `${datoVisible(k, 'Dato técnico')}: ${datoVisible(v, 'No informado')}`).join('<br>')
                                    : 'No se registraron datos técnicos'}</td>`;
                            }).join('')}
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