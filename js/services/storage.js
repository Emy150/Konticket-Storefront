const TOKEN_KEY = "konticket_jwt_token";
const USER_KEY = "konticket_usuario";

export function guardarSesion(authData) {
    if (!authData) return;
    if (authData.token) {
        localStorage.setItem(TOKEN_KEY, authData.token);
    }
    const usuario = {
        id: authData.id ?? authData.usuario?.id ?? null,
        nombre: authData.nombre ?? authData.usuario?.nombre ?? "",
        email: authData.email ?? authData.usuario?.email ?? "",
        rol: authData.rol ?? authData.usuario?.rol ?? "ASISTENTE"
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