/* ==========================================================
   CircularMatch - Panel de Administración del Sistema
   Cubre: HU-042 (gestión de usuarios, suspensión y reactivación)
          HU-043 (asignación de roles y permisos)
          HU-044 (gestión de categorías de subproductos)
          HU-044 (factores de emisión CO2 por categoría)
          HU-045 (supervisión y moderación de publicaciones)
          HU-046 (gestión y verificación de empresas B2B)
          HU-047 (bitácora de auditoría del sistema)
          HU-048 (parámetros globales de operación)
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const tbodyUsuarios = document.getElementById('tbody-admin-usuarios');
    if (!window.CMRol || !window.CMRol.tienePermiso('administracion') || !window.CMRol.tienePermiso('verificar_empresas')) return;
    if (!tbodyUsuarios || !window.CM) return;

    const KEYS = {
        USUARIOS: 'cm_adm_usuarios_v1',
        EMPRESAS: 'cm_adm_empresas_v1',
        CATEGORIAS: 'cm_adm_categorias_v1',
        CONFIG: 'cm_adm_config_v1',
        AUDITORIA: 'cm_adm_auditoria_v1'
    };

    const SEMILLA_USUARIOS = [
        { id: 'u1', nombre: 'Alejandro Cumpen', empresa: 'Planta Norte S.A.C.', empresaId: 'e7', correo: 'acumpen@plantanorte.pe', rol: 'comprador', activo: true, estadoAprobacion: 'aprobada', motivoSuspension: '' },
        { id: 'u2', nombre: 'Valeria Paredes',  empresa: 'EcoPlast Industrial S.A.', empresaId: 'e6', correo: 'vparedes@ecoplast.pe', rol: 'receptor', activo: true, estadoAprobacion: 'aprobada', motivoSuspension: '' },
        { id: 'u3', nombre: 'Laura Gómez',      empresa: 'Mesa Soporte CircularMatch', correo: 'soporte@circularmatch.pe', rol: 'soporte', activo: true, verificado: true, permisos: ['soporte_tecnico'], motivoSuspension: '' },
        { id: 'u4', nombre: 'Roberto Salazar',  empresa: 'Administración Central', correo: 'admin@circularmatch.pe', rol: 'admin', activo: true, verificado: true, permisos: ['administracion', 'verificar_empresas'], motivoSuspension: '' }
    ];

    const SEMILLA_EMPRESAS_ADM = [
        { id: 'e1', nombre: 'Metalúrgica Andina S.A.C.', ruc: '20512345671', rubro: 'Metalmecánica', distrito: 'Ate, Lima', verificada: true, estadoVerificacion: 'aprobada' },
        { id: 'e2', nombre: 'AluPerú Industrial S.A.', ruc: '20498765432', rubro: 'Fundición aluminio', distrito: 'Callao', verificada: true, estadoVerificacion: 'aprobada' },
        { id: 'e3', nombre: 'Maderera Sur E.I.R.L.', ruc: '20601234569', rubro: 'Carpintería industrial', distrito: 'Lurín, Lima', verificada: true, estadoVerificacion: 'aprobada' },
        { id: 'e4', nombre: 'Recicladora Pacífico S.A.C.', ruc: '20587654321', rubro: 'Reciclaje plásticos', distrito: 'Callao', verificada: false, estadoVerificacion: 'pendiente' },
        { id: 'e5', nombre: 'Embalajes Lima S.A.C.', ruc: '20556677884', rubro: 'Empaques cartón', distrito: 'Villa El Salvador', verificada: true, estadoVerificacion: 'aprobada' },
        { id: 'e6', nombre: 'EcoPlast Industrial S.A.', ruc: '20601234987', rubro: 'Extrusión plástica', distrito: 'SJL, Lima', verificada: true, estadoVerificacion: 'aprobada' },
        { id: 'e7', nombre: 'Planta Norte S.A.C.', ruc: '20548791234', rubro: 'Manufactura industrial', distrito: 'Los Olivos, Lima', verificada: true, estadoVerificacion: 'aprobada' }
    ];

    function leerStorage(key, semilla) {
        try {
            const raw = localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed) {
                    if (key === KEYS.USUARIOS && Array.isArray(parsed)) {
                        const rolesRegistrados = new Set(parsed.map((usuario) => usuario.rol));
                        const cuentasIniciales = SEMILLA_USUARIOS.filter((usuario) => !rolesRegistrados.has(usuario.rol));
                        const combinados = parsed.concat(cuentasIniciales);
                        if (cuentasIniciales.length) guardarStorage(key, combinados);
                        return combinados;
                    }
                    return parsed;
                }
            }
        } catch (e) { /* fallback */ }
        localStorage.setItem(key, JSON.stringify(semilla));
        return JSON.parse(JSON.stringify(semilla));
    }

    function guardarStorage(key, val) {
        localStorage.setItem(key, JSON.stringify(val));
    }

    function registrarAuditoria(accion, detalle) {
        const logs = leerStorage(KEYS.AUDITORIA, [
            { fecha: '22/11/2026 08:30', accion: 'Inicio de sistema', detalle: 'Parámetros iniciales verificados por Administración.' }
        ]);
        const ses = (window.CM && CM.getUsuarioSesion) ? CM.getUsuarioSesion() : null;
        logs.unshift({
            fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
            fechaISO: new Date().toISOString().slice(0, 10),
            usuario: ses ? (ses.nombre || ses.empresa) : 'Administración',
            accion,
            detalle
        });
        guardarStorage(KEYS.AUDITORIA, logs.slice(0, 200));
        renderAuditoria();
    }

    const toast = document.getElementById('admin-toast');
    function mostrarToast(msg) {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 3600);
    }

    const modalDetalleUsuario = document.getElementById('modal-detalle-usuario');
    const detalleUsuarioTitulo = document.getElementById('detalle-usuario-titulo');
    const detalleUsuarioCuerpo = document.getElementById('detalle-usuario-cuerpo');
    function abrirDetalleUsuario(id) {
        const usuario = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS).find(x => x.id === id);
        if (!usuario || usuario.eliminado !== true || !modalDetalleUsuario || !detalleUsuarioCuerpo) {
            mostrarToast('No se pudo consultar la cuenta eliminada.');
            return;
        }
        if (detalleUsuarioTitulo) detalleUsuarioTitulo.textContent = 'Información no disponible';
        detalleUsuarioCuerpo.innerHTML = `
            <p role="status"><span class="tag-status warning">Aviso: usuario no disponible</span></p>
            <p>La información de este usuario no está disponible porque su cuenta fue eliminada.</p>
        `;
        if (typeof modalDetalleUsuario.showModal === 'function') modalDetalleUsuario.showModal();
        else modalDetalleUsuario.setAttribute('open', '');
    }

    document.getElementById('btn-cerrar-detalle-usuario')?.addEventListener('click', () => {
        if (typeof modalDetalleUsuario?.close === 'function') modalDetalleUsuario.close();
        else modalDetalleUsuario?.removeAttribute('open');
    });

    /* ---------- Tabs de administración ---------- */
    const tabs = document.querySelectorAll('[data-admin-tab]');
    const paneles = {
        usuarios: document.getElementById('panel-admin-usuarios'),
        empresas: document.getElementById('panel-admin-empresas'),
        categorias: document.getElementById('panel-admin-categorias'),
        config: document.getElementById('panel-admin-config'),
        publicaciones: document.getElementById('panel-admin-publicaciones')
    };

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            const target = tab.dataset.adminTab;
            Object.entries(paneles).forEach(([k, el]) => {
                if (el) el.hidden = k !== target;
            });
        });
    });

    /* ---------- 1. USUARIOS Y ROLES (HU-042, HU-043) ---------- */
    function renderUsuarios() {
        const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
        tbodyUsuarios.innerHTML = usuarios.map(u => {
            const eliminado = u.eliminado === true;
            const activo = u.activo !== false && !eliminado;
            const requiereAprobacion = ['comprador', 'receptor'].includes(u.rol);
            const estadoAprobacion = requiereAprobacion ? (u.estadoAprobacion || 'pendiente') : '';
            return `
            <tr>
                <td>
                    <strong>${CM.esc(u.nombre)}</strong><br>
                    <small class="text-sm">${CM.esc(u.empresa)}</small>
                </td>
                <td>${CM.esc(u.correo)}</td>
                <td>
                    <label for="rol-u-${CM.esc(u.id)}" class="sr-only">Rol de ${CM.esc(u.nombre)}</label>
                    <select id="rol-u-${CM.esc(u.id)}" data-cambiar-rol-u="${CM.esc(u.id)}" ${eliminado ? 'disabled' : ''}>
                        <option value="comprador" ${u.rol === 'comprador' ? 'selected' : ''}>Vendedor</option>
                        <option value="receptor" ${u.rol === 'receptor' ? 'selected' : ''}>Receptor</option>
                        <option value="soporte" ${u.rol === 'soporte' ? 'selected' : ''}>Soporte técnico</option>
                        <option value="admin" ${u.rol === 'admin' ? 'selected' : ''}>Administrador</option>
                    </select>
                    ${['admin', 'soporte'].includes(u.rol)
                        ? `<small class="text-sm">${u.verificado === true ? 'Personal verificado' : 'Pendiente de verificación'} · Permisos: ${CM.esc((u.permisos || []).join(', ') || 'ninguno')}</small>`
                        : ''}
                    <button type="button" class="btn-text" data-guardar-rol="${CM.esc(u.id)}" disabled>Guardar rol</button>
                </td>
                <td>
                    ${eliminado
                        ? `<span class="tag-status warning">Eliminada</span>${u.eliminadaEn ? `<br><small class="text-sm">${CM.esc(u.eliminadaEn)}</small>` : ''}`
                        : requiereAprobacion && estadoAprobacion === 'pendiente'
                        ? '<span class="tag-status warning">Pendiente de aprobación</span>'
                        : requiereAprobacion && estadoAprobacion === 'rechazada'
                        ? '<span class="tag-status warning">Solicitud rechazada</span>'
                        : activo
                        ? '<span class="tag-status success">Activa</span>'
                        : `<span class="tag-status warning">Suspendida</span>${u.motivoSuspension ? `<br><small class="text-sm">${CM.esc(u.motivoSuspension)}</small>` : ''}`
                    }
                </td>
                <td>
                    ${eliminado
                        ? `<button type="button" class="btn-text" data-consultar-usuario="${CM.esc(u.id)}">Consultar información</button>
                           <button type="button" class="btn-text" data-restaurar-usuario="${CM.esc(u.id)}">Restaurar cuenta</button>`
                        : `${requiereAprobacion && (estadoAprobacion === 'pendiente' || estadoAprobacion === 'rechazada')
                               ? `<button type="button" class="btn-text" data-resolver-aprobacion="aprobada" data-usuario-aprobacion="${CM.esc(u.id)}">Aprobar cuenta</button>`
                               : ''}
                           ${requiereAprobacion && estadoAprobacion === 'pendiente'
                               ? `<button type="button" class="btn-text text-danger" data-resolver-aprobacion="rechazada" data-usuario-aprobacion="${CM.esc(u.id)}">Rechazar solicitud</button>`
                               : ''}
                           <button type="button" class="btn-text" data-editar-usuario="${CM.esc(u.id)}">Editar</button>
                           <button type="button" class="btn-text ${activo ? 'text-danger' : ''}"
                                   data-toggle-usuario="${CM.esc(u.id)}" ${u.rol === 'admin' ? 'disabled' : ''}>
                               ${activo ? 'Desactivar cuenta' : 'Reactivar cuenta'}
                           </button>
                           <button type="button" class="btn-text text-danger" data-eliminar-usuario="${CM.esc(u.id)}" ${u.rol === 'admin' ? 'disabled' : ''}>
                               Eliminar cuenta
                           </button>`
                    }
                </td>
            </tr>
            `;
        }).join('');

        tbodyUsuarios.querySelectorAll('[data-cambiar-rol-u]').forEach(sel => {
            sel.addEventListener('change', () => {
                const usuario = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS)
                    .find(x => x.id === sel.dataset.cambiarRolU);
                const btnGuardar = sel.closest('td').querySelector('[data-guardar-rol]');
                if (btnGuardar) btnGuardar.disabled = !usuario || usuario.eliminado === true || usuario.rol === sel.value;
            });
        });

        tbodyUsuarios.querySelectorAll('[data-guardar-rol]').forEach(btn => {
            btn.addEventListener('click', () => {
                const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
                const usuario = usuarios.find(x => x.id === btn.dataset.guardarRol);
                const selectorRol = tbodyUsuarios.querySelector(`[data-cambiar-rol-u="${CSS.escape(btn.dataset.guardarRol)}"]`);
                const rolesPermitidos = ['comprador', 'receptor', 'soporte', 'admin'];
                if (!usuario || usuario.eliminado === true || !selectorRol || !rolesPermitidos.includes(selectorRol.value)) {
                    mostrarToast('No se pudo guardar el rol. Revisa la cuenta e inténtalo nuevamente.');
                    renderUsuarios();
                    return;
                }
                const anterior = usuario.rol;
                if (anterior === selectorRol.value) return;
                usuario.rol = selectorRol.value;
                usuario.verificado = false;
                usuario.permisos = [];
                guardarStorage(KEYS.USUARIOS, usuarios);
                registrarAuditoria('Cambio de rol', `${usuario.nombre}: ${anterior} → ${usuario.rol}`);
                mostrarToast(`✓ Rol actualizado para ${usuario.nombre}.`);
                renderUsuarios();
                window.CMRol.actualizar();
            });
        });

        tbodyUsuarios.querySelectorAll('[data-toggle-usuario]').forEach(btn => {
            btn.addEventListener('click', () => {
                const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
                const idx = usuarios.findIndex(x => x.id === btn.dataset.toggleUsuario);
                if (idx === -1 || usuarios[idx].eliminado === true) return;

                if (usuarios[idx].activo !== false) {
                    usuarios[idx].activo = false;
                    usuarios[idx].motivoSuspension = 'Revisión preventiva de cumplimiento B2B';
                    registrarAuditoria('Suspensión de cuenta', `Cuenta suspendida: ${usuarios[idx].empresa}`);
                    mostrarToast(`✓ Cuenta de ${usuarios[idx].empresa} desactivada.`);
                } else {
                    usuarios[idx].activo = true;
                    usuarios[idx].motivoSuspension = '';
                    registrarAuditoria('Reactivación de cuenta', `Cuenta reactivada: ${usuarios[idx].empresa}`);
                    mostrarToast(`✓ Cuenta de ${usuarios[idx].empresa} activada.`);
                }
                guardarStorage(KEYS.USUARIOS, usuarios);
                renderUsuarios();
            });
        });

        tbodyUsuarios.querySelectorAll('[data-resolver-aprobacion]').forEach(btn => {
            btn.addEventListener('click', () => {
                const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
                const usuario = usuarios.find(x => x.id === btn.dataset.usuarioAprobacion);
                const decision = btn.dataset.resolverAprobacion;
                if (!usuario || usuario.eliminado === true ||
                    !['comprador', 'receptor'].includes(usuario.rol) ||
                    !['aprobada', 'rechazada'].includes(decision) ||
                    (decision === 'rechazada' && usuario.estadoAprobacion !== 'pendiente')) {
                    mostrarToast('No se pudo actualizar la solicitud de la cuenta.', true);
                    renderUsuarios();
                    return;
                }
                usuario.estadoAprobacion = decision;
                usuario.estadoAprobacionActualizadoEn = new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
                guardarStorage(KEYS.USUARIOS, usuarios);
                const accion = decision === 'aprobada' ? 'Cuenta aprobada' : 'Solicitud de cuenta rechazada';
                registrarAuditoria(accion, `${usuario.nombre} • ${usuario.correo}`);
                mostrarToast(decision === 'aprobada'
                    ? `✓ Cuenta de ${usuario.nombre} aprobada.`
                    : `✓ Solicitud de ${usuario.nombre} rechazada.`);
                renderUsuarios();
            });
        });

        tbodyUsuarios.querySelectorAll('[data-eliminar-usuario]').forEach(btn => {
            btn.addEventListener('click', () => {
                const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
                const usuario = usuarios.find(x => x.id === btn.dataset.eliminarUsuario);
                if (!usuario || usuario.rol === 'admin' || usuario.eliminado === true) return;
                usuario.eliminado = true;
                usuario.activo = false;
                usuario.eliminadaEn = new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
                usuario.motivoEliminacion = 'Cuenta eliminada por Administración';
                guardarStorage(KEYS.USUARIOS, usuarios);
                registrarAuditoria('Eliminación de cuenta', `Cuenta archivada: ${usuario.empresa}`);
                mostrarToast(`✓ Cuenta de ${usuario.empresa} eliminada.`);
                renderUsuarios();
            });
        });

        tbodyUsuarios.querySelectorAll('[data-restaurar-usuario]').forEach(btn => {
            btn.addEventListener('click', () => {
                const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);
                const usuario = usuarios.find(x => x.id === btn.dataset.restaurarUsuario);
                if (!usuario || usuario.eliminado !== true) return;
                usuario.eliminado = false;
                usuario.activo = true;
                usuario.eliminadaEn = '';
                usuario.motivoEliminacion = '';
                guardarStorage(KEYS.USUARIOS, usuarios);
                registrarAuditoria('Restauración de cuenta', `Cuenta restaurada: ${usuario.empresa}`);
                mostrarToast(`✓ Cuenta de ${usuario.empresa} restaurada.`);
                renderUsuarios();
            });
        });

        tbodyUsuarios.querySelectorAll('[data-consultar-usuario]').forEach(btn => {
            btn.addEventListener('click', () => abrirDetalleUsuario(btn.dataset.consultarUsuario));
        });
    }

    /* ---------- 2. VERIFICACIÓN DE EMPRESAS (HU-046) ---------- */
    function renderEmpresas() {
        const tbodyEmp = document.getElementById('tbody-admin-empresas');
        if (!tbodyEmp) return;
        const empresas = leerStorage(KEYS.EMPRESAS, SEMILLA_EMPRESAS_ADM);

        tbodyEmp.innerHTML = empresas.map(e => `
            <tr>
                <td><strong>${CM.esc(e.nombre)}</strong></td>
                <td>${CM.esc(e.ruc)}</td>
                <td>${CM.esc(e.rubro)}<br><small class="text-sm">${CM.esc(e.distrito)}</small></td>
                <td>
                    ${e.verificada
                        ? '<span class="tag-verified">✓ Verificada B2B</span>'
                        : (e.estadoVerificacion === 'rechazada'
                            ? '<span class="tag-status warning">Rechazada</span>'
                            : '<span class="tag-status warning">Pendiente de revisión</span>')
                    }
                </td>
                <td>
                    <div class="cell-actions">
                        <button type="button" class="btn-text" data-editar-emp="${CM.esc(e.id)}">
                            Editar
                        </button>
                        <button type="button" class="btn-text" data-aprobar-emp="${CM.esc(e.id)}" ${e.verificada ? 'disabled' : ''}>
                            Aprobar RUC
                        </button>
                        <button type="button" class="btn-text text-danger" data-revocar-emp="${CM.esc(e.id)}" ${!e.verificada ? 'disabled' : ''}>
                            Revocar
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');

        tbodyEmp.querySelectorAll('[data-aprobar-emp]').forEach(btn => {
            btn.addEventListener('click', () => {
                const empresas = leerStorage(KEYS.EMPRESAS, SEMILLA_EMPRESAS_ADM);
                const idx = empresas.findIndex(x => x.id === btn.dataset.aprobarEmp);
                if (idx !== -1) {
                    empresas[idx].verificada = true;
                    empresas[idx].estadoVerificacion = 'aprobada';
                    guardarStorage(KEYS.EMPRESAS, empresas);
                    registrarAuditoria('Verificación B2B aprobada', `${empresas[idx].nombre} (RUC ${empresas[idx].ruc})`);
                    mostrarToast(`✓ ${empresas[idx].nombre} verificada. Ahora aparece como ✓ Verificada en el Catálogo.`);
                    renderEmpresas();
                }
            });
        });

        tbodyEmp.querySelectorAll('[data-revocar-emp]').forEach(btn => {
            btn.addEventListener('click', () => {
                const empresas = leerStorage(KEYS.EMPRESAS, SEMILLA_EMPRESAS_ADM);
                const idx = empresas.findIndex(x => x.id === btn.dataset.revocarEmp);
                if (idx !== -1) {
                    empresas[idx].verificada = false;
                    empresas[idx].estadoVerificacion = 'pendiente';
                    guardarStorage(KEYS.EMPRESAS, empresas);
                    registrarAuditoria('Verificación B2B revocada', `${empresas[idx].nombre} (RUC ${empresas[idx].ruc})`);
                    mostrarToast(`✓ Verificación revocada para ${empresas[idx].nombre}.`);
                    renderEmpresas();
                }
            });
        });
    }

    /* ---------- 3. CATEGORÍAS Y FACTORES CO2 (HU-044) ---------- */
    function renderCategorias() {
        const tbodyCat = document.getElementById('tbody-admin-categorias');
        if (!tbodyCat) return;
        const cats = leerStorage(KEYS.CATEGORIAS, CM.categorias);

        tbodyCat.innerHTML = cats.map(c => `
            <tr>
                <td><code>${CM.esc(c.id)}</code></td>
                <td><strong>${CM.esc(c.nombre)}</strong></td>
                <td>
                    <label for="fac-${CM.esc(c.id)}" class="sr-only">Factor CO2 de ${CM.esc(c.nombre)}</label>
                    <input type="number" id="fac-${CM.esc(c.id)}" step="0.01" min="0.01"
                           value="${Number(c.factor).toFixed(2)}" data-factor-cat="${CM.esc(c.id)}"
                           style="width:110px; min-height:38px; padding:4px 8px;">
                </td>
                <td>
                    ${c.activa !== false
                        ? '<span class="tag-status success">Activa</span>'
                        : '<span class="tag-unverified">Inactiva</span>'
                    }
                </td>
                <td>
                    <button type="button" class="btn-text" data-toggle-cat="${CM.esc(c.id)}">
                        ${c.activa !== false ? 'Desactivar' : 'Activar'}
                    </button>
                </td>
            </tr>
        `).join('');

        tbodyCat.querySelectorAll('[data-factor-cat]').forEach(inp => {
            inp.addEventListener('change', () => {
                const val = parseFloat(inp.value);
                if (isNaN(val) || val <= 0) return;
                const cats = leerStorage(KEYS.CATEGORIAS, CM.categorias);
                const idx = cats.findIndex(x => x.id === inp.dataset.factorCat);
                if (idx !== -1) {
                    cats[idx].factor = val;
                    guardarStorage(KEYS.CATEGORIAS, cats);
                    registrarAuditoria('Factor CO₂ actualizado', `${cats[idx].nombre}: ${val.toFixed(2)} t CO₂e/t`);
                    mostrarToast(`✓ Factor CO₂ de ${cats[idx].nombre} actualizado a ${val.toFixed(2)}.`);
                }
            });
        });

        tbodyCat.querySelectorAll('[data-toggle-cat]').forEach(btn => {
            btn.addEventListener('click', () => {
                const cats = leerStorage(KEYS.CATEGORIAS, CM.categorias);
                const idx = cats.findIndex(x => x.id === btn.dataset.toggleCat);
                if (idx !== -1) {
                    cats[idx].activa = cats[idx].activa === false ? true : false;
                    guardarStorage(KEYS.CATEGORIAS, cats);
                    registrarAuditoria('Estado de categoría', `${cats[idx].nombre}: ${cats[idx].activa ? 'Activada' : 'Desactivada'}`);
                    mostrarToast(`✓ Categoría ${cats[idx].nombre} ${cats[idx].activa ? 'activada' : 'desactivada'}.`);
                    renderCategorias();
                }
            });
        });
    }

    const formNuevaCat = document.getElementById('form-nueva-categoria');
    formNuevaCat?.addEventListener('submit', (e) => {
        e.preventDefault();
        const nombre = document.getElementById('cat-nombre').value.trim();
        const factor = parseFloat(document.getElementById('cat-factor').value);
        const err = document.getElementById('err-admin-cat');

        if (!nombre || isNaN(factor) || factor <= 0) {
            err.textContent = 'Ingresa un nombre válido y un factor de emisión mayor a 0.';
            return;
        }
        err.textContent = '';

        const cats = leerStorage(KEYS.CATEGORIAS, CM.categorias);
        const id = CM.normalizar(nombre).replace(/[^a-z0-9]+/g, '-');
        if (cats.some(c => c.id === id)) {
            err.textContent = 'Ya existe una categoría con ese identificador.';
            return;
        }

        cats.push({ id, nombre, factor, activa: true });
        guardarStorage(KEYS.CATEGORIAS, cats);
        registrarAuditoria('Nueva categoría creada', `${nombre} (${factor.toFixed(2)} t CO₂e/t)`);
        formNuevaCat.reset();
        mostrarToast(`✓ Categoría "${nombre}" añadida y sincronizada en toda la plataforma.`);
        renderCategorias();
    });

    /* ---------- 4. CONFIGURACIÓN GLOBAL Y AUDITORÍA (HU-047, HU-048) ---------- */
    function cargarConfig() {
        const cfg = CM.leerConfigAdmin();
        const r = document.getElementById('cfg-radio-max');
        const p = document.getElementById('cfg-peso-pdf');
        const ruc = document.getElementById('cfg-ruc-obligatorio');
        if (r) r.value = cfg.radioMax;
        if (p) p.value = cfg.pesoMaxPdf;
        if (ruc) ruc.checked = Boolean(cfg.rucObligatorio);
    }

    document.getElementById('tbody-admin-empresas')?.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-editar-emp]');
        if (!btn) return;
        const e = leerStorage(KEYS.EMPRESAS, SEMILLA_EMPRESAS_ADM).find(x => x.id === btn.dataset.editarEmp);
        if (!e) return;
        document.getElementById('emp-id').value = e.id;
        document.getElementById('emp-nombre').value = e.nombre;
        document.getElementById('emp-ruc').value = e.ruc || '';
        document.getElementById('emp-rubro').value = e.rubro;
        document.getElementById('emp-distrito').value = e.distrito;
        document.getElementById('emp-estado').value = e.estadoVerificacion || (e.verificada ? 'aprobada' : 'pendiente');
        document.getElementById('err-emp-nombre').textContent = '';
        document.getElementById('err-emp-ruc').textContent = '';
        document.getElementById('modal-admin-empresa').showModal();
    });

    document.getElementById('btn-cerrar-emp')?.addEventListener('click', () =>
        document.getElementById('modal-admin-empresa').close());

    document.getElementById('form-admin-empresa')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const nombre = document.getElementById('emp-nombre').value.trim();
        const ruc = document.getElementById('emp-ruc').value.trim();
        const id = document.getElementById('emp-id').value;
        const errNombre = document.getElementById('err-emp-nombre');
        const errRuc = document.getElementById('err-emp-ruc');
        const empresas = leerStorage(KEYS.EMPRESAS, SEMILLA_EMPRESAS_ADM);
        const duplicado = empresas.some((empresa) => empresa.ruc === ruc && empresa.id !== id);
        errNombre.textContent = nombre ? '' : 'Ingresa la razón social.';
        errRuc.textContent = !/^\d{11}$/.test(ruc)
            ? 'El RUC debe tener 11 dígitos.'
            : (duplicado ? 'Ya existe otra empresa con ese RUC.' : '');
        if (errNombre.textContent || errRuc.textContent) return;

        const idx = empresas.findIndex(x => x.id === id);
        if (idx === -1) return;
        const estado = document.getElementById('emp-estado').value;
        Object.assign(empresas[idx], {
            nombre,
            ruc,
            rubro: document.getElementById('emp-rubro').value.trim(),
            distrito: document.getElementById('emp-distrito').value.trim(),
            estadoVerificacion: estado,
            verificada: estado === 'aprobada'
        });
        guardarStorage(KEYS.EMPRESAS, empresas);
        registrarAuditoria('Empresa modificada', `${nombre} • RUC: ${ruc} • estado: ${estado}`);
        document.getElementById('modal-admin-empresa').close();
        mostrarToast('✓ Empresa actualizada.');
        renderEmpresas();
    });

    function setCfgErr(id, msg) {
        const input = document.getElementById(id);
        const err = document.getElementById('err-' + id);
        if (err) err.textContent = msg;
        if (input) input.setAttribute('aria-invalid', String(!!msg));
        return !msg;
    }

    document.getElementById('form-admin-config')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const radioMax = Number(document.getElementById('cfg-radio-max').value);
        const pesoMaxPdf = Number(document.getElementById('cfg-peso-pdf').value);
        const rucObligatorio = document.getElementById('cfg-ruc-obligatorio').checked;

        const ok1 = setCfgErr('cfg-radio-max',
            (!Number.isInteger(radioMax) || radioMax < 5 || radioMax > 200)
                ? 'Ingresa un número entero entre 5 y 200 km.' : '');
        const ok2 = setCfgErr('cfg-peso-pdf',
            (!Number.isInteger(pesoMaxPdf) || pesoMaxPdf < 1 || pesoMaxPdf > 50)
                ? 'Ingresa un número entero entre 1 y 50 MB.' : '');
        if (!ok1 || !ok2) return;

        guardarStorage(KEYS.CONFIG, { radioMax, pesoMaxPdf, rucObligatorio });
        registrarAuditoria('Parámetros globales actualizados', `Radio máx: ${radioMax} km • PDF máx: ${pesoMaxPdf} MB`);
        mostrarToast('✓ Parámetros operativos guardados y aplicados al Catálogo.');
    });

    const TIPOS_AUD = {
        usuarios: /cuenta|usuario|rol|suspensi|reactivaci/i,
        empresas: /verificaci|empresa/i,
        categorias: /categor|factor/i,
        publicaciones: /publicaci|material|lote|recojo|destino|seguimiento/i,
        soporte: /ticket|soporte/i,
        comunicacion: /solicitud|oferta|coordinaci|respuesta a receptor/i,
        config: /par[aá]metros/i
    };

    function renderAuditoria() {
        const tbodyAud = document.getElementById('tbody-admin-auditoria');
        if (!tbodyAud) return;
        const logs = leerStorage(KEYS.AUDITORIA, [
            { fecha: '22/11/2026 08:30', fechaISO: '2026-11-22', usuario: 'Sistema', accion: 'Inicio de sistema', detalle: 'Parámetros iniciales verificados por Administración.' }
        ]);
        const u = (document.getElementById('aud-usuario')?.value || '').trim().toLowerCase();
        const f = document.getElementById('aud-fecha')?.value || '';
        const t = document.getElementById('aud-tipo')?.value || '';

        const res = logs.filter(l =>
            (!u || (l.usuario || 'Sistema').toLowerCase().includes(u)) &&
            (!f || l.fechaISO === f) &&
            (!t || TIPOS_AUD[t].test(l.accion)));

        if (!res.length) {
            tbodyAud.innerHTML = '<tr><td colspan="4">No hay registros de actividad para los criterios seleccionados.</td></tr>';
            return;
        }
        tbodyAud.innerHTML = res.map(l => `
            <tr>
                <td><small>${CM.esc(l.fecha)}</small></td>
                <td>${CM.esc(l.usuario || 'Sistema')}</td>
                <td><strong>${CM.esc((l.accion || '').replace(/\s*\(HU-[^)]*\)/g, ''))}</strong></td>
                <td>${CM.esc(l.detalle)}</td>
            </tr>
        `).join('');
    }

    ['aud-usuario', 'aud-fecha', 'aud-tipo'].forEach(id =>
        document.getElementById(id)?.addEventListener('input', renderAuditoria));
    document.getElementById('aud-limpiar')?.addEventListener('click', () => {
        ['aud-usuario', 'aud-fecha', 'aud-tipo'].forEach(id => { document.getElementById(id).value = ''; });
        renderAuditoria();
    });

       /* ---------- 5. SUPERVISIÓN DE PUBLICACIONES (HU-045) ---------- */
    function nombreEmpresa(id) {
        const e = CM.leerEmpresas().find(x => x.id === id);
        return e ? e.nombre : 'Empresa registrada';
    }

    function renderPublicaciones() {
        const tbody = document.getElementById('tbody-admin-publicaciones');
        if (!tbody) return;
        const lista = CM.leerMateriales();
        tbody.innerHTML = lista.map(m => `
            <tr>
                <td><strong>${CM.esc(m.nombre)}</strong><br><small class="text-sm">${CM.esc(m.tipo)} • ${CM.esc(m.ubicacion)}</small></td>
                <td>${CM.esc(nombreEmpresa(m.empresaId))}</td>
                <td>${CM.esc(CM.formatoCantidad(m))}</td>
                <td>${m.suspendida
                    ? `<span class="tag-status warning">Suspendida</span><br><small class="text-sm">${CM.esc(m.motivoSuspension || '')}</small>`
                    : '<span class="tag-status success">Visible</span>'}</td>
                <td><button type="button" class="btn-text" data-moderar-pub="${CM.esc(m.id)}">Ver detalle / Moderar</button></td>
            </tr>
        `).join('');

        tbody.querySelectorAll('[data-moderar-pub]').forEach(btn => {
            btn.addEventListener('click', () => abrirModeracion(btn.dataset.moderarPub));
        });
    }

    function abrirModeracion(id) {
        const m = CM.leerMateriales().find(x => x.id === id);
        const modal = document.getElementById('modal-admin-pub');
        const cuerpo = document.getElementById('admin-pub-cuerpo');
        if (!m || !modal || !cuerpo) return;

        cuerpo.innerHTML = `
            <dl class="ficha-dl">
                <div><dt>Material</dt><dd>${CM.esc(m.nombre)}</dd></div>
                <div><dt>Empresa</dt><dd>${CM.esc(nombreEmpresa(m.empresaId))}</dd></div>
                <div><dt>Tipo</dt><dd>${CM.esc(m.tipo)}</dd></div>
                <div><dt>Cantidad</dt><dd>${CM.esc(CM.formatoCantidad(m))}</dd></div>
                <div><dt>Condición económica</dt><dd>${CM.esc(CM.formatoPrecio(m))}</dd></div>
                <div><dt>Ubicación</dt><dd>${CM.esc(m.ubicacion)}</dd></div>
                <div><dt>Estado del lote</dt><dd>${CM.esc(m.estado)}</dd></div>
            </dl>
            ${m.infoAdicional ? `<p class="ficha-nota"><strong>Descripción publicada:</strong> ${CM.esc(m.infoAdicional)}</p>` : ''}
            ${m.suspendida ? `
                <div class="cm-coord-resumen" style="margin-top:12px;">
                    <strong>Publicación suspendida.</strong> Motivo: ${CM.esc(m.motivoSuspension || '—')}
                </div>
                <button type="button" class="btn-primary" id="btn-reactivar-pub" style="margin-top:12px;">Reactivar publicación</button>
            ` : `
                <form id="form-suspender-pub" novalidate style="margin-top:12px;">
                    <label for="motivo-pub">Motivo de la suspensión o retiro *</label>
                    <textarea id="motivo-pub" rows="3" placeholder="Ej: La descripción no corresponde al material publicado."></textarea>
                    <span class="error-msg" id="err-motivo-pub" role="alert"></span>
                    <button type="submit" class="btn-primary" style="margin-top:8px;">Suspender publicación</button>
                </form>
            `}
        `;

        cuerpo.querySelector('#form-suspender-pub')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const motivo = cuerpo.querySelector('#motivo-pub').value.trim();
            if (!motivo) {
                cuerpo.querySelector('#err-motivo-pub').textContent = 'Debes registrar el motivo de la suspensión.';
                return;
            }
            cambiarModeracion(id, true, motivo);
        });
        cuerpo.querySelector('#btn-reactivar-pub')?.addEventListener('click', () => cambiarModeracion(id, false, ''));

        modal.showModal();
    }

    function cambiarModeracion(id, suspender, motivo) {
        const lista = CM.leerMateriales();
        const idx = lista.findIndex(x => x.id === id);
        if (idx === -1) return;
        lista[idx].suspendida = suspender;
        lista[idx].motivoSuspension = motivo;
        CM.registrarCambio(lista[idx], suspender
            ? `Publicación suspendida por Administración: ${motivo}`
            : 'Publicación reactivada por Administración');
        CM.guardarMateriales(lista);
        registrarAuditoria(
            suspender ? 'Publicación suspendida' : 'Publicación reactivada',
            suspender ? `${lista[idx].nombre}: ${motivo}` : lista[idx].nombre
        );
        mostrarToast(suspender ? '✓ Publicación suspendida.' : '✓ Publicación reactivada.');
        document.getElementById('modal-admin-pub').close();
        renderPublicaciones();
    }

    document.getElementById('btn-cerrar-admin-pub')?.addEventListener('click', () => {
        document.getElementById('modal-admin-pub').close();
    });

      /* ---------- Crear y editar usuarios (HU-042) ---------- */
    const formUsuario = document.getElementById('form-usuario');

    function limpiarFormUsuario() {
        if (!formUsuario) return;
        formUsuario.reset();
        document.getElementById('usr-password').required = true;
        document.getElementById('usr-permisos-internos').hidden = true;
        document.getElementById('usr-id').value = '';
        document.getElementById('titulo-form-usuario').textContent = 'Crear cuenta de usuario';
        document.getElementById('btn-guardar-usuario').textContent = 'Crear';
        document.getElementById('btn-cancelar-usuario').hidden = true;
        formUsuario.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
    }

    tbodyUsuarios.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-editar-usuario]');
        if (!btn || !formUsuario) return;
        const u = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS).find(x => x.id === btn.dataset.editarUsuario);
        if (!u) return;
        document.getElementById('usr-id').value = u.id;
        document.getElementById('usr-nombre').value = u.nombre;
        document.getElementById('usr-empresa').value = u.empresa;
        document.getElementById('usr-correo').value = u.correo;
        document.getElementById('usr-password').required = false;
        document.getElementById('usr-rol').value = u.rol;
        document.getElementById('usr-verificado').checked = u.verificado === true;
        document.getElementById('usr-permiso-admin').checked = Array.isArray(u.permisos) && u.permisos.includes('administracion');
        document.getElementById('usr-permiso-soporte').checked = Array.isArray(u.permisos) && u.permisos.includes('soporte_tecnico');
        document.getElementById('usr-permisos-internos').hidden = !['admin', 'soporte'].includes(u.rol);
        document.getElementById('titulo-form-usuario').textContent = `Editar cuenta de ${u.nombre}`;
        document.getElementById('btn-guardar-usuario').textContent = 'Guardar cambios';
        document.getElementById('btn-cancelar-usuario').hidden = false;
        formUsuario.scrollIntoView({ behavior: 'smooth', block: 'center' });
        document.getElementById('usr-nombre').focus();
    });

    document.getElementById('btn-cancelar-usuario')?.addEventListener('click', limpiarFormUsuario);

    formUsuario?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('usr-id').value;
        const nombre = document.getElementById('usr-nombre').value.trim();
        const empresa = document.getElementById('usr-empresa').value.trim();
        const correo = document.getElementById('usr-correo').value.trim();
        const password = document.getElementById('usr-password').value;
        const rol = document.getElementById('usr-rol').value;
        const esPersonal = ['admin', 'soporte'].includes(rol);
        const verificado = esPersonal && document.getElementById('usr-verificado').checked;
        const permisos = esPersonal
            ? [
                ...(document.getElementById('usr-permiso-admin').checked ? ['administracion', 'verificar_empresas'] : []),
                ...(document.getElementById('usr-permiso-soporte').checked ? ['soporte_tecnico'] : [])
            ]
            : [];
        const usuarios = leerStorage(KEYS.USUARIOS, SEMILLA_USUARIOS);

        const setErr = (campo, msg) => { document.getElementById('err-usr-' + campo).textContent = msg; return !msg; };
        const correoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
        const correoRepetido = usuarios.some(x => x.correo.toLowerCase() === correo.toLowerCase() && x.id !== id);
        const passwordValido = password.length >= 10;

        const ok = [
            setErr('nombre', nombre ? '' : 'Ingresa el nombre del usuario.'),
            setErr('empresa', empresa ? '' : 'Ingresa la empresa.'),
            setErr('correo', !correoValido ? 'Ingresa un correo válido.' : (correoRepetido ? 'Ya existe una cuenta con ese correo.' : '')),
            setErr('password', (!id || password) && !passwordValido ? 'La contraseña debe tener al menos 10 caracteres.' : '')
        ].every(Boolean);
        if (!ok) return;

        let credencial = {};
        if (password) {
            try {
                credencial = await window.CMAuth.crearCredencial(password);
            } catch (error) {
                setErr('password', error.message || 'No se pudo proteger la contraseña.');
                return;
            }
        }
        if (id) {
            const idx = usuarios.findIndex(x => x.id === id);
            if (idx === -1) return;
            usuarios[idx] = { ...usuarios[idx], nombre, empresa, correo: correo.toLowerCase(), rol, verificado, permisos, ...credencial };
            registrarAuditoria('Usuario modificado', `${nombre} • ${empresa} • ${rol}`);
            mostrarToast(`✓ Cuenta de ${nombre} actualizada.`);
        } else {
            usuarios.push({
                id: 'u' + Date.now(),
                nombre,
                empresa,
                correo: correo.toLowerCase(),
                rol,
                activo: true,
                motivoSuspension: '',
                estadoAprobacion: ['comprador', 'receptor'].includes(rol) ? 'pendiente' : undefined,
                verificado,
                permisos,
                ...credencial
            });
            registrarAuditoria('Cuenta creada', `${nombre} • ${empresa} • ${rol}`);
            mostrarToast(`✓ Cuenta creada para ${nombre}.`);
        }
        guardarStorage(KEYS.USUARIOS, usuarios);
        limpiarFormUsuario();
        renderUsuarios();
        window.CMRol.actualizar();
    });

    document.getElementById('usr-rol')?.addEventListener('change', (event) => {
        const interno = ['admin', 'soporte'].includes(event.target.value);
        document.getElementById('usr-permisos-internos').hidden = !interno;
        if (!interno) {
            document.getElementById('usr-verificado').checked = false;
            document.getElementById('usr-permiso-admin').checked = false;
            document.getElementById('usr-permiso-soporte').checked = false;
        }
    });

    renderUsuarios();
    renderEmpresas();
    renderCategorias();
    cargarConfig();
    renderAuditoria();
    renderPublicaciones();
});