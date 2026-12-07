import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario, cerrarSesion } from "../services/storage.js";

let pasoActualGlobal = 1;
let modoEdicion = false;
let eventoId = null;
let conVentas = false;
let modalidadOriginal = "GENERAL";
let tieneImagenGuardada = false;
let tarjetaEnEdicion = null;

document.addEventListener("DOMContentLoaded", async () => {
    if (!estaAutenticado()) {
        window.location.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
        return;
    }

    const user = obtenerUsuario();
    if (user?.nombre) {
        document.getElementById("sidebar-user-name").textContent = user.nombre;
        document.getElementById("nombreOrganizadorInput").value = user.nombre;
    }

    document.getElementById("sidebar-logout-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        cerrarSesion();
        window.location.href = "login.html";
    });

    const params = new URLSearchParams(window.location.search);
    eventoId = params.get("id");
    modoEdicion = Boolean(eventoId);
    const pasoInicial = Number(params.get("paso")) || 1;

    configurarEventosUI();

    try {
        await cargarZonasMapa();
        if (modoEdicion) {
            await cargarEventoExistente(eventoId);
        } else {
            seleccionarModalidad("GENERAL");
        }
        actualizarVistaPrevia();
        if (pasoInicial > 1 && pasoInicial <= 4) {
            mostrarPaso(pasoInicial);
        }
    } catch (err) {
        mostrarError(err.message);
    }
});

function configurarEventosUI() {
    document.querySelectorAll(".stepper-nav a[data-step]").forEach(a => {
        a.addEventListener("click", () => cambiarPaso(Number(a.dataset.step)));
    });

    document.querySelectorAll("[data-next]").forEach(btn => {
        btn.addEventListener("click", () => cambiarPaso(Number(btn.dataset.next)));
    });

    document.querySelectorAll("#selectorModalidad button").forEach(btn => {
        btn.addEventListener("click", () => seleccionarModalidad(btn.dataset.modalidad));
    });

    document.getElementById("btnAbrirNuevoBoleto")?.addEventListener("click", () => {
        if (tarjetaEnEdicion) restaurarTarjetaEnEdicion();
        document.getElementById("tituloFormBoleto").textContent = "Nuevo Tipo de Boleto";
        document.getElementById("formNuevoBoleto").hidden = false;
    });

    document.getElementById("btnCancelarBoleto")?.addEventListener("click", () => {
        document.getElementById("formNuevoBoleto").hidden = true;
        if (tarjetaEnEdicion) restaurarTarjetaEnEdicion();
        limpiarFormBoleto();
    });

    document.getElementById("btnGuardarBoleto")?.addEventListener("click", guardarBoletoVisual);

    const campoImagen = document.getElementById("imagenFile");
    campoImagen.addEventListener("change", () => {
        const archivo = campoImagen.files[0];
        const caja = document.getElementById("previewImagen");
        if (archivo) {
            caja.style.backgroundImage = `url(${URL.createObjectURL(archivo)})`;
            document.getElementById("nombreImagen").textContent = archivo.name;
        } else {
            caja.style.backgroundImage = tieneImagenGuardada ? `url(${api.urlImagenEvento(eventoId)})` : "";
            document.getElementById("nombreImagen").textContent = tieneImagenGuardada ? "Deja vacío para conservar el banner actual" : "";
        }
    });

    document.getElementById("croquisFile").addEventListener("change", (e) => {
        document.getElementById("nombreCroquis").textContent = e.target.files[0]?.name || "";
    });

    ["nombre", "descripcion", "categoria", "fechaHoraEvento", "lugar"].forEach(id => {
        const el = document.getElementById(id);
        el?.addEventListener("input", actualizarVistaPrevia);
        el?.addEventListener("change", actualizarVistaPrevia);
    });

    document.getElementById("formEvento").addEventListener("submit", enviarFormulario);
}

