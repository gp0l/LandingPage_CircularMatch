document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-registro');
    const mensaje = document.getElementById('registro-mensaje');
    if (!form || !window.CM) return;

    const usuariosKey = 'cm_adm_usuarios_v1';
    const empresasKey = 'cm_adm_empresas_v1';
    const leerLista = (key) => {
        const raw = localStorage.getItem(key);
        const value = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(value)) throw new Error(`El almacenamiento ${key} no contiene una lista válida.`);
        return value;
    };

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
        const values = {
            nombre: document.getElementById('reg-nombre').value.trim(),
            empresa: document.getElementById('reg-empresa').value.trim(),
            correo: document.getElementById('reg-correo').value.trim().toLowerCase(),
            password: document.getElementById('reg-password').value,
            confirmar: document.getElementById('reg-confirmar').value,
            ruc: document.getElementById('reg-ruc').value.trim(),
            perfil: document.getElementById('reg-perfil').value,
            rubro: document.getElementById('reg-rubro').value.trim(),
            ubicacion: document.getElementById('reg-ubicacion').value.trim()
        };
        let usuarios;
        let empresas;
        try {
            usuarios = leerLista(usuariosKey);
            empresas = leerLista(empresasKey);
        } catch (error) {
            mensaje.textContent = 'No se pudieron leer los registros guardados. Contacta al equipo de soporte antes de volver a intentarlo.';
            mensaje.classList.add('visible', 'error');
            return;
        }
        const cuentaExistente = usuarios.find((u) =>
            String(u.correo || '').toLowerCase() === values.correo
        );
        const reintentoRechazado = Boolean(
            cuentaExistente &&
            cuentaExistente.eliminado !== true &&
            cuentaExistente.estadoAprobacion === 'rechazada' &&
            ['comprador', 'receptor'].includes(cuentaExistente.rol)
        );
        const empresaExistente = reintentoRechazado
            ? empresas.find((e) => e.id === cuentaExistente.empresaId) ||
                empresas.find((e) => window.CM.normalizar(e.nombre) === window.CM.normalizar(cuentaExistente.empresa))
            : null;
        const empresaExistenteId = empresaExistente ? empresaExistente.id : '';
        const errores = {
            nombre: values.nombre ? '' : 'Ingresa el nombre de contacto.',
            empresa: values.empresa ? '' : 'Ingresa la razón social.',
            correo: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.correo) ? '' : 'Ingresa un correo válido.',
            password: values.password.length >= 10 ? '' : 'La contraseña debe tener al menos 10 caracteres.',
            confirmar: values.confirmar && values.confirmar === values.password ? '' : 'Las contraseñas no coinciden.',
            ruc: /^\d{11}$/.test(values.ruc) ? '' : 'El RUC debe tener 11 dígitos.',
            perfil: ['comprador', 'receptor'].includes(values.perfil) ? '' : 'Selecciona Vendedor o Receptor.',
            rubro: values.rubro ? '' : 'Ingresa el rubro de la empresa.',
            ubicacion: values.ubicacion ? '' : 'Ingresa la ubicación de la empresa.'
        };
        if (cuentaExistente && !reintentoRechazado) {
            errores.correo = 'Ya existe una cuenta con ese correo.';
        }
        if (empresas.some((e) =>
            String(e.ruc || '') === values.ruc &&
            (!empresaExistente || e.id !== empresaExistenteId)
        )) {
            errores.ruc = 'Ya existe un registro con ese RUC.';
        }
        Object.keys(errores).forEach((key) => {
            document.getElementById(`err-reg-${key}`).textContent = errores[key];
        });
        if (Object.values(errores).some(Boolean)) return;

        const id = reintentoRechazado ? cuentaExistente.id : `reg-${Date.now()}`;
        const empresaId = empresaExistenteId || `emp-${id}`;
        let credencial;
        try {
            credencial = await window.CMAuth.crearCredencial(values.password);
        } catch (error) {
            mensaje.textContent = error.message || 'No se pudo proteger la contraseña. Inténtalo nuevamente.';
            mensaje.classList.add('visible', 'error');
            return;
        }
        const datosCuenta = {
            ...(reintentoRechazado ? cuentaExistente : {}),
            id,
            nombre: values.nombre,
            empresa: values.empresa,
            empresaId,
            correo: values.correo,
            rol: values.perfil,
            ...credencial,
            activo: true,
            motivoSuspension: '',
            verificado: false,
            estadoAprobacion: 'pendiente',
            estadoAprobacionActualizadoEn: '',
            permisos: []
        };
        if (reintentoRechazado) {
            const indiceCuenta = usuarios.findIndex((u) => u.id === id);
            usuarios[indiceCuenta] = datosCuenta;
        } else {
            usuarios.push(datosCuenta);
        }

        const datosEmpresa = {
            ...(empresaExistente || {}),
            id: empresaId,
            nombre: values.empresa,
            ruc: values.ruc,
            rubro: values.rubro,
            distrito: values.ubicacion,
            verificada: false,
            estadoVerificacion: 'pendiente'
        };
        if (empresaExistente) {
            const indiceEmpresa = empresas.findIndex((e) => e.id === empresaId);
            empresas[indiceEmpresa] = datosEmpresa;
        } else {
            empresas.push(datosEmpresa);
        }
        try {
            localStorage.setItem(usuariosKey, JSON.stringify(usuarios));
            localStorage.setItem(empresasKey, JSON.stringify(empresas));
        } catch (error) {
            mensaje.textContent = 'No se pudo guardar el registro en este navegador. Libera espacio o contacta al equipo de soporte.';
            mensaje.classList.add('visible', 'error');
            return;
        }
        mensaje.textContent = 'Registro enviado. Tu cuenta y la información de tu empresa requieren aprobación de Administración antes de iniciar sesión.';
        if (reintentoRechazado) {
            mensaje.textContent = 'Solicitud reenviada. Administracion debe aprobarla antes de que puedas iniciar sesion.';
        }
        mensaje.classList.remove('error');
        mensaje.classList.add('visible');
        form.reset();
        window.setTimeout(() => location.replace('login.html'), 1600);
    });
});
