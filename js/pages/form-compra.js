import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario } from "../services/storage.js";
import { inicializarHeader } from "../services/header.js";

let seleccion = null;
let cotizacion = null;
let eventoActual = null;
let intervaloTimer = null;

document.addEventListener("DOMContentLoaded", () => {
    inicializarHeader();
    const raw = sessionStorage.getItem("konticket_seleccion_actual");
    if (!raw) {
        window.location.href = "index.html";
        return;
    }

    seleccion = JSON.parse(raw);

    if (!estaAutenticado()) {
        const destino = encodeURIComponent(`form-compra.html?eventoId=${seleccion.eventoId}`);
        window.location.href = `login.html?redirect=${destino}`;
        return;
    }

    autollenarDatosUsuario();
    inicializarFormatoTarjeta();
    cargarCotizacionYEvento();

    document.getElementById("checkout-form")?.addEventListener("submit", procesarPago);
});

function autollenarDatosUsuario() {
    const user = obtenerUsuario();
    if (!user) return;
    if (user.email) {
        document.getElementById("email").value = user.email;
        document.getElementById("confirmEmail").value = user.email;
    }
    if (user.nombre) {
        const partes = user.nombre.split(" ");
        document.getElementById("fullName").value = partes[0] || "";
        document.getElementById("firstLastName").value = partes[1] || "";
        document.getElementById("secondLastName").value = partes.slice(2).join(" ");
    }
}

function inicializarFormatoTarjeta() {
    const cardInput = document.getElementById("cardNumber");
    cardInput?.addEventListener("input", () => {
        const limpio = cardInput.value.replace(/\D/g, "").slice(0, 16);
        cardInput.value = limpio.replace(/(.{4})/g, "$1 ").trim();
    });

    const expInput = document.getElementById("cardExp");
    expInput?.addEventListener("input", () => {
        const limpio = expInput.value.replace(/\D/g, "").slice(0, 4);
        expInput.value = limpio.length > 2 ? `${limpio.slice(0, 2)}/${limpio.slice(2)}` : limpio;
    });
}

async function cargarCotizacionYEvento() {
    try {
        const [evento, cotResp] = await Promise.all([
            api.obtenerEventoPorId(seleccion.eventoId),
            api.cotizarCompra({
                eventoId: seleccion.eventoId,
                tipoId: seleccion.tipoId,
                asientos: serializarAsientos(seleccion.asientos),
                cantidad: seleccion.cantidad
            })
        ]);

        eventoActual = evento;
        cotizacion = cotResp;

        pintarResumen(evento, cotResp);
        iniciarTemporizador(cotResp.segundosParaPagar || 600);
    } catch (error) {
        mostrarError(error.message);
    }
}