async function cargarZonasMapa() {
    const data = await api.obtenerZonasMapa();
    document.getElementById("nombrePlantillaMapa").textContent = data.nombrePlantilla || "Estadio";
    const tbody = document.getElementById("tbodyZonasMapa");
    tbody.innerHTML = (data.zonas || []).map(z => `
        <tr class="fila-zona" data-codigo="${escapar(z.codigo)}" data-nombre="${escapar(z.nombre)}"
            data-asientos="${z.asientos}" data-numerada="${z.numerada}" data-tipo-id="" data-vendidos="0">
            <td><input type="checkbox" class="zona-vender"></td>
            <td>
                <div class="zona-nombre">
                    <span class="color-zona" style="background-color: ${escapar(z.color)};"></span>
                    <strong>${escapar(z.nombre)}</strong>
                </div>
                <small>${escapar(z.filas)}</small>
                <small class="zona-vendidos"></small>
            </td>
            <td>
                ${z.numerada
                    ? `<span>${z.asientos} asientos</span>`
                    : `<input type="number" class="zona-aforo" min="0" placeholder="Ej. 500" disabled>`}
            </td>
            <td><input type="number" class="zona-precio" min="0" step="0.01" placeholder="Ej. 650" disabled></td>
            <td><input type="text" class="zona-desc" maxlength="255" placeholder="${escapar(z.descripcion)}" disabled></td>
        </tr>
    `).join("");

    tbody.querySelectorAll(".fila-zona").forEach(fila => {
        const cb = fila.querySelector(".zona-vender");
        cb.addEventListener("change", () => {
            fila.classList.toggle("activa", cb.checked);
            fila.querySelectorAll(".zona-precio, .zona-desc, .zona-aforo").forEach(i => i.disabled = !cb.checked);
            actualizarProyeccion();
        });
        fila.querySelectorAll("input:not(.zona-vender)").forEach(i => i.addEventListener("input", actualizarProyeccion));
    });
}

async function cargarEventoExistente(id) {
    const ev = await api.obtenerEventoOrganizador(id);
    document.getElementById("page-title").textContent = "Konticket - Editar Evento";
    document.getElementById("eventoId").value = ev.id;
    document.getElementById("nombre").value = ev.nombre || "";
    document.getElementById("descripcion").value = ev.descripcion || "";
    document.getElementById("categoria").value = ev.categoria || "Música en Vivo / Festivales";
    document.getElementById("lugar").value = ev.lugar || "";
    document.getElementById("recintoNombre").value = ev.recintoNombre || "";
    document.getElementById("recintoDireccion").value = ev.recintoDireccion || "";
    document.getElementById("capacidad").value = ev.capacidad || "";
    
    if (ev.fechaHoraEvento) {
        document.getElementById("fechaHoraEvento").value = ev.fechaHoraEvento.slice(0, 16);
    }

    document.getElementById("opcionCancelado").hidden = false;
    if (ev.estadoEvento) {
        document.getElementById("estadoEvento").value = ev.estadoEvento;
    }

    conVentas = Boolean(ev.conVentas);
    modalidadOriginal = ev.modalidadAsientos === "NUMERADO" ? "NUMERADO" : "GENERAL";
    tieneImagenGuardada = Boolean(ev.tieneImagen);

    if (tieneImagenGuardada) {
        document.getElementById("previewImagen").style.backgroundImage = `url(${api.urlImagenEvento(ev.id)})`;
        document.getElementById("nombreImagen").textContent = "Deja vacío para conservar el banner actual";
    }
    if (ev.tieneCroquis) {
        document.getElementById("croquisActualImg").src = api.urlCroquisEvento(ev.id);
        document.getElementById("croquisActualBox").hidden = false;
    }

    const avisoEd = document.getElementById("aviso-edicion");
    avisoEd.hidden = false;
    document.getElementById("texto-edicion").innerHTML = conVentas
        ? "Estás editando un evento que <strong>ya tiene boletos vendidos</strong>: puedes cambiar datos, precios y aforo, pero no la modalidad ni quitar boletos vendidos."
        : "Estás editando este evento. Los cambios se guardan al presionar <strong>Guardar Cambios</strong>.";

    document.getElementById("textoResumenIntro").textContent = "Al guardar, los cambios se aplican de inmediato en el catálogo y en la venta.";
    document.getElementById("btnSubmitEvento").innerHTML = `<i class="fas fa-save"></i> GUARDAR CAMBIOS`;

    // Cargar tipos existentes
    const filas = Array.from(document.querySelectorAll(".fila-zona"));
    (ev.tiposExistentes || []).forEach(t => {
        const fila = modalidadOriginal === "NUMERADO"
            ? filas.find(f => normalizar(f.dataset.nombre) === normalizar(t.tipoNombre) || normalizar(f.dataset.codigo) === normalizar(t.tipoNombre))
            : null;
        if (fila) {
            fila.dataset.tipoId = t.id;
            fila.dataset.vendidos = t.cantidadVendida || 0;
            const cb = fila.querySelector(".zona-vender");
            cb.checked = true;
            cb.dispatchEvent(new Event("change"));
            fila.querySelector(".zona-precio").value = t.precio;
            fila.querySelector(".zona-desc").value = t.descripcion || "";
            const campoAforo = fila.querySelector(".zona-aforo");
            if (campoAforo) campoAforo.value = t.cantidad;
            if ((t.cantidadVendida || 0) > 0) {
                cb.disabled = true;
                fila.querySelector(".zona-vendidos").textContent = `${t.cantidadVendida} vendidos`;
            }
        } else {
            renderizarBoleto(t.tipoNombre, t.precio, t.cantidad, "4", t.descripcion || "Sin descripción", t.id, t.cantidadVendida || 0);
        }
    });

    seleccionarModalidad(modalidadOriginal);
}

