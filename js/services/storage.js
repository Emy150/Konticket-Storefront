const TOKEN_KEY = "konticket_jwt_token";
const USER_KEY = "konticket_usuario";

function extraerRol(authData) {
    const rawRol =
        authData.rol ??
        authData.role ??
        authData.usuario?.rol ??
        authData.usuario?.role ??
        (Array.isArray(authData.roles) ? authData.roles[0] : null) ??
        (Array.isArray(authData.usuario?.roles) ? authData.usuario.roles[0] : null) ??
        "ASISTENTE";

    return String(rawRol).replace(/^ROLE_/i, "").toUpperCase();
}

export function guardarSesion(authData) {
    if (!authData) return;
    if (authData.token) {
        localStorage.setItem(TOKEN_KEY, authData.token);
    }
    const usuario = {
        id: authData.id ?? authData.usuario?.id ?? null,
        nombre: authData.nombre ?? authData.usuario?.nombre ?? "",
        email: authData.email ?? authData.usuario?.email ?? authData.correo ?? "",
        rol: extraerRol(authData)
    };
    localStorage.setItem(USER_KEY, JSON.stringify(usuario));
}

export function obtenerToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function obtenerUsuario() {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function estaAutenticado() {
    return Boolean(obtenerToken());
}

export function cerrarSesion() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
}