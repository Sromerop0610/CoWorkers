import {
    obtenerTodos,
    obtenerPorId,
    actualizar
} from "./almacen.js";
import {
    obtenerUsuarioActivo,
    iniciarSesion,
    cerrarSesion,
    eliminarCuentaCompleta
} from "./sesion.js";

// Ajustes de la cuenta (#/ajustes): nombre, correo y preferencias se
// guardan en el registro del usuario de la API. El inicio de sesión
// simulado no usa contraseñas, por eso aquí ya no hay campo de contraseña
// ni de doble factor: serían promesas que la app no puede cumplir.

let inicializado = false;
let usuarioAjustes = null;

const PREFERENCIAS = [
    { id: "notify-email", campo: "notificacionesEmail", defecto: false },
    { id: "notify-app", campo: "notificacionesApp", defecto: true },
    { id: "notify-weekly", campo: "resumenSemanal", defecto: false },
    { id: "public-profile", campo: "perfilPublico", defecto: true },
    { id: "discoverable-profile", campo: "aparecerDescubrimiento", defecto: true }
];

export function inicializarAjustes() {
    if (inicializado) {
        return;
    }
    inicializado = true;

    document.querySelector("#settings-form")
        ?.addEventListener("submit", async evento => {
            evento.preventDefault();
            await guardarAjustes();
        });

    document.querySelector("#close-sessions-button")
        ?.addEventListener("click", () => {
            const confirmar = window.confirm(
                "Se cerrará tu sesión. Tendrás que iniciar sesión de nuevo para continuar."
            );
            if (confirmar) {
                cerrarSesion();
            }
        });

    document.querySelector("#delete-account-settings-button")
        ?.addEventListener("click", async () => {
            if (!usuarioAjustes) {
                return;
            }

            const confirmar = window.confirm(
                "¿Estás seguro de que quieres eliminar tu cuenta? Se borrarán también tus publicaciones, proyectos, comentarios y mensajes. Esta acción no se puede deshacer."
            );

            if (!confirmar) {
                return;
            }

            const estado = document.querySelector("#settings-status");
            estado.textContent = "Eliminando cuenta…";

            try {
                await eliminarCuentaCompleta(usuarioAjustes.id);
                cerrarSesion();
            } catch (error) {
                console.error("No se pudo eliminar la cuenta:", error);
                estado.textContent =
                    "No se pudo eliminar la cuenta. Inténtalo de nuevo.";
            }
        });
}

export async function cargarAjustes() {
    inicializarAjustes();

    const sesion = obtenerUsuarioActivo();
    const estado = document.querySelector("#settings-status");
    const botonGuardar = document.querySelector(
        "#settings-form button[type='submit']"
    );

    if (!sesion) {
        return;
    }

    estado.textContent = "Cargando tus ajustes…";
    botonGuardar.disabled = true;

    try {
        usuarioAjustes = await obtenerPorId("usuarios", sesion.id);
    } catch (error) {
        console.error("No se pudieron cargar los ajustes:", error);

        if (error.message.includes("404")) {
            cerrarSesion();
        } else {
            estado.textContent =
                "No se pudieron cargar tus ajustes. Comprueba que la API está activa.";
        }
        return;
    }

    document.querySelector("#settings-name").value =
        usuarioAjustes.nombre || usuarioAjustes.username || "";
    document.querySelector("#settings-email").value =
        usuarioAjustes.email || "";

    PREFERENCIAS.forEach(({ id, campo, defecto }) => {
        const casilla = document.querySelector(`#${id}`);
        if (casilla) {
            casilla.checked = usuarioAjustes[campo] ?? defecto;
        }
    });

    estado.textContent = "";
    botonGuardar.disabled = false;
}

async function guardarAjustes() {
    if (!usuarioAjustes) {
        return;
    }

    const estado = document.querySelector("#settings-status");
    const campoNombre = document.querySelector("#settings-name");
    const campoCorreo = document.querySelector("#settings-email");

    const nombre = campoNombre.value.trim();
    const email = campoCorreo.value.trim().toLowerCase();

    if (nombre.length < 3 || nombre.length > 60) {
        estado.textContent = "El nombre debe tener entre 3 y 60 caracteres.";
        campoNombre.focus();
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        estado.textContent = "Introduce un correo electrónico válido.";
        campoCorreo.focus();
        return;
    }

    let usuarios;
    try {
        usuarios = await obtenerTodos("usuarios");
    } catch (error) {
        console.error("No se pudieron comprobar los usuarios:", error);
        estado.textContent =
            "No se pudo consultar el servidor. Tus cambios siguen en el formulario.";
        return;
    }

    const correoEnUso = usuarios.some(usuario =>
        String(usuario.id) !== String(usuarioAjustes.id) &&
        (usuario.email || "").toLowerCase() === email
    );

    if (correoEnUso) {
        estado.textContent = "Este correo electrónico ya está registrado.";
        campoCorreo.focus();
        return;
    }

    const preferencias = {};
    PREFERENCIAS.forEach(({ id, campo }) => {
        preferencias[campo] = document.querySelector(`#${id}`)?.checked || false;
    });

    const botonGuardar = document.querySelector(
        "#settings-form button[type='submit']"
    );

    estado.textContent = "Guardando los cambios…";
    botonGuardar.disabled = true;

    try {
        const actualizado = await actualizar("usuarios", usuarioAjustes.id, {
            ...usuarioAjustes,
            nombre,
            email,
            ...preferencias
        });

        usuarioAjustes = actualizado;

        // La sesión en memoria conserva el username de acceso, pero
        // refleja el correo nuevo.
        iniciarSesion({
            id: actualizado.id,
            username: actualizado.username,
            email: actualizado.email
        });

        estado.textContent = "Cambios guardados correctamente.";
    } catch (error) {
        console.error("No se pudieron guardar los ajustes:", error);
        estado.textContent =
            "No se pudieron guardar los cambios. Tus datos siguen en el formulario.";
    } finally {
        botonGuardar.disabled = false;
    }
}
