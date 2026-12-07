# Konticket Storefront — Aplicación Web Cliente

Interfaz web orientada al usuario final (Storefront) y panel de gestión de eventos para **Konticket**, desarrollada bajo una arquitectura cliente-servidor completamente desacoplada mediante **HTML5, CSS3 y JavaScript Vanilla (ES Modules)** consumiendo la API REST con **Fetch API** y autenticación **JWT**.

## Integrantes del Equipo
* Emily Lara
* Alejandro García Trejo
* Jesús Alfonso Valdez Alarcón

**Materia:** Aplicaciones Web (Plan 2023) — Unidad IV: Avance 4.2 (Entrega Final)

---

## Tecnologías Utilizadas
* **Frontend Core:** HTML5 semántico, CSS3 (Grid, Flexbox, variables CSS), JavaScript ES6+ (Módulos nativos)
* **Comunicación HTTP:** Fetch API con funciones asíncronas (`async/await`)
* **Gestión de Sesión y Estado:** `localStorage` (token JWT y datos de sesión) y `sessionStorage` (flujo de carrito y confirmación)
* **Gráficos e Interactividad:** Mapa interactivo de zonas en SVG dinámico, generación de códigos QR digitales para acceso y carrusel dinámico de eventos destacados
* **Servidor de Desarrollo:** Visual Studio Code Live Server

---

## Requisitos Previos
1. **Backend `Konticket-Api` en ejecución** en `http://localhost:8080`.
2. **Visual Studio Code** con la extensión **Live Server** (Ritwick Dey) o cualquier servidor estático local (como `http-server` o `python -m http.server`).
3. Navegador web moderno (Google Chrome, Edge, Firefox).

---

## Configuración del Entorno de Desarrollo

1. **Clonar el repositorio:**
   ```bash
   git clone <URL_DEL_REPOSITORIO_FRONTEND>
   cd Konticket-Storefront
   ```

2. **Verificar la URL base de la API:**
   En `js/services/api.js`, confirma que la constante `API_BASE_URL` apunte al servidor backend local:
   ```javascript
   const API_BASE_URL = "http://localhost:8080/api/v1";
   ```

---

## Ejecución del Frontend

1. Abre la carpeta **`Konticket-Storefront`** en Visual Studio Code.
2. Haz clic derecho sobre **`index.html`** y selecciona **"Open with Live Server"** (o presiona *Go Live* en la barra inferior).
3. Abre en tu navegador: **`http://127.0.0.1:5500/index.html`**

> **Importante:** No abras los archivos HTML con doble clic (`file://`), ya que los módulos ES (`type="module"`) requieren ejecutarse sobre protocolo `http://` para evitar bloqueos de CORS en el navegador.

---

## Credenciales de Prueba

### Cuenta de Asistente (Comprador)
* **Correo:** `Emy@gmail.com`
* **Contraseña:** `Emy123`
* *También puedes crear una cuenta nueva desde `registro.html`.*

### Cuenta de Organizador (Gestión de Eventos)
* **Correo:** `organizador@konticket.mx`
* **Contraseña:** `Konticket123`

---

## Estructura General del Proyecto

```text
Konticket-Storefront/
├── css/                     # Hojas de estilo modulares por vista y componente
│   ├── base.css             # Variables de color, tipografías y estilos globales
│   ├── header.css           # Barra de navegación y buscador
│   ├── hero-slider.css      # Carrusel de eventos destacados
│   ├── events-grid.css      # Tarjetas del catálogo y billetera
│   ├── venta-boletos.css    # Selección de boletos y resumen de compra
│   ├── mapa-venta.css       # Estilos del mapa interactivo SVG y matriz de asientos
│   ├── form-compra.css      # Pasarela de datos y pago
│   ├── confirmacion-pago.css# Comprobante y boletos digitales QR
│   ├── mis-boletos.css      # Billetera digital del asistente
│   └── panelOrganizador.css # Dashboard de métricas e inventario
├── fonts/                   # Tipografías locales (Montserrat, MuseoModerno, Myriad Pro)
├── img/                     # Logotipos y recursos gráficos del recinto
├── js/
│   ├── services/
│   │   ├── api.js           # Cliente HTTP centralizado (Fetch API + headers JWT)
│   │   ├── header.js        # Control de sesión en encabezado y menú lateral
│   │   └── storage.js       # Manejo de JWT y usuario en localStorage
│   └── pages/
│       ├── index.js         # Catálogo público, filtros dinámicos y slider automático
│       ├── auth.js          # Inicio de sesión y registro de usuarios
│       ├── venta-boletos.js # Mapa SVG interactivo, selección de asientos y cotización
│       ├── form-compra.js   # Validación de comprador, simulación de pago y orden
│       ├── confirmacion.js  # Renderizado de comprobante y boletos con código QR
│       ├── mis-boletos.js   # Billetera digital (próximos eventos, historial y búsqueda por folio)
│       ├── panel-organizador.js # Métricas, gráfica SVG de ventas y reporte CSV
│       └── form-evento.js   # Creación y edición de eventos en 4 pasos
├── index.html               # Página principal (Catálogo de eventos)
├── login.html               # Inicio de sesión
├── registro.html            # Registro de asistentes
├── venta-boletos.html       # Selección de zona y butacas
├── form-compra.html         # Checkout y pago
├── confirmacion-pago.html   # Confirmación y descarga/visualización de QR
├── mis-boletos.html         # Billetera digital de boletos adquiridos
├── panel-organizador.html   # Panel de control del organizador
├── form-evento.html         # Formulario multipaso de eventos
├── ayuda.html               # Centro de ayuda
└── README.md
```

---

## Funcionalidades Implementadas (Flujo End-to-End)
* **Catálogo Interactivo (`index.html`):** Carrusel automático de eventos destacados, búsqueda por texto, filtros por género, rango de fecha, precio máximo y disponibilidad en tiempo real.
* **Autenticación JWT (`login.html`, `registro.html`):** Registro de asistentes, inicio de sesión con redirección por rol (`ASISTENTE` / `ORGANIZADOR`) y persistencia de sesión.
* **Selección de Asientos (`venta-boletos.html`):** Soporte tanto para admisión general como para mapa interactivo SVG de recinto con validación de disponibilidad en tiempo real.
* **Proceso de Compra (`form-compra.html` & `confirmacion-pago.html`):** Cotización con desglose de cargos e IVA, validación de pago, generación de código de pedido (`KT-2026-XXXXXX`) y boletos digitales individuales con código QR.
* **Billetera Digital (`mis-boletos.html`):** Consulta de próximos eventos, historial pasado y búsqueda de compras por correo y folio sin necesidad de sesión activa.
* **Gestión de Eventos (`panel-organizador.html` & `form-evento.html`):** Creación y edición de eventos, configuración de recinto/dirección, gestión de precios/aforos y exportación de reportes en CSV.
