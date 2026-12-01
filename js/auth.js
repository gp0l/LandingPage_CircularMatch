(() => {
    'use strict';

    const USERS_KEY = 'cm_adm_usuarios_v1';
    const SESSION_KEY = 'cm_auth_session_v1';
    const SEEDED_KEY = 'cm_demo_accounts_seeded_v1';
    const ITERATIONS = 150000;
    const SESSION_DURATION = 12 * 60 * 60 * 1000;
    const demoAccounts = [
        {
            id: 'u1',
            nombre: 'Alejandro Cumpen',
            empresa: 'Planta Norte S.A.C.',
            correo: 'acumpen@plantanorte.pe',
            rol: 'comprador',
            empresaId: 'e7',
            estadoAprobacion: 'aprobada',
            activo: true,
            motivoSuspension: '',
            passwordSalt: '00112233445566778899aabbccddeeff',
            passwordHash: 'a8d90d8a31a79da896dd848c22f65f1068001fc7dfefd2b865a77a210adfd94d'
        },
        {
            id: 'u2',
            nombre: 'Valeria Paredes',
            empresa: 'EcoPlast Industrial S.A.',
            correo: 'vparedes@ecoplast.pe',
            rol: 'receptor',
            empresaId: 'e6',
            estadoAprobacion: 'aprobada',
            activo: true,
            motivoSuspension: '',
            passwordSalt: '102132435465768798a9bacbdcedfe0f',
            passwordHash: '38076024ded574e0db927e408f0da2dc8f29528398d7f27ebd0c901b6bc10355'
        },
        {
            id: 'u3',
            nombre: 'Laura Gómez',
            empresa: 'Mesa Soporte CircularMatch',
            correo: 'soporte@circularmatch.pe',
            rol: 'soporte',
            activo: true,
            verificado: true,
            permisos: ['soporte_tecnico'],
            motivoSuspension: '',
            passwordSalt: '2031425364758697a8b9cadbecfd0e1f',
            passwordHash: '90f036531dcac21dbe9a335d25982681c3a0896cf4db33001483036297281e3d'
        },
        {
            id: 'u4',
            nombre: 'Roberto Salazar',
            empresa: 'Administración Central',
            correo: 'admin@circularmatch.pe',
            rol: 'admin',
            activo: true,
            verificado: true,
            permisos: ['administracion', 'verificar_empresas'],
            motivoSuspension: '',
            passwordSalt: '30415263748596a7b8c9daebfc0d1e2f',
            passwordHash: '2d7ccd3d426573bb6f1aa99dc36088ffa3b17e6aa3100d2e30b7ba2b3e25b4b1'
        }
    ];

    function leerUsuarios() {
        const raw = localStorage.getItem(USERS_KEY);
        const usuarios = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(usuarios)) throw new Error('El almacenamiento de cuentas no contiene una lista válida.');
        return usuarios;
    }

    function prepararCuentasDemo() {
        const primeraInicializacion = localStorage.getItem(SEEDED_KEY) !== 'true';
        const usuarios = leerUsuarios();
        let huboCambios = false;
        demoAccounts.forEach((demo) => {
            const existente = usuarios.find((cuenta) =>
                cuenta.id === demo.id || String(cuenta.correo || '').toLowerCase() === demo.correo
            );
            if (!existente) {
                if (primeraInicializacion) {
                    usuarios.push(demo);
                    huboCambios = true;
                }
            } else if (String(existente.correo || '').toLowerCase() === demo.correo) {
                if (!existente.passwordHash ||
                    (demo.id === 'u1' && existente.passwordHash === '8cd1cd72554aeff0742e2b66efd9e1b73a785bf269707e44a134318f0259509f')) {
                    existente.passwordSalt = demo.passwordSalt;
                    existente.passwordHash = demo.passwordHash;
                    huboCambios = true;
                }
                ['empresaId', 'estadoAprobacion'].forEach((key) => {
                    if (demo[key] && !existente[key]) {
                        existente[key] = demo[key];
                        huboCambios = true;
                    }
                });
            }
        });
        usuarios.forEach((cuenta) => {
            if (['comprador', 'receptor'].includes(cuenta.rol) && !cuenta.estadoAprobacion) {
                cuenta.estadoAprobacion = 'pendiente';
                huboCambios = true;
            }
        });
        if (huboCambios) localStorage.setItem(USERS_KEY, JSON.stringify(usuarios));
        if (primeraInicializacion) localStorage.setItem(SEEDED_KEY, 'true');
    }

    function hexadecimalABinario(value) {
        const bytes = new Uint8Array(value.length / 2);
        for (let index = 0; index < bytes.length; index += 1) {
            bytes[index] = parseInt(value.slice(index * 2, index * 2 + 2), 16);
        }
        return bytes;
    }

    function binarioAHexadecimal(value) {
        return Array.from(new Uint8Array(value), (byte) => byte.toString(16).padStart(2, '0')).join('');
    }

    async function derivarHash(password, salt) {
        if (!window.crypto || !window.crypto.subtle) {
            throw new Error('Este navegador no permite proteger contraseñas. Abre CircularMatch desde localhost o HTTPS.');
        }
        const key = await window.crypto.subtle.importKey(
            'raw',
            new TextEncoder().encode(password),
            'PBKDF2',
            false,
            ['deriveBits']
        );
        return binarioAHexadecimal(await window.crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt: hexadecimalABinario(salt), iterations: ITERATIONS, hash: 'SHA-256' },
            key,
            256
        ));
    }

    function cuentaAutorizada(cuenta) {
        if (!cuenta || cuenta.activo === false || cuenta.eliminado === true) return false;
        if (cuenta.rol === 'comprador' || cuenta.rol === 'receptor') {
            return cuenta.estadoAprobacion === 'aprobada';
        }
        if (cuenta.rol === 'admin') {
            return cuenta.verificado === true &&
                Array.isArray(cuenta.permisos) &&
                cuenta.permisos.includes('administracion') &&
                cuenta.permisos.includes('verificar_empresas');
        }
        if (cuenta.rol === 'soporte') {
            return cuenta.verificado === true &&
                Array.isArray(cuenta.permisos) &&
                cuenta.permisos.includes('soporte_tecnico');
        }
        return false;
    }

    function obtenerUsuarioActual() {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const sesion = JSON.parse(raw);
        if (!sesion || !sesion.userId || Date.now() - sesion.createdAt > SESSION_DURATION) {
            cerrarDatosSesion();
            return null;
        }
        const usuario = leerUsuarios().find((cuenta) => cuenta.id === sesion.userId);
        if (!cuentaAutorizada(usuario)) {
            cerrarDatosSesion();
            return null;
        }
        return usuario;
    }

    function cerrarDatosSesion() {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem('cm_rol_activo_v1');
        localStorage.removeItem('cm_usuario_activo_id_v1');
    }

    function irA(ruta) {
        const enPages = location.pathname.toLowerCase().includes('/pages/');
        location.replace(enPages ? ruta : `pages/${ruta}`);
    }

    let errorInicializacion = null;
    try {
        prepararCuentasDemo();
    } catch (error) {
        errorInicializacion = error;
        console.error('No se pudieron preparar las cuentas de CircularMatch.', error);
    }

    window.CMAuth = {
        errorInicializacion,
        leerUsuarios,
        obtenerUsuarioActual,
        buscarPorCorreo(correo) {
            return leerUsuarios().find((cuenta) =>
                String(cuenta.correo || '').toLowerCase() === correo.toLowerCase()
            ) || null;
        },
        async verificarContrasena(cuenta, password) {
            if (!cuenta || !cuenta.passwordSalt || !cuenta.passwordHash) return false;
            return (await derivarHash(password, cuenta.passwordSalt)) === cuenta.passwordHash;
        },
        async crearCredencial(password) {
            if (typeof password !== 'string' || password.length < 10) {
                throw new Error('La contraseña debe tener al menos 10 caracteres.');
            }
            if (!window.crypto || !window.crypto.getRandomValues) {
                throw new Error('Este navegador no permite proteger contraseñas. Abre CircularMatch desde localhost o HTTPS.');
            }
            const salt = binarioAHexadecimal(window.crypto.getRandomValues(new Uint8Array(16)));
            return { passwordSalt: salt, passwordHash: await derivarHash(password, salt) };
        },
        puedeIngresar: cuentaAutorizada,
        iniciarSesion(cuenta) {
            if (!cuentaAutorizada(cuenta)) throw new Error('La cuenta está inactiva o no cuenta con permisos verificados.');
            localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: cuenta.id, createdAt: Date.now() }));
            localStorage.setItem('cm_rol_activo_v1', cuenta.rol);
            localStorage.setItem('cm_usuario_activo_id_v1', cuenta.id);
        },
        cerrarSesion() {
            cerrarDatosSesion();
            irA('login.html');
        }
    };

    const page = location.pathname.split('/').pop().toLowerCase();
    const esPublica = page === 'login.html' || page === 'registro.html';
    let usuarioActual = null;
    if (!errorInicializacion) {
        try {
            usuarioActual = obtenerUsuarioActual();
        } catch (error) {
            errorInicializacion = error;
            window.CMAuth.errorInicializacion = error;
            console.error('No se pudo comprobar la sesión de CircularMatch.', error);
        }
    }

    if (esPublica && usuarioActual) {
        irA('index.html');
    } else if (!esPublica && !usuarioActual) {
        irA('login.html');
    } else if (page === 'admin.html' && usuarioActual.rol !== 'admin') {
        irA('index.html');
    } else if (page === 'soporte.html' && usuarioActual.rol !== 'soporte') {
        irA('index.html');
    }
})();
