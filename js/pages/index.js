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
    const container = document.getElementById("slides-container");
    const dots = document.getElementById("slider-dots");
    if (!section || !container || !dots) return;

    section.hidden = false;
    container.innerHTML = destacados.map((ev, idx) => `
        <div class="hero-slide ${idx === 0 ? "active" : ""}">
            <img src="${api.urlImagenEvento(ev.id)}" alt="${escapar(ev.nombre)}" class="slide-bg" onerror="this.src='img/default-event.jpg'">
            <div class="slide-overlay"></div>
            <div class="slide-content">
                <span class="slide-badge">${escapar(ev.categoria || "DESTACADO")}</span>
                <h1 class="slide-title">${escapar(ev.nombre)}</h1>
                <p class="slide-meta">📅 ${formatearFecha(ev.fecha)} • 📍 ${escapar(ev.lugar || "")}</p>
                <a href="venta-boletos.html?id=${ev.id}" class="btn-slide-cta">Comprar Boletos ➔</a>
            </div>
        </div>
    `).join("");

    dots.innerHTML = destacados.map((_, idx) =>
        `<button type="button" class="dot-btn ${idx === 0 ? "active" : ""}" data-idx="${idx}"></button>`
    ).join("");

    dots.querySelectorAll(".dot-btn").forEach(dot => {
        dot.addEventListener("click", () => irASlide(Number(dot.dataset.idx)));
    });

    clearInterval(intervaloSlider);
    if (destacados.length > 1) {
        intervaloSlider = setInterval(() => {
            irASlide((slideActual + 1) % destacados.length);
        }, 5000);
    }
}

function irASlide(idx) {
    const slides = document.querySelectorAll(".hero-slide");
    const dots = document.querySelectorAll(".dot-btn");
    if (!slides.length) return;
    slideActual = idx;
    slides.forEach((s, i) => s.classList.toggle("active", i === idx));
    dots.forEach((d, i) => d.classList.toggle("active", i === idx));
}

function crearTarjetaEvento(ev) {
    const disponibles = Number(ev.boletosDisponibles ?? ev.disponibles ?? 0);
    const capacidad = Number(ev.capacidadTotal ?? ev.capacidad ?? disponibles ?? 100);
    const agotado = ev.agotado === true || disponibles <= 0;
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
                <img src="${api.urlImagenEvento(ev.id)}" alt="${escapar(ev.nombre)}" onerror="this.src='img/default-event.jpg'">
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