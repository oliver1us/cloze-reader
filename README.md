# ClozeReader (React + Vite + TypeScript)

Lector interactivo multilingüe (**Inglés, Español y Portugués**) con ejercicios de completar huecos y conectores.

## Características principales

- **Interfaz en inglés, español y portugués**: el inglés es el idioma inicial. Puedes cambiarlo desde el inicio o los ajustes del lector. La elección se guarda en el navegador y es independiente del idioma del texto.
- **Continuar leyendo**: al volver al inicio puedes retomar la lectura en la misma posición, con tus respuestas y estadísticas, hasta que abras otro texto o recargues la página.
- **Entrada flexible de lecturas**:
  - Subida de archivos `.txt`, `.md`, `.pdf` y `.epub` (procesados 100% en el navegador).
  - Pegado directo de texto o Markdown (con soporte adicional para huecos manuales usando `{{palabra}}`).
  - Textos de ejemplo integrados en Español, Inglés y Portugués.
- **Modos de navegación del Reader**:
  - **Paginación** (con tamaño de página configurable, salto rápido y navegación con flechas `←` / `→`).
  - **Scroll infinito** (carga progresiva automática mediante `IntersectionObserver`).
- **Ejercicios para completar huecos**:
  - **Opción múltiple (4 opciones)** con distractores de la misma categoría gramatical, atajos numéricos `1`–`4` y avance automático al siguiente hueco.
  - **Modo escritura** con validación instantánea, pistas enmascaradas, opción para ignorar tildes y botón de revelar.
  - Detección automática de idioma (`EN` / `ES` / `PT`) y selección del tipo de hueco: conectores completos, solo conectores discursivos, preposiciones/conjunciones o cada $N$ palabras.
- **Personalización de lectura**:
  - Temas **Claro**, **Sepia** y **Oscuro**, tamaño tipográfico, ancho de columna y lectura en voz alta (**TTS**) por párrafo.

## Comandos de desarrollo local

```bash
npm install
npm run dev      # Inicia el servidor de desarrollo
npm test         # Ejecuta la suite de pruebas con Vitest
npm run build    # Verifica TypeScript y genera el build de producción
```

## Despliegue en contenedor (Docker / Podman Compose)

El proyecto incluye un `Dockerfile` multi-etapa endurecido y un `compose.yml` configurado con:
- Usuario sin privilegios (`101:101` / `nginx-unprivileged`), `cap_drop: [ALL]` y `no-new-privileges:true`.
- Sistema de archivos raíz en modo solo lectura (`read_only: true`) con `/tmp` efímero (`noexec,nosuid,nodev`).
- Cabeceras HTTP de seguridad (CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`) y ocultamiento de versión (`server_tokens off`).
- Exposición en todas las interfaces de red (`0.0.0.0:8080`).

```bash
# Con Podman Compose
podman-compose up -d --build

# O con Docker Compose
docker compose up -d --build
```
