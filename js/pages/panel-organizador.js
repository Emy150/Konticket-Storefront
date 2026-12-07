import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario, cerrarSesion } from "../services/storage.js";

const estado = {
    eventoId: "",
    dias: 30
};

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".toggle-password").forEach(btn => {
        btn.addEventListener("click", () => {
            const targetId = btn.dataset.target || "password";
            const input = document.getElementById(targetId);
            if (input) input.type = input.type === "password" ? "text" : "password";
        });
    });

    document.getElementById("login-form")?.addEventListener("submit", manejarLogin);
    document.getElementById("register-form")?.addEventListener("submit", manejarRegistro);
});

document.addEventListener("DOMContentLoaded", () => {
    if (!estaAutenticado()) {
        window.location.href = `login.html?redirect=${encodeURIComponent("panel-organizador.html")}`;
        return;
    }

    const user = obtenerUsuario();
    if (user?.nombre) {
        document.getElementById("sidebar-user-name").textContent = user.nombre;
    }

    document.getElementById("sidebar-logout-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        cerrarSesion();
        window.location.href = "login.html";
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get("eventoId")) estado.eventoId = params.get("eventoId");
    if (params.get("dias")) estado.dias = Number(params.get("dias")) || 30;

    mostrarAvisoUrl(params);

    const filtroEvento = document.getElementById("filtroEvento");
    const filtroDias = document.getElementById("filtroDias");
    filtroDias.value = String(estado.dias);

    filtroEvento.addEventListener("change", () => {
        estado.eventoId = filtroEvento.value;
        cargarPanel();
    });

    filtroDias.addEventListener("change", () => {
        estado.dias = Number(filtroDias.value) || 30;
        cargarPanel();
    });

    document.getElementById("btn-descargar-csv")?.addEventListener("click", async () => {
        try {
            await api.descargarReporteCsv(estado.eventoId);
        } catch (err) {
            mostrarAviso(err.message, true);
        }
    });

    document.getElementById("btn-eliminar-evento")?.addEventListener("click", async () => {
        if (!estado.eventoId) return;
        if (!confirm("¿Seguro que deseas eliminar este evento? Esta acción no se puede deshacer.")) return;
        try {
            await api.eliminarEventoOrganizador(estado.eventoId);
            estado.eventoId = "";
            mostrarAviso("Evento eliminado correctamente.");
            cargarPanel();
        } catch (err) {
            mostrarAviso(err.message, true);
        }
    });

    cargarPanel();
});

function mostrarAvisoUrl(params) {
    if (params.has("eventoCreado")) {
        mostrarAviso("Evento creado y publicado correctamente.");
        window.history.replaceState({}, "", "panel-organizador.html");
    } else if (params.has("eventoActualizado")) {
        const id = params.get("eventoId");
        mostrarAviso("Los cambios del evento se guardaron.");
        window.history.replaceState({}, "", id ? `panel-organizador.html?eventoId=${id}` : "panel-organizador.html");
    }
}

function mostrarAviso(texto, esError = false) {
    const box = document.getElementById("aviso-panel");
    box.className = esError ? "aviso-panel aviso-panel-error" : "aviso-panel";
    box.innerHTML = `<i class="fas ${esError ? "fa-exclamation-circle" : "fa-check-circle"}"></i> ${escapar(texto)}`;
    box.hidden = false;
}

async function cargarPanel() {
    try {
        const data = await api.obtenerPanelOrganizador(estado.eventoId, estado.dias);
        pintarPanel(data);
    } catch (err) {
        mostrarAviso(err.message, true);
    }
}

