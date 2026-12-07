import { api } from "../services/api.js";
import { inicializarHeader } from "../services/header.js";

document.addEventListener("DOMContentLoaded", () => {
    inicializarHeader();
    document.getElementById("btn-descargar-boletos")?.addEventListener("click", () => window.print());
    cargarConfirmacion();
});

async function cargarConfirmacion() {
    const params = new URLSearchParams(window.location.search);
    const folioParam = params.get("folio");

    const raw = sessionStorage.getItem("konticket_ultima_compra");
    if (raw) {
        const compra = JSON.parse(raw);
        if (!folioParam || compra.folio === folioParam) {
            renderizarCompra(compra);
            return;
        }
    }

    if (!folioParam) {
        window.location.href = "index.html";
        return;
    }

    try {
        const compra = await api.obtenerCompraPorFolio(folioParam);
        renderizarCompra(compra);
    } catch (error) {
        alert(`No se pudo cargar la confirmación: ${error.message}`);
        window.location.href = "mis-boletos.html";
    }
}

function renderizarCompra(c) {
    const fmt = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;
    const boletos = c.boletosDigitales || c.boletos || [];
    const cantidad = c.cantidadBoletos || boletos.length || 1;

    document.getElementById("conf-email").textContent = c.titularEmail || c.email || "";
    document.getElementById("conf-folio").textContent = c.folio || c.codigoPedido || "KT-2026";
    document.getElementById("conf-fecha-compra").textContent = c.fechaCompra || "Confirmado";
    document.getElementById("conf-cantidad-badge").textContent = `${cantidad} ${cantidad === 1 ? "Boleto Digital" : "Boletos Digitales"}`;

    const evento = c.evento || {};
    const eventoId = evento.id || c.eventoId;
    if (eventoId) {
        document.getElementById("conf-evento-img").src = api.urlImagenEvento(eventoId);
    }
    document.getElementById("conf-evento-categoria").textContent = (evento.categoria || c.categoria || "EVENTO").toUpperCase();
    document.getElementById("conf-evento-nombre").textContent = evento.nombre || c.eventoNombre || "Evento Konticket";
    document.getElementById("conf-evento-fecha").textContent = `📅 ${evento.fechaCompleta || c.eventoFecha || ""}`;
    document.getElementById("conf-evento-lugar").textContent = evento.lugar || c.eventoLugar || "—";

    document.getElementById("conf-total-pagado").textContent = fmt(c.totalPagado || c.total);
    document.getElementById("conf-metodo-pago").textContent = c.metodoPago || "Tarjeta de Crédito / Débito";
    document.getElementById("conf-ubicacion").textContent = c.asientos || c.ubicacion || "Admisión General";
    document.getElementById("conf-seccion").textContent = `Zona: ${c.seccion || c.zonaNombre || "General"}`;
    document.getElementById("conf-titular-nombre").textContent = c.titularNombre || c.nombreCompleto || "Titular";

    const stack = document.getElementById("tickets-stack");
    if (!boletos.length) {
        stack.innerHTML = `<p class="section-subtitle">Boletos registrados bajo el folio <strong>${c.folio}</strong>.</p>`;
        return;
    }

    stack.innerHTML = boletos.map((b, idx) => {
        const num = b.numero || idx + 1;
        const tot = b.total || boletos.length;
        const codigo = b.codigo || `${c.folio}-${num}`;
        const qrHtml = b.qrSvg
            ? b.qrSvg
            : `<img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(codigo)}" alt="QR ${codigo}" width="160" height="160">`;

        return `
            <article class="digital-ticket-card">
                <div class="ticket-header">
                    <div class="brand-logo">
                        <span class="brand-k">K</span>
                        <span class="brand-text">Konticket</span>
                    </div>
                    <div class="ticket-badges">
                        <span class="badge-fastpass">BOLETO ${num} DE ${tot}</span>
                    </div>
                </div>

                <div class="ticket-event-body">
                    <span class="ticket-subtitle">${(evento.categoria || c.categoria || "EVENTO").toUpperCase()}</span>
                    <h2 class="ticket-artist-title">${evento.nombre || c.eventoNombre || "Evento"}</h2>

                    <div class="ticket-meta-pills">
                        <div class="meta-pill">
                            <span class="meta-label">FECHA</span>
                            <strong class="meta-val">${evento.fechaCorta || c.eventoFecha || ""}</strong>
                        </div>
                        <div class="meta-pill">
                            <span class="meta-label">VENUE</span>
                            <strong class="meta-val">${evento.lugar || c.eventoLugar || ""}</strong>
                        </div>
                    </div>
                </div>

                <div class="ticket-qr-container">
                    <div class="qr-header">
                        <span class="qr-title">CÓDIGO DE ACCESO</span>
                        <span class="qr-code-id">${codigo}</span>
                    </div>

                    <div class="qr-code-wrapper">${qrHtml}</div>

                    <div class="qr-footer-status">
                        <span>Válido para una sola entrada</span>
                        <span class="sync-timer">${fmt(b.precio)}</span>
                    </div>
                </div>

                <div class="ticket-footer-details">
                    <div class="ticket-col">
                        <span class="tf-label">ASIENTO</span>
                        <strong class="tf-val">${b.asiento || "General"}</strong>
                    </div>
                    <div class="ticket-col">
                        <span class="tf-label">ZONA / LUGAR</span>
                        <strong class="tf-val">${b.zona || c.seccion || "General"}</strong>
                    </div>
                    <div class="ticket-col">
                        <span class="tf-label">TITULAR</span>
                        <strong class="tf-val">${c.titularNombre || c.nombreCompleto || "Titular"}</strong>
                    </div>
                </div>
            </article>
        `;
    }).join("");
}