function mostrarPaso(numero) {
    document.querySelectorAll(".step-section").forEach(p => p.classList.remove("activo"));
    document.querySelectorAll(".stepper-nav a").forEach(l => l.classList.remove("activo"));
    document.getElementById("paso" + numero).classList.add("activo");
    document.getElementById("nav-paso" + numero).classList.add("activo");
    pasoActualGlobal = numero;
    if (numero === 4) actualizarResumen();
}

function cambiarPaso(destino) {
    if (destino > pasoActualGlobal) {
        const seccion = document.getElementById("paso" + pasoActualGlobal);
        let valido = true;
        seccion.querySelectorAll("input[required], select[required]").forEach(c => {
            if (!c.checkValidity()) {
                c.reportValidity();
                valido = false;
            }
        });
        if (!valido) return;
        document.getElementById("nav-paso" + pasoActualGlobal).classList.add("completado");
    }
    mostrarPaso(destino);
    document.querySelector(".main-content").scrollTo({ top: 0, behavior: "smooth" });
}

function seleccionarModalidad(modalidad) {
    if (modoEdicion && conVentas && modalidad !== modalidadOriginal) {
        alert("No puedes cambiar la modalidad: este evento ya tiene boletos vendidos.");
        return;
    }
    document.getElementById("modalidadAsientos").value = modalidad;
    document.querySelectorAll("#selectorModalidad button").forEach(b => {
        b.classList.toggle("active", b.dataset.modalidad === modalidad);
    });
    const numerado = modalidad === "NUMERADO";
    document.getElementById("avisoModalidad").hidden = !numerado;
    document.getElementById("panelMapa").hidden = !numerado;
    document.getElementById("seccionTiposGenerales").hidden = numerado;
    actualizarProyeccion();
}

function guardarBoletoVisual() {
    const nombre = document.getElementById("tempTicketName").value.trim();
    const precio = parseFloat(document.getElementById("tempTicketPrice").value) || 0;
    const aforo = parseInt(document.getElementById("tempTicketQty").value, 10) || 0;
    const limite = document.getElementById("tempTicketLimit").value || "4";
    const desc = document.getElementById("tempTicketDesc").value.trim() || "Sin descripción";

    if (!nombre || precio <= 0) {
        alert("Por favor, llena el Nombre del boleto y pon un Precio Base válido.");
        return;
    }

    if (tarjetaEnEdicion) {
        const id = tarjetaEnEdicion.dataset.id || "";
        const vendidos = parseInt(tarjetaEnEdicion.dataset.vendidos, 10) || 0;
        if (aforo < vendidos) {
            alert(`El aforo no puede ser menor a los ${vendidos} boletos ya vendidos.`);
            return;
        }
        const anterior = tarjetaEnEdicion;
        tarjetaEnEdicion = null;
        renderizarBoleto(nombre, precio, aforo, limite, desc, id, vendidos, anterior);
        anterior.remove();
    } else {
        renderizarBoleto(nombre, precio, aforo, limite, desc);
    }

    document.getElementById("formNuevoBoleto").hidden = true;
    limpiarFormBoleto();
}

