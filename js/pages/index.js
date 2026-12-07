import { api } from "../services/api.js";
import { inicializarHeader } from "../services/header.js";

const estado = {
    categoria: "Todos",
    tiempo: "Todos",
    precioMax: 1500,
    disponibilidad: "Todos",
    q: ""
};

let slideActual = 0;
let intervaloSlider = null;

document.addEventListener("DOMContentLoaded", () => {
    inicializarHeader();

    const params = new URLSearchParams(window.location.search);
    if (params.get("q")) {
        estado.q = params.get("q");
        const input = document.getElementById("input-buscador");
        if (input) input.value = estado.q;
    }

    configurarFiltros();
    cargarCatalogo();
});

function configurarFiltros() {
    document.querySelectorAll("#grupo-categorias button").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#grupo-categorias button").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            estado.categoria = btn.dataset.cat;
            cargarCatalogo();
        });
    });

    document.querySelectorAll("#grupo-tiempo button").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#grupo-tiempo button").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            estado.tiempo = btn.dataset.time;
            cargarCatalogo();
        });
    });

    document.querySelectorAll("#grupo-disponibilidad button[data-disp]").forEach(btn => {
        btn.addEventListener("click", () => {
            document.querySelectorAll("#grupo-disponibilidad button[data-disp]").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            estado.disponibilidad = btn.dataset.disp;
            cargarCatalogo();
        });
    });

    const range = document.getElementById("precio-range");
    const label = document.getElementById("precio-label");
    range?.addEventListener("input", () => {
        estado.precioMax = Number(range.value);
        if (label) {
            label.textContent = estado.precioMax >= 1500 ? "Sin límite" : `$${estado.precioMax} MXN`;
        }
    });

    document.getElementById("filter-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        cargarCatalogo();
    });

    document.getElementById("btn-limpiar")?.addEventListener("click", () => {
        estado.categoria = "Todos";
        estado.tiempo = "Todos";
        estado.precioMax = 1500;
        estado.disponibilidad = "Todos";
        estado.q = "";

        const inputBuscador = document.getElementById("input-buscador");
        if (inputBuscador) inputBuscador.value = "";
        if (range) range.value = 1500;
        if (label) label.textContent = "Sin límite";

        document.querySelectorAll("#grupo-categorias button").forEach((b, i) => b.classList.toggle("active", i === 0));
        document.querySelectorAll("#grupo-tiempo button").forEach((b, i) => b.classList.toggle("active", i === 0));
        document.querySelectorAll("#grupo-disponibilidad button[data-disp]").forEach((b, i) => b.classList.toggle("active", i === 0));
        document.querySelectorAll(".categoria-link").forEach(l => l.classList.remove("activa"));

        window.history.replaceState({}, "", "index.html");
        cargarCatalogo();
    });
}

async function cargarCatalogo() {
    const grid = document.getElementById("events-grid");
    const estadoBox = document.getElementById("estado-catalogo");

    if (grid) grid.innerHTML = "";
    if (estadoBox) {
        estadoBox.hidden = false;
        estadoBox.innerHTML = `<p style="color:#64748B;">Cargando eventos...</p>`;
    }

    try {
        const respuesta = await api.obtenerEventos(estado);
        const eventos = Array.isArray(respuesta) ? respuesta : (respuesta?.content || respuesta?.eventos || []);

        const hayFiltros = estado.categoria !== "Todos" || estado.tiempo !== "Todos" ||
                           estado.precioMax < 1500 || estado.disponibilidad !== "Todos" || estado.q !== "";

        if (!hayFiltros && eventos.length > 0) {
            renderizarSlider(eventos.slice(0, 4));
        } else {
            const hero = document.getElementById("hero-section");
            if (hero) hero.hidden = true;
        }

        if (eventos.length === 0) {
            if (estadoBox) {
                estadoBox.hidden = false;
                estadoBox.innerHTML = `<p>No encontramos eventos con esos filtros. <a href="#" id="link-reset">Ver todo el catálogo</a></p>`;
                document.getElementById("link-reset")?.addEventListener("click", (e) => {
                    e.preventDefault();
                    document.getElementById("btn-limpiar")?.click();
                });
            }
            return;
        }

        if (estadoBox) estadoBox.hidden = true;
        if (grid) grid.innerHTML = eventos.map(crearTarjetaEvento).join("");
    } catch (err) {
        if (estadoBox) {
            estadoBox.hidden = false;
            estadoBox.innerHTML = `<p style="color:#E6005C;">Error al conectar con el servidor: ${escapar(err.message)}</p>`;
        }
    }
}

