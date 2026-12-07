import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario, cerrarSesion } from "../services/storage.js";
import { inicializarHeader } from "../services/header.js";

let eventoActual = null;
let opcionesVenta = [];
let maximoPorCompra = 8;
let zonaSeleccionada = null;
let asientosSeleccionados = [];
let cantidadGeneral = 0;

document.addEventListener("DOMContentLoaded", () => {
    inicializarHeader();
    renderizarHeader();
    inicializarControles();
    cargarEventoYOpciones();
});

function renderizarHeader() {
    const actionsEl = document.getElementById("header-user-actions");
    if (!actionsEl) return;

    if (estaAutenticado()) {
        const user = obtenerUsuario();
        actionsEl.innerHTML = `
            <a href="index.html" class="btn-clear">← Catálogo</a>
            <a href="mis-boletos.html" class="btn-action btn-dark">Mis Boletos</a>
            <button type="button" id="btn-logout" class="btn-clear">Salir (${user?.email || ""})</button>
        `;
        document.getElementById("btn-logout")?.addEventListener("click", () => {
            cerrarSesion();
            window.location.reload();
        });
    }
}

function inicializarControles() {
    document.getElementById("btn-qty-minus")?.addEventListener("click", () => cambiarCantidad(-1));
    document.getElementById("btn-qty-plus")?.addEventListener("click", () => cambiarCantidad(1));

    document.getElementById("seat-selection-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!zonaSeleccionada) return;

        const cantidad = zonaSeleccionada.numerada ? asientosSeleccionados.length : cantidadGeneral;
        if (cantidad <= 0) return;

        const seleccion = {
            eventoId: eventoActual.id,
            tipoId: zonaSeleccionada.tipoId,
            zonaCodigo: zonaSeleccionada.codigo,
            zonaNombre: zonaSeleccionada.nombre,
            numerada: zonaSeleccionada.numerada,
            asientos: zonaSeleccionada.numerada ? asientosSeleccionados.join(",") : null,
            cantidad
        };

        sessionStorage.setItem("konticket_seleccion_actual", JSON.stringify(seleccion));
        window.location.href = `form-compra.html?eventoId=${eventoActual.id}`;
    });
}

async function cargarEventoYOpciones() {
    const params = new URLSearchParams(window.location.search);
    const eventoId = params.get("id");
    if (!eventoId) {
        window.location.href = "index.html";
        return;
    }

    if (params.get("expirado") === "1") {
        mostrarAviso("El tiempo para completar tu compra expiró. Selecciona tus boletos nuevamente.");
    }

    try {
        const [evento, opcionesResp] = await Promise.all([
            api.obtenerEventoPorId(eventoId),
            api.obtenerOpcionesVenta(eventoId)
        ]);

        eventoActual = evento;
        const rawOpciones = opcionesResp.opciones || opcionesResp || [];
        opcionesVenta = rawOpciones.map(z => ({
            ...z,
            enVenta: z.enVenta !== undefined
                ? Boolean(z.enVenta)
                : (z.tipoId != null && Number(z.disponibles || 0) > 0)
        }));
        maximoPorCompra = opcionesResp.maximoPorCompra || 8;
        const usaMapa = Boolean(opcionesResp.usaMapa);

        pintarBannerEvento(evento);
        pintarOpciones(opcionesVenta, usaMapa);

        const primeraDisponible = opcionesVenta.find(z => z.enVenta);
        if (primeraDisponible) {
            seleccionarZona(primeraDisponible.codigo);
        }
    } catch (error) {
        mostrarAviso(`No se pudo cargar el evento: ${error.message}`);
    }
}

function mostrarAviso(texto) {
    const aviso = document.getElementById("aviso-venta");
    aviso.textContent = texto;
    aviso.hidden = false;
}

function pintarBannerEvento(evento) {
    document.title = `${evento.nombre} - Konticket`;
    document.getElementById("evento-nombre").textContent = evento.nombre;
    document.getElementById("evento-categoria").textContent = (evento.categoria || "EVENTO").toUpperCase();
    document.getElementById("evento-fecha").textContent = `📅 ${evento.fechaCompleta || evento.fecha || ""} ${evento.hora ? "• " + evento.hora + " hrs" : ""}`;
    document.getElementById("evento-lugar").textContent = `📍 ${evento.lugar}`;
    document.getElementById("display-ubicacion").textContent = evento.lugar;

    if (evento.conArtistas && evento.lineup) {
        const lineupEl = document.getElementById("evento-lineup");
        lineupEl.textContent = `🎶 ${evento.lineup}`;
        lineupEl.hidden = false;
    }

    document.getElementById("evento-precio-label").textContent = evento.conBoletos ? "BOLETOS DESDE" : "BOLETOS";
    document.getElementById("evento-precio-minimo").textContent = evento.conBoletos
        ? `$${Number(evento.precioMinimo).toLocaleString("es-MX")} MXN`
        : "Próximamente";

    document.getElementById("mini-cards-capacity").textContent =
        `Boletos disponibles: ${Number(evento.boletosDisponibles || 0).toLocaleString("es-MX")}`;
}

