import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario, cerrarSesion } from "../services/storage.js";
import { inicializarHeader } from "../services/header.js";

document.addEventListener("DOMContentLoaded", () => {
    inicializarHeader();
    renderizarHeader();

    if (estaAutenticado()) {
        inicializarBilletera();
    } else {
        document.getElementById("seccion-invitado").hidden = false;
        document.getElementById("form-buscar-folio")?.addEventListener("submit", buscarCompraPorFolio);
    }
});

function renderizarHeader() {
    const actionsEl = document.getElementById("header-user-actions");
    if (!actionsEl) return;

    if (estaAutenticado()) {
        const user = obtenerUsuario();
        actionsEl.innerHTML = `
            <a href="index.html" class="btn-clear">← Catálogo</a>
            <button type="button" id="btn-logout" class="btn-clear">Salir (${user?.email || ""})</button>
        `;
        document.getElementById("btn-logout")?.addEventListener("click", () => {
            cerrarSesion();
            window.location.reload();
        });
    }
}

async function buscarCompraPorFolio(e) {
    e.preventDefault();
    const errorBox = document.getElementById("buscar-error");
    errorBox.hidden = true;

    const email = document.getElementById("buscarEmail").value.trim().toLowerCase();
    const folio = document.getElementById("buscarCodigo").value.trim();

    try {
        const compra = await api.obtenerCompraPorFolio(folio);
        const correoCompra = (compra.titularEmail || compra.email || "").toLowerCase();
        if (correoCompra && correoCompra !== email) {
            throw new Error("El correo no coincide con el código de pedido.");
        }
        sessionStorage.setItem("konticket_ultima_compra", JSON.stringify(compra));
        window.location.href = `confirmacion-pago.html?folio=${encodeURIComponent(folio)}`;
    } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
    }
}

async function inicializarBilletera() {
    const secBilletera = document.getElementById("seccion-billetera");
    secBilletera.hidden = false;

    const user = obtenerUsuario();
    document.getElementById("wallet-usuario-email").textContent = user?.email || "";

    const listaProximos = document.getElementById("lista-proximos");
    const listaPasados = document.getElementById("lista-pasados");

    document.getElementById("tab-proximos")?.addEventListener("change", () => {
        listaProximos.hidden = false;
        listaPasados.hidden = true;
    });
    document.getElementById("tab-pasados")?.addEventListener("change", () => {
        listaProximos.hidden = true;
        listaPasados.hidden = false;
    });

    listaProximos.innerHTML = `<p class="section-subtitle">Cargando tus boletos...</p>`;

    try {
        const compras = await api.obtenerMisCompras();
        const proximos = compras.filter(c => !c.eventoPasado);
        const pasados = compras.filter(c => c.eventoPasado);

        document.getElementById("count-proximos").textContent = proximos.length;
        document.getElementById("count-pasados").textContent = pasados.length;

        renderizarTarjetasCompras(listaProximos, proximos, "Aún no tienes boletos para próximos eventos.");
        renderizarTarjetasCompras(listaPasados, pasados, "No tienes compras en tu historial pasado.");
    } catch (error) {
        listaProximos.innerHTML = `<p class="section-subtitle">Error al cargar tus boletos: ${error.message}</p>`;
    }
}

function renderizarTarjetasCompras(contenedor, lista, mensajeVacio) {
    if (!lista.length) {
        contenedor.innerHTML = `<p class="section-subtitle">${mensajeVacio} <a href="index.html">Explorar eventos</a></p>`;
        return;
    }

    const fmt = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;

    contenedor.innerHTML = lista.map(c => {
        const folio = c.folio || c.codigoPedido || "";
        const eventoId = c.evento?.id || c.eventoId;
        const nombreEvento = c.evento?.nombre || c.eventoNombre || "Evento Konticket";
        const lugar = c.evento?.lugar || c.eventoLugar || "Recinto por confirmar";
        const fecha = c.evento?.fechaCompleta || c.eventoFecha || "Fecha por confirmar";
        const cantidad = c.cantidadBoletos || c.totalVendidos || (c.boletosDigitales?.length) || 1;
        const total = c.totalPagado ?? c.montoTotal ?? c.total ?? 0;
        const imgSrc = eventoId ? api.urlImagenEvento(eventoId) : "img/Logotipo_FullColor.svg";
        const imgStyle = eventoId ? "" : 'style="object-fit: contain; padding: 24px;"';

        return `
            <article class="event-card-item">
                <div class="card-thumb">
                    <img src="${imgSrc}" ${imgStyle} alt="${nombreEvento}"
                        onerror="this.onerror=null; this.src='img/Logotipo_FullColor.svg'; this.style.objectFit='contain'; this.style.padding='24px';">
                    <span class="badge-status badge-pink">${folio}</span>
                    <span class="badge-date">${cantidad} ${cantidad === 1 ? "boleto" : "boletos"}</span>
                </div>
                <div class="card-details">
                    <div class="card-category-row">
                        <span class="card-category">${c.seccion || c.zonaNombre || "GENERAL"}</span>
                        <span class="card-organizer">${fmt(total)}</span>
                    </div>
                    <h3 class="card-event-title">${nombreEvento}</h3>
                    <p class="card-venue">📅 ${fecha}</p>
                    <p class="card-venue">📍 ${lugar}</p>
                    <p class="card-venue">🪑 ${c.asientos || "Admisión General"}</p>
                    <div class="card-footer-action">
                        <a href="confirmacion-pago.html?folio=${encodeURIComponent(folio)}" class="btn-action btn-dark">Ver Boletos y QR</a>
                    </div>
                </div>
            </article>
        `;
    }).join("");
}