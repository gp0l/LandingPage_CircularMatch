/* ==========================================================
   CircularMatch - Sesión y Control de Acceso (HU-042, HU-043)
   Vendedor y Receptor; el personal interno requiere permisos verificados.
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {
    const profileBox = document.querySelector('.user-profile');
    if (!profileBox) return;

    const usuarioActual = () => window.CMAuth.obtenerUsuarioActual();

    // Los datos de sesión vienen de Admin: se escapan antes de insertarlos como HTML
    const escapar = (window.CM && typeof window.CM.esc === 'function')
        ? window.CM.esc
        : (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    window.CMRol = {
        get() {
            const cuenta = usuarioActual();
            return cuenta ? cuenta.rol : '';
        },
        set(nuevoRol) {
            if (nuevoRol !== this.get()) throw new Error('El perfil está vinculado a la cuenta autenticada.');
            aplicarPermisosYPerfil();
        },
        tienePermiso(permiso) {
            const sesion = usuarioActual();
            return Boolean(
                sesion &&
                sesion.activo !== false &&
                sesion.eliminado !== true &&
                sesion.verificado === true &&
                Array.isArray(sesion.permisos) &&
                sesion.permisos.includes(permiso)
            );
        },
        actualizar() {
            aplicarPermisosYPerfil();
        }
    };

    const rolLabel = document.createElement('span');
    rolLabel.className = 'cm-role-label';
    profileBox.appendChild(rolLabel);
    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.className = 'btn-text';
    logoutButton.textContent = 'Cerrar sesión';
    logoutButton.addEventListener('click', () => window.CMAuth.cerrarSesion());
    profileBox.appendChild(logoutButton);

    function aplicarPermisosYPerfil() {
        const sesionActual = usuarioActual();
        if (!sesionActual) return;
        const rol = sesionActual.rol;
        rolLabel.textContent = `Perfil: ${rol === 'admin' ? 'Administración' : rol === 'soporte' ? 'Soporte Técnico' : rol === 'receptor' ? 'Receptor' : 'Vendedor'}`;

        // 1. Actualizar identidad visual en cabecera según el usuario vinculado al rol
        const sesion = (window.CM && typeof window.CM.getUsuarioSesion === 'function')
            ? (window.CM.getUsuarioSesion() || sesionActual)
            : sesionActual;

        const avatar = profileBox.querySelector('.avatar');
        const nombreSpan = profileBox.querySelector('.user-name');
        const nombreEmpresa = sesion.empresa || 'Planta Norte S.A.C.';
        // Avatar: solo la inicial (mayúscula) de la empresa
        if (avatar) avatar.textContent = nombreEmpresa.trim().charAt(0).toUpperCase() || 'P';
        if (nombreSpan) nombreSpan.textContent = nombreEmpresa;

        // 2. HU-043 CA03: Ocultar enlace Admin en navegación si el rol activo no es Administrador
        const tieneAdmin = window.CMRol.tienePermiso('administracion') &&
            window.CMRol.tienePermiso('verificar_empresas');
        const tieneSoporte = window.CMRol.tienePermiso('soporte_tecnico');
        document.querySelectorAll('.nav a[href*="admin.html"]').forEach((link) => { link.hidden = !tieneAdmin; });
        document.querySelectorAll('.nav a[href*="soporte.html"]').forEach((link) => { link.hidden = !tieneSoporte; });
        document.querySelectorAll('.nav a[href*="ayuda.html"]').forEach((link) => { link.hidden = tieneSoporte; });
        document.querySelectorAll('a[href*="registro.html"]').forEach((link) => { link.hidden = true; });

        // 3. Proteger vista admin.html si el usuario cambia a otro rol
        const esRutaAdmin = window.location.pathname.includes('admin.html');
        const esRutaSoporte = window.location.pathname.includes('soporte.html');
        const permisoFaltante = esRutaAdmin ? !tieneAdmin : (esRutaSoporte && !tieneSoporte);
        const main = (esRutaAdmin || esRutaSoporte) ? document.getElementById('contenido-principal') : null;
        if (main) main.hidden = false;
        if (permisoFaltante) {
            if (main && !document.getElementById('cm-aviso-acceso-admin')) {
                const aviso = document.createElement('section');
                aviso.id = 'cm-aviso-acceso-admin';
                aviso.className = 'content-section';
                aviso.innerHTML = `
                    <div class="empty-state empty-state-alerta" role="alert">
                        <h2>Acceso restringido</h2>
                        <p>Esta sección requiere una cuenta activa, verificada y con el permiso correspondiente.</p>
                        <a href="index.html" class="btn-primary">Volver al inicio</a>
                    </div>
                `;
                Array.from(main.children).forEach(ch => { ch.hidden = true; });
                main.appendChild(aviso);
            }
        } else {
            const aviso = document.getElementById('cm-aviso-acceso-admin');
            if (aviso) {
                aviso.remove();
                const main = document.getElementById('contenido-principal');
                if (main) Array.from(main.children).forEach(ch => { ch.hidden = false; });
            }
        }

        // 4. HU-042 CA04: Bloqueo operativo global si la cuenta activa está suspendida
        const mainEl = document.getElementById('contenido-principal');
        const suspendido = window.CM && typeof window.CM.usuarioActivoSuspendido === 'function' && window.CM.usuarioActivoSuspendido();
        const bloqueoPrevio = document.getElementById('cm-bloqueo-suspension');

        if (suspendido && !tieneAdmin && mainEl) {
            if (!bloqueoPrevio) {
                const banner = document.createElement('section');
                banner.id = 'cm-bloqueo-suspension';
                banner.className = 'content-section';
                const estadoCuenta = sesion.eliminado ? 'eliminada' : 'desactivada';
                banner.innerHTML = `
                    <div class="empty-state empty-state-peligro" role="alert">
                        <h2>Acceso bloqueado</h2>
                        <p>La cuenta asociada a <strong>${escapar(sesion.empresa)}</strong> está ${estadoCuenta} por Administración y no puede realizar operaciones en la plataforma.</p>
                        ${sesion.motivoSuspension ? `<p><strong>Motivo registrado:</strong> ${escapar(sesion.motivoSuspension)}</p>` : ''}
                        <p class="text-sm">Contacta a Administración para reactivar la cuenta.</p>
                    </div>
                `;
                Array.from(mainEl.children).forEach(ch => { ch.hidden = true; });
                mainEl.appendChild(banner);
            }
        } else if (bloqueoPrevio) {
            bloqueoPrevio.remove();
            if (mainEl) Array.from(mainEl.children).forEach(ch => { ch.hidden = false; });
        }
    }

    aplicarPermisosYPerfil();
});