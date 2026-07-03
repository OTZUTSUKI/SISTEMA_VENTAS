/**
 * ADMIN_SERVICE - Core Script Administrativo
 * Arquitectura basada en Datos bajo LocalStorage y JS Puro (Vanilla)
 */

// REGISTRO DE ESTRUCTURAS INICIALES Y CONFIGURACIÓN POR DEFECTO
const DEFAULT_CONFIG = {
    businessName: "Impresiones Pro & Servicios",
    direction: "Av. Las Flores 456, Lima - Perú",
    phone: "+51 987 654 321",
    currency: "S/"
};

// VARIABLES DE ESTADO GLOBAL
let database = [];
let appConfig = {};
let currentPeriod = "hoy"; // hoy, semana, mes, anio

// CAPTURA DE COMPONENTES DOM
document.addEventListener("DOMContentLoaded", () => {
    // Inicializaciones
    initStorage();
    initClock();
    runLoader();
    setupRouting();
    setupEventListeners();
    renderDashboard();
});

// 1. CONTROL DE INICIALIZACIÓN Y CONFIGURACIÓN LOCALSTORAGE
function initStorage() {
    // Cargar o crear Base de datos de movimientos
    const savedData = localStorage.getItem("admin_service_db");
    database = savedData ? JSON.parse(savedData) : [];

    // Cargar o crear Configuraciones del negocio
    const savedConfig = localStorage.getItem("admin_service_config");
    if (savedConfig) {
        appConfig = JSON.parse(savedConfig);
    } else {
        appConfig = { ...DEFAULT_CONFIG };
        localStorage.setItem("admin_service_config", JSON.stringify(appConfig));
    }

    // Sincronizar UI institucional estática
    updateInstitutionalUI();
}

function updateInstitutionalUI() {
    document.getElementById("nav-business-name").innerText = appConfig.businessName;
    // Precargar formulario de configuración
    document.getElementById("cfg-name").value = appConfig.businessName;
    document.getElementById("cfg-direction").value = appConfig.direction;
    document.getElementById("cfg-phone").value = appConfig.phone;
}

// 2. PANTALLA DE CARGA (LOADER) AUTOMÁTICA
function runLoader() {
    const loader = document.getElementById("loader-container");
    const app = document.getElementById("app-container");
    
    setTimeout(() => {
        loader.style.opacity = "0";
        loader.style.transition = "opacity 0.4s ease";
        setTimeout(() => {
            loader.classList.add("hidden");
            app.classList.remove("hidden");
        }, 400);
    }, 1500); // 1.5 Segundos de presentación corporativa
}

// 3. RELOJ EN VIVO
function initClock() {
    const clockEl = document.getElementById("live-clock");
    setInterval(() => {
        const now = new Date();
        clockEl.innerText = now.toLocaleTimeString('es-PE');
    }, 1000);
}

// 4. SISTEMA DE ENRUTAMIENTO DE MÓDULOS (SINGLE PAGE APPLICATION)
function setupRouting() {
    const menuItems = document.querySelectorAll(".menu-item");
    const sections = document.querySelectorAll(".module-section");
    const titleEl = document.getElementById("current-module-title");

    menuItems.forEach(item => {
        item.addEventListener("click", () => {
            // Alternar clase activa en menú
            menuItems.forEach(i => i.classList.remove("active"));
            item.classList.add("active");

            // Mostrar sección correspondiente
            const target = item.getAttribute("data-target");
            sections.forEach(sec => sec.classList.remove("active"));
            document.getElementById(target).classList.add("active");

            // Cambiar título de la barra superior
            const spanText = item.querySelector("span").innerText;
            titleEl.innerText = spanText;

            // Acciones colaterales al cambiar de módulo
            if (target === "mod-dashboard") renderDashboard();
            if (target === "mod-registros") renderTableRegistros();
            if (target === "mod-cierre") renderCierreCaja();
            
            // Cerrar sidebar de forma automática en visualizaciones móviles
            if(window.innerWidth <= 768) {
                document.querySelector(".sidebar").classList.add("collapsed");
            }
        });
    });

    // Toggle Sidebar funcional
    document.getElementById("btn-toggle-sidebar").addEventListener("click", () => {
        document.querySelector(".sidebar").classList.toggle("collapsed");
    });
}

