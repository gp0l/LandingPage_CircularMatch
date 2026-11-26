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

    const EMPRESA_PROPIA_ID = 'e7'; // Planta Norte S.A.C.
    const toast = document.getElementById('publicaciones-toast');
    const vacioBox = document.getElementById('publicaciones-vacio');
    const avisoRolBox = document.getElementById('aviso-rol-publicaciones');
    const listaInvBox = document.getElementById('lista-invitaciones');

    const btnNueva = document.getElementById('btn-nueva-publicacion');
    const btnVacioPub = document.getElementById('btn-vacio-publicar');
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
        return window.CMRol ? window.CMRol.get() : 'generador';
    }

    function puedeGestionarPublicaciones() {
        const r = getRol();
        return r === 'generador' || r === 'admin';
    }

    function asegurarSemillaPropia() {
        const lista = CM.leerMateriales();
        const tienePropios = lista.some(m => m.empresaId === EMPRESA_PROPIA_ID);
        if (!tienePropios) {
            lista.unshift(
                {
                    id: 'm-pn-1',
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
                        ['Modalidad', 'Recojo en planta por el comprador'],
                        ['Horario de recojo', 'Lunes a viernes, 8:00 a 17:00']
                    ]
                },
                {
                    id: 'm-pn-2',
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
            CM.guardarMateriales(lista);
        }
        return CM.leerMateriales();
    }

    // HU-048: parámetro «Exigir RUC validado para publicar lotes»
    function empresaPuedePublicar() {
        const cfg = CM.leerConfigAdmin();
        if (!cfg.rucObligatorio) return true;
        const emp = CM.leerEmpresas().find(e => e.id === EMPRESA_PROPIA_ID);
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
                        <strong>Modo solo lectura (HU-043):</strong> Estás navegando con rol <strong>${CM.esc(getRol().toUpperCase())}</strong>.
                        Cambia a <em>Rol: Generador (Oferente)</em> en la barra superior para crear, editar o cambiar el estado de publicaciones.
                    </div>
                `;
            } else if (!empresaPuedePublicar()) {
                avisoRolBox.innerHTML = `
                    <div class="cm-coord-resumen cm-aviso-permiso" role="alert">
                        <strong>Publicación bloqueada (HU-048):</strong> Administración exige RUC validado para publicar lotes y el perfil de tu empresa aún no está verificado.
                        Puedes seguir gestionando tus lotes actuales.
                    </div>
                `;
            } else {
                avisoRolBox.innerHTML = '';
            }
        }
    }

    function renderTabla() {
        actualizarPermisosVista();
        const todos = asegurarSemillaPropia();
        const propios = todos.filter(m => m.empresaId === EMPRESA_PROPIA_ID);
        const cats = CM.leerCategorias();
        const permitido = puedeGestionarPublicaciones();

        if (propios.length === 0) {
            tbody.innerHTML = '';
            if (vacioBox) vacioBox.hidden = false;
            return;
        }
        if (vacioBox) vacioBox.hidden = true;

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
                        <select id="est-${CM.esc(m.id)}" data-cambiar-estado="${CM.esc(m.id)}" ${!permitido ? 'disabled' : ''}>
                            <option value="disponible" ${m.estado === 'disponible' ? 'selected' : ''}>Disponible</option>
                            <option value="negociacion" ${m.estado === 'negociacion' ? 'selected' : ''}>En negociación</option>
                            <option value="cerrado" ${m.estado === 'cerrado' ? 'selected' : ''}>Cerrado / Entrega confirmada</option>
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
                const idx = lista.findIndex(x => x.id === sel.dataset.cambiarEstado);
                if (idx !== -1) {
                    // HU-011 Esc. 2: no se puede confirmar una entrega si el recojo no fue coordinado
                    if (sel.value === 'cerrado' && window.CMComunicacion && !window.CMComunicacion.getCoordinacion(lista[idx].id)) {
                        mostrarToast('⚠ No se puede confirmar la entrega: primero coordina el recojo del lote en «Responder / Coordinar».', true);
                        renderTabla();
                        return;
                    }
                    lista[idx].estado = sel.value;
                    if (sel.value === 'cerrado' && !lista[idx].fechaEntrega) {
                        lista[idx].fechaEntrega = new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
                    }
                    if (window.CMComunicacion) {
                        window.CMComunicacion.actualizarEstadoCoordinacion(lista[idx].id, sel.value === 'cerrado' ? 'Entregado' : 'Coordinado');
                    }
                    CM.registrarCambio(lista[idx], `Estado cambiado a "${sel.options[sel.selectedIndex].text}"`);
                    auditar('Estado de lote actualizado (HU-011)', `${lista[idx].nombre} → ${sel.options[sel.selectedIndex].text}`);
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
                const mat = CM.leerMateriales().find(x => x.id === id);
                if (!mat) return;
                const confirmado = window.CMUI
                    ? await window.CMUI.confirmar({
                        titulo: 'Eliminar publicación',
                        mensaje: `Se retirará «${mat.nombre}» del catálogo. Esta acción no se puede deshacer.`,
                        confirmar: 'Sí, eliminar'
                    })
                    : true;
                if (!confirmado) return;
                CM.guardarMateriales(CM.leerMateriales().filter(x => x.id !== id));
                auditar('Publicación eliminada', mat.nombre);
                mostrarToast('✓ Publicación eliminada del catálogo.');
                renderTabla();
            });
        });
    }

    function abrirFormularioPublicacion(materialId = null) {
        if (!modalPub || !formPub) return;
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
            const m = CM.leerMateriales().find(x => x.id === materialId);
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
        setErr('err-pub-info', info ? '' : 'Agrega una descripción técnica breve.');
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
            const idx = lista.findIndex(x => x.id === idEdit);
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
                auditar('Publicación editada (HU-004)', `${nombre} • ${cantidad} ${unidad}`);
            }
            CM.guardarMateriales(lista);
            mostrarToast('✓ Publicación actualizada correctamente.');
        } else {
            const nuevoId = 'm-' + Date.now();
            lista.unshift({
                id: nuevoId,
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
            CM.guardarMateriales(lista);
            auditar('Material registrado y publicado (HU-001/005)', `${nombre} • ${cantidad} ${unidad}`);

            // HU-005 / HU-021: alerta automática en tiempo real para receptores
            if (window.CMComunicacion) {
                window.CMComunicacion.agregarAlerta({
                    materialId: nuevoId,
                    destinatarioRol: 'todos',
                    urlDestino: `catalogo.html?ver=${encodeURIComponent(nuevoId)}`,
                    textoEnlace: 'Ver nuevo lote →',
                    titulo: `Nuevo lote publicado: ${nombre}`,
                    detalle: `${cantidad} ${unidad} en ${ubicacion} • Planta Norte S.A.C.`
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
        const m = CM.leerMateriales().find(x => x.id === materialId);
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
                        <div class="cm-msg ${msg.remitente.includes('Planta Norte') ? 'propio' : 'externo'}">
                            <div class="cm-msg-meta"><strong>${CM.esc(msg.remitente)}</strong> • <small>${CM.esc(msg.fecha)}</small></div>
                            <p style="margin:4px 0 0;">${CM.esc(msg.texto)}</p>
                        </div>
                    `).join('')
                }
            </div>

            <form id="form-responder-lote" class="cm-chat-form" novalidate>
                <label for="txt-respuesta-lote" class="sr-only">Responder al receptor</label>
                <input type="text" id="txt-respuesta-lote" ${!permitido ? 'disabled' : ''} placeholder="Escribe una respuesta o contraoferta como Planta Norte S.A.C....">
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
            const inp = gestionCuerpo.querySelector('#txt-respuesta-lote');
            const err = gestionCuerpo.querySelector('#err-resp-lote');
            if (!inp.value.trim()) {
                err.textContent = 'Escribe un mensaje antes de responder.';
                return;
            }
            window.CMComunicacion.enviarMensaje(materialId, inp.value.trim(), 'respuesta', 'Planta Norte S.A.C.');
            auditar('Respuesta a receptor (HU-009)', m.nombre);
            abrirModalGestion(materialId);
            renderTabla();
        });
    gestionCuerpo.querySelector('#form-destino')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = gestionCuerpo.querySelector('#txt-destino').value.trim();
            const err = gestionCuerpo.querySelector('#err-destino');
            if (!txt) {
                err.textContent = 'Indica el destino del material.';
                return;
            }
            const lista = CM.leerMateriales();
            const idx = lista.findIndex(x => x.id === materialId);
            if (idx === -1) return;
            lista[idx].destino = {
                texto: txt,
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
            };
            CM.registrarCambio(lista[idx], `Destino informado: ${txt}`);
            CM.guardarMateriales(lista);
            auditar('Destino del material registrado (HU-012)', `${lista[idx].nombre}: ${txt}`);
            mostrarToast('✓ Destino registrado.');
            abrirModalGestion(materialId);
        });
           gestionCuerpo.querySelector('#form-coordinar-recojo')?.addEventListener('submit', (e) => {
            e.preventDefault();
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
            const idx = lista.findIndex(x => x.id === materialId);
            if (idx !== -1) {
                CM.registrarCambio(lista[idx], `Recojo coordinado para el ${f.value} (${h.value.trim()})`);
                CM.guardarMateriales(lista);
                auditar('Recojo coordinado (HU-010)', `${lista[idx].nombre} para el ${f.value}`);
            }
            mostrarToast('✓ Recojo coordinado y asociado al lote.');
            abrirModalGestion(materialId);
            renderTabla();
        });
        if (!modalGestion.open) modalGestion.showModal();
    }

      /* ---------- Empresas interesadas por tipo y cercanía (HU-006) ---------- */
    function abrirCoincidencias(materialId) {
        const m = CM.leerMateriales().find(x => x.id === materialId);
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
        if (!e || !cuerpo) return;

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
            window.CMComunicacion.enviarMensaje(materialId, `[Para ${e.nombre}] ${texto}`, 'mensaje', 'Planta Norte S.A.C.');
            window.CMComunicacion.agregarAlerta({
                materialId,
                destinatarioRol: 'receptor',
                urlDestino: `catalogo.html?ver=${encodeURIComponent(materialId)}`,
                textoEnlace: 'Ver conversación →',
                titulo: 'Nuevo mensaje de Planta Norte S.A.C.',
                detalle: `${e.nombre}: ${texto.slice(0, 80)}`
            });
            inp.value = '';
            ok.textContent = `✓ Mensaje enviado a ${e.nombre}. Puedes seguir la conversación en "Responder / Coordinar".`;
            renderTabla();
        });
    }

    /* ---------- Invitar receptor a ofertar (complemento de HU-006) ---------- */
    function abrirModalInvitar() {
        if (!modalInv || !formInv) return;
        const propios = asegurarSemillaPropia().filter(m => m.empresaId === EMPRESA_PROPIA_ID && m.estado !== 'cerrado');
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
                remitente: 'Planta Norte S.A.C.',
                mensaje: msg
            });
        }

        modalInv.close();
        mostrarToast(`✓ Invitación enviada a ${empNombre}.`);
        renderInvitaciones();
    });

    function renderInvitaciones() {
        if (!listaInvBox || !window.CMComunicacion) return;
        const invs = window.CMComunicacion.getInvitaciones();
        if (invs.length === 0) {
            listaInvBox.innerHTML = '<p class="text-sm">Aún no has enviado invitaciones directas a empresas receptoras.</p>';
            return;
        }
        listaInvBox.innerHTML = `
            <div class="table-container">
                <table class="data-table">
                    <caption>Historial de invitaciones directas enviadas</caption>
                    <thead>
                        <tr>
                            <th scope="col">Lote ofrecido</th>
                            <th scope="col">Empresa invitada</th>
                            <th scope="col">Mensaje</th>
                            <th scope="col">Fecha</th>
                            <th scope="col">Estado</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${invs.map(i => `
                            <tr>
                                <td><strong>${CM.esc(i.materialNombre)}</strong></td>
                                <td>${CM.esc(i.empresaDestino)}</td>
                                <td>${CM.esc(i.mensaje)}</td>
                                <td>${CM.esc(i.fecha)}</td>
                                <td><span class="tag-status success">${CM.esc(i.estado)}</span></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    btnNueva?.addEventListener('click', () => abrirFormularioPublicacion());
    btnVacioPub?.addEventListener('click', () => abrirFormularioPublicacion());
    btnAbrirInv?.addEventListener('click', abrirModalInvitar);

    document.getElementById('btn-cerrar-pub')?.addEventListener('click', () => modalPub.close());
    document.getElementById('btn-cancelar-pub')?.addEventListener('click', () => modalPub.close());
    document.getElementById('btn-cerrar-gestion')?.addEventListener('click', () => modalGestion.close());
    document.getElementById('btn-cerrar-invitar')?.addEventListener('click', () => modalInv.close());
    document.getElementById('btn-cerrar-coincidencias')?.addEventListener('click', () => document.getElementById('modal-coincidencias').close());
    document.getElementById('btn-cancelar-inv')?.addEventListener('click', () => modalInv.close());

    window.addEventListener('cm:rol-cambiado', renderTabla);

    renderTabla();
    renderInvitaciones();
});