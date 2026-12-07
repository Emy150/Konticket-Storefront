import { estaAutenticado, obtenerUsuario, cerrarSesion } from "./storage.js";

export function inicializarHeader() {
    const guestCard = document.getElementById("sidebar-guest-card");
    const userCard = document.getElementById("sidebar-user-card");
    const logoutForm = document.getElementById("sidebar-logout-form");
    const user = obtenerUsuario() || {};
    const rol = String(user.rol || "").toUpperCase();
    const esOrganizador = rol.includes("ORGANIZADOR");
    const esAdmin = rol.includes("ADMIN");

    if (guestCard) guestCard.hidden = true;
        if (userCard) {
            userCard.hidden = false;
            const nombreEl = document.getElementById("sidebar-user-name");
            const rolEl = document.getElementById("sidebar-user-role");
            if (nombreEl) nombreEl.textContent = user.nombre || "Usuario Konticket";
            if (rolEl) {
                rolEl.textContent = esAdmin ? "Administrador" : (esOrganizador ? "Organizador" : (user.email || "Asistente"));
            }
        }

        const sidebarMenu = document.querySelector(".sidebar-menu");
        if (esOrganizador && sidebarMenu && !sidebarMenu.querySelector("[data-org-link]")) {
            const actual = window.location.pathname.split("/").pop() || "index.html";
            const htmlOrg = `
                <a href="panel-organizador.html" data-org-link class="sidebar-item ${actual === "panel-organizador.html" ? "active" : ""}">
                    <span>📊 Panel de Gestión</span>
                </a>
                <a href="form-evento.html" data-org-link class="sidebar-item ${actual === "form-evento.html" ? "active" : ""}">
                    <span>➕ Crear Evento</span>
                </a>
                <a href="perfil-organizador.html" data-org-link class="sidebar-item ${actual === "perfil-organizador.html" ? "active" : ""}">
                    <span>👤 Mi Perfil</span>
                </a>
            `;
            sidebarMenu.insertAdjacentHTML("afterbegin", htmlOrg);
        }

    if (estaAutenticado()) {
        const user = obtenerUsuario() || {};
        const rol = (user.rol || "").toUpperCase();

        if (guestCard) guestCard.hidden = true;
        if (userCard) {
            userCard.hidden = false;
            const nombreEl = document.getElementById("sidebar-user-name");
            const rolEl = document.getElementById("sidebar-user-role");
            if (nombreEl) nombreEl.textContent = user.nombre || "Usuario Konticket";
            if (rolEl) {
                rolEl.textContent = rol === "ADMIN" ? "Administrador" : (rol === "ORGANIZADOR" ? "Organizador" : (user.email || "Asistente"));
            }
        }

        // Inyectar enlaces de Organizador en el sidebar si no existen ya en la página
        const sidebarMenu = document.querySelector(".sidebar-menu");
        if (rol === "ORGANIZADOR" && sidebarMenu && !sidebarMenu.querySelector('[data-org-link]')) {
            const actual = window.location.pathname.split("/").pop() || "index.html";
            const htmlOrg = `
                <a href="panel-organizador.html" data-org-link class="sidebar-item ${actual === "panel-organizador.html" ? "active" : ""}">
                    <span>📊 Panel de Gestión</span>
                </a>
                <a href="form-evento.html" data-org-link class="sidebar-item ${actual === "form-evento.html" ? "active" : ""}">
                    <span>➕ Crear Evento</span>
                </a>
                <a href="perfil-organizador.html" data-org-link class="sidebar-item ${actual === "perfil-organizador.html" ? "active" : ""}">
                    <span>👤 Perfil Organizador</span>
                </a>
            `;
            sidebarMenu.insertAdjacentHTML("afterbegin", htmlOrg);
        }

        if (logoutForm) {
            logoutForm.hidden = false;
            logoutForm.addEventListener("submit", (e) => {
                e.preventDefault();
                cerrarSesion();
                window.location.href = "index.html";
            });
        }
    } else {
        if (guestCard) guestCard.hidden = false;
        if (userCard) userCard.hidden = true;
        if (logoutForm) logoutForm.hidden = true;
    }

    const formBuscador = document.getElementById("header-search-form");
    const inputBuscador = document.getElementById("input-buscador");
    const params = new URLSearchParams(window.location.search);

    if (inputBuscador && params.get("q")) {
        inputBuscador.value = params.get("q");
        document.querySelectorAll(".categoria-link").forEach(link => {
            if (link.textContent.trim().toLowerCase() === params.get("q").trim().toLowerCase()) {
                link.classList.add("activa");
            }
        });
    }

    formBuscador?.addEventListener("submit", (e) => {
        const q = inputBuscador?.value.trim() || "";
        const enIndex = window.location.pathname.endsWith("index.html") || window.location.pathname === "/";
        if (!enIndex) {
            e.preventDefault();
            window.location.href = q ? `index.html?q=${encodeURIComponent(q)}` : "index.html";
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            const toggle = document.getElementById("profile-menu-toggle");
            if (toggle) toggle.checked = false;
        }
    });
}