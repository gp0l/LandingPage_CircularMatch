/* ==========================================================
   CircularMatch - Datos de ejemplo y utilidades compartidas
   Sincroniza en tiempo real Catálogo, Publicaciones, Soporte
   y Administración mediante localStorage.
   ========================================================== */
(function () {
    'use strict';

    const CM = {};
    CM.VERSION = 3;

    /* ---------- Categorías base (HU-002, HU-044) ---------- */
    CM.categorias = [
        { id: 'metales',   nombre: 'Metales',        factor: 2.10, activa: true },
        { id: 'plasticos', nombre: 'Plásticos',      factor: 1.53, activa: true },
        { id: 'madera',    nombre: 'Madera',         factor: 0.45, activa: true },
        { id: 'carton',    nombre: 'Cartón y papel', factor: 0.85, activa: true }
    ];

    /* ---------- Empresas (HU-007, HU-020, HU-046) ---------- */
    CM.semillaEmpresas = [
        {
            id: 'e1', nombre: 'Metalúrgica Andina S.A.C.', ruc: '20512345671',
            rubro: 'Metalmecánica', ubicacion: 'Ate, Lima', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Fabricación de piezas de acero inoxidable para la industria alimentaria.'
        },
        {
            id: 'e2', nombre: 'AluPerú Industrial S.A.', ruc: '20498765432',
            rubro: 'Fundición y mecanizado de aluminio', ubicacion: 'Callao', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Mecanizado de piezas de aluminio para el sector automotriz y de construcción.'
        },
        {
            id: 'e3', nombre: 'Maderera Sur E.I.R.L.', ruc: '20601234569',
            rubro: 'Carpintería industrial', ubicacion: 'Lurín, Lima', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Producción de pallets y embalajes de madera tratada (NIMF-15).'
        },
        {
            id: 'e4', nombre: 'Recicladora Pacífico S.A.C.', ruc: '20587654321',
            rubro: 'Reciclaje de plásticos', ubicacion: 'Callao', validada: false, estadoVerificacion: 'pendiente',
            descripcion: 'Trituración y lavado de plásticos industriales. Perfil en proceso de validación.'
        },
        {
            id: 'e5', nombre: 'Embalajes Lima S.A.C.', ruc: '20556677884',
            rubro: 'Empaques de cartón', ubicacion: 'Villa El Salvador, Lima', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Fabricación de cajas de cartón corrugado para distribución.'
        },
        {
            id: 'e6', nombre: 'EcoPlast Industrial S.A.', ruc: '20601234987',
            rubro: 'Extrusión y peletizado plástico', ubicacion: 'San Juan de Lurigancho, Lima', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Transformación de polietileno y PET post-industrial en tuberías y perfiles.'
        },
        {
            id: 'e7', nombre: 'Planta Norte S.A.C.', ruc: '20548791234',
            rubro: 'Manufactura industrial', ubicacion: 'Los Olivos, Lima', validada: true, estadoVerificacion: 'aprobada',
            descripcion: 'Planta generadora y receptora de subproductos industriales en Lima Norte.'
        }
    ];

      /* HU-006: categorías de interés y distancia aprox. (km) desde Planta Norte */
    CM.perfilInteres = {
        e1: { categorias: ['metales'],   distanciaKm: 21.0 },
        e2: { categorias: ['metales'],   distanciaKm: 14.5 },
        e3: { categorias: ['madera'],    distanciaKm: 42.0 },
        e4: { categorias: ['plasticos'], distanciaKm: 15.0 },
        e5: { categorias: ['carton'],    distanciaKm: 33.0 },
        e6: { categorias: ['plasticos'], distanciaKm: 17.5 }
    };

    /* ---------- Materiales (HU-001 a HU-005, HU-013 a HU-019) ---------- */
    CM.semillaMateriales = [
        {
            id: 'm1', nombre: 'Retazos de acero inox. 304', categoria: 'metales',
            tipo: 'Acero inoxidable', cantidad: 850, unidad: 'kg',
            precio: { tipo: 'venta', valor: 2.50, unidad: 'kg' },
            estado: 'disponible', ubicacion: 'Ate, Lima', distanciaKm: 4.2, empresaId: 'e1',
            imagen: 'assets/images/acero.jpg', imagenAlt: 'Referencia: retazos de acero inoxidable 304',
            caracteristicas: [
                ['Grado', 'AISI 304'], ['Espesor', '1.5 a 3 mm'],
                ['Forma', 'Retazos de plancha'], ['Acabado', 'Pulido 2B']
            ],
            infoAdicional: 'Material limpio, sin aceites ni residuos de soldadura. Se entrega paletizado.',
            transporte: [
                ['Modalidad', 'Recojo en planta por el vendedor'],
                ['Costo de transporte', 'A cargo del vendedor'],
                ['Horario de recojo', 'Lunes a viernes, 8:00 a 17:00'],
                ['Carga', 'Montacargas disponible en planta']
            ]
        },
        {
            id: 'm2', nombre: 'Viruta de aluminio', categoria: 'metales',
            tipo: 'Aluminio', cantidad: 1.2, unidad: 't',
            precio: { tipo: 'venta', valor: 3.10, unidad: 'kg' },
            estado: 'disponible', ubicacion: 'Callao', distanciaKm: 11.8, empresaId: 'e2',
            imagen: 'assets/images/aluminio.jpg', imagenAlt: 'Referencia: viruta de aluminio',
            caracteristicas: [
                ['Aleación', '6061'], ['Forma', 'Viruta de torneado'],
                ['Humedad', 'Menor al 2 %'], ['Contaminantes', 'Libre de refrigerante']
            ],
            infoAdicional: 'Almacenada en cilindros de 200 kg bajo techo.',
            transporte: [
                ['Modalidad', 'Recojo en planta o envío coordinado'],
                ['Costo de transporte', 'Se acuerda con el proveedor'],
                ['Horario de recojo', 'Lunes a sábado, 9:00 a 16:00'],
                ['Carga', 'Carga manual y montacargas']
            ]
        },
        {
            id: 'm3', nombre: 'Pallets de madera tratada', categoria: 'madera',
            tipo: 'Pallets', cantidad: 140, unidad: 'und',
            precio: { tipo: 'donacion' },
            estado: 'negociacion', ubicacion: 'Lurín, Lima', distanciaKm: 23.5, empresaId: 'e3',
            imagen: 'assets/images/madera.jpg', imagenAlt: 'Referencia: pallets de madera tratada',
            caracteristicas: [
                ['Medida', '1.20 x 1.00 m'], ['Tratamiento', 'NIMF-15'],
                ['Estado', 'Usados, buen estado'], ['Capacidad', 'Hasta 1,000 kg']
            ],
            infoAdicional: 'Donación a quien coordine el recojo completo del lote.',
            transporte: [
                ['Modalidad', 'Recojo en planta por el receptor'],
                ['Costo de transporte', 'A cargo del receptor'],
                ['Horario de recojo', 'Lunes a viernes, 8:00 a 15:00'],
                ['Carga', 'Camión con rampa recomendado']
            ]
        },
        {
            id: 'm4', nombre: 'Hojuelas de PET triturado', categoria: 'plasticos',
            tipo: 'PET', cantidad: 2, unidad: 't',
            precio: { tipo: 'venta', valor: 1.80, unidad: 'kg' },
            estado: 'disponible', ubicacion: 'Callao', distanciaKm: 12.1, empresaId: 'e4',
            icono: '♻', imagenAlt: 'Referencia: hojuelas de PET triturado (sin foto)',
            caracteristicas: [
                ['Resina', 'PET'], ['Tamaño de hojuela', '8 a 12 mm'],
                ['Lavado', 'Sí, con soda cáustica'], ['Color', 'Cristal y verde']
            ],
            infoAdicional: 'Se entrega en sacos de 25 kg.',
            transporte: [
                ['Modalidad', 'Recojo en planta por el vendedor'],
                ['Costo de transporte', 'A cargo del vendedor'],
                ['Horario de recojo', 'Lunes a viernes, 8:00 a 16:00'],
                ['Carga', 'Carga manual']
            ]
        },
        {
            id: 'm5', nombre: 'Cartón corrugado limpio', categoria: 'carton',
            tipo: 'Cartón corrugado', cantidad: 5, unidad: 't',
            precio: { tipo: 'venta', valor: 0.35, unidad: 'kg' },
            estado: 'disponible', ubicacion: 'Villa El Salvador, Lima', distanciaKm: 18.3, empresaId: 'e5',
            icono: '📦', imagenAlt: 'Referencia: cartón corrugado limpio (sin foto)',
            caracteristicas: [
                ['Tipo de onda', 'Doble pared'], ['Presentación', 'Fardos prensados'],
                ['Humedad', 'Menor al 10 %'], ['Contaminantes', 'Sin cinta ni grapas']
            ],
            infoAdicional: 'Fardos de aproximadamente 300 kg.',
            transporte: [
                ['Modalidad', 'Recojo en planta'],
                ['Costo de transporte', 'A cargo del vendedor'],
                ['Horario de recojo', 'Lunes a viernes, 7:00 a 14:00'],
                ['Carga', 'Montacargas disponible']
            ]
        },
        {
            id: 'm6', nombre: 'Retazos de HDPE (tapas y envases)', categoria: 'plasticos',
            tipo: 'HDPE', cantidad: 900, unidad: 'kg',
            precio: null,
            estado: 'disponible', ubicacion: 'Callao', distanciaKm: 12.1, empresaId: 'e4',
            icono: '♻', imagenAlt: 'Referencia: retazos de HDPE (sin foto)',
            caracteristicas: [
                ['Resina', 'HDPE'], ['Forma', 'Tapas y envases triturados'],
                ['Lavado', 'No'], ['Colores', 'Mezclados']
            ],
            infoAdicional: 'Precio a consultar con el proveedor.',
            transporte: [
                ['Modalidad', 'Recojo en planta por el vendedor'],
                ['Costo de transporte', 'A cargo del vendedor'],
                ['Horario de recojo', 'Lunes a viernes, 8:00 a 16:00'],
                ['Carga', 'Carga manual']
            ]
        }
    ];

    /* ---------- Almacenamiento (localStorage con try/catch) ---------- */
    CM.leer = function (clave, porDefecto) {
        try {
            const crudo = localStorage.getItem('cm:' + clave);
            return crudo === null ? porDefecto : JSON.parse(crudo);
        } catch (e) {
            return porDefecto;
        }
    };

    CM.guardar = function (clave, valor) {
        try {
            localStorage.setItem('cm:' + clave, JSON.stringify(valor));
            return true;
        } catch (e) {
            return false;
        }
    };

    const copiar = (x) => JSON.parse(JSON.stringify(x));

    function cargar(clave, semilla) {
        const guardado = CM.leer(clave, null);
        if (CM.leer('version', null) === CM.VERSION && Array.isArray(guardado)) return guardado;
        return copiar(semilla);
    }

    CM.leerMateriales = () => cargar('materiales', CM.semillaMateriales);
    CM.guardarMateriales = (lista) => { CM.guardar('version', CM.VERSION); return CM.guardar('materiales', lista); };

    CM.confirmarEntrega = function (materialId, empresaReceptora) {
        const lista = CM.leerMateriales();
        const material = lista.find(m => m.id === materialId);
        const coordinacion = window.CMComunicacion
            ? window.CMComunicacion.getCoordinacion(materialId)
            : null;

        if (!material) throw new Error('No se encontró el material.');
        if (!coordinacion) throw new Error('Primero debe coordinarse el recojo.');
        if (coordinacion.estado !== 'Recogido') {
            throw new Error('No se puede confirmar la entrega porque el recojo aún no se ha realizado. Registra el recojo como realizado primero.');
        }
        if (material.estado === 'cerrado') throw new Error('La entrega ya fue confirmada.');
        const sesion = CM.getUsuarioSesion();
        if (sesion.rol !== 'receptor' || sesion.empresa !== empresaReceptora) {
            throw new Error('Solo la empresa receptora activa puede confirmar esta entrega.');
        }
        if (coordinacion.empresaReceptora &&
            coordinacion.empresaReceptora !== empresaReceptora) {
            throw new Error('El recojo está coordinado para otra empresa receptora.');
        }
        if (!empresaReceptora || !empresaReceptora.trim()) {
            throw new Error('No se pudo identificar la empresa receptora.');
        }

        const fecha = new Date();
        const fechaRegistro = fecha.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
        material.estado = 'cerrado';
        material.fechaEntrega = fechaRegistro;
        material.confirmacionEntrega = {
            empresa: empresaReceptora.trim(),
            fecha: fechaRegistro
        };
        CM.registrarCambio(material, `Entrega confirmada por ${empresaReceptora.trim()}`);

        if (!CM.guardarMateriales(lista)) {
            throw new Error('No se pudo guardar la confirmación. Inténtalo nuevamente.');
        }
        if (!window.CMComunicacion.actualizarEstadoCoordinacion(materialId, 'Entregado')) {
            throw new Error('No se pudo actualizar el estado del recojo.');
        }
        CM.auditar('Entrega confirmada por receptor', `${material.nombre} → ${empresaReceptora.trim()}`);
        return material.confirmacionEntrega;
    };

    /* ---------- Sincronización con Admin (HU-042 a HU-048) ---------- */
    CM.leerCategorias = function () {
        try {
            const raw = localStorage.getItem('cm_adm_categorias_v1');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length) return parsed;
            }
        } catch (e) { /* fallback */ }
        return copiar(CM.categorias);
    };

    CM.leerCategoriasActivas = function () {
        return CM.leerCategorias().filter(c => c.activa !== false);
    };

    CM.leerEmpresas = function () {
        const base = cargar('empresas', CM.semillaEmpresas);
        try {
            const rawAdm = localStorage.getItem('cm_adm_empresas_v1');
            if (rawAdm) {
                const admList = JSON.parse(rawAdm);
                if (Array.isArray(admList)) {
                    admList.forEach(ae => {
                        const idx = base.findIndex(b => b.id === ae.id || b.ruc === ae.ruc);
                        if (idx !== -1) {
                            base[idx].validada = Boolean(ae.verificada);
                            base[idx].estadoVerificacion = ae.estadoVerificacion || (ae.verificada ? 'aprobada' : 'pendiente');
                        } else {
                            base.push({
                                id: ae.id,
                                nombre: ae.nombre,
                                ruc: ae.ruc,
                                rubro: ae.rubro || 'Industria manufacturera',
                                ubicacion: ae.distrito || 'Lima',
                                validada: Boolean(ae.verificada),
                                estadoVerificacion: ae.estadoVerificacion || (ae.verificada ? 'aprobada' : 'pendiente'),
                                descripcion: 'Empresa registrada en el directorio B2B de CircularMatch.'
                            });
                        }
                    });
                }
            }
        } catch (e) { /* fallback */ }
               return base.map(e => ({ ...e, ...(CM.perfilInteres[e.id] || {}) }));
    };

    CM.guardarEmpresas = (lista) => { CM.guardar('version', CM.VERSION); return CM.guardar('empresas', lista); };

    CM.leerConfigAdmin = function () {
        try {
            const raw = localStorage.getItem('cm_adm_config_v1');
            if (raw) return { radioMax: 50, pesoMaxPdf: 10, rucObligatorio: true, ...JSON.parse(raw) };
        } catch (e) { /* fallback */ }
        return { radioMax: 50, pesoMaxPdf: 10, rucObligatorio: true };
    };

    /* ---------- Sesión dinámica según rol activo (HU-042, HU-043) ---------- */
    CM.getUsuarioSesion = function () {
        const cuenta = window.CMAuth && window.CMAuth.obtenerUsuarioActual();
        if (!cuenta) return null;
        const empresa = cuenta.empresa || 'Empresa sin registrar';
        const partes = empresa.trim().split(/\s+/);
        const iniciales = partes.length >= 2
            ? (partes[0][0] + partes[1][0]).toUpperCase()
            : empresa.slice(0, 2).toUpperCase();
        return {
            ...cuenta,
            empresa,
            activo: cuenta.activo !== false && cuenta.eliminado !== true,
            motivoSuspension: cuenta.eliminado
                ? (cuenta.motivoEliminacion || 'La cuenta fue eliminada.')
                : (cuenta.motivoSuspension || ''),
            iniciales
        };
    };

    CM.usuarioActivoSuspendido = function () {
        const sesion = CM.getUsuarioSesion();
        return sesion ? sesion.activo === false || sesion.eliminado === true : false;
    };

    /* ---------- Utilidades ---------- */
    CM.normalizar = (texto) =>
        String(texto == null ? '' : texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

    CM.esc = (texto) =>
        String(texto == null ? '' : texto)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    CM.formatoCantidad = (m) =>
        `${Number(m.cantidad).toLocaleString('es-PE')} ${m.unidad}`;

    CM.formatoPrecio = (m) => {
        if (!m.precio) return 'Precio no registrado';
        if (m.precio.tipo === 'donacion') return 'Donación';
        return `S/ ${Number(m.precio.valor).toFixed(2)} / ${m.precio.unidad}`;
    };

    CM.valorPrecio = (m) => {
        if (!m.precio) return null;
        return m.precio.tipo === 'donacion' ? 0 : Number(m.precio.valor);
    };
  /* ---------- Historial de cambios por material (HU-028) ---------- */
    CM.registrarCambio = function (material, descripcion) {
        if (!Array.isArray(material.historial)) material.historial = [];
        material.historial.push({
            fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
            descripcion
        });
    };

    /* ---------- Bitácora global de actividad (HU-047) ----------
       Misma clave y forma que usa el panel Admin, de modo que cualquier
       módulo (publicaciones, soporte, comunicación) deja rastro auditable. */
    CM.auditar = function (accion, detalle) {
        try {
            const KEY = 'cm_adm_auditoria_v1';
            let logs = [];
            const raw = localStorage.getItem(KEY);
            if (raw) { const p = JSON.parse(raw); if (Array.isArray(p)) logs = p; }
            const ses = CM.getUsuarioSesion();
            const ahora = new Date();
            logs.unshift({
                fecha: ahora.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
                fechaISO: ahora.toISOString().slice(0, 10),
                usuario: ses ? (ses.nombre || ses.empresa) : 'Sistema',
                accion,
                detalle: detalle || ''
            });
            localStorage.setItem(KEY, JSON.stringify(logs.slice(0, 200)));
        } catch (e) { /* almacenamiento bloqueado: la bitácora es opcional */ }
    };

    CM.iconoCategoria = function (nombreOId) {
        const t = String(nombreOId || '').toLowerCase();
        if (/metal|acero|alumin/.test(t)) return '🔩';
        if (/pl[aá]stic|resina|pet/.test(t)) return '🧴';
        if (/madera|pallet/.test(t)) return '🪵';
        if (/cart[oó]n|papel/.test(t)) return '📦';
        if (/vidrio/.test(t)) return '🫙';
        if (/text|tela/.test(t)) return '🧵';
        return '♻️';
    };

window.CM = CM;

    // =========================================================
    // MENSAJES, SOLICITUDES, COORDINACIÓN Y ALERTAS (HU-009, 021-024, 041)
    // =========================================================
    const STORAGE_KEYS_P2 = {
        MENSAJES: 'cm_mensajes_v1',
        COORDINACIONES: 'cm_coordinaciones_v1',
        ALERTAS: 'cm_alertas_v1',
        INVITACIONES: 'cm_invitaciones_v1'
    };

    const INITIAL_ALERTAS = [
        {
            id: 'alerta-1',
            materialId: 'm1',
            destinatarioRol: 'todos',
            urlDestino: 'catalogo.html?ver=m1',
            textoEnlace: 'Ver material →',
            titulo: 'Nuevo lote disponible: Retazos de acero inox. 304',
            detalle: '850 kg disponibles a 4.2 km de tu planta (Ate, Lima).',
            fecha: '22/11/2026 09:30',
            leida: false
        },
        {
            id: 'alerta-2',
            materialId: 'm2',
            destinatarioRol: 'todos',
            urlDestino: 'catalogo.html?ver=m2',
            textoEnlace: 'Ver material →',
            titulo: 'Coincidencia de categoría: Viruta de aluminio',
            detalle: '1.2 t en Callao • Empresa verificada.',
            fecha: '21/11/2026 16:15',
            leida: false
        }
    ];

    const INITIAL_MENSAJES = {
        'm1': [
            {
                id: 'msg-1',
                tipo: 'consulta',
                remitente: 'Planta Norte S.A.C. (Tú)',
                texto: 'Hola, ¿el acero viene libre de aceites o lubricantes de corte?',
                fecha: '22/11/2026 10:00'
            },
            {
                id: 'msg-2',
                tipo: 'respuesta',
                remitente: 'Metalúrgica Andina S.A.C.',
                texto: 'Sí, los retazos están limpios, secos y apilados en parihuelas listos para carga.',
                fecha: '22/11/2026 10:12'
            }
        ]
    };

    function leerMapaMensajes() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.MENSAJES) || '{}');
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
        } catch (e) { /* reset */ }
        localStorage.setItem(STORAGE_KEYS_P2.MENSAJES, JSON.stringify(INITIAL_MENSAJES));
        return copiar(INITIAL_MENSAJES);
    }

    function initPaso2Storage() {
        try {
            if (!localStorage.getItem(STORAGE_KEYS_P2.ALERTAS)) {
                localStorage.setItem(STORAGE_KEYS_P2.ALERTAS, JSON.stringify(INITIAL_ALERTAS));
            }
            leerMapaMensajes();
            if (!localStorage.getItem(STORAGE_KEYS_P2.COORDINACIONES)) {
                localStorage.setItem(STORAGE_KEYS_P2.COORDINACIONES, JSON.stringify({}));
            }
            if (!localStorage.getItem(STORAGE_KEYS_P2.INVITACIONES)) {
                localStorage.setItem(STORAGE_KEYS_P2.INVITACIONES, JSON.stringify([]));
            }
        } catch (e) { /* storage bloqueado */ }
    }

    initPaso2Storage();

    window.CMComunicacion = {
        getAlertas(rolFiltro = null) {
            const todas = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.ALERTAS) || '[]');
            const disponibles = todas.filter(a =>
                !(a.destinatarioRol === 'admin' && String(a.urlDestino || '').startsWith('soporte.html?ticket='))
            );
            if (!rolFiltro) return disponibles;
            return disponibles.filter(a => !a.destinatarioRol || a.destinatarioRol === 'todos' || a.destinatarioRol === rolFiltro);
        },
        marcarAlertaLeida(alertaId) {
            const alertas = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.ALERTAS) || '[]').map(a =>
                a.id === alertaId ? { ...a, leida: true } : a
            );
            localStorage.setItem(STORAGE_KEYS_P2.ALERTAS, JSON.stringify(alertas));
        },
        agregarAlerta(alerta) {
            const alertas = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.ALERTAS) || '[]');
            alertas.unshift({
                id: 'alerta-' + Date.now(),
                destinatarioRol: 'todos',
                urlDestino: alerta.materialId ? `catalogo.html?ver=${encodeURIComponent(alerta.materialId)}` : 'catalogo.html',
                textoEnlace: 'Ver material →',
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
                leida: false,
                ...alerta
            });
            localStorage.setItem(STORAGE_KEYS_P2.ALERTAS, JSON.stringify(alertas));
        },
        getInvitaciones() {
            return JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.INVITACIONES) || '[]');
        },
        registrarInvitacion(inv) {
            const lista = this.getInvitaciones();
            const nueva = {
                id: 'inv-' + Date.now(),
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
                estado: 'Enviada',
                ...inv
            };
            lista.unshift(nueva);
            localStorage.setItem(STORAGE_KEYS_P2.INVITACIONES, JSON.stringify(lista));
            this.agregarAlerta({
                materialId: inv.materialId || 'm1',
                destinatarioRol: 'receptor',
                urlDestino: 'publicaciones.html',
                textoEnlace: 'Ver invitación →',
                titulo: `Invitación a ofertar: ${inv.materialNombre || 'Lote industrial'}`,
                detalle: `${inv.remitente || 'Planta Norte S.A.C.'} invitó a ${inv.empresaDestino} a enviar propuesta.`
            });
            return nueva;
        },
        getMensajesPorMaterial(materialId) {
            const todos = leerMapaMensajes();
            return Array.isArray(todos[materialId]) ? todos[materialId] : [];
        },
        getMensajes() {
            const todos = leerMapaMensajes();
            return Object.entries(todos).flatMap(([materialId, arr]) =>
                (Array.isArray(arr) ? arr : []).map(m => ({ ...m, materialId }))
            );
        },
        enviarMensaje(materialId, texto, tipo = 'mensaje', remitente = null) {
            const todos = leerMapaMensajes();
            if (!Array.isArray(todos[materialId])) todos[materialId] = [];
            const sesion = CM.getUsuarioSesion();
            const nombreRemitente = remitente || `${sesion.empresa} (Tú)`;

            const nuevo = {
                id: 'msg-' + Date.now(),
                tipo,
                remitente: nombreRemitente,
                texto: String(texto || '').trim(),
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
            };
            todos[materialId].push(nuevo);
            localStorage.setItem(STORAGE_KEYS_P2.MENSAJES, JSON.stringify(todos));
            return nuevo;
        },
          getOfertas(materialId) {
            const todas = JSON.parse(localStorage.getItem('cm_ofertas_v1') || '{}');
            return Array.isArray(todas[materialId]) ? todas[materialId] : [];
        },
        agregarOferta(materialId, oferta) {
            const todas = JSON.parse(localStorage.getItem('cm_ofertas_v1') || '{}');
            if (!Array.isArray(todas[materialId])) todas[materialId] = [];
            const sesion = CM.getUsuarioSesion();
            const nueva = {
                id: 'of-' + Date.now(),
                empresa: sesion.empresa,
                cantidad: Number(oferta.cantidad),
                unidad: oferta.unidad,
                precio: oferta.precio === null ? null : Number(oferta.precio),
                entrega: oferta.entrega,
                fecha: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }),
                estado: 'Recibida'
            };
            todas[materialId].unshift(nueva);
            localStorage.setItem('cm_ofertas_v1', JSON.stringify(todas));
            return nueva;
        },
        getCoordinacion(materialId) {
            const coords = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.COORDINACIONES) || '{}');
            return coords[materialId] || null;
        },
        guardarCoordinacion(materialId, datos) {
            const coords = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.COORDINACIONES) || '{}');
            const existente = coords[materialId] || {};
            const sesion = CM.getUsuarioSesion();
            coords[materialId] = {
                fechaEntrega: datos.fechaEntrega,
                horario: datos.horario,
                condiciones: datos.condiciones,
                empresaReceptora: datos.empresaReceptora ||
                    (sesion.rol === 'receptor' ? sesion.empresa : existente.empresaReceptora) || '',
                estado: existente.estado === 'Recogido' || existente.estado === 'Entregado'
                    ? existente.estado
                    : 'Coordinado',
                ...(existente.fechaRecojoRealizado ? { fechaRecojoRealizado: existente.fechaRecojoRealizado } : {}),
                registradoEn: new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })
            };
            localStorage.setItem(STORAGE_KEYS_P2.COORDINACIONES, JSON.stringify(coords));
            return coords[materialId];
        },
        /* Mantiene el estado del recojo sincronizado (p. ej. «Entregado» al cerrar el lote) */
        actualizarEstadoCoordinacion(materialId, estado) {
            const coords = JSON.parse(localStorage.getItem(STORAGE_KEYS_P2.COORDINACIONES) || '{}');
            if (!coords[materialId]) return null;
            coords[materialId].estado = estado;
            if (estado === 'Recogido') {
                coords[materialId].fechaRecojoRealizado = new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
            } else if (estado === 'Coordinado') {
                delete coords[materialId].fechaRecojoRealizado;
            }
            localStorage.setItem(STORAGE_KEYS_P2.COORDINACIONES, JSON.stringify(coords));
            return coords[materialId];
        }
    };
})();