function limpiarFormBoleto() {
    ["tempTicketName", "tempTicketPrice", "tempTicketQty", "tempTicketDesc"].forEach(id => document.getElementById(id).value = "");
    document.getElementById("tempTicketLimit").value = "4";
}

function restaurarTarjetaEnEdicion() {
    if (!tarjetaEnEdicion) return;
    tarjetaEnEdicion.hidden = false;
    tarjetaEnEdicion = null;
    actualizarProyeccion();
}

function renderizarBoleto(nombre, precioBase, aforo, limite, desc, id = "", vendidos = 0, antesDe = null) {
    const comision = precioBase * 0.12;
    const precioAsistente = precioBase + comision;
    const isVIP = precioBase >= 1000;

    const html = `
        <div class="ticket-card-detailed ${isVIP ? "alta-demanda" : ""}"
             data-id="${escapar(id)}" data-vendidos="${vendidos}" data-nombre="${escapar(nombre)}"
             data-precio="${precioBase}" data-aforo="${aforo}" data-limite="${escapar(limite)}" data-desc="${escapar(desc)}">
            ${isVIP ? `<div class="alta-demanda-badge">ALTA DEMANDA SUGERIDA</div>` : ""}
            <div class="ticket-header">
                <div class="ticket-title-area">
                    <div class="ticket-icon">${isVIP ? `<i class="fas fa-star"></i>` : "#"}</div>
                    <div>
                        <strong class="ticket-nombre">${escapar(nombre)}</strong>
                        <span class="badge-soft badge-activo">Activo</span>
                        ${vendidos > 0 ? `<span class="badge-soft badge-vendidos">${vendidos} vendidos</span>` : ""}
                        <p class="ticket-descripcion">${escapar(desc)}</p>
                    </div>
                </div>
                <div class="ticket-precio-area">
                    <span class="ticket-precio-etiqueta">PRECIO AL ASISTENTE</span>
                    <div class="ticket-precio ${isVIP ? "ticket-precio-vip" : ""}">$${precioAsistente.toLocaleString("es-MX")} <small class="ticket-precio-moneda">MXN</small></div>
                </div>
            </div>
            <div class="ticket-stats-grid">
                <div class="stat-col"><span>Precio Base Promotor</span><strong>$${precioBase.toLocaleString("es-MX")} MXN</strong></div>
                <div class="stat-col"><span>Comisión Konticket (12%)</span><strong>+$${comision.toLocaleString("es-MX")} MXN</strong></div>
                <div class="stat-col"><span>Aforo Asignado</span><strong>${aforo.toLocaleString("es-MX")} boletos</strong></div>
                <div class="stat-col"><span>Límite por Compra</span><strong>${escapar(limite)} boletos / persona</strong></div>
            </div>
            <div class="ticket-footer">
                <div><i class="fas ${isVIP ? "fa-shield-alt text-pink" : "fa-lock"}"></i> <span>Venta habilitada inmediatamente tras publicación</span></div>
                <div class="ticket-actions">
                    <i class="fas fa-pen btn-edit-ticket" title="Editar"></i>
                    <i class="fas fa-trash btn-del-ticket ${vendidos > 0 ? "accion-deshabilitada" : ""}" title="Eliminar"></i>
                </div>
            </div>
        </div>
    `;

    if (antesDe) {
        antesDe.insertAdjacentHTML("beforebegin", html);
    } else {
        document.getElementById("listaBoletosVisual").insertAdjacentHTML("beforeend", html);
    }

    const lista = document.getElementById("listaBoletosVisual");
    lista.querySelectorAll(".btn-edit-ticket").forEach(btn => {
        btn.onclick = () => {
            if (tarjetaEnEdicion) restaurarTarjetaEnEdicion();
            const card = btn.closest(".ticket-card-detailed");
            document.getElementById("tituloFormBoleto").textContent = "Editar Tipo de Boleto";
            document.getElementById("tempTicketName").value = card.dataset.nombre;
            document.getElementById("tempTicketPrice").value = card.dataset.precio;
            document.getElementById("tempTicketQty").value = card.dataset.aforo;
            document.getElementById("tempTicketLimit").value = card.dataset.limite;
            document.getElementById("tempTicketDesc").value = card.dataset.desc === "Sin descripción" ? "" : card.dataset.desc;
            tarjetaEnEdicion = card;
            card.hidden = true;
            document.getElementById("formNuevoBoleto").hidden = false;
            actualizarProyeccion();
        };
    });

    lista.querySelectorAll(".btn-del-ticket").forEach(btn => {
        btn.onclick = () => {
            const card = btn.closest(".ticket-card-detailed");
            const v = parseInt(card.dataset.vendidos, 10) || 0;
            if (v > 0) {
                alert("Este boleto ya tiene ventas y no se puede eliminar.");
                return;
            }
            if (confirm("¿Eliminar este tipo de boleto?")) {
                card.remove();
                actualizarProyeccion();
            }
        };
    });

    actualizarProyeccion();
}

