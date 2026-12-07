import { api } from "../services/api.js";
import { estaAutenticado, obtenerUsuario, guardarSesion, cerrarSesion } from "../services/storage.js";

document.addEventListener("DOMContentLoaded", async () => {
    if (!estaAutenticado()) {
        window.location.href = `login.html?redirect=${encodeURIComponent("perfil-organizador.html")}`;
        return;
    }

    document.getElementById("sidebar-logout-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        cerrarSesion();
        window.location.href = "login.html";
    });

    await cargarPerfil();

    document.getElementById("formPerfilOrganizador")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("btnGuardarPerfil");
        btn.disabled = true;

        try {
            const payload = {
                nombre: document.getElementById("nombre").value.trim(),
                correo: document.getElementById("correo").value.trim(),
                telefono: document.getElementById("telefono").value.trim(),
                fechaNacimiento: document.getElementById("fechaNacimiento").value || null,
                contrasenia: document.getElementById("nuevaContrasenia").value || null
            };

            const res = await api.actualizarPerfilOrganizador(payload);

            const actual = obtenerUsuario() || {};
            guardarSesion({
                ...actual,
                nombre: payload.nombre,
                email: payload.correo
            });

            if (res.correoCambiado) {
                alert("Correo actualizado. Por seguridad, vuelve a iniciar sesión con tu nuevo correo.");
                cerrarSesion();
                window.location.href = "login.html";
                return;
            }

            document.getElementById("nuevaContrasenia").value = "";
            mostrarAviso(res.mensaje || "Perfil actualizado correctamente.");
            await cargarPerfil();
        } catch (err) {
            mostrarAviso(err.message, true);
        } finally {
            btn.disabled = false;
        }
    });
});

async function cargarPerfil() {
    try {
        const p = await api.obtenerPerfilOrganizador();
        document.getElementById("nombre").value = p.nombre || "";
        document.getElementById("correo").value = p.correo || "";
        document.getElementById("telefono").value = p.telefono || "";
        document.getElementById("fechaNacimiento").value = p.fechaNacimiento || "";

        document.getElementById("resumen-nombre").textContent = p.nombre || "Organizador";
        document.getElementById("resumen-correo").textContent = p.correo || "";
        document.getElementById("resumen-total-eventos").textContent = p.totalEventos ?? 0;
        document.getElementById("avatar-inicial").textContent = (p.nombre || "O").charAt(0).toUpperCase();
        document.getElementById("sidebar-user-name").textContent = p.nombre || "Organizador";
    } catch (err) {
        mostrarAviso(err.message, true);
    }
}

function mostrarAviso(texto, esError = false) {
    const box = document.getElementById("aviso-perfil");
    box.className = esError ? "aviso-panel aviso-panel-error" : "aviso-panel";
    box.innerHTML = `<i class="fas ${esError ? "fa-exclamation-circle" : "fa-check-circle"}"></i> ${texto}`;
    box.hidden = false;
}