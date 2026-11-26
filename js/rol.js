/* ==========================================================
   CircularMatch - Selector de Rol y Control de Acceso (HU-042, HU-043)
   Generador (Oferente), Receptor (Comprador), Soporte, Admin.
   ========================================================== */
document.addEventListener('DOMContentLoaded', () => {
    const profileBox = document.querySelector('.user-profile');
    if (!profileBox) return;

    const ROL_KEY = 'cm_rol_activo_v1';
    const rolActual = localStorage.getItem(ROL_KEY) || 'generador';

    // Los datos de sesión vienen de Admin: se escapan antes de insertarlos como HTML
    const escapar = (window.CM && typeof window.CM.esc === 'function')
        ? window.CM.esc
        : (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    window.CMRol = {
        get() {
            return localStorage.getItem(ROL_KEY) || 'generador';
        },
        set(nuevoRol) {
            localStorage.setItem(ROL_KEY, nuevoRol);
            aplicarPermisosYPerfil();
            window.dispatchEvent(new CustomEvent('cm:rol-cambiado', { detail: nuevoRol }));
        }
    };

    const selector = document.createElement('select');
    selector.id = 'cm-rol-selector';
    selector.className = 'cm-rol-select';
    selector.setAttribute('aria-label', 'Cambiar rol activo');
    selector.innerHTML = `
        <option value="generador" ${rolActual === 'generador' ? 'selected' : ''}>Rol: Generador (Oferente)</option>
        <option value="receptor" ${rolActual === 'receptor' ? 'selected' : ''}>Rol: Receptor (Comprador)</option>
        <option value="soporte" ${rolActual === 'soporte' ? 'selected' : ''}>Rol: Soporte técnico</option>
        <option value="admin" ${rolActual === 'admin' ? 'selected' : ''}>Rol: Administrador</option>
    `;

    profileBox.appendChild(selector);

    function aplicarPermisosYPerfil() {
        const rol = window.CMRol.get();
        if (selector.value !== rol) selector.value = rol;

        // 1. Actualizar identidad visual en cabecera según el usuario vinculado al rol
        const sesion = (window.CM && typeof window.CM.getUsuarioSesion === 'function')
            ? window.CM.getUsuarioSesion()
            : { empresa: 'Planta Norte S.A.C.', iniciales: 'PN', activo: true, motivoSuspension: '' };

        const avatar = profileBox.querySelector('.avatar');
        const nombreSpan = profileBox.querySelector('.user-name');
        const nombreEmpresa = sesion.empresa || 'Planta Norte S.A.C.';
        // Avatar: solo la inicial (mayúscula) de la empresa
        if (avatar) avatar.textContent = nombreEmpresa.trim().charAt(0).toUpperCase() || 'P';
        if (nombreSpan) nombreSpan.textContent = nombreEmpresa;

        // 2. HU-043 CA03: Ocultar enlace Admin en navegación si el rol activo no es Administrador
        const navAdminLinks = document.querySelectorAll('.nav a[href*="admin.html"]');
        navAdminLinks.forEach(link => {
            link.hidden = rol !== 'admin';
        });

        // 3. Proteger vista admin.html si el usuario cambia a otro rol
        if (window.location.pathname.includes('admin.html') && rol !== 'admin') {
            const main = document.getElementById('contenido-principal');
            if (main && !document.getElementById('cm-aviso-acceso-admin')) {
                const aviso = document.createElement('section');
                aviso.id = 'cm-aviso-acceso-admin';
                aviso.className = 'content-section';
                aviso.innerHTML = `
                    <div class="empty-state empty-state-alerta" role="alert">
                        <h2>Acceso restringido (HU-043)</h2>
                        <p>El Panel de Administración del Sistema solo está habilitado para cuentas con rol <strong>Administrador</strong>. Selecciona "Rol: Administrador" en la barra superior o vuelve al inicio.</p>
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

        if (suspendido && rol !== 'admin' && mainEl) {
            if (!bloqueoPrevio) {
                const banner = document.createElement('section');
                banner.id = 'cm-bloqueo-suspension';
                banner.className = 'content-section';
                banner.innerHTML = `
                    <div class="empty-state empty-state-peligro" role="alert">
                        <h2>Cuenta empresarial suspendida (HU-042)</h2>
                        <p>La cuenta asociada a <strong>${escapar(sesion.empresa)}</strong> se encuentra temporalmente suspendida por Administración y no puede realizar operaciones en la plataforma.</p>
                        ${sesion.motivoSuspension ? `<p><strong>Motivo registrado:</strong> ${escapar(sesion.motivoSuspension)}</p>` : ''}
                        <p class="text-sm">Cambia de rol en el selector superior o reactiva la cuenta desde el Panel de Administración.</p>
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

    selector.addEventListener('change', (e) => {
        window.CMRol.set(e.target.value);
    });

    aplicarPermisosYPerfil();
});