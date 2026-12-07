import { api } from "../services/api.js";
import { guardarSesion } from "../services/storage.js";

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".toggle-password").forEach(btn => {
        btn.addEventListener("click", () => {
            const targetId = btn.dataset.target || "password";
            const input = document.getElementById(targetId);
            if (input) input.type = input.type === "password" ? "text" : "password";
        });
    });

    document.getElementById("login-form")?.addEventListener("submit", manejarLogin);
    document.getElementById("register-form")?.addEventListener("submit", manejarRegistro);
});

async function manejarLogin(e) {
    e.preventDefault();
    const errorBox = document.getElementById("alert-error");
    const btn = document.getElementById("btn-submit-login");
    errorBox.hidden = true;
    btn.disabled = true;

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
        const authData = await api.login({ email, password });
        guardarSesion(authData);

        const params = new URLSearchParams(window.location.search);
        window.location.href = params.get("redirect") || "index.html";
    } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
    } finally {
        btn.disabled = false;
    }
}

async function manejarRegistro(e) {
    e.preventDefault();
    const errorBox = document.getElementById("alert-error");
    const btn = document.getElementById("btn-submit-register");
    errorBox.hidden = true;

    const nombre = document.getElementById("nombre").value.trim();
    const apellidos = document.getElementById("apellidos")?.value.trim() || "";
    const email = document.getElementById("email").value.trim();
    const telefono = document.getElementById("telefono")?.value.trim() || "";
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword")?.value;

    if (confirmPassword !== undefined && password !== confirmPassword) {
        errorBox.textContent = "Las contraseñas no coinciden.";
        errorBox.hidden = false;
        return;
    }

    btn.disabled = true;

    try {
        const nombreCompleto = apellidos ? `${nombre} ${apellidos}` : nombre;
        const authData = await api.register({ nombre: nombreCompleto, email, telefono, password });
        guardarSesion(authData);
        window.location.href = "index.html";
    } catch (error) {
        errorBox.textContent = error.message;
        errorBox.hidden = false;
    } finally {
        btn.disabled = false;
    }
}