function pintarOpciones(opciones, usaMapa) {
    document.getElementById("titulo-mapa").textContent = usaMapa ? "Mapa Interactivo de Asientos" : "Elige tus Boletos";
    document.getElementById("subtitulo-mapa").textContent = usaMapa
        ? "Selecciona una zona del mapa y después elige tus asientos disponibles."
        : "Selecciona el tipo de boleto y la cantidad que necesitas.";

    if (!opciones.length) {
        mostrarAviso("Este evento todavía no tiene boletos a la venta.");
        return;
    }

    if (usaMapa) {
        const pills = document.getElementById("filter-pills");
        pills.hidden = false;
        pills.innerHTML = opciones.map(z => `
            <button type="button" class="filter-btn ${!z.enVenta ? "no-disponible" : ""}" data-zona="${z.codigo}">
                ${z.enVenta ? `${z.nombre} – $${Number(z.precio).toLocaleString("es-MX")} MXN` : `${z.nombre} – No disponible`}
            </button>
        `).join("");

        document.getElementById("mapa-recinto-wrapper").hidden = false;

        document.querySelectorAll(".zona-mapa").forEach(g => {
            g.addEventListener("click", () => seleccionarZona(g.dataset.zona));
        });
        pills.querySelectorAll(".filter-btn").forEach(btn => {
            btn.addEventListener("click", () => seleccionarZona(btn.dataset.zona));
        });
    } else if (eventoActual.tieneCroquis) {
        const croquisWrap = document.getElementById("croquis-wrapper");
        const urlCroquis = api.urlCroquisEvento(eventoActual.id);
        document.getElementById("croquis-img").src = urlCroquis;
        document.getElementById("croquis-link").href = urlCroquis;
        croquisWrap.hidden = false;
    }

    const grid = document.getElementById("mini-cards-grid");
    grid.innerHTML = opciones.map(z => `
        <div class="mini-card zona-opcion ${!z.enVenta ? "no-disponible" : ""}" data-zona="${z.codigo}">
            <div class="mini-card-title">
                <span class="color-zona" style="background-color: ${z.color || "#E11D74"}"></span>
                <span>${z.nombre}</span>
            </div>
            <div class="mini-card-price">${z.precio != null ? `$${Number(z.precio).toLocaleString("es-MX")} MXN` : "No disponible"}</div>
            <div class="mini-card-sub">${z.enVenta ? (z.descripcion || "") : (z.tipoId != null ? "Agotado" : "No se vende en este evento")}</div>
        </div>
    `).join("");

    grid.querySelectorAll(".zona-opcion").forEach(card => {
        card.addEventListener("click", () => seleccionarZona(card.dataset.zona));
    });
}

function seleccionarZona(codigo) {
    const zona = opcionesVenta.find(z => z.codigo === codigo);
    if (!zona || !zona.enVenta) return;

    zonaSeleccionada = zona;
    asientosSeleccionados = [];
    cantidadGeneral = zona.numerada ? 0 : 1;

    document.querySelectorAll("[data-zona]").forEach(el => {
        el.classList.toggle("active", el.dataset.zona === codigo);
    });

    document.getElementById("barraZona").style.display = "flex";
    document.getElementById("zonaPlaceholder").style.display = "none";
    document.getElementById("zonaIniciales").textContent = zona.iniciales || zona.nombre.slice(0, 2).toUpperCase();
    document.getElementById("zonaIniciales").style.backgroundColor = zona.color || "#E11D74";
    document.getElementById("zonaTitulo").textContent = zona.nombre;
    document.getElementById("zonaFilas").textContent = zona.descripcion || "";
    document.getElementById("zonaDisponibles").textContent = `${zona.disponibles} disponibles`;
    document.getElementById("zonaPrecio").textContent = `$${Number(zona.precio).toLocaleString("es-MX")} MXN`;
    document.getElementById("display-visibilidad").textContent = zona.nombre;

    const matriz = document.getElementById("matrizAsientos");
    const leyenda = document.getElementById("leyendaAsientos");

    if (zona.numerada) {
        leyenda.style.display = "flex";
        document.getElementById("legend-hint").textContent = `💬 Haz clic para agregar o quitar asientos (máximo ${maximoPorCompra})`;
        renderizarMatrizAsientos(zona, matriz);
    } else {
        leyenda.style.display = "none";
        matriz.innerHTML = `<p class="zona-placeholder">Entrada general sin asiento numerado. Usa los botones + / - en el panel derecho para elegir la cantidad.</p>`;
    }

    actualizarResumen();
}