function tiposActivos() {
    const mod = document.getElementById("modalidadAsientos").value;
    if (mod === "NUMERADO") {
        return Array.from(document.querySelectorAll(".fila-zona"))
            .filter(f => f.querySelector(".zona-vender").checked)
            .map(f => ({
                id: f.dataset.tipoId || "",
                nombre: f.dataset.nombre,
                precio: parseFloat(f.querySelector(".zona-precio").value) || 0,
                aforo: f.dataset.numerada === "true"
                    ? (parseInt(f.dataset.asientos, 10) || 0)
                    : (parseInt(f.querySelector(".zona-aforo").value, 10) || 0),
                descripcion: f.querySelector(".zona-desc").value.trim(),
                vendidos: parseInt(f.dataset.vendidos, 10) || 0
            }));
    }
    return Array.from(document.querySelectorAll("#listaBoletosVisual .ticket-card-detailed"))
        .filter(t => !t.hidden)
        .map(t => ({
            id: t.dataset.id || "",
            nombre: t.dataset.nombre,
            precio: parseFloat(t.dataset.precio) || 0,
            aforo: parseInt(t.dataset.aforo, 10) || 0,
            descripcion: t.dataset.desc,
            vendidos: parseInt(t.dataset.vendidos, 10) || 0
        }));
}

function actualizarProyeccion() {
    const tipos = tiposActivos();
    const aforo = tipos.reduce((s, t) => s + t.aforo, 0);
    const total = tipos.reduce((s, t) => s + t.precio * t.aforo, 0);
    const txt = `$${total.toLocaleString("es-MX")} MXN`;
    document.getElementById("totalProyeccion").textContent = txt;
    document.getElementById("totalAforo").textContent = aforo.toLocaleString("es-MX");
    document.getElementById("aforoMapa").textContent = aforo.toLocaleString("es-MX");
    document.getElementById("proyeccionMapa").textContent = txt;
}

function actualizarVistaPrevia() {
    const nombre = document.getElementById("nombre").value.trim();
    const desc = document.getElementById("descripcion").value.trim();
    const cat = document.getElementById("categoria").value;
    const fecha = document.getElementById("fechaHoraEvento").value;
    const lugar = document.getElementById("lugar").value.trim();

    document.getElementById("previewNombre").textContent = nombre || "[Nombre de tu Evento]";
    document.getElementById("previewDescripcion").textContent = desc;
    document.getElementById("previewCategoria").textContent = cat || "[Categoría]";
    document.getElementById("previewDetalle").textContent = [fecha ? fecha.replace("T", " • ") : "", lugar].filter(Boolean).join(" · ");
}

