import { estaAutenticado, obtenerUsuario, cerrarSesion } from "./storage.js";

export function inicializarHeader() {
    const guestCard = document.getElementById("sidebar-guest-card");
    const userCard = document.getElementById("sidebar-user-card");
    const logoutForm = document.getElementById("sidebar-logout-form");

    if (estaAutenticado()) {
        const user = obtenerUsuario() || {};
        if (guestCard) guestCard.hidden = true;
        if (userCard) {
            userCard.hidden = false;
            const nombreEl = document.getElementById("sidebar-user-name");
            const rolEl = document.getElementById("sidebar-user-role");
            if (nombreEl) nombreEl.textContent = user.nombre || "Usuario Konticket";
            if (rolEl) {
                const rol = (user.rol || "").toUpperCase();
                rolEl.textContent = rol === "ADMIN" ? "Administrador" : (rol === "ORGANIZADOR" ? "Organizador" : (user.email || "Asistente"));
            }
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

    // Buscador superior: redirige al catálogo con ?q=... si no estamos en index.html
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

    // Cerrar sidebar con tecla Escape
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            const toggle = document.getElementById("profile-menu-toggle");
            if (toggle) toggle.checked = false;
        }
    });
}