function renderizarSlider(destacados) {
    const section = document.getElementById("hero-section");
    const radios = document.getElementById("slider-radios");
    const track = document.getElementById("slides-container");
    const dots = document.getElementById("slider-dots");
    if (!section || !radios || !track || !dots) return;

    const items = destacados.slice(0, 3);
    section.hidden = false;
    section.className = `hero-slider-section slider-${items.length}`;

    radios.innerHTML = items.map((_, idx) =>
        `<input type="radio" name="hero-slider" id="slide-${idx + 1}" class="slider-radio" ${idx === 0 ? "checked" : ""}>`
    ).join("");

    track.innerHTML = items.map((ev) => {
        const precioMin = ev.precioMinimo ?? ev.precioDesde ?? 0;
        return `
            <article class="event-card">
                <img src="${api.urlImagenEvento(ev.id)}" alt="${escapar(ev.nombre)}" class="event-card-bg" onerror="this.style.display='none'">
                <div class="event-card-content">
                    <div class="card-top-bar">
                        <div class="top-left-badges">
                            <span class="badge badge-featured"><span class="dot"></span> DESTACADO</span>
                            <span class="badge badge-glass">${escapar((ev.categoria || "EVENTO").toUpperCase())}</span>
                        </div>
                        <div class="top-right-badges">
                            <span class="badge badge-glass">📍 <strong>${escapar(ev.lugar || "Por confirmar")}</strong></span>
                        </div>
                    </div>

                    <div class="card-main-info">
                        <div class="event-meta">📅 ${formatearFecha(ev.fecha)}</div>
                        <h2 class="event-title">${escapar(ev.nombre)}</h2>
                        <p class="event-description">${escapar(ev.descripcion || "Adquiere tus boletos oficiales en Konticket con acceso garantizado.")}</p>
                    </div>

                    <div class="card-footer">
                        <div class="price-container">
                            Boletos desde
                            <span class="price-amount">$${Number(precioMin).toLocaleString("es-MX")} <small>MXN</small></span>
                        </div>
                        <div class="card-actions">
                            <a href="venta-boletos.html?id=${ev.id}" class="btn-buy">Comprar Boletos ➔</a>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join("");

    dots.innerHTML = items.map((_, idx) =>
        `<label for="slide-${idx + 1}" class="dot-btn" data-idx="${idx}"></label>`
    ).join("");

    dots.querySelectorAll(".dot-btn").forEach(dot => {
        dot.addEventListener("click", () => irASlide(Number(dot.dataset.idx)));
    });

    slideActual = 0;
    clearInterval(intervaloSlider);
    if (items.length > 1) {
        intervaloSlider = setInterval(() => {
            irASlide((slideActual + 1) % items.length);
        }, 5000);
    }
}

function irASlide(idx) {
    const radio = document.getElementById(`slide-${idx + 1}`);
    if (!radio) return;
    slideActual = idx;
    radio.checked = true;
}

function crearTarjetaEvento(ev) {
    const disponibles = Number(ev.boletosDisponibles ?? ev.disponibles ?? 0);
    const capacidad = Number(ev.capacidadTotal ?? ev.capacidad ?? disponibles ?? 100);
    const agotado = ev.agotado === true
        || ev.disponible === false
        || ev.estadoEvento === "AGOTADO"
        || disponibles <= 0;
    const porcentaje = capacidad > 0 ? Math.min(100, Math.round(((capacidad - disponibles) / capacidad) * 100)) : 0;
    const pocos = !agotado && disponibles <= Math.max(10, capacidad * 0.15);
    const precioMin = ev.precioMinimo ?? ev.precioDesde ?? 0;

    let badgeEstado = `<span class="badge-status badge-green">DISPONIBLE</span>`;
    if (agotado) badgeEstado = `<span class="badge-status badge-disabled">AGOTADO</span>`;
    else if (pocos) badgeEstado = `<span class="badge-status badge-pink">ÚLTIMOS BOLETOS</span>`;

    const boton = agotado
        ? `<span class="btn-action btn-disabled">Agotado</span>`
        : `<a href="venta-boletos.html?id=${ev.id}" class="btn-action btn-dark">Comprar</a>`;

    return `
        <article class="event-card-item">
            <a href="venta-boletos.html?id=${ev.id}" class="card-thumb">
                <img src="${api.urlImagenEvento(ev.id)}" alt="${escapar(ev.nombre)}" onerror="this.onerror=null; this.style.display='none'">
                ${badgeEstado}
                <span class="badge-date">${formatearFechaCorta(ev.fecha)}</span>
            </a>
            <div class="card-details">
                <div>
                    <div class="card-category-row">
                        <span class="card-category">${escapar((ev.categoria || "EVENTO").toUpperCase())}</span>
                        <span class="card-organizer">${escapar(ev.organizadorNombre || "Konticket")}</span>
                    </div>
                    <h3 class="card-event-title">
                        <a href="venta-boletos.html?id=${ev.id}" class="card-event-link">${escapar(ev.nombre)}</a>
                    </h3>
                    <p class="card-venue">📍 ${escapar(ev.lugar || "Por confirmar")}</p>
                </div>

                <div>
                    <div class="card-capacity">
                        <div class="capacity-info">
                            <span>Disponibilidad</span>
                            <strong class="${pocos ? "text-pink" : ""}">${agotado ? "0 lugares" : `${disponibles} disponibles`}</strong>
                        </div>
                        <div class="progress-bar-bg">
                            <div class="progress-bar-fill ${pocos ? "fill-pink" : "fill-navy"}" style="width: ${porcentaje}%"></div>
                        </div>
                    </div>

                    <div class="card-footer-action">
                        <div class="price-box">
                            <small>DESDE</small>
                            <span class="price-tag">$${Number(precioMin).toLocaleString("es-MX")} <small>MXN</small></span>
                        </div>
                        ${boton}
                    </div>
                </div>
            </div>
        </article>
    `;
}

function formatearFecha(iso) {
    if (!iso) return "Fecha por confirmar";
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function formatearFechaCorta(iso) {
    if (!iso) return "PRÓXIMAMENTE";
    const d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" }).toUpperCase();
}

function escapar(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}