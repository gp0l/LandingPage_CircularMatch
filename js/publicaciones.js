/* ==========================================================
   CircularMatch - Gestión de Publicaciones e Invitaciones
   Cubre: HU-001 a HU-005 (registrar, clasificar, ficha técnica, cantidad y publicar)
          HU-021 (alerta automática a receptores)
          HU-004 (editar cantidad) · HU-008 (ofertas) · HU-009 y HU-010 (negociación y coordinación)
          HU-011 (confirmación de entrega: disponible / negociación / cerrado) · HU-012 (destino)
          HU-006 (empresas interesadas e invitación a ofertar)
          HU-043 (control de permisos según rol activo)
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const tbody = document.getElementById('tbody-publicaciones');
    if (!tbody || !window.CM) return;

    const cuentaSesion = CM.getUsuarioSesion();
    if (!cuentaSesion) {
        location.replace('login.html');
        return;
    }
    const PROPIETARIO_ID = cuentaSesion.id;
    const empresasCuenta = CM.leerEmpresas();
    const empresaCuenta = empresasCuenta.find(e => e.id === cuentaSesion.empresaId) ||
        empresasCuenta.find(e => CM.normalizar(e.nombre) === CM.normalizar(cuentaSesion.empresa));
    const EMPRESA_PROPIA_ID = cuentaSesion.empresaId || (empresaCuenta && empresaCuenta.id) || null;
    const NOMBRE_EMPRESA_PROPIA = cuentaSesion.empresa;
    const toast = document.getElementById('publicaciones-toast');
    const entregasRecepcion = document.getElementById('entregas-recepcion');
    const listaEntregasRecepcion = document.getElementById('lista-entregas-recepcion');
    const avisoRolBox = document.getElementById('aviso-rol-publicaciones');

    const btnNueva = document.getElementById('btn-nueva-publicacion');
    const btnAbrirInv = document.getElementById('btn-abrir-invitacion');

    // Modales
    const modalPub = document.getElementById('modal-publicacion');
    const formPub = document.getElementById('form-publicacion');
    const modalPubTitulo = document.getElementById('modal-pub-titulo');
    const selectCat = document.getElementById('pub-categoria');
    const selectMod = document.getElementById('pub-modalidad');
    const grupoPrecio = document.getElementById('grupo-pub-precio');

    const modalGestion = document.getElementById('modal-gestion-lote');
    const gestionCuerpo = document.getElementById('gestion-lote-cuerpo');

    const modalInv = document.getElementById('modal-invitar');
    const formInv = document.getElementById('form-invitar');

    let toastTimer = null;
    function mostrarToast(msg, esError = false) {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.toggle('error', esError);
        toast.classList.add('visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('visible'), esError ? 5200 : 3600);
    }

    const auditar = (accion, detalle) => { if (CM.auditar) CM.auditar(accion, detalle); };

    function getRol() {
        return window.CMRol ? window.CMRol.get() : 'comprador';
    }

    function puedeGestionarPublicaciones() {
        const r = getRol();
        return r === 'comprador' || (window.CMRol && window.CMRol.tienePermiso('administracion'));
    }

    function asegurarSemillaPropia() {
        const lista = CM.leerMateriales();
        const usuarios = window.CMAuth.leerUsuarios();
        let huboCambios = false;

        lista.forEach(material => {
            if (material.propietarioId || !material.empresaId) return;
            const propietarios = usuarios.filter(cuenta => {
                if (!['comprador', 'receptor'].includes(cuenta.rol)) return false;
                const empresa = empresasCuenta.find(e => e.id === cuenta.empresaId) ||
                    empresasCuenta.find(e => CM.normalizar(e.nombre) === CM.normalizar(cuenta.empresa));
                return empresa && empresa.id === material.empresaId;
            });
            if (propietarios.length === 1) {
                material.propietarioId = propietarios[0].id;
                huboCambios = true;
            }
        });

        const esCuentaDemo = PROPIETARIO_ID === 'u1' && EMPRESA_PROPIA_ID === 'e7';
        const tienePropios = lista.some(m => m.propietarioId === PROPIETARIO_ID);
        if (esCuentaDemo && !tienePropios) {
            lista.unshift(
                {
                    id: 'm-pn-1',
                    propietarioId: PROPIETARIO_ID,
                    nombre: 'Recortes de plancha galvanizada',
                    categoria: 'metales',
                    tipo: 'Acero galvanizado',
                    cantidad: 620,
                    unidad: 'kg',
                    precio: { tipo: 'venta', valor: 1.95, unidad: 'kg' },
                    estado: 'disponible',
                    ubicacion: 'Los Olivos, Lima',
                    distanciaKm: 1.5,
                    empresaId: EMPRESA_PROPIA_ID,
                    icono: '🔩',
                    caracteristicas: [
                        ['Calibre', '1.2 mm'],
                        ['Presentación', 'Atados flejados']
                    ],
                    infoAdicional: 'Sobrante de corte láser limpio y seco.',
                    transporte: [
                        ['Modalidad', 'Recojo en planta por el vendedor'],
                        ['Horario de recojo', 'Lunes a viernes, 8:00 a 17:00']
                    ]
                },
                {
                    id: 'm-pn-2',
                    propietarioId: PROPIETARIO_ID,
                    nombre: 'Film stretch industrial recuperado',
                    categoria: 'plasticos',
                    tipo: 'LDPE transparente',
                    cantidad: 450,
                    unidad: 'kg',
                    precio: { tipo: 'venta', valor: 1.20, unidad: 'kg' },
                    estado: 'negociacion',
                    ubicacion: 'Los Olivos, Lima',
                    distanciaKm: 1.5,
                    empresaId: EMPRESA_PROPIA_ID,
                    icono: '♻',
                    caracteristicas: [
                        ['Resina', 'LDPE'],
                        ['Estado', 'Compactado en pacas']
                    ],
                    infoAdicional: 'Libre de etiquetas de papel.',
                    transporte: [
                        ['Modalidad', 'Recojo en planta'],
                        ['Horario de recojo', 'Lunes a viernes, 8:00 a 17:00']
                    ]
                }
            );
            huboCambios = true;
        }
        if (huboCambios && !CM.guardarMateriales(lista)) {
            mostrarToast('No se pudieron guardar los propietarios de las publicaciones. Inténtalo nuevamente.', true);
        }
        return lista;
    }

    function buscarPublicacionPropia(id) {
        return asegurarSemillaPropia().find(m => m.id === id && m.propietarioId === PROPIETARIO_ID) || null;
    }

    // HU-048: parámetro «Exigir RUC validado para publicar lotes»
    function empresaPuedePublicar() {
        const cfg = CM.leerConfigAdmin();
        if (!cfg.rucObligatorio) return true;
        const emp = empresasCuenta.find(e => e.id === EMPRESA_PROPIA_ID);
        return !emp || emp.validada === true;
    }

    function actualizarPermisosVista() {
        const permitido = puedeGestionarPublicaciones();
        if (btnNueva) btnNueva.disabled = !permitido;
        if (btnAbrirInv) btnAbrirInv.disabled = !permitido;

        if (avisoRolBox) {
            if (!permitido) {
                avisoRolBox.innerHTML = `
                    <div class="cm-coord-resumen cm-aviso-permiso">
                        <strong>Modo solo lectura:</strong> Estás navegando con rol <strong>${CM.esc(getRol().toUpperCase())}</strong>.
                        Cambia al perfil <em>Vendedor</em> para crear, editar o cambiar el estado de publicaciones.
                    </div>
                `;
            } else if (!empresaPuedePublicar()) {
                avisoRolBox.innerHTML = `
                    <div class="cm-coord-resumen cm-aviso-permiso" role="alert">
                        <strong>Publicación bloqueada:</strong> Administración exige RUC validado para publicar lotes y el perfil de tu empresa aún no está verificado.
                        Puedes seguir gestionando tus lotes actuales.
                    </div>
                `;
            } else {
                avisoRolBox.innerHTML = '';
            }
        }
    }

    function renderEntregasRecepcion() {
        if (!entregasRecepcion || !listaEntregasRecepcion) return;
        const esReceptor = getRol() === 'receptor';
        entregasRecepcion.hidden = !esReceptor;
        if (!esReceptor) {
            listaEntregasRecepcion.innerHTML = '';
            return;
        }

        const sesion = CM.getUsuarioSesion();
        const empresas = CM.leerEmpresas();
        const entregas = CM.leerMateriales().flatMap(material => {
            const coordinacion = window.CMComunicacion
                ? window.CMComunicacion.getCoordinacion(material.id)
                : null;
            const confirmacion = material.confirmacionEntrega;
            const asignadaAEstaEmpresa = coordinacion && (
                coordinacion.empresaReceptora
                    ? coordinacion.empresaReceptora === sesion.empresa
                    : !confirmacion || confirmacion.empresa === sesion.empresa
            );
            const confirmadaPorEstaEmpresa = confirmacion && confirmacion.empresa === sesion.empresa;
            if (!asignadaAEstaEmpresa && !confirmadaPorEstaEmpresa) return [];

            const empresa = empresas.find(item => item.id === material.empresaId);
            return [{ material, coordinacion, confirmacion, empresa }];
        });

        if (entregas.length === 0) {
            listaEntregasRecepcion.innerHTML = '<p class="empty-state">No tienes materiales con recojo coordinado para confirmar.</p>';
            return;
        }

        listaEntregasRecepcion.innerHTML = `
            <div class="table-container">
                <table class="data-table">
                    <caption>Seguimiento de materiales recogidos por ${CM.esc(sesion.empresa)}</caption>
                    <thead>
                        <tr>
                            <th scope="col">Material</th>
                            <th scope="col">Empresa proveedora</th>
                            <th scope="col">Fecha de recojo</th>
                            <th scope="col">Destino informado</th>
                            <th scope="col">Estado</th>
                            <th scope="col">Acción</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${entregas.map(({ material, coordinacion, confirmacion, empresa }) => `
                            <tr>
                                <td><strong>${CM.esc(material.nombre)}</strong><br><small>${CM.esc(CM.formatoCantidad(material))}</small></td>
                                <td>${CM.esc(empresa ? empresa.nombre : 'Empresa proveedora')}</td>
                                <td>${CM.esc(coordinacion ? `${coordinacion.fechaEntrega} · ${coordinacion.horario}` : 'No disponible')}</td>
                                <td>${material.destino
                                    ? `<strong>${CM.esc(material.destino.texto)}</strong><br><small>${CM.esc(material.destino.fecha)}</small>`
                                    : confirmacion ? 'Sin informar' : 'Pendiente de entrega'}</td>
                                <td>${confirmacion
                                    ? `<span class="tag-status success">Recibido el ${CM.esc(confirmacion.fecha)}</span>`
                                    : coordinacion && coordinacion.estado === 'Recogido'
                                        ? `<span class="tag-status warning">Recojo realizado${coordinacion.fechaRecojoRealizado ? ` el ${CM.esc(coordinacion.fechaRecojoRealizado)}` : ''} · pendiente de confirmación</span>`
                                        : '<span class="tag-status warning">Recojo pendiente</span>'}</td>
                                <td>${confirmacion
                                    ? `<form data-destino-form="${CM.esc(material.id)}" novalidate>
                                           <label class="sr-only" for="destino-${CM.esc(material.id)}">Destino de ${CM.esc(material.nombre)}</label>
                                           <input id="destino-${CM.esc(material.id)}" name="destino" type="text" required
                                               value="${CM.esc(material.destino ? material.destino.texto : '')}"
                                               placeholder="Ej: Reutilización en fabricación">
                                           <span class="field-error" role="alert"></span>
                                           <button type="submit" class="btn-secondary">Guardar destino</button>
                                       </form>`
                                    : `<button type="button" class="btn-primary" data-confirmar-recepcion="${CM.esc(material.id)}">Confirmar recepción</button>
                                       ${coordinacion && coordinacion.estado === 'Recogido'
                                           ? ''
                                           : `<p class="text-sm">No se puede confirmar hasta que el recojo se haya realizado.</p>
                                              <button type="button" class="btn-secondary" data-marcar-recojo="${CM.esc(material.id)}">Registrar recojo realizado</button>`}`}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        listaEntregasRecepcion.querySelectorAll('[data-confirmar-recepcion]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const material = CM.leerMateriales().find(item => item.id === btn.dataset.confirmarRecepcion);
                if (!material) {
                    mostrarToast('No se encontró el material para confirmar su recepción.', true);
                    return;
                }
                const coordinacion = window.CMComunicacion.getCoordinacion(material.id);
                if (!coordinacion || coordinacion.estado !== 'Recogido') {
                    mostrarToast('No se puede confirmar la entrega porque el recojo aún no se ha realizado. Registra el recojo como realizado primero.', true);
                    return;
                }
                const confirmado = window.CMUI
                    ? await window.CMUI.confirmar({
                        titulo: 'Confirmar recepción del material',
                        mensaje: `Confirma que ya recogiste y recibiste «${material.nombre}». El lote quedará cerrado.`,
                        confirmar: 'Sí, recibí el material'
                    })
                    : window.confirm(`¿Confirmas que ya recogiste y recibiste «${material.nombre}»?`);
                if (!confirmado) return;

                try {
                    CM.confirmarEntrega(material.id, sesion.empresa);
                } catch (error) {
                    mostrarToast(`No se pudo confirmar la entrega: ${error.message}`, true);
                    return;
                }
                mostrarToast('✓ Recepción confirmada y guardada en el historial del material.');
                renderTabla();
            });
        });

        listaEntregasRecepcion.querySelectorAll('[data-destino-form]').forEach(form => {
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                const material = CM.leerMateriales().find(item => item.id === form.dataset.destinoForm);
                const input = form.querySelector('input[name="destino"]');
                const error = form.querySelector('.field-error');
                const destino = input.value.trim();
                if (!material || !material.confirmacionEntrega ||
                    material.confirmacionEntrega.empresa !== sesion.empresa) {
                    error.textContent = 'Solo la empresa que confirmó la recepción puede informar el destino.';
                    return;
                }
                if (!destino) {
                    error.textContent = 'Indica el destino del material entregado.';
                    input.setAttribute('aria-invalid', 'true');
                    return;
                }

                input.removeAttribute('aria-invalid');
                error.textContent = '';
                material.destino = {
                    texto: destino,
                    fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
                };
                CM.registrarCambio(material, `Destino informado: ${destino}`);
                const lista = CM.leerMateriales().map(item => item.id === material.id ? material : item);
                if (!CM.guardarMateriales(lista)) {
                    error.textContent = 'No se pudo guardar el destino. Inténtalo nuevamente.';
                    return;
                }
                CM.auditar('Destino del material registrado', `${material.nombre}: ${destino}`);
                mostrarToast('✓ Destino del material guardado.');
                renderTabla();
            });
        });

        listaEntregasRecepcion.querySelectorAll('[data-marcar-recojo]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const material = CM.leerMateriales().find(item => item.id === btn.dataset.marcarRecojo);
                if (!material) {
                    mostrarToast('No se encontró el material para registrar el recojo.', true);
                    return;
                }
                const confirmado = window.CMUI
                    ? await window.CMUI.confirmar({
                        titulo: 'Registrar recojo realizado',
                        mensaje: `Confirma que «${material.nombre}» ya fue recogido. Esto habilitará la confirmación de recepción.`,
                        confirmar: 'Sí, el recojo se realizó'
                    })
                    : window.confirm(`¿Confirmas que «${material.nombre}» ya fue recogido?`);
                if (!confirmado) return;

                const actualizacion = window.CMComunicacion.actualizarEstadoCoordinacion(material.id, 'Recogido');
                if (!actualizacion) {
                    mostrarToast('No se pudo registrar el recojo. Inténtalo nuevamente.', true);
                    return;
                }
                CM.registrarCambio(material, `Recojo realizado el ${actualizacion.fechaRecojoRealizado}`);
                if (!CM.guardarMateriales(CM.leerMateriales().map(item => item.id === material.id ? material : item))) {
                    window.CMComunicacion.actualizarEstadoCoordinacion(material.id, 'Coordinado');
                    mostrarToast('No se pudo guardar el registro del recojo. Inténtalo nuevamente.', true);
                    return;
                }
                CM.auditar('Recojo realizado', material.nombre);
                mostrarToast('✓ Recojo registrado. Ya puedes confirmar la recepción del material.');
                renderTabla();
            });
        });
    }

    function renderTabla() {
        actualizarPermisosVista();
        renderEntregasRecepcion();
        const todos = asegurarSemillaPropia();
        const propios = todos.filter(m => m.propietarioId === PROPIETARIO_ID);
        const cats = CM.leerCategorias();
        const permitido = puedeGestionarPublicaciones();

        if (propios.length === 0) {
            tbody.innerHTML = '';
            return;
        }

        tbody.innerHTML = propios.map(m => {
            const catObj = cats.find(c => c.id === m.categoria);
            const mensajes = window.CMComunicacion ? window.CMComunicacion.getMensajesPorMaterial(m.id) : [];
            const coord = window.CMComunicacion ? window.CMComunicacion.getCoordinacion(m.id) : null;

            return `
                <tr>
                    <td>
                        <strong>${CM.esc(m.nombre)}</strong><br>
                        <small class="text-sm">${CM.esc(m.tipo)} • ${CM.esc(m.ubicacion)}</small>
                                                ${m.suspendida ? `<br><span class="tag-status warning">Suspendida por Administración</span><br><small class="text-sm">Motivo: ${CM.esc(m.motivoSuspension || '—')}</small>` : ''}
                    </td>
                    <td>${CM.esc(catObj ? catObj.nombre : m.categoria)}</td>
                    <td><strong>${CM.esc(CM.formatoCantidad(m))}</strong></td>
                    <td>${CM.esc(CM.formatoPrecio(m))}</td>
                    <td>
                        <label for="est-${CM.esc(m.id)}" class="sr-only">Estado de ${CM.esc(m.nombre)}</label>
                        <select id="est-${CM.esc(m.id)}" data-cambiar-estado="${CM.esc(m.id)}" ${!permitido || m.estado === 'cerrado' || (coord && coord.estado === 'Recogido') ? 'disabled' : ''}>
                            <option value="disponible" ${m.estado === 'disponible' ? 'selected' : ''}>Disponible</option>
                            <option value="negociacion" ${m.estado === 'negociacion' ? 'selected' : ''}>En negociación</option>
                            <option value="cerrado" ${m.estado === 'cerrado' ? 'selected' : ''} disabled>Cerrado / Entrega confirmada por receptor</option>
                        </select>
                    </td>
                    <td>
                        <span class="tag-verified">${mensajes.length} ${mensajes.length === 1 ? 'mensaje' : 'mensajes'}</span>
                        ${coord ? '<br><span class="tag-status success" style="margin-top:4px;">✓ Entrega coordinada</span>' : ''}
                    </td>
                    <td>
                        <div class="cell-actions">
                             <button type="button" class="btn-text" data-gestionar="${CM.esc(m.id)}">
                                Responder / Coordinar
                            </button>
                            <button type="button" class="btn-text" data-coincidencias="${CM.esc(m.id)}">
                                Empresas interesadas
                            </button>
                            <button type="button" class="btn-text" data-editar="${CM.esc(m.id)}" ${!permitido ? 'disabled' : ''}>
                                Editar
                            </button>
                            <button type="button" class="btn-text text-danger" data-eliminar="${CM.esc(m.id)}" ${!permitido ? 'disabled' : ''}>
                                Eliminar
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // Cambiar estado (HU-011)
        tbody.querySelectorAll('[data-cambiar-estado]').forEach(sel => {
            sel.addEventListener('change', () => {
                const lista = CM.leerMateriales();
                const idx = lista.findIndex(x =>
                    x.id === sel.dataset.cambiarEstado && x.propietarioId === PROPIETARIO_ID
                );
                if (!puedeGestionarPublicaciones() || idx === -1) {
                    mostrarToast('No tienes permiso para modificar esta publicación.', true);
                    renderTabla();
                    return;
                }
                if (idx !== -1) {
                    // La entrega se confirma desde la ficha del material por la empresa receptora.
                    if (sel.value === 'cerrado') {
                        mostrarToast('La recepción debe confirmarla la empresa receptora desde la ficha del material.', true);
                        renderTabla();
                        return;
                    }
                    const coordinacion = window.CMComunicacion
                        ? window.CMComunicacion.getCoordinacion(lista[idx].id)
                        : null;
                    if (coordinacion && coordinacion.estado === 'Recogido') {
                        mostrarToast('No se puede cambiar el estado del lote después de registrar el recojo.', true);
                        renderTabla();
                        return;
                    }
                    lista[idx].estado = sel.value;
                    if (window.CMComunicacion) {
                        window.CMComunicacion.actualizarEstadoCoordinacion(lista[idx].id, 'Coordinado');
                    }
                    CM.registrarCambio(lista[idx], `Estado cambiado a "${sel.options[sel.selectedIndex].text}"`);
                    auditar('Estado de lote actualizado', `${lista[idx].nombre} → ${sel.options[sel.selectedIndex].text}`);
                    CM.guardarMateriales(lista);
                    mostrarToast(`✓ Estado actualizado a "${sel.options[sel.selectedIndex].text}".`);
                    renderTabla();
                }
            });
        });

        // Responder mensajes / Coordinar entrega (HU-009, HU-010)
        tbody.querySelectorAll('[data-gestionar]').forEach(btn => {
            btn.addEventListener('click', () => abrirModalGestion(btn.dataset.gestionar));
        });

         tbody.querySelectorAll('[data-coincidencias]').forEach(btn => {
            btn.addEventListener('click', () => abrirCoincidencias(btn.dataset.coincidencias));
        });

        // Editar publicación (HU-004)
        tbody.querySelectorAll('[data-editar]').forEach(btn => {
            btn.addEventListener('click', () => abrirFormularioPublicacion(btn.dataset.editar));
        });

        // Eliminar publicación
        tbody.querySelectorAll('[data-eliminar]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.eliminar;
                const mat = buscarPublicacionPropia(id);
                if (!puedeGestionarPublicaciones() || !mat) {
                    mostrarToast('No tienes permiso para eliminar esta publicación.', true);
                    renderTabla();
                    return;
                }
                const confirmado = window.CMUI
                    ? await window.CMUI.confirmar({
                        titulo: 'Eliminar publicación',
                        mensaje: `Se retirará «${mat.nombre}» del catálogo. Esta acción no se puede deshacer.`,
                        confirmar: 'Sí, eliminar'
                    })
                    : true;
                if (!confirmado) return;
                const lista = CM.leerMateriales();
                const idx = lista.findIndex(x => x.id === id && x.propietarioId === PROPIETARIO_ID);
                if (idx === -1) {
                    mostrarToast('La publicación ya no está disponible para esta cuenta.', true);
                    renderTabla();
                    return;
                }
                lista.splice(idx, 1);
                if (!CM.guardarMateriales(lista)) {
                    mostrarToast('No se pudo eliminar la publicación. Inténtalo nuevamente.', true);
                    return;
                }
                auditar('Publicación eliminada', mat.nombre);
                mostrarToast('✓ Publicación eliminada del catálogo.');
                renderTabla();
            });
        });
    }

    function abrirFormularioPublicacion(materialId = null) {
        if (!modalPub || !formPub || !puedeGestionarPublicaciones()) return;
        formPub.reset();
        document.querySelectorAll('#form-publicacion .field-error').forEach(el => { el.textContent = ''; });

        const cats = CM.leerCategoriasActivas();
        // HU-002 Esc. 2: sin categoría preseleccionada, el usuario debe clasificar el material
        selectCat.innerHTML = '<option value="">Selecciona una categoría</option>' +
            cats.map(c => `<option value="${CM.esc(c.id)}">${CM.esc(c.nombre)}</option>`).join('');
        const errGeneral = document.getElementById('err-pub-general');
        if (errGeneral) errGeneral.textContent = '';
        const cfgPdf = CM.leerConfigAdmin();
        const hintPdf = document.getElementById('pub-pdf-hint');
        if (hintPdf) hintPdf.textContent = `Solo PDF, máximo ${cfgPdf.pesoMaxPdf} MB (parámetro definido por Administración).`;
        const btnGuardar = document.getElementById('btn-guardar-pub');

        if (materialId) {
            const m = buscarPublicacionPropia(materialId);
            if (!m) return;
            modalPubTitulo.textContent = 'Editar publicación';
            if (btnGuardar) btnGuardar.textContent = 'Guardar cambios';
            document.getElementById('pub-id').value = m.id;
            document.getElementById('pub-nombre').value = m.nombre;
            selectCat.value = m.categoria;
            document.getElementById('pub-tipo').value = m.tipo;
            document.getElementById('pub-cantidad').value = m.cantidad;
            document.getElementById('pub-unidad').value = m.unidad;
            document.getElementById('pub-ubicacion').value = m.ubicacion;
            document.getElementById('pub-info').value = m.infoAdicional || '';
              document.getElementById('pub-caract').value = (m.caracteristicas || [])
                .map(([k, v]) => `${k}: ${v}`)
                .join('\n');
            const horarioActual = (m.transporte || []).find(par => par[0] === 'Horario de recojo');
            if (horarioActual) document.getElementById('pub-horario').value = horarioActual[1];

            if (!m.precio) {
                selectMod.value = 'consultar';
            } else if (m.precio.tipo === 'donacion') {
                selectMod.value = 'donacion';
            } else {
                selectMod.value = 'venta';
                document.getElementById('pub-precio').value = m.precio.valor;
            }
        } else {
            modalPubTitulo.textContent = 'Publicar nuevo subproducto';
            if (btnGuardar) btnGuardar.textContent = 'Registrar y publicar';
            document.getElementById('pub-id').value = '';
        }

        actualizarVisibilidadPrecio();
        modalPub.showModal();
    }

    function actualizarVisibilidadPrecio() {
        if (!selectMod || !grupoPrecio) return;
        grupoPrecio.hidden = selectMod.value !== 'venta';
    }

    selectMod?.addEventListener('change', actualizarVisibilidadPrecio);
function actualizarHorario(transporte, horario) {
        const base = Array.isArray(transporte) && transporte.length
            ? transporte.map(par => [...par])
            : [['Modalidad', 'Recojo en planta']];
        const i = base.findIndex(par => par[0] === 'Horario de recojo');
        if (i === -1) base.push(['Horario de recojo', horario]);
        else base[i][1] = horario;
        return base;
    }
    formPub?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!puedeGestionarPublicaciones()) {
            mostrarToast('No tienes permiso para gestionar publicaciones.', true);
            return;
        }
        const idEdit = document.getElementById('pub-id').value.trim();
        const nombre = document.getElementById('pub-nombre').value.trim();
        const categoria = selectCat.value;
        const tipo = document.getElementById('pub-tipo').value.trim();
        const cantidad = parseFloat(document.getElementById('pub-cantidad').value);
        const unidad = document.getElementById('pub-unidad').value;
        const modalidad = selectMod.value;
        const precioVal = parseFloat(document.getElementById('pub-precio').value);
        const ubicacion = document.getElementById('pub-ubicacion').value.trim();
        const horario = document.getElementById('pub-horario').value.trim();
        const info = document.getElementById('pub-info').value.trim();
                const caractLista = document.getElementById('pub-caract').value
            .split('\n')
            .map(l => l.trim())
            .filter(Boolean)
            .map(l => {
                const i = l.indexOf(':');
                return i === -1 ? ['Detalle', l] : [l.slice(0, i).trim(), l.slice(i + 1).trim()];
            });

        let ok = true;
        const setErr = (id, msg) => {
            const el = document.getElementById(id);
            if (el) el.textContent = msg;
            if (msg) ok = false;
        };

        const archivoPdf = document.getElementById('pub-pdf')?.files?.[0] || null;
        const cfg = CM.leerConfigAdmin();

        setErr('err-pub-nombre', nombre ? '' : 'Ingresa el nombre del material.');
        setErr('err-pub-categoria', categoria ? '' : 'Selecciona una categoría para clasificar el material.');
        setErr('err-pub-tipo', tipo ? '' : 'Especifica el tipo o aleación.');
        setErr('err-pub-cantidad', (!isNaN(cantidad) && cantidad > 0) ? '' : 'Ingresa una cantidad mayor a 0.');
        setErr('err-pub-ubicacion', ubicacion ? '' : 'Indica el distrito o ubicación.');
        setErr('err-pub-precio', (modalidad === 'venta' && (isNaN(precioVal) || precioVal <= 0)) ? 'Ingresa un precio válido.' : '');

        // HU-048: tamaño máximo de la ficha técnica PDF definido en Administración
        let errPdf = '';
        if (archivoPdf) {
            const esPdf = archivoPdf.type === 'application/pdf' || /\.pdf$/i.test(archivoPdf.name);
            if (!esPdf) errPdf = 'El archivo debe ser un PDF.';
            else if (archivoPdf.size > cfg.pesoMaxPdf * 1024 * 1024) {
                errPdf = `El PDF pesa ${(archivoPdf.size / 1048576).toFixed(1)} MB y el máximo permitido es ${cfg.pesoMaxPdf} MB.`;
            }
        }
        setErr('err-pub-pdf', errPdf);

        // HU-048: exigir RUC validado para publicar nuevos lotes
        if (!idEdit && !empresaPuedePublicar()) {
            setErr('err-pub-general', 'Administración exige RUC validado para publicar lotes y tu empresa aún no está verificada.');
        } else {
            setErr('err-pub-general', '');
        }

        if (!ok) return;

        let precioObj = null;
        if (modalidad === 'donacion') precioObj = { tipo: 'donacion' };
        if (modalidad === 'venta') precioObj = { tipo: 'venta', valor: precioVal, unidad };

        const lista = CM.leerMateriales();
        if (idEdit) {
            const idx = lista.findIndex(x => x.id === idEdit && x.propietarioId === PROPIETARIO_ID);
            if (idx === -1) {
                setErr('err-pub-general', 'No tienes permiso para editar esta publicación o ya no está disponible.');
                return;
            }
            if (idx !== -1) {
                lista[idx] = {
                    ...lista[idx],
                    nombre, categoria, tipo, cantidad, unidad,
                    precio: precioObj,
                    ubicacion,
                    infoAdicional: info,
                    caracteristicas: caractLista.length ? caractLista : (lista[idx].caracteristicas || [['Tipo', tipo]]),
                    transporte: actualizarHorario(lista[idx].transporte, horario),
                    fichaPdf: archivoPdf ? { nombre: archivoPdf.name, mb: Number((archivoPdf.size / 1048576).toFixed(2)) } : lista[idx].fichaPdf
                };
                 CM.registrarCambio(lista[idx], `Publicación editada (cantidad: ${cantidad} ${unidad})`);
                auditar('Publicación editada', `${nombre} • ${cantidad} ${unidad}`);
            }
            if (!CM.guardarMateriales(lista)) {
                setErr('err-pub-general', 'No se pudieron guardar los cambios. Inténtalo nuevamente.');
                return;
            }
            mostrarToast('✓ Publicación actualizada correctamente.');
        } else {
            const nuevoId = 'm-' + Date.now();
            lista.unshift({
                id: nuevoId,
                propietarioId: PROPIETARIO_ID,
                nombre, categoria, tipo, cantidad, unidad,
                precio: precioObj,
                estado: 'disponible',
                ubicacion,
                distanciaKm: 2.0,
                empresaId: EMPRESA_PROPIA_ID,
                icono: '♻',
                caracteristicas: caractLista.length ? caractLista : [['Tipo', tipo]],
                infoAdicional: info,
                transporte: [['Modalidad', 'Recojo en planta'], ['Horario de recojo', horario]],
                fichaPdf: archivoPdf ? { nombre: archivoPdf.name, mb: Number((archivoPdf.size / 1048576).toFixed(2)) } : null
            });

            CM.registrarCambio(lista[0], 'Material registrado y publicado en el catálogo');
            if (!CM.guardarMateriales(lista)) {
                setErr('err-pub-general', 'No se pudo guardar la publicación. Inténtalo nuevamente.');
                return;
            }
            auditar('Material registrado y publicado', `${nombre} • ${cantidad} ${unidad}`);

            // HU-005 / HU-021: alerta automática en tiempo real para receptores
            if (window.CMComunicacion) {
                window.CMComunicacion.agregarAlerta({
                    materialId: nuevoId,
                    destinatarioRol: 'todos',
                    urlDestino: `catalogo.html?ver=${encodeURIComponent(nuevoId)}`,
                    textoEnlace: 'Ver nuevo lote →',
                    titulo: `Nuevo lote publicado: ${nombre}`,
                    detalle: `${cantidad} ${unidad} en ${ubicacion} • ${NOMBRE_EMPRESA_PROPIA}`
                });
            }
            mostrarToast('✓ Material publicado y visible en el Catálogo.');
        }

        modalPub.close();
        renderTabla();
    });

       /* ---------- Ofertas recibidas (HU-008) ---------- */
    function renderOfertas(materialId) {
        const ofertas = window.CMComunicacion ? window.CMComunicacion.getOfertas(materialId) : [];
        if (ofertas.length === 0) {
            return '<h3>Ofertas recibidas (0)</h3><p class="cm-empty-msg">Aún no has recibido ofertas para este lote.</p>';
        }
        return `
            <h3>Ofertas recibidas (${ofertas.length})</h3>
            <div class="table-container" style="margin-bottom:12px;">
                <table class="data-table">
                    <caption>Condiciones ofrecidas por empresas interesadas</caption>
                    <thead>
                        <tr>
                            <th scope="col">Empresa</th>
                            <th scope="col">Cantidad solicitada</th>
                            <th scope="col">Precio ofrecido</th>
                            <th scope="col">Condiciones de entrega</th>
                            <th scope="col">Fecha</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${ofertas.map(o => `
                            <tr>
                                <td><strong>${CM.esc(o.empresa)}</strong></td>
                                <td>${CM.esc(String(o.cantidad))} ${CM.esc(o.unidad)}</td>
                                <td>${o.precio === null ? 'A negociar' : 'S/ ' + Number(o.precio).toFixed(2) + ' / ' + CM.esc(o.unidad)}</td>
                                <td>${CM.esc(o.entrega)}</td>
                                <td>${CM.esc(o.fecha)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

        /* ---------- Destino del material (HU-012) ---------- */
    function renderDestino(m) {
        const entregado = m.estado === 'cerrado';
        const d = m.destino || null;
        const permitido = puedeGestionarPublicaciones();
        return `
             <h3>Destino del material</h3>
            ${m.fechaEntrega ? `<p class="text-sm"><strong>Entrega confirmada el:</strong> ${CM.esc(m.fechaEntrega)}</p>` : ''}
            ${d ? `
                <div class="cm-coord-resumen" style="margin-bottom:10px;">
                    <strong>Destino registrado:</strong> ${CM.esc(d.texto)}<br>
                    <small>Informado el ${CM.esc(d.fecha)}</small>
                </div>` : ''}
            ${entregado ? `
                <form id="form-destino" class="cm-chat-form" novalidate>
                    <label for="txt-destino" class="sr-only">Destino del material entregado</label>
                    <input type="text" id="txt-destino" value="${CM.esc(d ? d.texto : '')}"
                           placeholder="Ej: Fundición para producción de lingotes" ${!permitido ? 'disabled' : ''}>
                    <button type="submit" class="btn-primary" ${!permitido ? 'disabled' : ''}>Guardar destino</button>
                </form>
                <span class="field-error" id="err-destino" role="alert"></span>
            ` : '<p class="text-sm">El destino se podrá registrar cuando el lote esté en estado "Cerrado / Entrega confirmada".</p>'}
        `;
    }

    /* ---------- Gestión de mensajes y entrega por lote ---------- */
    function abrirModalGestion(materialId) {
        const m = buscarPublicacionPropia(materialId);
        if (!m || !modalGestion || !gestionCuerpo) return;

        const mensajes = window.CMComunicacion ? window.CMComunicacion.getMensajesPorMaterial(materialId) : [];
        const coord = window.CMComunicacion ? window.CMComunicacion.getCoordinacion(materialId) : null;
        const permitido = puedeGestionarPublicaciones();

        gestionCuerpo.innerHTML = `
            <p><strong>Lote:</strong> ${CM.esc(m.nombre)} (${CM.esc(CM.formatoCantidad(m))})</p>
                        ${renderOfertas(materialId)}
                          ${renderDestino(m)}

            <h3>Historial de consultas y ofertas (${mensajes.length})</h3>
            <div class="cm-chat-box" style="margin-bottom:12px;">
                ${mensajes.length === 0
                    ? '<p class="cm-empty-msg">Aún no has recibido mensajes de empresas receptoras para este lote.</p>'
                    : mensajes.map(msg => `
                        <div class="cm-msg ${msg.remitente.includes(NOMBRE_EMPRESA_PROPIA) ? 'propio' : 'externo'}">
                            <div class="cm-msg-meta"><strong>${CM.esc(msg.remitente)}</strong> • <small>${CM.esc(msg.fecha)}</small></div>
                            <p style="margin:4px 0 0;">${CM.esc(msg.texto)}</p>
                        </div>
                    `).join('')
                }
            </div>

            <form id="form-responder-lote" class="cm-chat-form" novalidate>
                <label for="txt-respuesta-lote" class="sr-only">Responder al receptor</label>
                <input type="text" id="txt-respuesta-lote" ${!permitido ? 'disabled' : ''} placeholder="Escribe una respuesta o contraoferta como ${CM.esc(NOMBRE_EMPRESA_PROPIA)}...">
                <button type="submit" class="btn-primary" ${!permitido ? 'disabled' : ''}>Responder</button>
            </form>
            <span class="field-error" id="err-resp-lote" role="alert"></span>

            ${coord ? `
                <div class="cm-coord-resumen" style="margin-top:16px;">
                    <strong>✓ Entrega programada</strong>
                    <p style="margin:4px 0;">Fecha: ${CM.esc(coord.fechaEntrega)} • Horario: ${CM.esc(coord.horario)}</p>
                    <p style="margin:0;">Condiciones: ${CM.esc(coord.condiciones)}</p>
                  <p style="margin:4px 0 0;">Estado del recojo: <strong>${CM.esc(coord.estado)}</strong> (registrado el ${CM.esc(coord.registradoEn)})</p>
                </div>
            ` : '<p class="text-sm" style="margin-top:14px;">Aún no hay fecha de entrega programada para este lote.</p>'}
               <h3 style="margin-top:16px;">Coordinar recojo</h3>
            <form id="form-coordinar-recojo" novalidate>
                <div class="cm-form-row">
                    <div>
                        <label for="rec-fecha">Fecha del recojo *</label>
                        <input type="date" id="rec-fecha" value="${coord ? CM.esc(coord.fechaEntrega) : ''}"
                               min="${new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)}"
                               ${!permitido ? 'disabled' : ''}>
                    </div>
                    <div>
                        <label for="rec-horario">Horario acordado *</label>
                        <input type="text" id="rec-horario" placeholder="Ej: 09:00 - 11:00" value="${coord ? CM.esc(coord.horario) : ''}" ${!permitido ? 'disabled' : ''}>
                    </div>
                </div>
                <label for="rec-cond">Condiciones del recojo *</label>
                <input type="text" id="rec-cond" placeholder="Ej: Ingreso por Puerta 2, camión baranda 3 t" value="${coord ? CM.esc(coord.condiciones) : ''}" ${!permitido ? 'disabled' : ''}>
                <span class="field-error" id="err-rec" role="alert"></span>
                <button type="submit" class="btn-primary" style="margin-top:10px;" ${!permitido ? 'disabled' : ''}>Guardar coordinación</button>
            </form>
        `;

        gestionCuerpo.querySelector('#form-responder-lote')?.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!puedeGestionarPublicaciones() || !buscarPublicacionPropia(materialId)) return;
            const inp = gestionCuerpo.querySelector('#txt-respuesta-lote');
            const err = gestionCuerpo.querySelector('#err-resp-lote');
            if (!inp.value.trim()) {
                err.textContent = 'Escribe un mensaje antes de responder.';
                return;
            }
            window.CMComunicacion.enviarMensaje(materialId, inp.value.trim(), 'respuesta', `${NOMBRE_EMPRESA_PROPIA} (Tú)`);
            auditar('Respuesta a receptor', m.nombre);
            abrirModalGestion(materialId);
            renderTabla();
        });
    gestionCuerpo.querySelector('#form-destino')?.addEventListener('submit', (e) => {
            e.preventDefault();
        if (!puedeGestionarPublicaciones() || !buscarPublicacionPropia(materialId)) return;
            const txt = gestionCuerpo.querySelector('#txt-destino').value.trim();
            const err = gestionCuerpo.querySelector('#err-destino');
            if (!txt) {
                err.textContent = 'Indica el destino del material.';
                return;
            }
            const lista = CM.leerMateriales();
            const idx = lista.findIndex(x => x.id === materialId && x.propietarioId === PROPIETARIO_ID);
            if (idx === -1) return;
            lista[idx].destino = {
                texto: txt,
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
            };
            CM.registrarCambio(lista[idx], `Destino informado: ${txt}`);
            if (!CM.guardarMateriales(lista)) {
                err.textContent = 'No se pudo guardar el destino. Inténtalo nuevamente.';
                return;
            }
            auditar('Destino del material registrado', `${lista[idx].nombre}: ${txt}`);
            mostrarToast('✓ Destino registrado.');
            abrirModalGestion(materialId);
        });
           gestionCuerpo.querySelector('#form-coordinar-recojo')?.addEventListener('submit', (e) => {
            e.preventDefault();
               if (!puedeGestionarPublicaciones() || !buscarPublicacionPropia(materialId)) return;
            const f = gestionCuerpo.querySelector('#rec-fecha');
            const h = gestionCuerpo.querySelector('#rec-horario');
            const c = gestionCuerpo.querySelector('#rec-cond');
            const err = gestionCuerpo.querySelector('#err-rec');
            if (!f.value || !h.value.trim() || !c.value.trim()) {
                err.textContent = 'Completa la fecha, el horario y las condiciones del recojo.';
                return;
            }
            window.CMComunicacion.guardarCoordinacion(materialId, {
                fechaEntrega: f.value,
                horario: h.value.trim(),
                condiciones: c.value.trim()
            });
            const lista = CM.leerMateriales();
            const idx = lista.findIndex(x => x.id === materialId && x.propietarioId === PROPIETARIO_ID);
            if (idx !== -1) {
                CM.registrarCambio(lista[idx], `Recojo coordinado para el ${f.value} (${h.value.trim()})`);
                CM.guardarMateriales(lista);
                auditar('Recojo coordinado', `${lista[idx].nombre} para el ${f.value}`);
            }
            mostrarToast('✓ Recojo coordinado y asociado al lote.');
            abrirModalGestion(materialId);
            renderTabla();
        });
        if (!modalGestion.open) modalGestion.showModal();
    }

      /* ---------- Empresas interesadas por tipo y cercanía (HU-006) ---------- */
    function abrirCoincidencias(materialId) {
        const m = buscarPublicacionPropia(materialId);
        const modal = document.getElementById('modal-coincidencias');
        const cuerpo = document.getElementById('coincidencias-cuerpo');
        if (!m || !modal || !cuerpo) return;

        const cat = CM.leerCategorias().find(c => c.id === m.categoria);
        const catNombre = cat ? cat.nombre : m.categoria;

        const lista = CM.leerEmpresas()
            .filter(e => e.id !== EMPRESA_PROPIA_ID &&
                         Array.isArray(e.categorias) && e.categorias.includes(m.categoria))
            .sort((a, b) => a.distanciaKm - b.distanciaKm);

        cuerpo.innerHTML = `
            <p><strong>Material:</strong> ${CM.esc(m.nombre)} • Categoría: ${CM.esc(catNombre)}</p>
            <p class="text-sm">Ordenadas de la más cercana a la más lejana respecto a ${CM.esc(m.ubicacion)}.</p>
            ${lista.length === 0
                ? '<p class="cm-empty-msg">Aún no hay empresas interesadas en esta categoría.</p>'
                : `<ul class="lista-simple">${lista.map(e => `
                    <li style="margin-bottom:1rem;">
                        <strong>${CM.esc(e.nombre)}</strong>
                        ${e.validada
                            ? '<span class="tag-verified">✓ Verificada</span>'
                            : '<span class="tag-unverified">En validación</span>'}
                        <br>${CM.esc(e.rubro)} • 📍 ${CM.esc(e.ubicacion)} (≈ ${Number(e.distanciaKm).toFixed(1)} km)
                        <br><small class="text-sm">RUC ${CM.esc(e.ruc)} — ${CM.esc(e.descripcion || '')}</small>
                        <br><button type="button" class="btn-text" data-perfil-emp="${CM.esc(e.id)}">Ver perfil</button>
                    </li>`).join('')}</ul>`}
        `;
         cuerpo.querySelectorAll('[data-perfil-emp]').forEach(btn => {
            btn.addEventListener('click', () => mostrarPerfilEmpresa(btn.dataset.perfilEmp, materialId));
        });
        modal.showModal();
    }

       function mostrarPerfilEmpresa(empresaId, materialId) {
        const e = CM.leerEmpresas().find(x => x.id === empresaId);
        const cuerpo = document.getElementById('coincidencias-cuerpo');
        if (!cuerpo) return;
        if (!e) {
            // HU-007 esc. 3: la empresa no existe → aviso explícito
            cuerpo.innerHTML = `
                <button type="button" class="btn-text" id="btn-volver-coincidencias">← Volver a coincidencias</button>
                <p class="cm-empty-msg" role="alert">Perfil no disponible. La empresa seleccionada ya no existe o no se pudo cargar.</p>
            `;
            cuerpo.querySelector('#btn-volver-coincidencias').addEventListener('click', () => abrirCoincidencias(materialId));
            return;
        }

        const cats = CM.leerCategorias();
        const interes = (e.categorias || [])
            .map(id => { const c = cats.find(x => x.id === id); return c ? c.nombre : id; })
            .join(', ') || 'No registradas';

        cuerpo.innerHTML = `
            <button type="button" class="btn-text" id="btn-volver-coincidencias">← Volver a coincidencias</button>
            <h3 style="margin-top:8px;">${CM.esc(e.nombre)}</h3>
            <p>${e.validada
                ? '<span class="tag-verified">✓ Empresa validada por CircularMatch</span>'
                : '<span class="tag-unverified">Perfil en proceso de validación</span>'}</p>
            <dl class="ficha-dl">
                <div><dt>RUC</dt><dd>${CM.esc(e.ruc)}</dd></div>
                <div><dt>Rubro</dt><dd>${CM.esc(e.rubro)}</dd></div>
                <div><dt>Ubicación</dt><dd>${CM.esc(e.ubicacion)}</dd></div>
                <div><dt>Distancia aprox.</dt><dd>${e.distanciaKm != null ? Number(e.distanciaKm).toFixed(1) + ' km' : 'No disponible'}</dd></div>
                <div><dt>Materiales de interés</dt><dd>${CM.esc(interes)}</dd></div>
            </dl>
            ${e.descripcion ? `<p class="text-sm">${CM.esc(e.descripcion)}</p>` : ''}
               <h4 style="margin-top:14px;">Iniciar conversación</h4>
            <form id="form-iniciar-chat" class="cm-chat-form" novalidate>
                <label for="txt-iniciar-chat" class="sr-only">Mensaje para ${CM.esc(e.nombre)}</label>
                <input type="text" id="txt-iniciar-chat" placeholder="Escribe tu mensaje a ${CM.esc(e.nombre)}..." ${!puedeGestionarPublicaciones() ? 'disabled' : ''}>
                <button type="submit" class="btn-primary" ${!puedeGestionarPublicaciones() ? 'disabled' : ''}>Enviar</button>
            </form>
            <span class="field-error" id="err-iniciar-chat" role="alert"></span>
            <span class="text-sm" id="ok-iniciar-chat" role="status"></span>
        `;
        cuerpo.querySelector('#btn-volver-coincidencias').addEventListener('click', () => abrirCoincidencias(materialId));
          cuerpo.querySelector('#form-iniciar-chat')?.addEventListener('submit', (ev) => {
            ev.preventDefault();
            const inp = cuerpo.querySelector('#txt-iniciar-chat');
            const err = cuerpo.querySelector('#err-iniciar-chat');
            const ok = cuerpo.querySelector('#ok-iniciar-chat');
            const texto = inp.value.trim();
            ok.textContent = '';
            if (!texto) {
                err.textContent = 'Escribe un mensaje antes de enviar.';
                return;
            }
            err.textContent = '';
            window.CMComunicacion.enviarMensaje(materialId, `[Para ${e.nombre}] ${texto}`, 'mensaje', `${NOMBRE_EMPRESA_PROPIA} (Tú)`);
            window.CMComunicacion.agregarAlerta({
                materialId,
                destinatarioRol: 'receptor',
                urlDestino: `catalogo.html?ver=${encodeURIComponent(materialId)}`,
                textoEnlace: 'Ver conversación →',
                titulo: `Nuevo mensaje de ${NOMBRE_EMPRESA_PROPIA}`,
                detalle: `${e.nombre}: ${texto.slice(0, 80)}`
            });
            inp.value = '';
            ok.textContent = `✓ Mensaje enviado a ${e.nombre}. Puedes seguir la conversación en "Responder / Coordinar".`;
            renderTabla();
        });
    }

    /* ---------- Invitar receptor a ofertar (complemento de HU-006) ---------- */
    function abrirModalInvitar() {
        if (!modalInv || !formInv || !puedeGestionarPublicaciones()) return;
        const propios = asegurarSemillaPropia().filter(m =>
            m.propietarioId === PROPIETARIO_ID && m.estado !== 'cerrado'
        );
        const receptoras = CM.leerEmpresas().filter(e => e.validada && e.id !== EMPRESA_PROPIA_ID);

        const selMat = document.getElementById('inv-material');
        const selEmp = document.getElementById('inv-empresa');
        selMat.innerHTML = propios.map(m => `<option value="${CM.esc(m.id)}">${CM.esc(m.nombre)} (${CM.esc(CM.formatoCantidad(m))})</option>`).join('');
        selEmp.innerHTML = receptoras.map(e => `<option value="${CM.esc(e.id)}">${CM.esc(e.nombre)} — ${CM.esc(e.rubro)}</option>`).join('');
        document.getElementById('err-inv-mensaje').textContent = '';
        formInv.reset();
        modalInv.showModal();
    }

    formInv?.addEventListener('submit', (e) => {
        e.preventDefault();
        const material = buscarPublicacionPropia(document.getElementById('inv-material').value);
        if (!puedeGestionarPublicaciones() || !material) {
            document.getElementById('err-inv-mensaje').textContent = 'No tienes permiso para invitar empresas desde esta publicación.';
            return;
        }
        const selMat = document.getElementById('inv-material');
        const selEmp = document.getElementById('inv-empresa');
        const msg = document.getElementById('inv-mensaje').value.trim();

        if (!msg) {
            document.getElementById('err-inv-mensaje').textContent = 'Escribe un mensaje de invitación para la empresa receptora.';
            return;
        }

        const matNombre = selMat.options[selMat.selectedIndex]?.text || 'Lote publicado';
        const empNombre = selEmp.options[selEmp.selectedIndex]?.text || 'Empresa receptora';

        if (window.CMComunicacion) {
            window.CMComunicacion.registrarInvitacion({
                materialId: selMat.value,
                materialNombre: matNombre,
                empresaDestino: empNombre,
                remitente: NOMBRE_EMPRESA_PROPIA,
                propietarioId: PROPIETARIO_ID,
                mensaje: msg
            });
        }

        modalInv.close();
        mostrarToast(`✓ Invitación enviada a ${empNombre}.`);
    });

    btnNueva?.addEventListener('click', () => abrirFormularioPublicacion());
    btnAbrirInv?.addEventListener('click', abrirModalInvitar);

    document.getElementById('btn-cerrar-pub')?.addEventListener('click', () => modalPub.close());
    document.getElementById('btn-cancelar-pub')?.addEventListener('click', () => modalPub.close());
    document.getElementById('btn-cerrar-gestion')?.addEventListener('click', () => modalGestion.close());
    document.getElementById('btn-cerrar-invitar')?.addEventListener('click', () => modalInv.close());
    document.getElementById('btn-cerrar-coincidencias')?.addEventListener('click', () => document.getElementById('modal-coincidencias').close());
    document.getElementById('btn-cancelar-inv')?.addEventListener('click', () => modalInv.close());

    window.addEventListener('cm:rol-cambiado', renderTabla);

    renderTabla();
});