// 5. MANEJO DE EVENTOS GENERALES
function setupEventListeners() {
    // Modales: Abrir para nuevo registro
    const btnNuevoTop = document.getElementById("btn-nuevo-registro-top");
    btnNuevoTop.addEventListener("click", () => openFormModal());

    // Cambiar campos dinámicos al mutar el tipo de movimiento
    document.getElementById("reg-tipo").addEventListener("change", (e) => {
        renderDynamicFields(e.target.value);
    });

    // Cerrar Modales
    document.getElementById("btn-close-modal").addEventListener("click", closeFormModal);
    document.getElementById("btn-cancelar-form").addEventListener("click", closeFormModal);
    document.getElementById("btn-close-viewer").addEventListener("click", () => {
        document.getElementById("modal-viewer").classList.add("hidden");
    });

    // Envío del Formulario de Movimientos (Guardar/Editar)
    document.getElementById("form-movimiento").addEventListener("submit", handleFormSubmit);

    // Envío del Formulario de Configuración
    document.getElementById("form-config-business").addEventListener("submit", handleConfigSubmit);

    // Filtros de tiempo en Dashboard
    document.querySelectorAll(".btn-filter").forEach(btn => {
        btn.addEventListener("click", (e) => {
            document.querySelectorAll(".btn-filter").forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            currentPeriod = e.target.getAttribute("data-period");
            renderDashboard();
        });
    });

    // Caja de Búsqueda en la Tabla
    document.getElementById("table-search").addEventListener("input", (e) => {
        renderTableRegistros(e.target.value);
    });

    // Botones de exportación del módulo Datos / Respaldos
    document.getElementById("btn-data-exp-excel").addEventListener("click", exportToExcel);
    document.getElementById("btn-exp-excel-fast").addEventListener("click", exportToExcel);
    document.getElementById("btn-data-exp-json").addEventListener("click", exportToJSON);

    // Procesadores de Importación de archivos
    document.getElementById("input-import-excel").addEventListener("change", importFromExcel);
    document.getElementById("input-import-json").addEventListener("change", importFromJSON);

    // Acciones de Imprimir/PDF desde Visor de Comprobantes
    document.getElementById("btn-viewer-print").addEventListener("click", () => window.print());
    document.getElementById("btn-viewer-pdf").addEventListener("click", exportTicketPDF);

    // Acciones del módulo de Cierre de Caja (ACTUALIZADO)
    document.getElementById("btn-cierre-print").addEventListener("click", imprimirCierreCaja);
    document.getElementById("btn-cierre-pdf").addEventListener("click", exportarCierrePDF);
    document.getElementById("btn-cierre-excel").addEventListener("click", exportToExcel);
    document.getElementById("btn-cierre-json").addEventListener("click", exportToJSON);

    document.getElementById("btn-data-clear").addEventListener("click", limpiarBaseDeDatos);
}

