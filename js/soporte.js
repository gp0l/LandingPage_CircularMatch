document.addEventListener('DOMContentLoaded', () => {
    const lista = document.getElementById('lista-incidencias');
    if (!lista || !window.CM || !window.CMRol) return;

    const esSoporte = window.CMRol.tienePermiso('soporte_tecnico');
    if (!esSoporte) return;

    const storageKey = 'cm_tickets_v1';
    const esc = CM.esc;
    const estados = {
        abierto: 'Abierto',
        en_proceso: 'En atención',
        resuelto: 'Resuelto'
    };

    const leerTickets = () => {
        const raw = localStorage.getItem(storageKey);
        const value = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(value)) throw new Error('El almacenamiento de tickets no contiene una lista válida.');
        let migrada = false;
        value.forEach(ticket => {
            if (!Array.isArray(ticket.historial)) ticket.historial = [];
            if (!Array.isArray(ticket.cambiosEstado)) ticket.cambiosEstado = [];
            if (ticket.estado === 'escalado') {
                ticket.estado = 'en_proceso';
                migrada = true;
            }
            if (Object.prototype.hasOwnProperty.call(ticket, 'escalado')) {
                delete ticket.escalado;
                migrada = true;
            }
            if (Object.prototype.hasOwnProperty.call(ticket, 'motivoEscalamiento')) {
                delete ticket.motivoEscalamiento;
                migrada = true;
            }
            ticket.historial.forEach(item => {
                if (item.rol === 'Escalamiento' || /escalad[oa]/i.test(item.mensaje || '')) {
                    item.rol = 'Soporte';
                    item.mensaje = 'El equipo de Soporte Técnico continúa atendiendo este caso.';
                    migrada = true;
                }
            });
            ticket.cambiosEstado.forEach(cambio => {
                if (cambio.de === 'escalado') {
                    cambio.de = 'en_proceso';
                    migrada = true;
                }
                if (cambio.a === 'escalado') {
                    cambio.a = 'en_proceso';
                    migrada = true;
                }
            });
        });
        if (migrada) localStorage.setItem(storageKey, JSON.stringify(value));
        return value;
    };

    const mostrarAlerta = (texto) => {
        const alerta = document.getElementById('soporte-alerta');
        alerta.textContent = texto;
        alerta.classList.add('visible');
        window.setTimeout(() => alerta.classList.remove('visible'), 3500);
    };

    const render = () => {
        let tickets;
        try {
            tickets = leerTickets();
        } catch (error) {
            console.error('No se pudieron cargar los tickets de soporte.', error);
            document.getElementById('soporte-resumen').textContent = 'No se pudo cargar la bandeja de tickets.';
            mostrarAlerta('Error al leer los tickets. Actualiza la página e inténtalo nuevamente.');
            return;
        }

        const resumen = document.getElementById('soporte-resumen');
        resumen.textContent = `${tickets.length} ticket${tickets.length === 1 ? '' : 's'} en la bandeja de Soporte Técnico.`;

        if (!tickets.length) {
            lista.innerHTML = '<li class="empty-state"><p>No hay tickets registrados.</p><p>Los usuarios pueden reportar problemas desde Ayuda.</p></li>';
            return;
        }

        const estadosPermitidos = Object.keys(estados);

        lista.innerHTML = tickets.map(ticket => {
            const estadoActual = ticket.estado;
            const opcionesEstado = estadosPermitidos.map(estado =>
                `<option value="${estado}" ${estadoActual === estado ? 'selected' : ''}>${esc(estados[estado])}</option>`
            ).join('');
            const estadoClase = ticket.estado === 'resuelto'
                ? 'success'
                : 'warning';

            return `
                <li class="ticket-card" data-ticket-id="${esc(ticket.id)}">
                    <div class="ticket-head">
                        <div>
                            <h3>${esc(ticket.id)} — ${esc(ticket.asunto)}</h3>
                            <p class="text-sm">${esc(ticket.categoria)} · Reportado por ${esc(ticket.usuario && ticket.usuario.empresa || 'Usuario')}</p>
                        </div>
                        <span class="tag-status ${estadoClase}">${esc(estados[ticket.estado] || estados.abierto)}</span>
                    </div>
                    <p>${esc(ticket.descripcion)}</p>
                    ${ticket.solucionFinal ? `<p class="ficha-nota ticket-nota"><strong>Solución aplicada:</strong> ${esc(ticket.solucionFinal)}</p>` : ''}
                    <form data-responder="${esc(ticket.id)}" class="support-response">
                        <label for="estado-${esc(ticket.id)}">Estado del ticket</label>
                        <select id="estado-${esc(ticket.id)}" name="estado">${opcionesEstado}</select>
                        <label for="respuesta-${esc(ticket.id)}">Respuesta técnica</label>
                        <textarea id="respuesta-${esc(ticket.id)}" name="respuesta" rows="2" required placeholder="Escribe la respuesta para el usuario."></textarea>
                        <button class="btn-secondary" type="submit">Guardar gestión del ticket</button>
                    </form>
                </li>
            `;
        }).join('');

        const ticketId = new URLSearchParams(window.location.search).get('ticket');
        if (ticketId) {
            const ticketCard = Array.from(lista.querySelectorAll('[data-ticket-id]'))
                .find(card => card.dataset.ticketId === ticketId);
            if (ticketCard) {
                ticketCard.tabIndex = -1;
                ticketCard.focus();
            }
        }
    };

    lista.addEventListener('submit', event => {
        const form = event.target.closest('form[data-responder]');
        if (!form) return;
        event.preventDefault();

        if (!window.CMRol.tienePermiso('soporte_tecnico')) {
            mostrarAlerta('No tienes permisos para gestionar estos tickets.');
            return;
        }

        const respuesta = form.elements.respuesta.value.trim();
        const estado = form.elements.estado.value;
        if (!respuesta) {
            form.elements.respuesta.focus();
            return;
        }

        let tickets;
        try {
            tickets = leerTickets();
        } catch (error) {
            console.error('No se pudieron leer los tickets para guardar la gestión.', error);
            mostrarAlerta('No se pudieron cargar los tickets. Actualiza la página e inténtalo nuevamente.');
            return;
        }

        const ticket = tickets.find(item => item.id === form.dataset.responder);
        if (!ticket) {
            mostrarAlerta('Este ticket ya no está disponible para tu rol. Actualiza la página.');
            render();
            return;
        }
        const sesion = CM.getUsuarioSesion();
        const autor = sesion && sesion.nombre || 'Equipo de Soporte Técnico';
        const rolAutor = 'Soporte';
        const estadoAnterior = ticket.estado;
        const fecha = new Date().toLocaleString('es-PE');

        ticket.historial = Array.isArray(ticket.historial) ? ticket.historial : [];
        ticket.cambiosEstado = Array.isArray(ticket.cambiosEstado) ? ticket.cambiosEstado : [];
        ticket.historial.push({ fecha, autor, rol: rolAutor, mensaje: respuesta });

        if (estadoAnterior !== estado) {
            ticket.cambiosEstado.push({ fecha, de: estadoAnterior, a: estado, por: autor });
            ticket.estado = estado;
            if (estado === 'resuelto') {
                ticket.solucionFinal = respuesta;
                ticket.resueltoTs = Date.now();
            } else {
                ticket.resueltoTs = null;
                ticket.solucionFinal = '';
            }
        } else if (estado === 'resuelto') {
            ticket.solucionFinal = respuesta;
            ticket.resueltoTs = ticket.resueltoTs || Date.now();
        }

        try {
            localStorage.setItem(storageKey, JSON.stringify(tickets));
        } catch (error) {
            console.error('No se pudo guardar la gestión del ticket.', error);
            mostrarAlerta('No se pudo guardar la gestión del ticket en este navegador.');
            return;
        }

        if (CM.auditar) CM.auditar(`Ticket ${ticket.id}: gestión actualizada`, ticket.asunto);
        mostrarAlerta(`Gestión guardada para ${ticket.id}.`);
        render();
    });

    window.addEventListener('storage', event => {
        if (event.key === storageKey || event.key === 'cm_adm_usuarios_v1') window.location.reload();
    });

    render();
});