function renderizarMatrizAsientos(zona, contenedor) {
    const letrasFilas = Array.isArray(zona.filas)
        ? zona.filas
        : String(zona.filas || "A,B,C,D").split(",").map(s => s.trim()).filter(Boolean);
    const porFila = Number(zona.asientosPorFila) || 10;
    const ocupados = new Set(
        Array.isArray(zona.ocupados)
            ? zona.ocupados
            : String(zona.ocupados || "").split(",").map(s => s.trim()).filter(Boolean)
    );
    const pasillos = new Set(
        String(zona.pasillos || "")
            .split(",")
            .map(s => Number(s.trim()))
            .filter(n => n > 0)
    );

    let html = `<div class="stage-banner" style="width:100%; max-width:460px; text-align:center;">▲ ESCENARIO ▲</div>`;

    letrasFilas.forEach((letra, idx) => {
        const esFilaDestacada = idx === 0;
        html += `<div class="seat-row"><span class="row-label ${esFilaDestacada ? "row-label-pink" : ""}">${letra}</span><div class="seat-group">`;

        for (let num = 1; num <= porFila; num++) {
            const codigoAsiento = `${letra}${num}`;
            const estaOcupado = ocupados.has(codigoAsiento);
            const estaSeleccionado = asientosSeleccionados.includes(codigoAsiento);
            const claseEstado = estaOcupado ? "occupied" : (estaSeleccionado ? "selected" : "available");

            html += `<div class="seat ${claseEstado}" data-asiento="${codigoAsiento}">${num}</div>`;

            // Si hay pasillo después de este número de asiento, cierra y abre otro .seat-group
            if (pasillos.has(num) && num < porFila) {
                html += `</div><div class="seat-group">`;
            }
        }

        html += `</div><span class="row-label ${esFilaDestacada ? "row-label-pink" : ""}">${letra}</span></div>`;
    });

    contenedor.innerHTML = html;

    contenedor.querySelectorAll(".seat.available, .seat.selected").forEach(el => {
        el.addEventListener("click", () => toggleAsiento(el));
    });
}

function toggleAsiento(btn) {
    const codigo = btn.dataset.asiento;
    const idx = asientosSeleccionados.indexOf(codigo);
    if (idx >= 0) {
        asientosSeleccionados.splice(idx, 1);
        btn.classList.remove("selected");
    } else {
        if (asientosSeleccionados.length >= maximoPorCompra) {
            alert(`Máximo ${maximoPorCompra} boletos por compra.`);
            return;
        }
        asientosSeleccionados.push(codigo);
        btn.classList.add("selected");
    }
    actualizarResumen();
}

function cambiarCantidad(delta) {
    if (!zonaSeleccionada) return;
    if (zonaSeleccionada.numerada) {
        if (delta < 0 && asientosSeleccionados.length > 0) {
            const ultimo = asientosSeleccionados.pop();
            document.querySelector(`.seat-btn[data-asiento="${ultimo}"]`)?.classList.remove("selected");
            actualizarResumen();
        }
        return;
    }

    const max = Math.min(maximoPorCompra, zonaSeleccionada.disponibles || maximoPorCompra);
    const nueva = cantidadGeneral + delta;
    if (nueva >= 1 && nueva <= max) {
        cantidadGeneral = nueva;
        actualizarResumen();
    }
}

function actualizarResumen() {
    if (!zonaSeleccionada) return;

    const cantidad = zonaSeleccionada.numerada ? asientosSeleccionados.length : cantidadGeneral;
    const precioUnit = Number(zonaSeleccionada.precio || 0);
    const subtotal = cantidad * precioUnit;
    const cargos = subtotal * 0.12;
    const iva = (subtotal + cargos) * 0.16;
    const total = subtotal + cargos + iva;

    document.getElementById("contadorBoletos").textContent = `${cantidad} ${cantidad === 1 ? "boleto" : "boletos"}`;
    document.getElementById("display-cantidad").textContent = cantidad;
    document.getElementById("display-qty-sub").textContent = cantidad;
    document.getElementById("btn-qty-text").textContent = cantidad;
    document.getElementById("display-precio").textContent = `$${precioUnit.toLocaleString("es-MX")}`;

    if (zonaSeleccionada.numerada && asientosSeleccionados.length > 0) {
        const filasUnicas = [...new Set(asientosSeleccionados.map(a => a[0]))];
        document.getElementById("display-fila").textContent = filasUnicas.join(", ");
        document.getElementById("display-asientos").textContent = asientosSeleccionados.join(", ");
    } else {
        document.getElementById("display-fila").textContent = zonaSeleccionada.numerada ? "—" : "General";
        document.getElementById("display-asientos").textContent = zonaSeleccionada.numerada ? "—" : `${cantidad} entrada(s)`;
    }

    const fmt = (n) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;
    document.getElementById("display-subtotal").textContent = fmt(subtotal);
    document.getElementById("display-cargos").textContent = fmt(cargos);
    document.getElementById("display-iva").textContent = fmt(iva);
    document.getElementById("display-total").textContent = fmt(total);

    document.getElementById("btn-continuar").disabled = cantidad <= 0;
}