// 6. RENDERIZADO DINÁMICO DE CAMPOS SEGÚN REQUERIMIENTOS EXPLICITOS
function renderDynamicFields(tipo, dataPreset = null) {
    const container = document.getElementById("dynamic-fields-container");
    container.innerHTML = ""; // Limpieza absoluta

    let htmlFields = "";

    // Valores por defecto para inyección (Modo edición o nuevo)
    const cant = dataPreset ? dataPreset.cantidad : "";
    const precio = dataPreset ? dataPreset.precioUnitario : "";
    const subTipo = dataPreset ? dataPreset.subTipo : "Blanco y Negro";
    const prodName = dataPreset ? dataPreset.descripcion : "";

    switch (tipo) {
        case "Copias":
            htmlFields = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="f-cantidad">Cantidad *</label>
                        <input type="number" id="f-cantidad" min="1" value="${cant}" required>
                    </div>
                    <div class="form-group">
                        <label for="f-precio">Precio Unitario (S/) *</label>
                        <input type="number" step="0.01" id="f-precio" value="${precio}" required>
                    </div>
                </div>
            `;
            break;
        case "Impresiones":
            htmlFields = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="f-cantidad">Cantidad *</label>
                        <input type="number" id="f-cantidad" min="1" value="${cant}" required>
                    </div>
                    <div class="form-group">
                        <label for="f-precio">Precio Unitario (S/) *</label>
                        <input type="number" step="0.01" id="f-precio" value="${precio}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label for="f-subtipo">Tipo de Impresión *</label>
                    <select id="f-subtipo" required>
                        <option value="Blanco y Negro" ${subTipo === 'Blanco y Negro' ? 'selected' : ''}>Blanco y Negro</option>
                        <option value="Color" ${subTipo === 'Color' ? 'selected' : ''}>Color</option>
                    </select>
                </div>
            `;
            break;
        case "Escaneos":
            htmlFields = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="f-cantidad">Cantidad *</label>
                        <input type="number" id="f-cantidad" min="1" value="${cant}" required>
                    </div>
                    <div class="form-group">
                        <label for="f-precio">Precio Unitario (S/) *</label>
                        <input type="number" step="0.01" id="f-precio" value="${precio}" required>
                    </div>
                </div>
            `;
            break;
        case "Tipeos":
            htmlFields = `
                <div class="form-row">
                    <div class="form-group">
                        <label for="f-cantidad">Cantidad de Hojas *</label>
                        <input type="number" id="f-cantidad" min="1" value="${cant}" required>
                    </div>
                    <div class="form-group">
                        <label for="f-precio">Precio Unitario (S/) *</label>
                        <input type="number" step="0.01" id="f-precio" value="${precio}" required>
                    </div>
                </div>
            `;
            break;
        case "Venta de Productos":
            htmlFields = `
                <div class="form-group">
                    <label for="f-prodname">Nombre del Producto *</label>
                    <input type="text" id="f-prodname" value="${prodName}" placeholder="Ej. Cuaderno A4, Lapicero Pilot" required>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label for="f-cantidad">Cantidad *</label>
                        <input type="number" id="f-cantidad" min="1" value="${cant}" required>
                    </div>
                    <div class="form-group">
                        <label for="f-precio">Precio Unitario (S/) *</label>
                        <input type="number" step="0.01" id="f-precio" value="${precio}" required>
                    </div>
                </div>
            `;
            break;

        case "Horas de Internet":
            htmlFields = `
                <div class="form-row">
                    <input type="hidden" id="f-cantidad" value="1">
                    
                    <div class="form-group" style="grid-column: span 2;">
                        <label for="f-precio">Monto / Precio Final a Cobrar (S/) *</label>
                        <input type="number" step="0.10" id="f-precio" value="${precio || ''}" placeholder="Ej. 2.00, 1.00, 0.50" required>
                    </div>
                </div>
            `;
            setTimeout(() => {
                // Escuchar el precio escrito para actualizar el total automáticamente
                document.getElementById("f-precio").addEventListener("input", calculateTotalForm);
                calculateTotalForm();
            }, 50);
            break;
    }

    container.innerHTML = htmlFields;

    // Enganchar listeners para el cálculo automático reactivo
    document.getElementById("f-cantidad").addEventListener("input", calculateTotalForm);
    document.getElementById("f-precio").addEventListener("input", calculateTotalForm);
}

// 7. CÁLCULO DE TOTALES INTERNO DEL FORMULARIO
function calculateTotalForm() {
    const cant = parseFloat(document.getElementById("f-cantidad").value) || 0;
    const precio = parseFloat(document.getElementById("f-precio").value) || 0;
    const total = cant * precio;
    document.getElementById("reg-total").value = total.toFixed(2);
}

// 8. CONTROLADORES DE MODAL REGISTRO
function openFormModal(editData = null) {
    const modal = document.getElementById("modal-registro");
    const form = document.getElementById("form-movimiento");
    form.reset();

    if (editData) {
        document.getElementById("modal-title").innerText = "✏️ Editar Registro";
        document.getElementById("reg-id-edit").value = editData.id;
        document.getElementById("reg-tipo").value = editData.tipo;
        document.getElementById("reg-tipo").disabled = true; // No mutar el tipo estructural en edición
        document.getElementById("reg-pago").value = editData.metodoPago;
        document.getElementById("reg-obs").value = editData.observacion;
        
        renderDynamicFields(editData.tipo, editData);
        document.getElementById("reg-total").value = editData.total.toFixed(2);
    } else {
        document.getElementById("modal-title").innerText = "➕ Nuevo Registro";
        document.getElementById("reg-id-edit").value = "";
        document.getElementById("reg-tipo").disabled = false;
        document.getElementById("reg-tipo").value = "Copias";
        renderDynamicFields("Copias");
        document.getElementById("reg-total").value = "0.00";
    }

    modal.classList.remove("hidden");
}

function closeFormModal() {
    document.getElementById("modal-registro").classList.add("hidden");
}

// 9. PROCESAMIENTO CRUD (CREATE / UPDATE / DELETE)
function handleFormSubmit(e) {
    e.preventDefault();

    const idEdit = document.getElementById("reg-id-edit").value;
    const tipo = document.getElementById("reg-tipo").value;
    const cantidad = parseInt(document.getElementById("f-cantidad").value);
    const precioUnitario = parseFloat(document.getElementById("f-precio").value);
    const total = cantidad * precioUnitario;
    const metodoPago = document.getElementById("reg-pago").value;
    const observacion = document.getElementById("reg-obs").value;

    // Determinar descripción limpia según el tipo
    let descripcion = tipo;
    let subTipo = "";
    if (tipo === "Impresiones") {
        subTipo = document.getElementById("f-subtipo").value;
        descripcion = `Impresión (${subTipo})`;
    } else if (tipo === "Venta de Productos") {
        descripcion = document.getElementById("f-prodname").value;
    }

    if (idEdit) {
        // MODO EDICIÓN
        const idx = database.findIndex(r => r.id === idEdit);
        if (idx !== -1) {
            database[idx] = {
                ...database[idx],
                cantidad,
                precioUnitario,
                total,
                metodoPago,
                observacion,
                descripcion,
                subTipo
            };
        }
    } else {
        // MODO NUEVO REGISTRO
        const now = new Date();
        const nuevoRegistro = {
            id: "REG-" + Date.now(),
            fecha: now.toLocaleDateString('es-PE'), // Formato DD/MM/AAAA
            hora: now.toLocaleTimeString('es-PE'),
            timestamp: now.getTime(),
            tipo,
            descripcion,
            subTipo,
            cantidad,
            precioUnitario,
            total,
            metodoPago,
            observacion
        };
        database.unshift(nuevoRegistro);
    }

    // Persistencia absoluta
    saveToStorage();
    closeFormModal();
    
    Swal.fire({
        title: "¡Éxito!",
        text: "Registro procesado correctamente.",
        icon: "success",
        timer: 1500,
        showConfirmButton: false
    });

    // Refrescar vistas en segundo plano
    renderDashboard();
    renderTableRegistros();
}

function deleteRegistro(id) {
    Swal.fire({
        title: "¿Estás completamente seguro?",
        text: "Esta acción eliminará el registro seleccionado de manera permanente.",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#0f1c2e",
        cancelButtonColor: "#ef4444",
        confirmButtonText: "Sí, eliminar",
        cancelButtonText: "Cancelar"
    }).then((result) => {
        if (result.isConfirmed) {
            database = database.filter(r => r.id !== id);
            saveToStorage();
            renderTableRegistros();
            renderDashboard();
            Swal.fire("Eliminado", "El registro ha sido removido de la base de datos.", "success");
        }
    });
}

function saveToStorage() {
    localStorage.setItem("admin_service_db", JSON.stringify(database));
}

// 10. FILTRADO INTELIGENTE DE CRONOLOGÍA (REPORTES)
function getFilteredData(period) {
    const now = new Date();
    return database.filter(item => {
        const itemDate = new Date(item.timestamp);
        switch (period) {
            case "hoy":
                return now.toLocaleDateString('es-PE') === item.fecha;
            case "semana":
                const unaSemanaAtras = now.getTime() - (7 * 24 * 60 * 60 * 1000);
                return item.timestamp >= unaSemanaAtras;
            case "mes":
                return now.getMonth() === itemDate.getMonth() && now.getFullYear() === itemDate.getFullYear();
            case "anio":
                return now.getFullYear() === itemDate.getFullYear();
            default:
                return true;
        }
    });
}

// 11. SISTEMA CORE DE RENDERIZADO: DASHBOARD
function renderDashboard() {
    const data = getFilteredData(currentPeriod);

    // Acumuladores
    let ingresos = 0;
    let copias = 0;
    let impresiones = 0;
    let escaneos = 0;
    let tipeos = 0;
    let productos = 0;
    let efectivo = 0;
    let yape = 0;
    let internet = 0;

    data.forEach(r => {
        ingresos += r.total;
        if (r.tipo === "Copias") copias += r.cantidad;
        if (r.tipo === "Impresiones") impresiones += r.cantidad;
        if (r.tipo === "Escaneos") escaneos += r.cantidad;
        if (r.tipo === "Tipeos") tipeos += r.cantidad;
        if (r.tipo === "Venta de Productos") productos += r.cantidad;
        if (r.tipo === "Horas de Internet") internet += r.cantidad;

        if (r.metodoPago === "Efectivo") efectivo += r.total;
        if (r.metodoPago === "Yape") yape += r.total;
    });

    // Inyectar en Dashboard Dom
    document.getElementById("stat-ingresos").innerText = `S/ ${ingresos.toFixed(2)}`;
    document.getElementById("stat-copias").innerText = copias;
    document.getElementById("stat-impresiones").innerText = impresiones;
    document.getElementById("stat-escaneos").innerText = escaneos;
    document.getElementById("stat-tipeos").innerText = tipeos;
    document.getElementById("stat-productos").innerText = productos;
    document.getElementById("stat-efectivo").innerText = `S/ ${efectivo.toFixed(2)}`;
    document.getElementById("stat-yape").innerText = `S/ ${yape.toFixed(2)}`;

    // Renderizar gráfico proporcional interno
    renderCustomChart(copias, impresiones, escaneos, tipeos, productos);

    // Renderizar lista de actividad reciente (Últimos 5 globales)
    renderRecentActivity();
}

function renderCustomChart(c, i, e, t, p) {
    const container = document.getElementById("chart-bars-container");
    container.innerHTML = "";

    const items = [
        { label: "Copias", val: c },
        { label: "Impres.", val: i },
        { label: "Escan.", val: e },
        { label: "Tipeos", val: t },
        { label: "Prod.", val: p }
    ];

    const maxVal = Math.max(...items.map(o => o.val), 1); // Evitar división por cero

    items.forEach(item => {
        const pct = (item.val / maxVal) * 100;
        const col = document.createElement("div");
        col.className = "chart-column";
        col.innerHTML = `
            <div class="chart-bar-fill" style="height: ${Math.max(pct, 5)}%">
                <span class="chart-bar-value">${item.val}</span>
            </div>
            <span class="chart-label">${item.label}</span>
        `;
        container.appendChild(col);
    });
}

function renderRecentActivity() {
    const list = document.getElementById("recent-activity-list");
    list.innerHTML = "";

    // Tomar los 5 movimientos más recientes de la base general
    const recents = database.slice(0, 5);

    if (recents.length === 0) {
        list.innerHTML = `<li class="empty-list-msg">No hay movimientos registrados en el sistema.</li>`;
        return;
    }

    recents.forEach(r => {
        const li = document.createElement("li");
        li.className = "activity-item";
        li.innerHTML = `
            <div class="act-left">
                <div class="act-dot"></div>
                <div>
                    <span class="act-type">${r.descripcion}</span> <span class="act-time">(${r.hora})</span>
                </div>
            </div>
            <span class="act-amount">S/ ${r.total.toFixed(2)}</span>
        `;
        list.appendChild(li);
    });
}

// 12. RENDEREADO Y BÚSQUEDA DE LA TABLA DE REGISTROS
function renderTableRegistros(filterText = "") {
    const tbody = document.getElementById("table-body-registros");
    tbody.innerHTML = "";

    let filtered = database;
    if (filterText.trim() !== "") {
        const query = filterText.toLowerCase();
        filtered = database.filter(r => 
            r.tipo.toLowerCase().includes(query) || 
            r.descripcion.toLowerCase().includes(query) ||
            r.metodoPago.toLowerCase().includes(query)
        );
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted);">Ningún registro coincide con los criterios.</td></tr>`;
        return;
    }

    filtered.forEach(r => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${r.fecha}</td>
            <td>${r.hora}</td>
            <td><span class="badge badge-tipo">${r.tipo}</span></td>
            <td>${r.descripcion}</td>
            <td>${r.cantidad}</td>
            <td>S/ ${r.precioUnitario.toFixed(2)}</td>
            <td class="text-bold">S/ ${r.total.toFixed(2)}</td>
            <td><span class="badge badge-${r.metodoPago.toLowerCase()}">${r.metodoPago}</span></td>
            <td>
                <button class="btn-action btn-act-view" onclick="viewRegistro('${r.id}')" title="Ver Comprobante"><i class="fa-solid fa-eye"></i></button>
                <button class="btn-action btn-act-edit" onclick="editRegistro('${r.id}')" title="Editar"><i class="fa-solid fa-pen-to-square"></i></button>
                <button class="btn-action btn-act-delete" onclick="deleteRegistro('${r.id}')" title="Eliminar"><i class="fa-solid fa-trash-can"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Funciones globales puenteadas para los botones inline de la tabla
window.viewRegistro = function(id) {
    const r = database.find(item => item.id === id);
    if (!r) return;

    // Sincronizar metadatos del negocio en el comprobante
    document.querySelector(".t-business-name").innerText = appConfig.businessName;
    document.querySelector(".t-business-dir").innerText = appConfig.direction || "Dirección no especificada";
    document.querySelector(".t-business-tel").innerText = appConfig.phone ? `Tel: ${appConfig.phone}` : "";

    // Sincronizar datos de la boleta
    document.getElementById("v-fecha").innerText = r.fecha;
    document.getElementById("v-hora").innerText = r.hora;
    document.getElementById("v-tipo").innerText = r.tipo;
    document.getElementById("v-desc").innerText = r.descripcion + (r.observacion ? ` [Nota: ${r.observacion}]` : "");
    document.getElementById("v-cant").innerText = r.cantidad;
    document.getElementById("v-precio").innerText = `S/ ${r.precioUnitario.toFixed(2)}`;
    document.getElementById("v-total").innerText = `S/ ${r.total.toFixed(2)}`;
    document.getElementById("v-pago").innerText = r.metodoPago;

    document.getElementById("modal-viewer").classList.remove("hidden");
};

window.editRegistro = function(id) {
    const r = database.find(item => item.id === id);
    if (r) openFormModal(r);
};

// 13. MÓDULO: CIERRE DE CAJA (CONSOLIDADO HISTÓRICO)
function renderCierreCaja() {
    let copias = 0, impresiones = 0, escaneos = 0, tipeos = 0, productos = 0; internet = 0;
    let efectivo = 0, yape = 0, general = 0;

    database.forEach(r => {
        general += r.total;
        if (r.tipo === "Copias") copias += r.cantidad;
        if (r.tipo === "Impresiones") impresiones += r.cantidad;
        if (r.tipo === "Escaneos") escaneos += r.cantidad;
        if (r.tipo === "Tipeos") tipeos += r.cantidad;
        if (r.tipo === "Venta de Productos") productos += r.cantidad;
        if (r.tipo === "Horas de Internet") internet += r.cantidad;

        if (r.metodoPago === "Efectivo") efectivo += r.total;
        if (r.metodoPago === "Yape") yape += r.total;
    });

    document.getElementById("c-copias").innerText = copias;
    document.getElementById("c-impresiones").innerText = impresiones;
    document.getElementById("c-escaneos").innerText = escaneos;
    document.getElementById("c-tipeos").innerText = tipeos;
    document.getElementById("c-productos").innerText = productos;
    document.getElementById("c-efectivo").innerText = `S/ ${efectivo.toFixed(2)}`;
    document.getElementById("c-yape").innerText = `S/ ${yape.toFixed(2)}`;
    document.getElementById("c-general").innerText = `S/ ${general.toFixed(2)}`;
}

// 14. EXPORTACIÓN E IMPORTACIÓN DE ARCHIVOS (EXCEL / JSON)
function exportToExcel() {
    if (database.length === 0) {
        Swal.fire("Sin datos", "No existen registros para exportar.", "info");
        return;
    }
    // Mapeo estructurado para limpieza en Excel
    const rows = database.map(r => ({
        Fecha: r.fecha,
        Hora: r.hora,
        Tipo: r.tipo,
        Descripción: r.descripcion,
        Cantidad: r.cantidad,
        Precio_Unitario_Soles: r.precioUnitario,
        Total_Soles: r.total,
        Método_Pago: r.metodoPago,
        Observación: r.observacion || ""
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Registros Comerciales");
    XLSX.writeFile(workbook, `Reporte_ADMIN_SERVICE_${Date.now()}.xlsx`);
}

function exportToJSON() {
    if (database.length === 0) {
        Swal.fire("Sin datos", "No existen registros para respaldar.", "info");
        return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(database, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `Backup_ADMIN_SERVICE_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
}

function importFromExcel(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const data = new Uint8Array(evt.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet);

            // Reconstrucción tipada hacia el formato interno
            database = jsonData.map((r, index) => ({
                id: "REG-IMP-" + (Date.now() + index),
                fecha: r.Fecha || new Date().toLocaleDateString('es-PE'),
                hora: r.Hora || new Date().toLocaleTimeString('es-PE'),
                timestamp: Date.now() - (index * 1000),
                tipo: r.Tipo || "Copias",
                descripcion: r.Descripción || "",
                subTipo: "",
                cantidad: parseInt(r.Cantidad) || 1,
                precioUnitario: parseFloat(r.Precio_Unitario_Soles) || 0,
                total: parseFloat(r.Total_Soles) || 0,
                metodoPago: r.Método_Pago || "Efectivo",
                observacion: r.Observación || ""
            }));

            saveToStorage();
            Swal.fire("Éxito", "Base de datos restaurada correctamente desde Excel.", "success");
            renderTableRegistros();
        } catch (err) {
            Swal.fire("Error", "El archivo de Excel no cuenta con el formato requerido por el sistema.", "error");
        }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = ""; // Reset file input
}

function importFromJSON(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const parsed = JSON.parse(evt.target.result);
            if (Array.isArray(parsed)) {
                database = parsed;
                saveToStorage();
                Swal.fire("Éxito", "Estructura JSON restaurada correctamente.", "success");
                renderTableRegistros();
            } else {
                throw new Error();
            }
        } catch (err) {
            Swal.fire("Error", "El archivo JSON no es un respaldo estructural válido.", "error");
        }
    };
    reader.readAsText(file);
    e.target.value = ""; // Reset file input
}

// 15. CONFIGURACIÓN DEL NEGOCIO
function handleConfigSubmit(e) {
    e.preventDefault();
    appConfig.businessName = document.getElementById("cfg-name").value;
    appConfig.direction = document.getElementById("cfg-direction").value;
    appConfig.phone = document.getElementById("cfg-phone").value;

    localStorage.setItem("admin_service_config", JSON.stringify(appConfig));
    updateInstitutionalUI();

    Swal.fire("Configuración Guardada", "Los datos institucionales han sido actualizados en la raíz.", "success");
}

// 16. EXPORTAR PDF COMPROBANTE CON JSPDF
function exportTicketPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [80, 150] // Formato POS Térmico estándar de 80mm
    });

    // Leer campos desde el DOM actualizados por viewRegistro
    const bName = appConfig.businessName;
    const bDir = appConfig.direction || "Dirección no especificada";
    const bTel = appConfig.phone ? `Tel: ${appConfig.phone}` : "";
    const fecha = document.getElementById("v-fecha").innerText;
    const hora = document.getElementById("v-hora").innerText;
    const tipo = document.getElementById("v-tipo").innerText;
    const desc = document.getElementById("v-desc").innerText;
    const cant = document.getElementById("v-cant").innerText;
    const precio = document.getElementById("v-precio").innerText;
    const total = document.getElementById("v-total").innerText;
    const pago = document.getElementById("v-pago").innerText;

    // Generar diseño en coordenadas mm
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(12);
    doc.text(bName, 40, 10, { align: "center" });
    
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(8);
    doc.text(bDir, 40, 15, { align: "center" });
    if(bTel) doc.text(bTel, 40, 19, { align: "center" });
    
    doc.text("---------------------------------------------------------", 40, 23, { align: "center" });
    
    doc.text(`Fecha: ${fecha}`, 10, 28);
    doc.text(`Hora: ${hora}`, 10, 32);
    doc.text(`Operación: ${tipo}`, 10, 36);
    
    doc.text("---------------------------------------------------------", 40, 41, { align: "center" });
    doc.text("Descripción:", 10, 46);
    
    doc.setFontSize(7);
    // Dividir líneas para evitar desbordes en texto de descripción largo
    const splitDesc = doc.splitTextToSize(desc, 60);
    doc.text(splitDesc, 10, 50);
    
    let currentY = 52 + (splitDesc.length * 3);
    doc.setFontSize(8);
    doc.text("---------------------------------------------------------", 40, currentY, { align: "center" });
    currentY += 5;
    
    doc.text(`Cant: ${cant}`, 10, currentY);
    doc.text(`P. Unit: ${precio}`, 30, currentY);
    doc.setFont("Helvetica", "bold");
    doc.text(`Total: ${total}`, 55, currentY);
    
    doc.setFont("Helvetica", "normal");
    currentY += 5;
    doc.text("---------------------------------------------------------", 40, currentY, { align: "center" });
    currentY += 5;
    doc.text(`Método de Pago: ${pago}`, 10, currentY);
    
    currentY += 10;
    doc.setFont("Helvetica", "italic");
    doc.text("¡Gracias por su preferencia!", 40, currentY, { align: "center" });

    // Descarga automática del flujo del archivo PDF
    doc.save(`Ticket_${tipo.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
}

// ==========================================
// FUNCIONES REALES PARA CIERRE DE CAJA
// ==========================================

function obtenerTotalesCierre() {
    let copias = 0, impresiones = 0, escaneos = 0, tipeos = 0, productos = 0; internet = 0;
    let efectivo = 0, yape = 0, general = 0;

    database.forEach(r => {
        general += r.total;
        if (r.tipo === "Copias") copias += r.cantidad;
        if (r.tipo === "Impresiones") impresiones += r.cantidad;
        if (r.tipo === "Escaneos") escaneos += r.cantidad;
        if (r.tipo === "Tipeos") tipeos += r.cantidad;
        if (r.tipo === "Venta de Productos") productos += r.cantidad;

        if (r.metodoPago === "Efectivo") efectivo += r.total;
        if (r.metodoPago === "Yape") yape += r.total;
    });

    return { copias, impresiones, escaneos, tipeos, productos, efectivo, yape, general };
}

function imprimirCierreCaja() {
    const t = obtenerTotalesCierre();
    const ahora = new Date();
    
    // Crear un contenedor temporal oculto exclusivo para impresión limpia
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
        <head>
            <title>Cierre de Caja - ADMIN_SERVICE</title>
            <style>
                body { font-family: 'Courier New', Courier, monospace; width: 70mm; margin: 0 auto; padding: 10px; color: #000; }
                .text-center { text-align: center; }
                .text-right { text-align: right; }
                h2 { margin: 5px 0; font-size: 16px; }
                p { margin: 3px 0; font-size: 12px; }
                .divider { border-top: 1px dashed #000; margin: 10px 0; }
                .item { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 5px; }
                .total { font-weight: bold; font-size: 14px; }
            </style>
        </head>
        <body>
            <div class="text-center">
                <h2>${appConfig.businessName.toUpperCase()}</h2>
                <p>REPORTE DE CIERRE DE CAJA</p>
                <p>Fecha: ${ahora.toLocaleDateString('es-PE')}</p>
                <p>Hora: ${ahora.toLocaleTimeString('es-PE')}</p>
            </div>
            <div class="divider"></div>
            <div class="item"><span>Total Copias:</span><span>${t.copias}</span></div>
            <div class="item"><span>Total Impresiones:</span><span>${t.impresiones}</span></div>
            <div class="item"><span>Total Escaneos:</span><span>${t.escaneos}</span></div>
            <div class="item"><span>Total Tipeos:</span><span>${t.tipeos}</span></div>
            <div class="item"><span>Total Productos:</span><span>${t.productos}</span></div>
            <div class="divider"></div>
            <div class="item"><span>Total Efectivo:</span><span>S/ ${t.efectivo.toFixed(2)}</span></div>
            <div class="item"><span>Total Yape:</span><span>S/ ${t.yape.toFixed(2)}</span></div>
            <div class="divider"></div>
            <div class="item total"><span>TOTAL GENERAL:</span><span>S/ ${t.general.toFixed(2)}</span></div>
            <div class="divider"></div>
            <p class="text-center" style="font-size: 10px; margin-top: 20px;">Fin del Reporte<br>ADMIN_SERVICE 2026</p>
            <script>
                window.onload = function() { window.print(); window.close(); }
            </script>
        </body>
        </html>
    `);
    printWindow.document.close();
}

function exportarCierrePDF() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
        Swal.fire("Error", "La librería de PDF no está disponible.", "error");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [80, 140] // Formato ticket de 80mm
    });

    const t = obtenerTotalesCierre();
    const ahora = new Date();

    doc.setFont("Helvetica", "bold");
    doc.setFontSize(12);
    doc.text(appConfig.businessName, 40, 10, { align: "center" });
    
    doc.setFontSize(9);
    doc.text("REPORTE DE CIERRE DE CAJA", 40, 15, { align: "center" });
    
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Fecha: ${ahora.toLocaleDateString('es-PE')}   Hora: ${ahora.toLocaleTimeString('es-PE')}`, 40, 20, { align: "center" });
    doc.text("---------------------------------------------------------", 40, 24, { align: "center" });

    // Cantidades
    doc.text(`Total Copias:`, 10, 30); doc.text(`${t.copias}`, 70, 30, { align: "right" });
    doc.text(`Total Impresiones:`, 10, 35); doc.text(`${t.impresiones}`, 70, 35, { align: "right" });
    doc.text(`Total Escaneos:`, 10, 40); doc.text(`${t.escaneos}`, 70, 40, { align: "right" });
    doc.text(`Total Tipeos:`, 10, 45); doc.text(`${t.tipeos}`, 70, 45, { align: "right" });
    doc.text(`Total Productos:`, 10, 50); doc.text(`${t.productos}`, 70, 50, { align: "right" });
    
    doc.text("---------------------------------------------------------", 40, 55, { align: "center" });
    
    // Métodos de pago
    doc.text(`Total Efectivo:`, 10, 61); doc.text(`S/ ${t.efectivo.toFixed(2)}`, 70, 61, { align: "right" });
    doc.text(`Total Yape:`, 10, 66); doc.text(`S/ ${t.yape.toFixed(2)}`, 70, 66, { align: "right" });
    
    doc.text("---------------------------------------------------------", 40, 71, { align: "center" });
    
    // Gran Total
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(10);
    doc.text(`TOTAL GENERAL:`, 10, 78); doc.text(`S/ ${t.general.toFixed(2)}`, 70, 78, { align: "right" });
    
    doc.setFont("Helvetica", "italic");
    doc.setFontSize(7);
    doc.text("ADMIN_SERVICE - Reporte de Auditoría Interna", 40, 90, { align: "center" });

    doc.save(`Cierre_Caja_${ahora.toISOString().split('T')[0]}.pdf`);
    Swal.fire("PDF Guardado", "El reporte de cierre se descargó exitosamente.", "success");
}


// ==========================================
// FUNCIÓN PARA LIMPIAR LA BASE DE DATOS
// ==========================================
function limpiarBaseDeDatos() {
    Swal.fire({
        title: '¿Estás completamente seguro?',
        text: "¡Esta acción eliminará TODO el historial de ventas y registros de forma permanente!",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Sí, deseo borrar todo',
        cancelButtonText: 'Cancelar'
    }).then((result) => {
        if (result.isConfirmed) {
            // Segunda confirmación de seguridad para evitar accidentes
            Swal.fire({
                title: 'Confirmación Final',
                text: 'Escribe la palabra "BORRAR" en mayúsculas para confirmar el reinicio del sistema:',
                input: 'text',
                inputPlaceholder: 'BORRAR',
                icon: 'error',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                confirmButtonText: 'ELIMINAR TODO',
                cancelButtonText: 'Cancelar',
                preConfirm: (inputValue) => {
                    if (inputValue !== 'BORRAR') {
                        Swal.showValidationMessage('Debes escribir "BORRAR" exactamente para continuar');
                    }
                }
            }).then((finalResult) => {
                if (finalResult.isConfirmed) {
                    // 1. Vaciar el array en la memoria del programa
                    database = [];
                    
                    // 2. Guardar el array vacío en LocalStorage
                    localStorage.setItem('admin_service_db', JSON.stringify(database));
                    
                    // 3. Avisar y reiniciar la página limpia
                    Swal.fire({
                        title: '¡Sistema Reiniciado!',
                        text: 'La base de datos se ha limpiado con éxito.',
                        icon: 'success'
                    }).then(() => {
                        window.location.reload();
                    });
                }
            });
        }
    });
}