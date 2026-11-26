/* ==========================================================
   CircularMatch - Comunicación, Alertas y Entrega
   Cubre: HU-008 (ofertas), HU-009, HU-021 (alertas), HU-022 (solicitud
   de info), HU-023 (chat bidireccional), HU-024 (coordinación entrega),
   HU-041 (alertas escaladas a Administrador), HU-043 (permisos por rol).
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {
    if (!window.CMComunicacion) return;

    const esc = (window.CM && window.CM.esc)
        ? window.CM.esc
        : (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    function getRolActivo() {
        return window.CMRol ? window.CMRol.get() : 'generador';
    }

    function getSesionActiva() {
        return (window.CM && typeof window.CM.getUsuarioSesion === 'function')
            ? window.CM.getUsuarioSesion()
            : { empresa: 'Planta Norte S.A.C.', rol: getRolActivo() };
    }

    // ---------------------------------------------------------
    // 1. BANDEJA DE ALERTAS EN LA CAMPANA 🔔 (HU-009, HU-021, HU-041)
    // ---------------------------------------------------------
    const bellBtn = document.querySelector('.btn-icon, .notif-btn, [aria-label*="Notificaciones"]');
    if (bellBtn) {
        setupAlertasDrawer(bellBtn);
    }

    function setupAlertasDrawer(btn) {
        const badge = document.createElement('span');
        badge.id = 'cm-alerta-badge';
        badge.className = 'cm-badge-notif';
        btn.style.position = 'relative';
        btn.setAttribute('aria-haspopup', 'true');
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'cm-alertas-panel');
        btn.appendChild(badge);

        const panel = document.createElement('div');
        panel.id = 'cm-alertas-panel';
        panel.className = 'cm-alertas-dropdown';
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-label', 'Alertas y notificaciones del sistema');
        panel.hidden = true;
        document.body.appendChild(panel);

        function resolverEnlace(alerta) {
            const enPages = window.location.pathname.includes('/pages/');
            const destino = alerta.urlDestino || `catalogo.html?ver=${encodeURIComponent(alerta.materialId || 'm1')}`;
            return enPages ? destino : `pages/${destino}`;
        }

        function abrirPanel(abrir) {
            panel.hidden = !abrir;
            btn.setAttribute('aria-expanded', String(abrir));
        }

        function renderAlertas() {
            const rol = getRolActivo();
            const alertas = window.CMComunicacion.getAlertas(rol);
            const noLeidas = alertas.filter(a => !a.leida).length;
            badge.textContent = noLeidas > 0 ? noLeidas : '';
            badge.hidden = noLeidas === 0;

            if (alertas.length === 0) {
                panel.innerHTML = `
                    <div class="cm-alertas-header"><strong>Notificaciones (${esc(rol)})</strong>
                        <button type="button" class="cm-close-alertas" aria-label="Cerrar alertas">✕</button>
                    </div>
                    <p class="cm-empty-msg" style="padding:14px;">No tienes notificaciones nuevas por el momento.</p>
                `;
                panel.querySelector('.cm-close-alertas')?.addEventListener('click', () => { abrirPanel(false); btn.focus(); });
                return;
            }

            panel.innerHTML = `
                <div class="cm-alertas-header">
                    <strong>Notificaciones (${noLeidas} nuevas)</strong>
                    <span class="cm-alertas-acciones">
                        ${noLeidas > 0 ? '<button type="button" class="cm-marcar-todas">Marcar todas como leídas</button>' : ''}
                        <button type="button" class="cm-close-alertas" aria-label="Cerrar alertas">✕</button>
                    </span>
                </div>
                <ul class="cm-alertas-list">
                    ${alertas.map(a => `
                        <li class="cm-alerta-item ${a.leida ? 'leida' : 'no-leida'}">
                            <div class="cm-alerta-title">${esc(a.titulo)}</div>
                            <div class="cm-alerta-desc">${esc(a.detalle)}</div>
                            <div class="cm-alerta-footer">
                                <small>${esc(a.fecha)}</small>
                                <a href="${esc(resolverEnlace(a))}"
                                   class="cm-alerta-link" data-alerta-id="${esc(a.id)}">
                                   ${esc(a.textoEnlace || 'Ver detalle →')}
                                </a>
                            </div>
                        </li>
                    `).join('')}
                </ul>
            `;

            panel.querySelector('.cm-close-alertas')?.addEventListener('click', () => { abrirPanel(false); btn.focus(); });
            panel.querySelector('.cm-marcar-todas')?.addEventListener('click', () => {
                window.CMComunicacion.getAlertas(getRolActivo()).forEach(a => window.CMComunicacion.marcarAlertaLeida(a.id));
                renderAlertas();
            });

            panel.querySelectorAll('.cm-alerta-link').forEach(link => {
                link.addEventListener('click', () => {
                    window.CMComunicacion.marcarAlertaLeida(link.dataset.alertaId);
                });
            });
        }

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            renderAlertas();
            abrirPanel(panel.hidden);
        });

        document.addEventListener('click', (e) => {
            if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) {
                abrirPanel(false);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !panel.hidden) {
                abrirPanel(false);
                btn.focus();
            }
        });

        window.addEventListener('cm:rol-cambiado', renderAlertas);
        renderAlertas();
    }

    // ---------------------------------------------------------
    // 2. BLOQUE INTERACTIVO PARA FICHA TÉCNICA (HU-008, 022, 023, 024, 043)
    // ---------------------------------------------------------
    window.renderSeccionContactoFicha = function (materialId, nombreMaterial, nombreEmpresa) {
        const rol = getRolActivo();
        const sesion = getSesionActiva();
        const mensajes = window.CMComunicacion.getMensajesPorMaterial(materialId);
        const coord = window.CMComunicacion.getCoordinacion(materialId);
        const matOferta = (window.CM.leerMateriales().find(x => x.id === materialId)) || {};
        const unidadOferta = matOferta.unidad || 'kg';
        const misOfertas = window.CMComunicacion.getOfertas(materialId).filter(o => o.empresa === sesion.empresa);

        // HU-043: Si el usuario está en rol Soporte/Admin o es la propia empresa oferente
        const esPropioLote = sesion.empresa && nombreEmpresa &&
            sesion.empresa.toLowerCase().trim() === nombreEmpresa.toLowerCase().trim();
        const soloLectura = rol === 'soporte' || rol === 'admin' || esPropioLote;

        const avisoPermiso = soloLectura
            ? `<p class="cm-aviso-permiso">
                ${esPropioLote
                    ? '<strong>Lote propio:</strong> Este material pertenece a tu empresa. Gestiona las ofertas y mensajes recibidos desde <em>Mis publicaciones</em>.'
                    : `<strong>Modo supervisión (${esc(rol.toUpperCase())}):</strong> Cambia a <em>Rol: Receptor (Comprador)</em> para enviar solicitudes o coordinar entregas (HU-043).`}
               </p>`
            : '';

        const dis = soloLectura ? 'disabled' : '';

        return `
            <section class="cm-ficha-interaccion" aria-label="Gestión y contacto con proveedor">
                <h3>Contacto y coordinación del lote</h3>
                ${avisoPermiso}

                <div class="cm-tabs" role="tablist" aria-label="Acciones con el proveedor">
                    <button type="button" role="tab" id="tab-solicitud" aria-controls="panel-solicitud" aria-selected="true" class="cm-tab active" data-tab="solicitud">
                        1. Solicitar info
                    </button>
                    <button type="button" role="tab" id="tab-chat" aria-controls="panel-chat" aria-selected="false" tabindex="-1" class="cm-tab" data-tab="chat">
                        2. Chat (${mensajes.length})
                    </button>
                    <button type="button" role="tab" id="tab-entrega" aria-controls="panel-entrega" aria-selected="false" tabindex="-1" class="cm-tab" data-tab="entrega">
                        3. Coordinar entrega ${coord ? '✓' : ''}
                    </button>
                    <button type="button" role="tab" id="tab-oferta" aria-controls="panel-oferta" aria-selected="false" tabindex="-1" class="cm-tab" data-tab="oferta">
                        4. Ofertar (${misOfertas.length})
                    </button>
                </div>

                <!-- TAB 1: SOLICITUD DE INFORMACIÓN (HU-022) -->
                <div class="cm-tab-panel" id="panel-solicitud" role="tabpanel" aria-labelledby="tab-solicitud">
                    <form id="form-solicitud-info" novalidate>
                        <label for="txt-solicitud">Consulta técnica o comercial para <strong>${esc(nombreEmpresa)}</strong>:</label>
                        <textarea id="txt-solicitud" rows="3" ${dis} placeholder="Ej: Necesitamos confirmar pureza, certificado de pesaje y disponibilidad para retiro esta semana..."></textarea>
                        <span class="error-msg" id="err-solicitud" role="alert"></span>
                        <button type="submit" class="btn-primary" style="margin-top:8px;" ${dis}>Enviar solicitud al proveedor</button>
                    </form>
                </div>

                <!-- TAB 2: NEGOCIACIÓN DIRECTA / CHAT (HU-023) -->
                <div class="cm-tab-panel" id="panel-chat" role="tabpanel" aria-labelledby="tab-chat" hidden>
                    <div class="cm-chat-box" id="chat-historial" aria-live="polite">
                        ${mensajes.length === 0
                            ? '<p class="cm-empty-msg">Aún no hay mensajes sobre este material. Inicia la conversación.</p>'
                            : mensajes.map(m => `
                                <div class="cm-msg ${m.remitente.includes('Tú') || m.remitente.includes(sesion.empresa) ? 'propio' : 'externo'}">
                                    <div class="cm-msg-meta">
                                        <strong>${esc(m.remitente)}</strong> ${m.tipo === 'solicitud' ? '<span class="tag-status success">Solicitud</span>' : ''} • <small>${esc(m.fecha)}</small>
                                    </div>
                                    <p style="margin:4px 0 0;">${esc(m.texto)}</p>
                                </div>
                            `).join('')
                        }
                    </div>
                    <form id="form-chat-directo" class="cm-chat-form" novalidate>
                        <label for="txt-chat" class="sr-only">Escribe un mensaje</label>
                        <input type="text" id="txt-chat" ${dis} placeholder="Escribe un mensaje para negociar precio o condiciones...">
                        <button type="submit" class="btn-primary" ${dis}>Enviar</button>
                    </form>
                    <span class="error-msg" id="err-chat" role="alert"></span>
                </div>

                <!-- TAB 3: COORDINACIÓN DE ENTREGA (HU-024) -->
                <div class="cm-tab-panel" id="panel-entrega" role="tabpanel" aria-labelledby="tab-entrega" hidden>
                    ${coord ? `
                        <div class="cm-coord-resumen" role="status">
                            <strong>✓ Entrega coordinada</strong>
                            <p style="margin:4px 0;"><strong>Fecha:</strong> ${esc(coord.fechaEntrega)} • <strong>Horario:</strong> ${esc(coord.horario)}</p>
                            <p style="margin:4px 0;"><strong>Condiciones:</strong> ${esc(coord.condiciones)}</p>
                            <small>Registrado el ${esc(coord.registradoEn)}</small>
                        </div>
                    ` : ''}
                    <form id="form-coordinar-entrega" novalidate>
                        <div class="cm-form-row">
                            <div>
                                <label for="coord-fecha">Fecha de entrega / recojo *</label>
                                <input type="date" id="coord-fecha" value="${coord ? esc(coord.fechaEntrega) : ''}" ${dis} required>
                                <span class="error-msg" id="err-coord-fecha" role="alert"></span>
                            </div>
                            <div>
                                <label for="coord-horario">Horario acordado *</label>
                                <input type="text" id="coord-horario" placeholder="Ej: 09:00 - 11:00" value="${coord ? esc(coord.horario) : ''}" ${dis} required>
                                <span class="error-msg" id="err-coord-horario" role="alert"></span>
                            </div>
                        </div>
                        <label for="coord-condiciones">Condiciones de transporte y recepción *</label>
                        <input type="text" id="coord-condiciones" placeholder="Ej: Camión baranda 3t por cuenta del receptor, ingreso por Puerta 2" value="${coord ? esc(coord.condiciones) : ''}" ${dis} required>
                        <span class="error-msg" id="err-coord-cond" role="alert"></span>
                        <button type="submit" class="btn-primary" style="margin-top:10px;" ${dis}>Guardar coordinación de entrega</button>
                    </form>
                </div>

                <!-- TAB 4: OFERTA (HU-008) -->
                <div class="cm-tab-panel" id="panel-oferta" role="tabpanel" aria-labelledby="tab-oferta" hidden>
                    <form id="form-oferta" novalidate>
                        <div class="cm-form-row">
                            <div>
                                <label for="oferta-cantidad">Cantidad solicitada (${esc(unidadOferta)}) *</label>
                                <input type="number" id="oferta-cantidad" min="0.1" step="0.1" ${dis} required>
                                <span class="error-msg" id="err-oferta-cantidad" role="alert"></span>
                            </div>
                            <div>
                                <label for="oferta-precio">Precio ofrecido (S/ por ${esc(unidadOferta)})</label>
                                <input type="number" id="oferta-precio" min="0" step="0.01" placeholder="Vacío = a negociar" ${dis}>
                                <span class="error-msg" id="err-oferta-precio" role="alert"></span>
                            </div>
                        </div>
                        <label for="oferta-entrega">Condiciones de entrega propuestas *</label>
                        <input type="text" id="oferta-entrega" placeholder="Ej: Recojo en planta con camión propio" ${dis} required>
                        <span class="error-msg" id="err-oferta-entrega" role="alert"></span>
                        <button type="submit" class="btn-primary" style="margin-top:10px;" ${dis}>Enviar oferta</button>
                    </form>
                    ${misOfertas.length ? `
                        <h4 style="margin-top:14px;">Tus ofertas enviadas</h4>
                        <ul class="lista-simple">
                            ${misOfertas.map(o => `<li>${esc(String(o.cantidad))} ${esc(o.unidad)} • ${o.precio === null ? 'Precio a negociar' : 'S/ ' + Number(o.precio).toFixed(2)} • ${esc(o.fecha)} (${esc(o.estado)})</li>`).join('')}
                        </ul>` : ''}
                </div>
                <div id="cm-feedback-toast" class="cm-toast" role="status" aria-live="polite"></div>
            </section>
        `;
    };

    window.bindEventosContactoFicha = function (container, materialId, nombreMaterial, nombreEmpresa) {
        const tabs = Array.from(container.querySelectorAll('.cm-tab'));
        const panels = container.querySelectorAll('.cm-tab-panel');

        function refrescar(tabActiva, mensajeToast) {
            container.innerHTML = window.renderSeccionContactoFicha(materialId, nombreMaterial, nombreEmpresa);
            window.bindEventosContactoFicha(container, materialId, nombreMaterial, nombreEmpresa);
            if (tabActiva) {
                const btnTab = container.querySelector(`[data-tab="${tabActiva}"]`);
                if (btnTab) btnTab.click();
            }
            if (mensajeToast) {
                const toast = container.querySelector('#cm-feedback-toast');
                if (toast) {
                    toast.textContent = mensajeToast;
                    toast.classList.add('visible');
                    setTimeout(() => toast.classList.remove('visible'), 3500);
                }
            }
        }

        function activarTab(tab, moverFoco) {
            tabs.forEach(t => {
                const activa = t === tab;
                t.classList.toggle('active', activa);
                t.setAttribute('aria-selected', String(activa));
                t.tabIndex = activa ? 0 : -1;
            });
            panels.forEach(p => { p.hidden = true; });
            const panel = container.querySelector(`#panel-${tab.dataset.tab}`);
            if (panel) {
                panel.hidden = false;
                panel.classList.remove('cm-panel-in');
                void panel.offsetWidth; // reinicia la animación de entrada
                panel.classList.add('cm-panel-in');
            }
            if (moverFoco) tab.focus();
        }

        tabs.forEach((tab, i) => {
            tab.addEventListener('click', () => activarTab(tab, false));
            tab.addEventListener('keydown', (e) => {
                let destino = null;
                if (e.key === 'ArrowRight') destino = tabs[(i + 1) % tabs.length];
                if (e.key === 'ArrowLeft') destino = tabs[(i - 1 + tabs.length) % tabs.length];
                if (e.key === 'Home') destino = tabs[0];
                if (e.key === 'End') destino = tabs[tabs.length - 1];
                if (destino) { e.preventDefault(); activarTab(destino, true); }
            });
        });

        // HU-022: Solicitud de información
        const formSol = container.querySelector('#form-solicitud-info');
        formSol?.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = container.querySelector('#txt-solicitud');
            const err = container.querySelector('#err-solicitud');
            if (!txt.value.trim()) {
                txt.setAttribute('aria-invalid', 'true');
                err.textContent = 'Por favor ingresa el detalle de tu solicitud antes de enviar.';
                return;
            }
            txt.removeAttribute('aria-invalid');
            err.textContent = '';
            window.CMComunicacion.enviarMensaje(materialId, txt.value, 'solicitud');
            if (window.CM && CM.auditar) CM.auditar('Solicitud de información (HU-022)', `${nombreMaterial} → ${nombreEmpresa}`);
            refrescar('solicitud', '✓ Solicitud registrada y enviada al proveedor.');
        });

        // HU-023: Chat directo
        const formChat = container.querySelector('#form-chat-directo');
        formChat?.addEventListener('submit', (e) => {
            e.preventDefault();
            const input = container.querySelector('#txt-chat');
            const err = container.querySelector('#err-chat');
            if (!input.value.trim()) {
                input.setAttribute('aria-invalid', 'true');
                err.textContent = 'Escribe un mensaje para enviarlo.';
                return;
            }
            input.removeAttribute('aria-invalid');
            err.textContent = '';
            window.CMComunicacion.enviarMensaje(materialId, input.value, 'mensaje');
            refrescar('chat', '✓ Mensaje enviado.');
        });

        // HU-008: Enviar oferta (formulario independiente, ya no anidado)
        const formOferta = container.querySelector('#form-oferta');
        formOferta?.addEventListener('submit', (e) => {
            e.preventDefault();
            const fCant = container.querySelector('#oferta-cantidad');
            const fPrecio = container.querySelector('#oferta-precio');
            const fEntrega = container.querySelector('#oferta-entrega');
            const cant = parseFloat(fCant.value);
            const precioTxt = fPrecio.value.trim();
            const precio = precioTxt === '' ? null : parseFloat(precioTxt);
            let valido = true;

            const marcar = (campo, errId, msg) => {
                container.querySelector(errId).textContent = msg;
                if (msg) { campo.setAttribute('aria-invalid', 'true'); valido = false; }
                else campo.removeAttribute('aria-invalid');
            };

            marcar(fCant, '#err-oferta-cantidad', (!isNaN(cant) && cant > 0) ? '' : 'Ingresa una cantidad mayor a 0.');
            marcar(fPrecio, '#err-oferta-precio', (precio === null || (!isNaN(precio) && precio >= 0)) ? '' : 'El precio no puede ser negativo.');
            marcar(fEntrega, '#err-oferta-entrega', fEntrega.value.trim() !== '' ? '' : 'Indica las condiciones de entrega.');

            if (!valido) return;

            const mat = window.CM.leerMateriales().find(x => x.id === materialId) || {};
            window.CMComunicacion.agregarOferta(materialId, {
                cantidad: cant,
                unidad: mat.unidad || 'kg',
                precio,
                entrega: fEntrega.value.trim()
            });
            if (window.CM && CM.auditar) CM.auditar('Oferta enviada (HU-008)', `${nombreMaterial}: ${cant} ${mat.unidad || 'kg'}`);
            window.CMComunicacion.agregarAlerta({
                materialId,
                destinatarioRol: 'generador',
                urlDestino: 'publicaciones.html',
                textoEnlace: 'Ver ofertas →',
                titulo: `Nueva oferta para ${nombreMaterial}`,
                detalle: `${getSesionActiva().empresa} ofrece por ${cant} ${mat.unidad || 'kg'}.`
            });
            refrescar('oferta', '✓ Oferta enviada al proveedor.');
        });

        // HU-024: Coordinación de entrega
        const formCoord = container.querySelector('#form-coordinar-entrega');
        formCoord?.addEventListener('submit', (e) => {
            e.preventDefault();
            const fFecha = container.querySelector('#coord-fecha');
            const fHora = container.querySelector('#coord-horario');
            const fCond = container.querySelector('#coord-condiciones');
            let valido = true;

            const marcar = (campo, errId, msg) => {
                container.querySelector(errId).textContent = msg;
                if (msg) { campo.setAttribute('aria-invalid', 'true'); valido = false; }
                else campo.removeAttribute('aria-invalid');
            };

            marcar(fFecha, '#err-coord-fecha', fFecha.value ? '' : 'Selecciona una fecha de entrega.');
            marcar(fHora, '#err-coord-horario', fHora.value.trim() ? '' : 'Indica el horario acordado.');
            marcar(fCond, '#err-coord-cond', fCond.value.trim() ? '' : 'Indica las condiciones de transporte.');

            if (!valido) return;

            window.CMComunicacion.guardarCoordinacion(materialId, {
                fechaEntrega: fFecha.value,
                horario: fHora.value.trim(),
                condiciones: fCond.value.trim()
            });
            if (window.CM && CM.auditar) CM.auditar('Entrega coordinada (HU-024)', `${nombreMaterial} para el ${fFecha.value}`);

            refrescar('entrega', '✓ Coordinación de entrega guardada y asociada al material.');
        });
    };
});
