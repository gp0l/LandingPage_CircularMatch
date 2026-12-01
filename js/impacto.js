/* ==========================================================
   CircularMatch - Panel de Impacto Ambiental y Trazabilidad ESG
   Cubre: HU-025 y HU-033 (panel e indicadores en tiempo real sincronizados con catálogo)
          HU-031 (emisiones evitadas con factores dinámicos)
          HU-026 y HU-027 (búsqueda, filtros por categoría, estado y destino)
          HU-032 (residuos evitados y desglose porcentual por categoría)
          HU-028 y HU-034 (trazabilidad, exportación CSV/PDF y constancia ESG)
          HU-029 y HU-030 (seguimiento de entregas y actualización del seguimiento)
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const tbodyDesglose = document.getElementById('tbody-desglose-impacto');
    if (!tbodyDesglose || !window.CM) return;

    const selectCategoria = document.getElementById('filtro-impacto-categoria');
    const selectEstado = document.getElementById('filtro-impacto-estado');
    const inputTexto = document.getElementById('filtro-impacto-texto');
    const btnLimpiar = document.getElementById('btn-limpiar-impacto');
    const btnExportarCsv = document.getElementById('btn-exportar-impacto-csv');
    const toast = document.getElementById('impacto-toast');

    const kpiToneladas = document.getElementById('kpi-toneladas');
    const kpiToneladasSub = document.getElementById('kpi-toneladas-sub');
    const kpiCo2 = document.getElementById('kpi-co2');
    const kpiCo2Sub = document.getElementById('kpi-co2-sub');
    const kpiLotes = document.getElementById('kpi-lotes');
    const kpiLotesSub = document.getElementById('kpi-lotes-sub');
    const kpiValor = document.getElementById('kpi-valor');
    const kpiValorSub = document.getElementById('kpi-valor-sub');

    const tbodyTrazabilidad = document.getElementById('tbody-trazabilidad-impacto');
    const modalCert = document.getElementById('modal-certificado-esg');
    const certCuerpo = document.getElementById('cert-esg-cuerpo');

    function mostrarToast(msg) {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 3600);
    }

    function convertirAToneladas(m) {
        const cant = Number(m.cantidad) || 0;
        if (m.unidad === 't') return cant;
        if (m.unidad === 'kg') return cant / 1000;
        if (m.unidad === 'und') return (cant * 18) / 1000; // ~18 kg por pallet/unidad
        if (m.unidad === 'm3') return cant * 0.45;
        return cant / 1000;
    }

    function calcularValorSoles(m) {
        if (!m.precio) return 0;
        if (m.precio.tipo === 'donacion') {
            // Ahorro estimado de disposición final en relleno sanitario (S/ 180/t)
            return convertirAToneladas(m) * 180;
        }
        return (Number(m.cantidad) || 0) * (Number(m.precio.valor) || 0);
    }

    function poblarSelectCategorias() {
        if (!selectCategoria) return;
        const cats = CM.leerCategorias();
        const valorActual = selectCategoria.value;
        selectCategoria.innerHTML = `<option value="todas">Todas las categorías</option>` +
            cats.map(c => `<option value="${CM.esc(c.id)}">${CM.esc(c.nombre)}</option>`).join('');
        if ([...selectCategoria.options].some(o => o.value === valorActual)) {
            selectCategoria.value = valorActual;
        }
    }

    function obtenerDatosCalculados() {
        const materiales = CM.leerMateriales();
        const empresas = CM.leerEmpresas();
        const categorias = CM.leerCategorias();

        const catFiltro = selectCategoria ? selectCategoria.value : 'todas';
        const estFiltro = selectEstado ? selectEstado.value : 'todos';
        const textoFiltro = inputTexto ? CM.normalizar(inputTexto.value) : '';

        const filtrados = materiales.filter(m => {
            if (catFiltro !== 'todas' && m.categoria !== catFiltro) return false;
            if (estFiltro === 'cerrado' && m.estado !== 'cerrado') return false;
            if (estFiltro === 'activos' && m.estado === 'cerrado') return false;
                if (textoFiltro) {
                const emp = empresas.find(e => e.id === m.empresaId);
                const bolsa = CM.normalizar([
                    m.nombre, m.tipo, m.ubicacion,
                    emp ? emp.nombre : '',
                    m.destino ? m.destino.texto : ''
                ].join(' '));
                if (!bolsa.includes(textoFiltro)) return false;
            }
            return true;
        });

        let totalToneladas = 0;
        let totalCo2 = 0;
        let totalValor = 0;

        const enriquecidos = filtrados.map(m => {
            const catObj = categorias.find(c => c.id === m.categoria) || { nombre: m.categoria, factor: 1.0 };
            const empObj = empresas.find(e => e.id === m.empresaId) || { nombre: 'Empresa registrada', ruc: '—' };
            const toneladas = convertirAToneladas(m);
            const co2 = toneladas * Number(catObj.factor);
            const valor = calcularValorSoles(m);

            totalToneladas += toneladas;
            totalCo2 += co2;
            totalValor += valor;

            return {
                ...m,
                catNombre: catObj.nombre,
                factor: Number(catObj.factor),
                empresaNombre: empObj.nombre,
                empresaRuc: empObj.ruc,
                toneladas,
                co2,
                valor
            };
        });

        return { enriquecidos, categorias, totalToneladas, totalCo2, totalValor };
    }

    function puedeEditarSeguimiento() {
        const rol = window.CMRol ? window.CMRol.get() : 'comprador';
        return rol === 'comprador' || (window.CMRol && window.CMRol.tienePermiso('administracion'));
    }

    function renderPanel() {
        poblarSelectCategorias();
        const { enriquecidos, categorias, totalToneladas, totalCo2, totalValor } = obtenerDatosCalculados();

        // Actualizar KPIs
        const MSG_SIN_DATOS = 'Datos insuficientes para calcular';
        const MSG_SIN_APROVECHADOS = 'Aún no hay materiales aprovechados (Confirmado = 0)';

        // HU-031/033: sin lotes no se puede calcular; se indica de forma explícita
        if (enriquecidos.length === 0) {
            if (kpiToneladas) kpiToneladas.textContent = '—';
            if (kpiToneladasSub) kpiToneladasSub.textContent = MSG_SIN_DATOS;
            if (kpiCo2) kpiCo2.textContent = '—';
            if (kpiCo2Sub) kpiCo2Sub.textContent = MSG_SIN_DATOS;
            if (kpiLotes) kpiLotes.textContent = '—';
            if (kpiLotesSub) kpiLotesSub.textContent = 'Sin información disponible';
            if (kpiValor) kpiValor.textContent = '—';
            if (kpiValorSub) kpiValorSub.textContent = MSG_SIN_DATOS;
        } else {
            if (kpiToneladas) kpiToneladas.textContent = `${totalToneladas.toFixed(2)} t`;
            // HU-031/032: se distingue lo confirmado (entregado) de lo potencial (en curso)
            const entreg = enriquecidos.filter(x => x.estado === 'cerrado');
            const tonConf = entreg.reduce((a, x) => a + x.toneladas, 0);
            const co2Conf = entreg.reduce((a, x) => a + x.co2, 0);
            // HU-032 esc. 2: mensaje explícito cuando no hay materiales aprovechados
            const avisoSinAprov = entreg.length === 0 ? ` — ${MSG_SIN_APROVECHADOS}` : '';
            if (kpiToneladasSub) kpiToneladasSub.textContent = `Confirmado: ${tonConf.toFixed(2)} t • Potencial: ${(totalToneladas - tonConf).toFixed(2)} t${avisoSinAprov}`;

            if (kpiCo2) kpiCo2.textContent = `${totalCo2.toFixed(2)} t CO₂e`;
            if (kpiCo2Sub) kpiCo2Sub.textContent = `Confirmado: ${co2Conf.toFixed(2)} t • Potencial: ${(totalCo2 - co2Conf).toFixed(2)} t CO₂e${avisoSinAprov}`;

            if (kpiLotes) kpiLotes.textContent = String(enriquecidos.length);
            const cerrados = entreg.length;
            if (kpiLotesSub) kpiLotesSub.textContent = `${cerrados} cerrados • ${enriquecidos.length - cerrados} en curso`;

            if (kpiValor) kpiValor.textContent = `S/ ${totalValor.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
            if (kpiValorSub) kpiValorSub.textContent = `Valorización + ahorro disposición`;
        }

        // Tabla de desglose por categoría (HU-032)
        tbodyDesglose.innerHTML = categorias.map(cat => {
            const itemsCat = enriquecidos.filter(x => x.categoria === cat.id);
            const tonCat = itemsCat.reduce((acc, x) => acc + x.toneladas, 0);
            const co2Cat = itemsCat.reduce((acc, x) => acc + x.co2, 0);
            const pct = totalCo2 > 0 ? ((co2Cat / totalCo2) * 100).toFixed(1) : '0.0';

            return `
                <tr>
                    <td><strong>${CM.esc(cat.nombre)}</strong></td>
                    <td>${Number(cat.factor).toFixed(2)} t CO₂e/t</td>
                    <td>${itemsCat.length}</td>
                    <td>${tonCat.toFixed(2)} t</td>
                    <td><strong>${co2Cat.toFixed(2)} t CO₂e</strong></td>
                    <td><span class="tag-verified">${pct} %</span></td>
                </tr>
            `;
            
            
            
        }).join('');

                // Seguimiento de entregas (HU-029)
        const tbodyEntregas = document.getElementById('tbody-entregas-impacto');
        if (tbodyEntregas) {
            const entregas = enriquecidos
                .map(item => ({ item, coord: window.CMComunicacion ? window.CMComunicacion.getCoordinacion(item.id) : null }))
                .filter(x => x.coord || x.item.estado === 'cerrado');

            tbodyEntregas.innerHTML = entregas.length === 0
                ? '<tr><td colspan="5">No hay entregas registradas para los filtros seleccionados.</td></tr>'
                : entregas.map(({ item, coord }) => `
                    <tr>
                        <td><strong>${CM.esc(item.nombre)}</strong><br><small class="text-sm">${CM.esc(item.empresaNombre)}</small></td>
                        <td>${CM.esc(CM.formatoCantidad(item))}</td>
                        <td>${coord ? `${CM.esc(coord.fechaEntrega)} (${CM.esc(coord.horario)})` : 'No disponible'}</td>
                        <td>${item.fechaEntrega ? CM.esc(item.fechaEntrega) : 'Pendiente'}</td>
                        <td>${item.estado === 'cerrado'
                            ? '<span class="tag-status success">Entregado</span>'
                            : '<span class="tag-status warning">Recojo coordinado</span>'}</td>
                    </tr>
                `).join('');
        }
         

        // Tabla de trazabilidad individual (HU-028)
        if (tbodyTrazabilidad) {
            if (enriquecidos.length === 0) {
                tbodyTrazabilidad.innerHTML = `<tr><td colspan="6">No hay lotes registrados para los filtros seleccionados.</td></tr>`;
                return;
            }
            tbodyTrazabilidad.innerHTML = enriquecidos.map(item => {
                const badgeEst = item.estado === 'cerrado'
                    ? '<span class="tag-status success">Entregado / Cerrado</span>'
                    : item.estado === 'negociacion'
                        ? '<span class="tag-status warning">En negociación</span>'
                        : '<span class="tag-verified">Disponible</span>';

                return `
                    <tr>
                        <td><strong>${CM.esc(item.nombre)}</strong><br><small class="text-sm">${CM.esc(item.catNombre)}</small></td>
                        <td>${CM.esc(item.empresaNombre)}</td>
                        <td>${CM.esc(CM.formatoCantidad(item))} (${item.toneladas.toFixed(2)} t)</td>
                        <td>${badgeEst}</td>
                        <td><strong>${item.co2.toFixed(2)} t CO₂e</strong></td>
                        <td>
                            <button type="button" class="btn-text" data-ver-cert="${CM.esc(item.id)}">
                                Ver constancia ESG
                            </button>
                        </td>
                    </tr>
                `;
            }).join('');

            tbodyTrazabilidad.querySelectorAll('[data-ver-cert]').forEach(btn => {
                btn.addEventListener('click', () => abrirConstancia(btn.dataset.verCert));
            });
        }
    }

    function abrirConstancia(materialId) {
        const { enriquecidos } = obtenerDatosCalculados();
        const item = enriquecidos.find(x => x.id === materialId);
        if (!item || !modalCert || !certCuerpo) return;

        const coord = window.CMComunicacion ? window.CMComunicacion.getCoordinacion(materialId) : null;
        const codigoCert = `CM-ESG-2026-${item.id.toUpperCase()}`;

        certCuerpo.innerHTML = `
            <div class="cm-coord-resumen">
                <strong>Código de trazabilidad: ${CM.esc(codigoCert)}</strong>
                <p style="margin:4px 0 0;">Emitido por CircularMatch — Registro de Economía Circular B2B</p>
            </div>
            <dl class="ficha-dl" style="margin-top:1rem;">
                <div><dt>Empresa generadora</dt><dd>${CM.esc(item.empresaNombre)} (RUC ${CM.esc(item.empresaRuc)})</dd></div>
                <div><dt>Subproducto revalorizado</dt><dd>${CM.esc(item.nombre)} (${CM.esc(item.catNombre)})</dd></div>
                <div><dt>Masa neta desviada</dt><dd>${CM.esc(CM.formatoCantidad(item))} (${item.toneladas.toFixed(2)} toneladas)</dd></div>
                <div><dt>Emisiones evitadas</dt><dd><strong>${item.co2.toFixed(2)} t CO₂e</strong> (Factor ${item.factor.toFixed(2)})</dd></div>
                <div><dt>Ubicación de origen</dt><dd>${CM.esc(item.ubicacion)}</dd></div>
                <div><dt>Estado logístico</dt><dd>${coord ? `Coordinado para ${CM.esc(coord.fechaEntrega)} (${CM.esc(coord.horario)})` : 'En gestión de plataforma'}</dd></div>
                <div><dt>Fecha de entrega</dt><dd>${item.fechaEntrega ? CM.esc(item.fechaEntrega) : 'No disponible'}</dd></div>
                <div><dt>Destino informado</dt><dd>${item.destino ? CM.esc(item.destino.texto) : 'No disponible'}</dd></div>
                   <div><dt>Seguimiento</dt><dd>${item.seguimiento ? `${CM.esc(item.seguimiento.texto)} (${CM.esc(item.seguimiento.fecha)})` : 'Sin notas de seguimiento'}</dd></div>
              </dl>
            <h3 style="margin-top:1rem;">Historial de cambios</h3>
            ${(item.historial && item.historial.length)
                ? `<ul class="lista-simple">${item.historial.map(h => `<li><small>${CM.esc(h.fecha)}</small> — ${CM.esc(h.descripcion)}</li>`).join('')}</ul>`
                : '<p class="text-sm">Sin cambios registrados.</p>'}
                 <h3 style="margin-top:1rem;">Actualizar seguimiento</h3>
            ${!puedeEditarSeguimiento() ? '<p class="cm-aviso-permiso cm-coord-resumen"><strong>Solo lectura:</strong> solo Vendedor o personal con permiso de Administración puede actualizar el seguimiento.</p>' : ''}
            <form id="form-seguimiento" novalidate ${puedeEditarSeguimiento() ? '' : 'hidden'}>
                <label for="seg-destino">Destino del material</label>
                <input type="text" id="seg-destino" value="${CM.esc(item.destino ? item.destino.texto : '')}" placeholder="Ej: Fundición para lingotes">
                <label for="seg-nota" style="display:block; margin-top:8px;">Nota de seguimiento</label>
                <textarea id="seg-nota" rows="2" placeholder="Ej: Entrega verificada en planta receptora">${CM.esc(item.seguimiento ? item.seguimiento.texto : '')}</textarea>
                <span class="error-msg" id="err-seguimiento" role="alert"></span>
                <button type="submit" class="btn-primary" style="margin-top:8px;">Guardar seguimiento</button>
            </form>
            <p class="text-sm" style="margin-top:1rem;">
                Esta constancia respalda la desviación de residuos industriales de disposición final conforme a métricas de reporte de sostenibilidad corporativa (GRI 306).
            </p>
        `;
          certCuerpo.querySelector('#form-seguimiento')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const destinoTxt = certCuerpo.querySelector('#seg-destino').value.trim();
            const notaTxt = certCuerpo.querySelector('#seg-nota').value.trim();
            const err = certCuerpo.querySelector('#err-seguimiento');
            if (!destinoTxt && !notaTxt) {
                err.textContent = 'Ingresa el destino o una nota de seguimiento.';
                return;
            }
            const lista = CM.leerMateriales();
            const idx = lista.findIndex(x => x.id === materialId);
            if (idx === -1) return;
            const ahora = new Date().toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });

            if (destinoTxt && destinoTxt !== (lista[idx].destino ? lista[idx].destino.texto : '')) {
                lista[idx].destino = { texto: destinoTxt, fecha: ahora };
                CM.registrarCambio(lista[idx], `Destino actualizado: ${destinoTxt}`);
            }
            if (notaTxt && notaTxt !== (lista[idx].seguimiento ? lista[idx].seguimiento.texto : '')) {
                lista[idx].seguimiento = { texto: notaTxt, fecha: ahora };
                CM.registrarCambio(lista[idx], `Seguimiento actualizado: ${notaTxt}`);
            }
            CM.guardarMateriales(lista);
            renderPanel();
            abrirConstancia(materialId);
        });
        modalCert.showModal();
    }

    function exportarCSV() {
        const { enriquecidos } = obtenerDatosCalculados();
        if (enriquecidos.length === 0) {
            mostrarToast('No hay registros filtrados para exportar.');
            return;
        }
        const encabezados = ['ID', 'Material', 'Categoria', 'Empresa', 'RUC', 'Cantidad', 'Unidad', 'Toneladas_Eq', 'CO2_Evitado_t', 'Estado'];
        const filas = enriquecidos.map(x => [
            x.id,
            `"${x.nombre.replace(/"/g, '""')}"`,
            `"${x.catNombre}"`,
            `"${x.empresaNombre.replace(/"/g, '""')}"`,
            x.empresaRuc,
            x.cantidad,
            x.unidad,
            x.toneladas.toFixed(3),
            x.co2.toFixed(3),
            x.estado
        ].join(','));

        const csv = '\uFEFF' + [encabezados.join(','), ...filas].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reporte_impacto_circularmatch_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        mostrarToast('✓ Reporte ambiental CSV descargado.');
    }

    selectCategoria?.addEventListener('change', renderPanel);
    selectEstado?.addEventListener('change', renderPanel);
      inputTexto?.addEventListener('input', renderPanel);
    btnLimpiar?.addEventListener('click', () => {
        if (inputTexto) inputTexto.value = '';
        if (selectCategoria) selectCategoria.value = 'todas';
        if (selectEstado) selectEstado.value = 'todos';
        renderPanel();
    });
    btnExportarCsv?.addEventListener('click', exportarCSV);
    document.getElementById('btn-cerrar-cert')?.addEventListener('click', () => modalCert.close());

    renderPanel();
});

document.getElementById('btn-imprimir-impacto')?.addEventListener('click', () => window.print());