function pintarResumen(evento, res) {
    document.getElementById("resumen-categoria").textContent = (evento.categoria || "EVENTO").toUpperCase();
    document.getElementById("resumen-evento").textContent = evento.nombre;
    document.getElementById("resumen-fecha").textContent = `${evento.fechaCompleta || evento.fecha || ""} ${evento.hora ? "• " + evento.hora + " hrs" : ""}`;
    document.getElementById("resumen-lugar").textContent = evento.lugar;
    document.getElementById("resumen-zona").textContent = res.zonaNombre || seleccion.zonaNombre;

    const listaEl = document.getElementById("resumen-asientos-lista");
    const fmt = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`;

    if (res.conAsientos && Array.isArray(res.asientos)) {
        listaEl.innerHTML = `<span class="seats-title">Tus Asientos Asignados:</span>` +
            res.asientos.map(a => `
                <div class="seat-badge-row">
                    <div class="seat-pill-tag">
                        <span class="seat-code">${a}</span>
                        <span>Fila ${a[0]} • Asiento ${a.slice(1)}</span>
                    </div>
                    <span class="seat-price">${fmt(res.precioUnitario)}</span>
                </div>
            `).join("");
        document.getElementById("timer-texto").textContent = `para pagar • Asientos ${res.asientos.join(", ")}`;
    } else {
        listaEl.innerHTML = `
            <span class="seats-title">Tus Boletos:</span>
            <div class="seat-badge-row">
                <div class="seat-pill-tag">
                    <span class="seat-code">${res.cantidad}x</span>
                    <span>${res.zonaNombre} • Sin asiento asignado</span>
                </div>
                <span class="seat-price">${fmt(res.precioUnitario)} c/u</span>
            </div>
        `;
        document.getElementById("timer-texto").textContent = `para pagar • ${res.cantidad} boleto(s) ${res.zonaNombre}`;
    }

    document.getElementById("resumen-subtotal-label").textContent = `Subtotal (${res.cantidad} ${res.cantidad === 1 ? "boleto" : "boletos"})`;
    document.getElementById("resumen-subtotal").textContent = fmt(res.subtotal);
    document.getElementById("resumen-cargos").textContent = fmt(res.cargoServicio);
    document.getElementById("resumen-iva").textContent = fmt(res.iva);
    document.getElementById("resumen-total").textContent = fmt(res.total);
    document.getElementById("btn-pagar").textContent = `PAGAR ${fmt(res.total)} Y OBTENER BOLETOS →`;
}

function iniciarTemporizador(segundosTotales) {
    let restantes = segundosTotales;
    const relojEl = document.getElementById("tiempo-restante");

    const actualizar = () => {
        const min = Math.floor(restantes / 60);
        const seg = String(restantes % 60).padStart(2, "0");
        relojEl.textContent = `${min}:${seg}`;

        if (restantes <= 0) {
            clearInterval(intervaloTimer);
            sessionStorage.removeItem("konticket_seleccion_actual");
            window.location.href = `venta-boletos.html?id=${seleccion.eventoId}&expirado=1`;
        }
        restantes--;
    };

    actualizar();
    intervaloTimer = setInterval(actualizar, 1000);
}

async function procesarPago(e) {
    e.preventDefault();
    const errorBox = document.getElementById("checkout-alert");
    errorBox.hidden = true;

    const email = document.getElementById("email").value.trim();
    const confirmEmail = document.getElementById("confirmEmail").value.trim();
    if (email.toLowerCase() !== confirmEmail.toLowerCase()) {
        mostrarError("Los correos electrónicos no coinciden.");
        return;
    }

    const nombre = document.getElementById("fullName").value.trim();
    const primerApellido = document.getElementById("firstLastName").value.trim();
    const segundoApellido = document.getElementById("secondLastName").value.trim();
    const telefono = document.getElementById("phone").value.trim();
    const metodoPago = document.querySelector('input[name="paymentMethod"]:checked')?.value || "Tarjeta de Crédito / Débito";

    const btnPagar = document.getElementById("btn-pagar");
    btnPagar.disabled = true;
    btnPagar.textContent = "PROCESANDO PAGO...";

    try {
        const resultado = await api.crearCompra({
            eventoId: seleccion.eventoId,
            tipoId: seleccion.tipoId,
            asientos: serializarAsientos(seleccion.asientos),
            cantidad: seleccion.cantidad,
            nombreCompleto: [nombre, primerApellido, segundoApellido].filter(Boolean).join(" "),
            email,
            telefono,
            metodoPago
        });

        clearInterval(intervaloTimer);
        sessionStorage.removeItem("konticket_seleccion_actual");
        sessionStorage.setItem("konticket_ultima_compra", JSON.stringify(resultado));
        window.location.href = `confirmacion-pago.html?folio=${encodeURIComponent(resultado.folio || resultado.codigoPedido || "")}`;

    } catch (error) {
        mostrarError(error.message);
        btnPagar.disabled = false;
        btnPagar.textContent = "PAGAR Y OBTENER BOLETOS →";
    }
}

function mostrarError(msg) {
    const errorBox = document.getElementById("checkout-alert");
    errorBox.textContent = msg;
    errorBox.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function serializarAsientos(asientos) {
    if (!asientos) return null;
    if (Array.isArray(asientos)) {
        return asientos.length > 0 ? asientos.join(",") : null;
    }
    const texto = String(asientos).trim();
    return texto.length > 0 ? texto : null;
}