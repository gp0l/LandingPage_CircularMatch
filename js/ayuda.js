/* ==========================================================
   CircularMatch - Centro de Ayuda y Mesa de Soporte
   Cubre: HU-035 (bandeja, filtros y detalle), HU-036 (respuestas con
   historial), HU-037 (estado con fecha e historial de cambios),
   HU-038 (solución obligatoria al resolver), HU-039 (incidencias
   abiertas y tiempo transcurrido), HU-040 (contexto del usuario) y
   HU-041 (escalamiento al administrador con aviso).
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {
    const listaTickets = document.getElementById('lista-tickets');
    if (!listaTickets || !window.CM) return;

    const $ = (id) => document.getElementById(id);
    const esc = CM.esc;
    const TICKETS_KEY = 'cm_tickets_v1';

    const ESTADOS = {
        abierto: 'Abierto',
        en_proceso: 'En atención',
        escalado: 'Escalado a Admin',
        resuelto: 'Resuelto'
    };
    const PRIORIDADES = { alta: 'Alta', media: 'Media', baja: 'Baja' };
    const ROLES = {
        generador: 'Generador (Oferente)',
        receptor: 'Receptor (Comprador)',
        soporte: 'Soporte técnico',
        admin: 'Administrador'
    };

    /* ---------- Preguntas frecuentes ---------- */
    function construirFaqs() {
        const factores = CM.leerCategoriasActivas()
            .map(c => `${c.nombre}: ${Number(c.factor).toFixed(2)} t CO₂e/t`).join(', ');
        return [
            { categoria: 'verificacion', pregunta: '¿Cómo verifico mi empresa (RUC)?', respuesta: 'El equipo de Administración valida la ficha RUC activa en SUNAT en un plazo máximo de 24 horas hábiles desde el panel Admin. Una vez aprobada, la insignia verde aparece en tus tarjetas del Catálogo.' },
            { categoria: 'intercambios', pregunta: '¿Qué hago si el comprador no llega al recojo?', respuesta: 'Abre un ticket de categoría Logística y recojo indicando el código del lote; Soporte puede escalar la incidencia si hay incumplimiento recurrente.' },
            { categoria: 'impacto', pregunta: '¿Cómo se calcula el CO₂ evitado?', respuesta: `Multiplicamos las toneladas desviadas por el factor de emisión de su categoría. Factores vigentes: ${factores}.` },
            { categoria: 'publicacion', pregunta: '¿Cómo publico un nuevo excedente industrial en el catálogo?', respuesta: 'Entra a «Mis publicaciones», pulsa «+ Nueva publicación» y completa nombre, categoría, tipo, cantidad, precio o donación, ubicación y condiciones de recojo.' },
            { categoria: 'intercambios', pregunta: '¿Cómo reprogramo la fecha de recojo?', respuesta: 'En «Mis publicaciones» abre «Responder / Coordinar» sobre el lote y guarda una nueva fecha, horario y condiciones en «Coordinar recojo».' },
            { categoria: 'cuenta', pregunta: '¿Cómo cambio entre rol Generador, Receptor, Soporte y Admin?', respuesta: 'Usa el selector de rol de la barra superior. La plataforma adapta las acciones permitidas según el perfil activo.' }
        ];
    }

    function renderFaqs() {
        const cont = $('lista-faqs');
        if (!cont) return;
        const q = CM.normalizar($('faq-buscar') ? $('faq-buscar').value : '');
        const cat = $('faq-categoria') ? $('faq-categoria').value : 'todas';

        const filtradas = construirFaqs().filter(f =>
            (cat === 'todas' || f.categoria === cat) &&
            (!q || CM.normalizar(f.pregunta + ' ' + f.respuesta).includes(q)));

        if (!filtradas.length) {
            cont.innerHTML = '<div class="empty-state"><p>No se encontraron preguntas frecuentes con ese criterio. Puedes abrir un ticket de soporte.</p></div>';
            return;
        }
        cont.innerHTML = filtradas.map(f => `
            <details class="faq-item">
                <summary>${esc(f.pregunta)}</summary>
                <div class="faq-answer">${esc(f.respuesta)}</div>
            </details>
        `).join('');
    }

    /* ---------- Utilidades ---------- */
    const rolActual = () => (window.CMRol ? window.CMRol.get() : 'generador');
    const esAgente = () => ['soporte', 'admin'].includes(rolActual());
    const fmt = (ts) => new Date(ts).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
    const ahoraStr = () => fmt(Date.now());
    const horasAtras = (h) => Date.now() - h * 3600 * 1000;

    function duracion(ms) {
        const h = Math.max(1, Math.round(ms / 3600000));
        if (h < 48) return `${h} h`;
        const d = Math.floor(h / 24), r = h % 24;
        return r ? `${d} d ${r} h` : `${d} d`;
    }

    // HU-039 CA02: fecha de reporte y tiempo transcurrido
    function tiempoTicket(t) {
        if (t.estado === 'resuelto' && t.resueltoTs) return `Resuelto en ${duracion(t.resueltoTs - t.creadoTs)}`;
        return `Abierto hace ${duracion(Date.now() - t.creadoTs)}`;
    }

    function toast(msg) {
        const el = $('ayuda-alerta');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('visible');
        clearTimeout(toast._t);
        toast._t = setTimeout(() => el.classList.remove('visible'), 4200);
    }

    /* ---------- Almacenamiento ---------- */
    function semilla() {
        const uPN = { nombre: 'Alejandro Cumpen', empresa: 'Planta Norte S.A.C.', ruc: '20548791234', rol: 'Generador (Oferente)', correo: 'acumpen@plantanorte.pe', intercambiosActivos: 2 };
        const uMS = { nombre: 'Carlos Mendoza', empresa: 'Maderera Sur E.I.R.L.', ruc: '20601234569', rol: 'Generador (Oferente)', correo: 'cmendoza@madererasur.pe', intercambiosActivos: 4 };
        const uEP = { nombre: 'Valeria Paredes', empresa: 'EcoPlast Industrial S.A.', ruc: '20601234987', rol: 'Receptor (Comprador)', correo: 'vparedes@ecoplast.pe', intercambiosActivos: 1 };
        const t1 = horasAtras(36), t2 = horasAtras(80), t3 = horasAtras(240), t4 = horasAtras(5);
        return [
            {
                id: 'TCK-1045', asunto: 'No puedo ver el detalle de contacto de un proveedor', categoria: 'Uso de la plataforma',
                prioridad: 'media', estado: 'abierto', creadoTs: t4, resueltoTs: null, usuario: uEP,
                descripcion: 'En la ficha del lote de aluminio la pestaña de coordinación aparece deshabilitada.',
                escalado: false, motivoEscalamiento: '', solucionFinal: '',
                historial: [{ fecha: fmt(t4), autor: uEP.empresa, rol: 'Usuario', mensaje: 'Ticket creado con prioridad Media.' }],
                cambiosEstado: []
            },
            {
                id: 'TCK-1042', asunto: 'Error al adjuntar ficha técnica en formato PDF', categoria: 'Fichas técnicas y reportes ESG',
                prioridad: 'alta', estado: 'en_proceso', creadoTs: t1, resueltoTs: null, usuario: uPN,
                descripcion: 'Al subir un certificado de calidad de 4.2 MB en el lote de acero inoxidable el sistema muestra tiempo de espera agotado.',
                escalado: false, motivoEscalamiento: '', solucionFinal: '',
                historial: [
                    { fecha: fmt(t1), autor: uPN.empresa, rol: 'Usuario', mensaje: 'Ticket creado con prioridad Alta.' },
                    { fecha: fmt(t1 + 47 * 60000), autor: 'Laura Gómez', rol: 'Soporte', mensaje: 'Hemos verificado el límite de carga en el servidor de archivos y estamos aplicando el ajuste.' }
                ],
                cambiosEstado: [{ fecha: fmt(t1 + 47 * 60000), de: 'abierto', a: 'en_proceso', por: 'Laura Gómez' }]
            },
            {
                id: 'TCK-1038', asunto: 'Consulta sobre validación de RUC para segunda planta en Lurín', categoria: 'Validación de empresa (RUC)',
                prioridad: 'media', estado: 'resuelto', creadoTs: t2, resueltoTs: t2 + 3 * 3600000, usuario: uMS,
                descripcion: 'Necesitamos asociar una sucursal adicional bajo el mismo RUC principal.',
                escalado: false, motivoEscalamiento: '',
                solucionFinal: 'Se vinculó el anexo 002 de Lurín al RUC 20601234569 y se activó la insignia verificada.',
                historial: [
                    { fecha: fmt(t2), autor: uMS.empresa, rol: 'Usuario', mensaje: 'Ticket creado con prioridad Media.' },
                    { fecha: fmt(t2 + 3 * 3600000), autor: 'Laura Gómez', rol: 'Soporte', mensaje: 'Sucursal vinculada al RUC 20601234569. Caso cerrado con solución verificada.' }
                ],
                cambiosEstado: [{ fecha: fmt(t2 + 3 * 3600000), de: 'abierto', a: 'resuelto', por: 'Laura Gómez' }]
            },
            {
                id: 'TCK-1031', asunto: 'Diferencia en el cálculo de CO₂ del lote de pallets', categoria: 'Fichas técnicas y reportes ESG',
                prioridad: 'baja', estado: 'resuelto', creadoTs: t3, resueltoTs: t3 + 20 * 3600000, usuario: uPN,
                descripcion: 'El indicador del panel no coincide con mi cálculo manual para el lote de madera.',
                escalado: false, motivoEscalamiento: '',
                solucionFinal: 'La conversión de unidades (und → t) usa 18 kg por pallet; se explicó la metodología al cliente.',
                historial: [
                    { fecha: fmt(t3), autor: uPN.empresa, rol: 'Usuario', mensaje: 'Ticket creado con prioridad Baja.' },
                    { fecha: fmt(t3 + 20 * 3600000), autor: 'Laura Gómez', rol: 'Soporte', mensaje: 'Se explicó el factor de conversión y se cerró el caso.' }
                ],
                cambiosEstado: [{ fecha: fmt(t3 + 20 * 3600000), de: 'abierto', a: 'resuelto', por: 'Laura Gómez' }]
            }
        ];
    }

    function leerTickets() {
        try {
            const raw = localStorage.getItem(TICKETS_KEY);
            if (raw) {
                const lista = JSON.parse(raw);
                if (Array.isArray(lista)) {
                    lista.forEach(t => {
                        if (!Array.isArray(t.historial)) t.historial = [];
                        if (!Array.isArray(t.cambiosEstado)) t.cambiosEstado = [];
                    });
                    return lista;
                }
            }
        } catch (e) { /* se regenera con la semilla */ }
        const inicial = semilla();
        guardarTickets(inicial);
        return inicial;
    }

    function guardarTickets(lista) {
        try { localStorage.setItem(TICKETS_KEY, JSON.stringify(lista)); } catch (e) { /* storage bloqueado */ }
    }

    /* HU-035: los usuarios ven solo los tickets de su empresa; Soporte y Admin ven todos */
    function ticketsVisibles() {
        const todos = leerTickets();
        if (esAgente()) return todos;
        const emp = CM.normalizar(CM.getUsuarioSesion().empresa);
        return todos.filter(t => CM.normalizar(t.usuario.empresa) === emp);
    }

    /* ---------- Etiquetas ---------- */
    function badgePrioridad(p) {
        const cls = p === 'alta' ? 'danger' : (p === 'media' ? 'warning' : 'success');
        return `<span class="tag-status ${cls}">Prioridad ${esc(PRIORIDADES[p] || p)}</span>`;
    }

    function badgeEstado(e) {
        const cls = e === 'resuelto' ? 'success' : (e === 'escalado' ? 'escalado' : (e === 'en_proceso' ? 'warning' : 'neutral'));
        return `<span class="tag-status ${cls}">${esc(ESTADOS[e] || e)}</span>`;
    }

    function actualizarSubtitulo() {
        const el = $('ayuda-subtitulo-rol');
        if (!el) return;
        const rol = rolActual();
        el.innerHTML = rol === 'soporte'
            ? 'Vista activa: <strong>Mesa de Soporte</strong> — atiende, responde, actualiza estados y escala casos.'
            : rol === 'admin'
                ? 'Vista activa: <strong>Administración</strong> — revisa los casos escalados y cierra incidencias.'
                : 'Vista activa: <strong>Empresa Usuaria</strong> — crea consultas y revisa respuestas.';
    }

    /* ---------- HU-035 / HU-039: bandeja ---------- */
    function renderTickets() {
        const fEst = $('tk-filtro-estado').value;
        const fPrio = $('tk-filtro-prioridad').value;
        const orden = $('tk-orden').value;
        const q = CM.normalizar($('tk-buscar').value);
        const agente = esAgente();
        const rol = rolActual();

        const base = ticketsVisibles();
        let tickets = base.filter(t =>
            (fEst === 'todos' || t.estado === fEst) &&
            (fPrio === 'todos' || t.prioridad === fPrio) &&
            (!q || CM.normalizar([t.id, t.asunto, t.usuario.nombre, t.usuario.empresa].join(' ')).includes(q)));

        const pesoPrio = { alta: 3, media: 2, baja: 1 };
        const pesoEstado = { abierto: 0, escalado: 1, en_proceso: 2, resuelto: 3 };
        tickets.sort((a, b) => {
            if (orden === 'antiguos') return a.creadoTs - b.creadoTs;
            if (orden === 'prioridad') return (pesoPrio[b.prioridad] || 0) - (pesoPrio[a.prioridad] || 0) || b.creadoTs - a.creadoTs;
            if (orden === 'estado') return (pesoEstado[a.estado] ?? 9) - (pesoEstado[b.estado] ?? 9) || b.creadoTs - a.creadoTs;
            return b.creadoTs - a.creadoTs;
        });

        // HU-039: resumen de incidencias abiertas / pendientes
        const resumen = $('tk-resumen');
        if (resumen) {
            const pendientes = base.filter(t => t.estado === 'abierto').length;
            const abiertas = base.filter(t => t.estado !== 'resuelto').length;
            const escalados = base.filter(t => t.estado === 'escalado').length;
            resumen.textContent = agente
                ? `${tickets.length} de ${base.length} tickets · ${abiertas} abiertos · ${pendientes} pendientes de atención · ${escalados} escalados`
                : `${tickets.length} de ${base.length} tickets de tu empresa · ${abiertas} abiertos`;
        }

        if (!tickets.length) {
            listaTickets.innerHTML = `<li class="empty-state"><p>${base.length
                ? 'No hay tickets con los filtros seleccionados.'
                : 'Aún no hay tickets registrados. Usa «+ Abrir nuevo ticket» si necesitas ayuda.'}</p></li>`;
            return;
        }

        listaTickets.innerHTML = tickets.map(t => `
            <li class="ticket-card" data-estado="${esc(t.estado)}">
                <div class="ticket-header">
                    <div>
                        <strong class="ticket-id">${esc(t.id)}</strong> — <strong>${esc(t.asunto)}</strong>
                        <p class="text-sm ticket-meta">
                            Reportado por <strong>${esc(t.usuario.nombre)}</strong> (${esc(t.usuario.empresa)}) ·
                            ${esc(fmt(t.creadoTs))} ·
                            <span class="ticket-tiempo">${esc(tiempoTicket(t))}</span>
                        </p>
                    </div>
                    <div class="tags">
                        ${badgePrioridad(t.prioridad)}
                        ${badgeEstado(t.estado)}
                        ${t.estado === 'abierto' ? '<span class="tag-status pendiente">⏳ Pendiente de atención</span>' : ''}
                    </div>
                </div>
                <p class="ticket-desc">${esc(t.descripcion)}</p>
                ${t.solucionFinal ? `<p class="ficha-nota ticket-nota"><strong>Solución aplicada (HU-038):</strong> ${esc(t.solucionFinal)}</p>` : ''}
                ${t.escalado && t.motivoEscalamiento ? `<p class="ficha-nota ticket-nota ticket-nota-escalado"><strong>Motivo de escalamiento (HU-041):</strong> ${esc(t.motivoEscalamiento)}</p>` : ''}
                <div class="ticket-acciones">
                    <button type="button" class="btn-secondary" data-ver-ticket="${esc(t.id)}">
                        ${agente ? 'Atender / Responder (HU-038)' : 'Ver conversación e historial (HU-039)'}
                    </button>
                    ${agente ? `<button type="button" class="btn-text" data-ctx-usuario="${esc(t.id)}">Contexto del usuario (HU-040)</button>` : ''}
                    ${rol === 'soporte' && t.estado !== 'escalado' && t.estado !== 'resuelto'
                        ? `<button type="button" class="btn-secondary" data-escalar="${esc(t.id)}">Escalar caso (HU-041)</button>`
                        : ''}
                </div>
            </li>
        `).join('');
    }

    /* ---------- Diálogo reutilizable ---------- */
    const dlg = $('dlg-ticket');
    function abrirDialogo(titulo, html) {
        $('dlg-ticket-titulo').textContent = titulo;
        $('dlg-ticket-body').innerHTML = html;
        if (!dlg.open) dlg.showModal();
        $('dlg-ticket-body').scrollTop = 0;
    }

    const buscar = (id) => leerTickets().find(x => x.id === id);

    /* ---------- HU-036 a HU-039: detalle e historial ---------- */
    function abrirDetalle(ticketId, enfocarMensaje) {
        const t = buscar(ticketId);
        if (!t) return;
        const agente = esAgente();

        const timeline = t.historial.map(h => `
            <li class="tl-item ${h.rol === 'Usuario' ? 'tl-usuario' : 'tl-soporte'}">
                <div class="tl-meta"><strong>${esc(h.autor)}</strong> <span class="tl-rol">${esc(h.rol)}</span><time>${esc(h.fecha)}</time></div>
                <p>${esc(h.mensaje)}</p>
            </li>`).join('');

        const cambios = t.cambiosEstado.length
            ? `<ul class="lista-simple lista-cambios">${t.cambiosEstado.map(c =>
                `<li><small>${esc(c.fecha)}</small> — ${esc(ESTADOS[c.de] || c.de)} → <strong>${esc(ESTADOS[c.a] || c.a)}</strong> (${esc(c.por)})</li>`).join('')}</ul>`
            : '<p class="text-sm">Aún no hay cambios de estado registrados.</p>';

        abrirDialogo(`${t.id} — ${t.asunto}`, `
            <div class="tags ticket-detalle-tags">
                ${badgePrioridad(t.prioridad)} ${badgeEstado(t.estado)}
                <span class="tag-verified">${esc(tiempoTicket(t))}</span>
            </div>
            <p class="ficha-nota">${esc(t.descripcion)}</p>
            <p class="text-sm ticket-meta">Categoría: <strong>${esc(t.categoria)}</strong> · Registrado el ${esc(fmt(t.creadoTs))}</p>

            ${agente ? `
                <div class="ticket-usuario">
                    <div>
                        <span class="ticket-usuario-label">Usuario que reportó</span>
                        <strong>${esc(t.usuario.nombre)}</strong> · ${esc(t.usuario.empresa)} · ${esc(t.usuario.rol || '—')}
                    </div>
                    <button type="button" class="btn-text" data-ctx-usuario="${esc(t.id)}">Ver contexto completo</button>
                </div>` : ''}

            <h3>Historial de atención (HU-039)</h3>
            <ul class="timeline">${timeline}</ul>

            <h3>Historial de cambios de estado (HU-037)</h3>
            ${cambios}

            ${t.solucionFinal ? `<p class="ficha-nota ticket-nota"><strong>Solución registrada:</strong> ${esc(t.solucionFinal)}</p>` : ''}

            <form id="form-resp-ticket" novalidate>
                ${agente ? `
                    <div class="cm-form-row">
                        <div class="form-group">
                            <label for="resp-estado">Actualizar estado (HU-037)</label>
                            <select id="resp-estado">
                                ${Object.entries(ESTADOS).map(([k, v]) => `<option value="${k}" ${t.estado === k ? 'selected' : ''}>${v}</option>`).join('')}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="resp-prioridad">Reclasificar prioridad</label>
                            <select id="resp-prioridad">
                                ${Object.entries(PRIORIDADES).map(([k, v]) => `<option value="${k}" ${t.prioridad === k ? 'selected' : ''}>${v}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="form-group" id="grupo-solucion-final" ${t.estado === 'resuelto' ? '' : 'hidden'}>
                        <label for="resp-solucion">Solución aplicada (obligatoria al resolver — HU-038) *</label>
                        <input type="text" id="resp-solucion" value="${esc(t.solucionFinal || '')}" placeholder="Describe cómo se solucionó el problema...">
                        <span id="err-resp-solucion" class="field-error" role="alert"></span>
                    </div>` : ''}
                <div class="form-group">
                    <label for="resp-mensaje">${agente ? 'Respuesta oficial al usuario (HU-036)' : 'Agregar comentario al seguimiento'}</label>
                    <textarea id="resp-mensaje" rows="3" placeholder="Escribe aquí tu respuesta o actualización..."></textarea>
                    <span id="err-resp-mensaje" class="field-error" role="alert"></span>
                </div>
                <button type="submit" class="btn-primary block-btn">Guardar actualización</button>
            </form>
        `);

        const selEstado = $('resp-estado');
        selEstado?.addEventListener('change', () => {
            $('grupo-solucion-final').hidden = selEstado.value !== 'resuelto';
        });
        if (enfocarMensaje) $('resp-mensaje')?.focus();

        $('form-resp-ticket').addEventListener('submit', (ev) => {
            ev.preventDefault();
            const msg = $('resp-mensaje').value.trim();
            const lista = leerTickets();
            const item = lista.find(x => x.id === ticketId);
            if (!item) return;
            const autor = agente ? (CM.getUsuarioSesion().nombre || 'Soporte CircularMatch') : item.usuario.nombre;
            let huboCambio = false;

            if (agente) {
                const nuevoEstado = $('resp-estado').value;
                const nuevaPrio = $('resp-prioridad').value;
                const sol = ($('resp-solucion')?.value || '').trim();

                // HU-038 CA03: sin descripción de la solución no se puede resolver
                if (nuevoEstado === 'resuelto' && !sol) {
                    $('err-resp-solucion').textContent = 'Debes registrar la solución aplicada antes de marcar el ticket como resuelto.';
                    $('resp-solucion').setAttribute('aria-invalid', 'true');
                    $('resp-solucion').focus();
                    return;
                }

                if (nuevoEstado !== item.estado) {
                    // HU-037 CA02 y CA04: estado nuevo + fecha, conservando el historial de cambios
                    item.cambiosEstado.push({ fecha: ahoraStr(), de: item.estado, a: nuevoEstado, por: autor });
                    item.historial.push({ fecha: ahoraStr(), autor, rol: 'Soporte', mensaje: `Estado cambiado de «${ESTADOS[item.estado]}» a «${ESTADOS[nuevoEstado]}».` });
                    if (nuevoEstado === 'resuelto') {
                        item.resueltoTs = Date.now();
                        item.solucionFinal = sol;
                        item.historial.push({ fecha: ahoraStr(), autor, rol: 'Soporte', mensaje: `Solución aplicada: ${sol}` });
                    } else {
                        item.resueltoTs = null;
                    }
                    item.estado = nuevoEstado;
                    item.escalado = nuevoEstado === 'escalado';
                    huboCambio = true;
                    CM.auditar(`Ticket ${item.id}: estado actualizado (HU-037)`, `${item.asunto} → ${ESTADOS[nuevoEstado]}`);
                } else if (nuevoEstado === 'resuelto' && sol !== item.solucionFinal) {
                    item.solucionFinal = sol;
                    item.historial.push({ fecha: ahoraStr(), autor, rol: 'Soporte', mensaje: `Solución actualizada: ${sol}` });
                    huboCambio = true;
                }
                if (nuevaPrio !== item.prioridad) {
                    item.historial.push({ fecha: ahoraStr(), autor, rol: 'Soporte', mensaje: `Prioridad cambiada de ${PRIORIDADES[item.prioridad]} a ${PRIORIDADES[nuevaPrio]}.` });
                    item.prioridad = nuevaPrio;
                    huboCambio = true;
                }
            }

            if (!msg && !huboCambio) {
                $('err-resp-mensaje').textContent = 'Escribe una respuesta o cambia el estado antes de guardar.';
                $('resp-mensaje').setAttribute('aria-invalid', 'true');
                $('resp-mensaje').focus();
                return;
            }
            if (msg) {
                item.historial.push({ fecha: ahoraStr(), autor, rol: agente ? 'Soporte' : 'Usuario', mensaje: msg });
                CM.auditar(`Ticket ${item.id}: ${agente ? 'respuesta de soporte' : 'comentario del usuario'} (HU-036)`, item.asunto);
            }

            guardarTickets(lista);
            renderTickets();
            toast(`✓ Ticket ${item.id} actualizado correctamente.`);
            abrirDetalle(ticketId, false); // el usuario ve de inmediato la respuesta registrada
        });
    }

    /* ---------- HU-041: escalamiento al administrador ---------- */
    function abrirEscalamiento(ticketId) {
        const t = buscar(ticketId);
        if (!t) return;
        abrirDialogo(`Escalar ticket ${t.id} al Administrador (HU-041)`, `
            <p class="text-sm">El escalamiento traslada el caso al administrador del sistema, cambia el estado a «Escalado a Admin» y le envía una notificación.</p>
            <form id="form-escalar-ticket" novalidate>
                <div class="form-group">
                    <label for="esc-motivo">Motivo del escalamiento (obligatorio — HU-041) *</label>
                    <textarea id="esc-motivo" rows="3" required placeholder="Detalla por qué requiere intervención del administrador..."></textarea>
                    <span id="err-esc-motivo" class="field-error" role="alert"></span>
                </div>
                <button type="submit" class="btn-primary block-btn">Confirmar escalamiento</button>
            </form>
        `);
        $('esc-motivo').focus();

        $('form-escalar-ticket').addEventListener('submit', (ev) => {
            ev.preventDefault();
            const motivo = $('esc-motivo').value.trim();
            if (!motivo) {
                $('err-esc-motivo').textContent = 'Debes indicar el motivo del escalamiento.';
                $('esc-motivo').setAttribute('aria-invalid', 'true');
                $('esc-motivo').focus();
                return;
            }
            const lista = leerTickets();
            const item = lista.find(x => x.id === ticketId);
            if (!item) return;
            const autor = CM.getUsuarioSesion().nombre || 'Soporte CircularMatch';

            item.cambiosEstado.push({ fecha: ahoraStr(), de: item.estado, a: 'escalado', por: autor });
            item.estado = 'escalado';
            item.escalado = true;
            item.motivoEscalamiento = motivo;
            item.prioridad = 'alta';
            item.resueltoTs = null;
            item.historial.push({ fecha: ahoraStr(), autor, rol: 'Escalamiento', mensaje: `Caso escalado al administrador del sistema. Motivo: ${motivo}` });
            guardarTickets(lista);

            // HU-041 CA03: notificar al administrador
            if (window.CMComunicacion) {
                window.CMComunicacion.agregarAlerta({
                    destinatarioRol: 'admin',
                    urlDestino: `ayuda.html?ticket=${encodeURIComponent(item.id)}`,
                    textoEnlace: 'Revisar ticket →',
                    titulo: `Ticket ${item.id} escalado a Administración`,
                    detalle: `${item.asunto} — ${motivo.slice(0, 90)}`
                });
            }
            CM.auditar('Ticket escalado al administrador (HU-041)', `${item.id}: ${motivo}`);

            dlg.close();
            renderTickets();
            toast(`⬆ Ticket ${item.id} escalado al administrador. Se envió la notificación.`);
        });
    }

    /* ---------- HU-040: contexto del usuario (sin datos sensibles) ---------- */
    function abrirContexto(ticketId) {
        const todos = leerTickets();
        const t = todos.find(x => x.id === ticketId);
        if (!t) return;
        const u = t.usuario;
        const previos = todos.filter(x => x.id !== t.id &&
            (x.usuario.ruc && x.usuario.ruc === u.ruc ? true : CM.normalizar(x.usuario.empresa) === CM.normalizar(u.empresa)));

        abrirDialogo(`Contexto de cuenta — ${u.empresa} (HU-040)`, `
            <dl class="ficha-dl">
                <div><dt>Nombre</dt><dd>${esc(u.nombre)}</dd></div>
                <div><dt>Empresa</dt><dd>${esc(u.empresa)}</dd></div>
                <div><dt>Rol en la plataforma</dt><dd>${esc(u.rol || '—')}</dd></div>
                <div><dt>RUC</dt><dd>${esc(u.ruc || '—')}</dd></div>
                <div><dt>Correo de contacto</dt><dd>${esc(u.correo || '—')}</dd></div>
                <div><dt>Intercambios activos</dt><dd>${esc(u.intercambiosActivos ?? 0)}</dd></div>
            </dl>
            <h3>Tickets previos de este usuario (${previos.length})</h3>
            ${previos.length
                ? `<ul class="lista-simple">${previos.map(p => `<li><strong>${esc(p.id)}:</strong> ${esc(p.asunto)} <span class="text-sm">(${esc(ESTADOS[p.estado] || p.estado)} · ${esc(fmt(p.creadoTs))})</span></li>`).join('')}</ul>`
                : '<p class="text-sm">Sin tickets previos registrados.</p>'}
            <button type="button" class="btn-secondary" data-volver-ticket="${esc(t.id)}">← Volver al ticket</button>
        `);
    }

    /* ---------- HU-035 / HU-036: crear ticket ---------- */
    const dlgNuevo = $('dlg-nuevo-ticket');
    const formTicket = $('form-ticket');

    $('btn-nuevo-ticket')?.addEventListener('click', () => {
        formTicket.reset();
        ['err-tck-asunto', 'err-tck-descripcion'].forEach(id => { $(id).textContent = ''; });
        ['tck-asunto', 'tck-descripcion'].forEach(id => $(id).removeAttribute('aria-invalid'));
        dlgNuevo.showModal();
        $('tck-asunto').focus();
    });

    formTicket.addEventListener('submit', (e) => {
        e.preventDefault();
        const asunto = $('tck-asunto').value.trim();
        const desc = $('tck-descripcion').value.trim();
        let ok = true;

        const validar = (campo, errId, msg) => {
            $(errId).textContent = msg;
            if (msg) { $(campo).setAttribute('aria-invalid', 'true'); if (ok) $(campo).focus(); ok = false; }
            else $(campo).removeAttribute('aria-invalid');
        };
        validar('tck-asunto', 'err-tck-asunto', asunto ? '' : 'Ingresa un asunto breve.');
        validar('tck-descripcion', 'err-tck-descripcion', desc ? '' : 'Describe el detalle de tu consulta.');
        if (!ok) return;

        const prioridad = $('tck-prioridad').value;
        const ses = CM.getUsuarioSesion();
        const emp = CM.leerEmpresas().find(x => CM.normalizar(x.nombre) === CM.normalizar(ses.empresa));
        const lista = leerTickets();
        const maxNum = lista.reduce((m, t) => Math.max(m, parseInt(String(t.id).replace(/\D/g, ''), 10) || 0), 1000);
        const nuevoId = `TCK-${maxNum + 1}`;

        lista.unshift({
            id: nuevoId, asunto, categoria: $('tck-categoria').value, prioridad,
            estado: 'abierto', creadoTs: Date.now(), resueltoTs: null,
            usuario: {
                nombre: ses.nombre || 'Usuario', empresa: ses.empresa, ruc: emp ? emp.ruc : '—',
                rol: ROLES[ses.rol] || ROLES[rolActual()], correo: ses.correo || '—', intercambiosActivos: 0
            },
            descripcion: desc, escalado: false, motivoEscalamiento: '', solucionFinal: '',
            historial: [{ fecha: ahoraStr(), autor: ses.empresa, rol: 'Usuario', mensaje: `Ticket creado con prioridad ${PRIORIDADES[prioridad]}.` }],
            cambiosEstado: []
        });
        guardarTickets(lista);
        CM.auditar('Ticket de soporte creado (HU-035)', `${nuevoId}: ${asunto}`);

        dlgNuevo.close();
        renderTickets();
        const respuesta = { alta: '2 horas', media: '8 horas', baja: '24 horas' }[prioridad];
        toast(`✓ Ticket ${nuevoId} registrado. Tiempo estimado de respuesta: ${respuesta}.`);
    });

    /* ---------- Eventos ---------- */
    listaTickets.addEventListener('click', (e) => {
        const ver = e.target.closest('[data-ver-ticket]');
        const ctx = e.target.closest('[data-ctx-usuario]');
        const esca = e.target.closest('[data-escalar]');
        if (ver) abrirDetalle(ver.dataset.verTicket, false);
        else if (ctx) abrirContexto(ctx.dataset.ctxUsuario);
        else if (esca) abrirEscalamiento(esca.dataset.escalar);
    });

    $('dlg-ticket-body').addEventListener('click', (e) => {
        const ctx = e.target.closest('[data-ctx-usuario]');
        const volver = e.target.closest('[data-volver-ticket]');
        if (ctx) abrirContexto(ctx.dataset.ctxUsuario);
        if (volver) abrirDetalle(volver.dataset.volverTicket, false);
    });

    ['faq-buscar', 'faq-categoria'].forEach(id => $(id)?.addEventListener('input', renderFaqs));
    ['tk-buscar', 'tk-filtro-estado', 'tk-filtro-prioridad', 'tk-orden'].forEach(id => $(id).addEventListener('input', renderTickets));

    window.addEventListener('cm:rol-cambiado', () => {
        actualizarSubtitulo();
        renderTickets();
        if (dlg.open) dlg.close();
    });

    actualizarSubtitulo();
    renderFaqs();
    renderTickets();

    // Enlace directo desde una notificación: ayuda.html?ticket=TCK-XXXX
    const verId = new URLSearchParams(window.location.search).get('ticket');
    if (verId && ticketsVisibles().some(t => t.id === verId)) abrirDetalle(verId, false);
});