function pintarPanel(data) {
    if (data.organizador?.nombre) {
        document.getElementById("titulo-panel").textContent = `Panel de Gestión • ${data.organizador.nombre}`;
        document.getElementById("sidebar-user-name").textContent = data.organizador.nombre;
    }

    // Select de eventos
    const select = document.getElementById("filtroEvento");
    const eventos = data.eventos || [];
    // Select de eventos 
    select.innerHTML = `<option value="">${eventos.length ? "Todos mis eventos" : "Sin eventos registrados"}</option>` +
        eventos.map(ev => {
            const tag = ev.estadoEvento === "AGOTADO" ? " [AGOTADO]"
                      : ev.estadoEvento === "CANCELADO" ? " [CANCELADO]" : "";
            return `<option value="${ev.id}">${escapar(ev.nombre)} (${escapar(ev.fechaCorta || "")})${tag}</option>`;
        }).join("");
    select.value = data.eventoSeleccionadoId ? String(data.eventoSeleccionadoId) : "";
    estado.eventoId = select.value;

    
    const accionesBox = document.getElementById("acciones-evento-seleccionado");
    if (estado.eventoId) {
        accionesBox.hidden = false;
        document.getElementById("link-editar-evento").href = `form-evento.html?id=${estado.eventoId}`;
    } else {
        accionesBox.hidden = true;
    }

    // Próximo evento
    const diasProx = data.diasProximoEvento;
    const textoProx = diasProx == null
        ? "Sin eventos próximos"
        : (diasProx === 0 ? "Evento hoy" : `Próximo evento en ${diasProx} días`);
    document.getElementById("badge-proximo-evento").textContent = textoProx;
    document.getElementById("metric-puertas-texto").textContent = diasProx == null
        ? "Sin eventos próximos"
        : (diasProx === 0 ? "Apertura de puertas hoy" : `Apertura de puertas en ${diasProx} días`);

    // Métricas
    const m = data.metricas || {};
    const fmtInt = (n) => Number(n || 0).toLocaleString("en-US");
    const fmtDec = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    const pct = Number(m.porcentajeOcupacion || 0);

    document.getElementById("metric-ingresos").textContent = `$${fmtDec(m.ingresosTotales)}`;
    document.getElementById("metric-ventas-periodo").textContent = fmtInt(data.curva?.totalPeriodo || 0);
    document.getElementById("metric-dias-label").textContent = data.diasSeleccionados || 30;
    document.getElementById("metric-vendidos").textContent = fmtInt(m.boletosVendidos);
    document.getElementById("metric-capacidad").textContent = `/ ${fmtInt(m.capacidadTotal)}`;
    document.getElementById("metric-barra-ocupacion").style.width = `${Math.min(100, pct)}%`;
    document.getElementById("metric-porcentaje").textContent = `${pct.toFixed(1)}% capacidad ocupada`;
    document.getElementById("metric-restantes").textContent = `${fmtInt(m.boletosRestantes)} restantes`;
    document.getElementById("metric-checkin-sub").textContent = `(0 / ${fmtInt(m.boletosVendidos)})`;
    document.getElementById("metric-ticket-promedio").textContent = `$${fmtDec(m.ticketPromedio)}`;

    const tipoTopEl = document.getElementById("metric-tipo-top");
    if (data.tipoTop) {
        tipoTopEl.innerHTML = `<strong class="text-pink">${escapar(data.tipoTop.tipoBoleto)}</strong> es el que más ingresos genera`;
    } else {
        tipoTopEl.textContent = "Aún no hay ventas registradas";
    }

    // Gráfica curva
    const curva = data.curva || {};
    document.getElementById("curva-subtitulo").textContent = `ÚLTIMOS ${curva.dias || 30} DÍAS • MÁXIMO ${curva.maximoDiario || 0} BOLETOS EN UN DÍA`;
    if (curva.trazoArea) document.getElementById("curva-area").setAttribute("d", curva.trazoArea);
    if (curva.trazoLinea) document.getElementById("curva-linea").setAttribute("d", curva.trazoLinea);
    document.getElementById("curva-etiquetas").innerHTML = (curva.etiquetas || []).map(e => `<span>${escapar(e)}</span>`).join("");
    document.getElementById("curva-vacia").hidden = (curva.totalPeriodo || 0) > 0;

    // Donut
    document.getElementById("donut-ocupacion").style.background = `conic-gradient(var(--primary-color) 0% ${pct}%, #ececf3 ${pct}% 100%)`;
    document.getElementById("donut-porcentaje").textContent = `${pct.toFixed(1)}%`;
    document.getElementById("donut-libres").textContent = `${fmtInt(m.boletosRestantes)} libres`;

    // Tabla inventario
    const tbody = document.getElementById("tabla-inventario-body");
    const inv = data.inventario || [];
    if (!inv.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-sm text-light-gray celda-vacia">Este evento todavía no tiene tipos de boleto registrados.</td></tr>`;
        return;
    }

    tbody.innerHTML = inv.map(b => {
        const pctB = Number(b.porcentaje || 0);
        const pillClass = b.estado === "AGOTADO" ? "pill-agotado" : (b.estado === "POCOS BOLETOS" ? "pill-pocos" : "pill-disponible");
        return `
            <tr>
                <td>
                    <div class="ticket-name-cell">
                        <i class="${escapar(b.iconoCss || "fas fa-ticket-alt")}"></i>
                        <div>
                            <strong>${escapar(b.tipoBoleto)}</strong>
                            <span>${escapar(b.descripcion || "")}</span>
                        </div>
                    </div>
                </td>
                <td><strong>$${fmtDec(b.precio)}</strong><br><span class="text-xs text-light-gray">MXN</span></td>
                <td><strong>${fmtInt(b.vendidos)}</strong> <span class="text-light-gray">/ ${fmtInt(b.capacidad)}</span></td>
                <td>
                    <div class="progress-bar-container">
                        <div class="progress-fill ${pctB >= 100 ? "bg-gray" : "bg-pink"}" style="width: ${Math.min(100, pctB)}%;"></div>
                    </div>
                    <div class="text-right text-xs mt-1 ${pctB >= 100 ? "text-light-gray" : "text-pink fw-bold"}">${Math.round(pctB)}%</div>
                </td>
                <td><strong>$${fmtDec(b.ingresoGenerado)}</strong><br><span class="text-xs text-light-gray">MXN</span></td>
                <td><span class="pill ${pillClass}">● ${escapar(b.estado)}</span></td>
                <td class="table-actions">
                    <a href="form-evento.html?id=${b.eventoId}&paso=3" title="Editar boletos del evento"><i class="fas fa-pen"></i></a>
                    <a href="#" data-csv-evento="${b.eventoId}" title="Descargar reporte de este evento"><i class="fas fa-download"></i></a>
                </td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll("[data-csv-evento]").forEach(link => {
        link.addEventListener("click", async (e) => {
            e.preventDefault();
            try {
                await api.descargarReporteCsv(link.dataset.csvEvento);
            } catch (err) {
                mostrarAviso(err.message, true);
            }
        });
    });

    const estadosPorEvento = Object.fromEntries(eventos.map(ev => [String(ev.id), ev.estadoEvento]));

    tbody.innerHTML = inv.map(b => {
        const pctB = Number(b.porcentaje || 0);
        const estadoFinal = estadosPorEvento[String(b.eventoId)] === "AGOTADO" ? "AGOTADO" : b.estado;
        const pillClass = estadoFinal === "AGOTADO" ? "pill-agotado" : (estadoFinal === "POCOS BOLETOS" ? "pill-pocos" : "pill-disponible");
    })
}

function escapar(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

async function manejarRegistro(e) {
    e.preventDefault();
    const errorBox = document.getElementById("alert-error");
    const btn = document.getElementById("btn-submit-register");
    errorBox.hidden = true;

    const nombre = document.getElementById("nombre").value.trim();
    const apellidos = document.getElementById("apellidos")?.value.trim() || "";
    const correo = document.getElementById("email").value.trim();
    const telefono = document.getElementById("telefono")?.value.trim() || "";
    const contrasenia = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword")?.value;

    if (confirmPassword !== undefined && contrasenia !== confirmPassword) {
        errorBox.textContent = "Las contraseñas no coinciden.";
        errorBox.hidden = false;
        return;
    }

    btn.disabled = true;

    try {
        const nombreCompleto = apellidos ? `${nombre} ${apellidos}` : nombre;
        const authData = await api.register({
            nombre: nombreCompleto,
            correo,
            telefono,
            contrasenia
        });
        guardarSesion(authData);
        window.location.href = "index.html";
    } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
    } finally {
        btn.disabled = false;
    }
}

async function manejarLogin(e) {
    e.preventDefault();
    const errorBox = document.getElementById("alert-error");
    const btn = document.getElementById("btn-submit-login");
    errorBox.hidden = true;
    btn.disabled = true;

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const authData = await api.login({ email, password });
        guardarSesion(authData);

        const usuario = obtenerUsuario() || authData;
        const rol = String(usuario?.rol || usuario?.role || "").toUpperCase();
        const params = new URLSearchParams(window.location.search);

        if (params.get("redirect")) {
            window.location.href = params.get("redirect");
        } else if (rol.includes("ORGANIZADOR")) {
            window.location.href = "panel-organizador.html";
        } else {
            window.location.href = "index.html";
        }
    } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
    } finally {
        btn.disabled = false;
    }
}