function actualizarResumen() {
    const cont = document.getElementById("resumenFinal");
    const tipos = tiposActivos();
    const aforoTotal = tipos.reduce((s, t) => s + t.aforo, 0);
    const proyeccion = tipos.reduce((s, t) => s + t.precio * t.aforo, 0);

    cont.innerHTML = `
        <div class="resumen-fila"><span>Evento</span><strong>${escapar(document.getElementById("nombre").value || "—")}</strong></div>
        <div class="resumen-fila"><span>Categoría</span><strong>${escapar(document.getElementById("categoria").value)}</strong></div>
        <div class="resumen-fila"><span>Fecha</span><strong>${escapar((document.getElementById("fechaHoraEvento").value || "—").replace("T", " "))}</strong></div>
        <div class="resumen-fila"><span>Lugar</span><strong>${escapar(document.getElementById("lugar").value || "—")}</strong></div>
        <div class="resumen-fila"><span>Recinto</span><strong>${escapar(document.getElementById("recintoNombre").value || "—")}</strong></div>
        <div class="resumen-fila"><span>Dirección</span><strong>${escapar(document.getElementById("recintoDireccion").value || "—")}</strong></div>
        <div class="resumen-fila"><span>Modalidad</span><strong>${document.getElementById("modalidadAsientos").value === "NUMERADO" ? "Mapa Numerado" : "Entrada General"}</strong></div>
        <div class="resumen-fila"><span>Aforo asignado</span><strong>${aforoTotal.toLocaleString("es-MX")} boletos</strong></div>
        <div class="resumen-fila"><span>Proyección</span><strong>$${proyeccion.toLocaleString("es-MX")} MXN</strong></div>
    `;
}

async function enviarFormulario(e) {
    e.preventDefault();
    document.getElementById("aviso-error").hidden = true;

    const tipos = tiposActivos();
    if (!tipos.length) {
        alert("Debes configurar al menos un tipo de boleto o zona del mapa.");
        mostrarPaso(3);
        return;
    }

    const fd = new FormData();
    if (modoEdicion && eventoId) fd.append("id", eventoId);
    fd.append("nombre", document.getElementById("nombre").value.trim());
    fd.append("descripcion", document.getElementById("descripcion").value.trim());
    fd.append("categoria", document.getElementById("categoria").value);
    fd.append("lugar", document.getElementById("lugar").value.trim());
    fd.append("recintoNombre", document.getElementById("recintoNombre").value.trim());
    fd.append("recintoDireccion", document.getElementById("recintoDireccion").value.trim());
    fd.append("fechaHoraEvento", document.getElementById("fechaHoraEvento").value);
    const cap = document.getElementById("capacidad").value;
    if (cap) fd.append("capacidad", cap);
    fd.append("modalidadAsientos", document.getElementById("modalidadAsientos").value);
    fd.append("estadoEvento", document.getElementById("estadoEvento").value);

    const img = document.getElementById("imagenFile").files[0];
    if (img) fd.append("imagenFile", img);
    const croq = document.getElementById("croquisFile").files[0];
    if (croq) fd.append("croquisFile", croq);

    tipos.forEach(t => {
        fd.append("tipoId", t.id || "");
        fd.append("tipoNombre", t.nombre);
        fd.append("tipoPrecio", String(t.precio));
        fd.append("tipoAforo", String(t.aforo));
        fd.append("tipoDescripcion", t.descripcion || "");
    });

    const btn = document.getElementById("btnSubmitEvento");
    btn.disabled = true;
    btn.textContent = "GUARDANDO...";

    try {
        const res = await api.guardarEventoOrganizador(fd);
        const flag = modoEdicion ? `eventoActualizado=1&eventoId=${res.id}` : "eventoCreado=1";
        window.location.href = `panel-organizador.html?${flag}`;
    } catch (err) {
        mostrarError(err.message);
        btn.disabled = false;
        btn.innerHTML = modoEdicion
            ? `<i class="fas fa-save"></i> GUARDAR CAMBIOS`
            : `<i class="fas fa-rocket"></i> PUBLICAR EVENTO EN VIVO`;
    }
}

function mostrarError(msg) {
    const box = document.getElementById("aviso-error");
    document.getElementById("texto-error").textContent = msg;
    box.hidden = false;
    document.querySelector(".main-content").scrollTo({ top: 0, behavior: "smooth" });
}

function normalizar(t) {
    return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function escapar(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}