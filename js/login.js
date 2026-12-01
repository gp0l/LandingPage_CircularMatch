document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-login');
    const mensaje = document.getElementById('login-mensaje');
    if (!form || !window.CMAuth) return;

    if (window.CMAuth.errorInicializacion) {
        mensaje.textContent = 'No se pudieron leer las cuentas guardadas. Contacta al equipo de soporte antes de volver a intentarlo.';
        mensaje.classList.add('visible', 'error');
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        mensaje.textContent = '';
        mensaje.classList.remove('visible', 'error');

        const correo = document.getElementById('login-correo').value.trim().toLowerCase();
        const password = document.getElementById('login-contrasena').value;
        try {
            const cuenta = window.CMAuth.buscarPorCorreo(correo);
            if (!cuenta || !(await window.CMAuth.verificarContrasena(cuenta, password))) {
                throw new Error('El correo o la contraseña no son correctos.');
            }
            if (cuenta.estadoAprobacion === 'pendiente') {
                throw new Error('Tu solicitud está pendiente de aprobación por Administración.');
            }
            if (cuenta.estadoAprobacion === 'rechazada') {
                throw new Error('Tu solicitud fue rechazada. No puedes acceder; corrige los datos y vuelve a enviar el registro si corresponde.');
            }
            if (!window.CMAuth.puedeIngresar(cuenta)) {
                throw new Error('La cuenta está inactiva o no cuenta con permisos verificados.');
            }
            window.CMAuth.iniciarSesion(cuenta);
            location.replace('index.html');
        } catch (error) {
            mensaje.textContent = error.message || 'No se pudo iniciar sesión. Inténtalo nuevamente.';
            mensaje.classList.add('visible', 'error');
        }
    });
});
