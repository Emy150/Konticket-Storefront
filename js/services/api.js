import { obtenerToken, cerrarSesion } from "./storage.js";

const API_BASE_URL = "http://localhost:8080/api/v1";

async function request(endpoint, options = {}) {
    const token = obtenerToken();
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    if (response.status === 401) {
        cerrarSesion();
    }

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const mensaje = (typeof data === "object" && (data.mensaje || data.message || data.error))
            ? (data.mensaje || data.message || data.error)
            : `Error ${response.status} en el servidor`;
        throw new Error(mensaje);
    }

    return data;
}

export const api = {
    // --- Autenticación ---
    login(credenciales) {
        return request("/auth/login", {
            method: "POST",
            body: JSON.stringify(credenciales)
        });
    },

    register(datos) {
        return request("/auth/register", {
            method: "POST",
            body: JSON.stringify(datos)
        });
    },

    // --- Catálogo y Eventos ---
    obtenerEventos(filtros = {}) {
        const params = new URLSearchParams();
        if (filtros.categoria && filtros.categoria !== "Todos") params.set("categoria", filtros.categoria);
        if (filtros.tiempo && filtros.tiempo !== "Todos") params.set("tiempo", filtros.tiempo);
        if (filtros.precioMax && Number(filtros.precioMax) < 1500) params.set("precioMax", filtros.precioMax);
        if (filtros.disponibilidad && filtros.disponibilidad !== "Todos") params.set("disponibilidad", filtros.disponibilidad);
        if (filtros.q) params.set("q", filtros.q);

        const query = params.toString();
        return request(`/eventos${query ? `?${query}` : ""}`);
    },

    obtenerEventoPorId(id) {
        return request(`/eventos/${id}`);
    },

    obtenerOpcionesVenta(eventoId) {
        return request(`/eventos/${eventoId}/opciones-venta`);
    },

    urlImagenEvento(id) {
        return `${API_BASE_URL}/eventos/${id}/imagen`;
    },

    urlCroquisEvento(id) {
        return `${API_BASE_URL}/eventos/${id}/croquis`;
    },

    // --- Cotización y Compras ---
    cotizarCompra(datos) {
        return request("/cotizaciones", {
            method: "POST",
            body: JSON.stringify(datos)
        });
    },

    crearCompra(datos) {
        return request("/compras", {
            method: "POST",
            body: JSON.stringify(datos)
        });
    },

    obtenerMisCompras() {
        return request("/compras");
    },

    obtenerCompraPorFolio(folio) {
        return request(`/compras/${encodeURIComponent(folio)}`);
    }
};