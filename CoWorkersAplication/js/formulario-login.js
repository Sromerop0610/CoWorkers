import { obtenerTodos } from "./almacen.js";
import { iniciarSesion } from "./sesion.js";
import {
    obtenerDestinoTrasLogin,
    limpiarDestinoTrasLogin
} from "./estado.js";

// Formulario de inicio de sesión (#/login): valida el acceso simulado
// (usuario + correo contra la API) y navega al destino pendiente.

let loginInicializado = false;

export function inicializarLogin() {
    if (loginInicializado) {
        return;
    }
    loginInicializado = true;

    const formularioLogin = document.querySelector("#login-form");
    if (!formularioLogin) {
        return;
    }

    const campoUsuarioLogin = document.querySelector("#login-username");
    const campoCorreoLogin = document.querySelector("#login-email");
    const estadoLogin = document.querySelector("#login-error");
    const camposLogin = [campoUsuarioLogin, campoCorreoLogin];
    const camposLoginTocados = new Set();

    function validarCampoLogin(campo) {
        const valor = campo.value.trim();

        if (!valor) {
            return "Este campo es obligatorio.";
        }

        if (campo.id === "login-username") {
            if (valor.length < 3 || valor.length > 20) {
                return "El nombre de usuario debe tener entre 3 y 20 caracteres.";
            }
        }

        if (campo.id === "login-email" &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) {
            return "Introduce un correo electrónico válido.";
        }

        return "";
    }

    function mostrarErrorLogin(campo) {
        const mensaje = validarCampoLogin(campo);
        document.querySelector(`#${campo.id}-error`).textContent = mensaje;
        campo.setAttribute("aria-invalid", mensaje ? "true" : "false");
        return mensaje;
    }

    camposLogin.forEach(campo => {
        campo.addEventListener("blur", () => {
            camposLoginTocados.add(campo);
            mostrarErrorLogin(campo);
        });

        campo.addEventListener("input", () => {
            if (camposLoginTocados.has(campo)) {
                mostrarErrorLogin(campo);
            }
        });
    });

    formularioLogin.addEventListener("submit", async evento => {
        evento.preventDefault();
        estadoLogin.textContent = "";

        let primerCampoIncorrecto = null;
        camposLogin.forEach(campo => {
            camposLoginTocados.add(campo);
            if (mostrarErrorLogin(campo) && !primerCampoIncorrecto) {
                primerCampoIncorrecto = campo;
            }
        });

        if (primerCampoIncorrecto) {
            primerCampoIncorrecto.focus();
            return;
        }

        const parametros = new URLSearchParams({
            username: campoUsuarioLogin.value.trim().toLowerCase(),
            email: campoCorreoLogin.value.trim().toLowerCase()
        });
        estadoLogin.textContent = "Comprobando los datos...";

        try {
            const usuarios = await obtenerTodos("usuarios", parametros);

            if (usuarios.length === 0) {
                estadoLogin.textContent =
                    "No existe una cuenta con ese nombre y correo.";
                return;
            }

            iniciarSesion({
                id: usuarios[0].id,
                username: usuarios[0].username,
                email: usuarios[0].email
            });

            // Navega sin recargar a la vista que se intentó abrir antes
            // del login (o al feed si se entró directamente).
            const destino = destinoTrasLoginSeguro();
            limpiarDestinoTrasLogin();
            location.hash = destino.startsWith("#") ? destino : `#${destino}`;
        } catch (error) {
            console.error("No se pudo comprobar el acceso:", error);
            estadoLogin.textContent =
                "No se pudo conectar con el servidor. Inténtalo de nuevo.";
        }
    });
}

// Destino post-login: primero el ?next= que traiga la URL (#/login?next=...)
// y, si no hay, el que el enrutador guardó en memoria al redirigir.
// Solo se aceptan rutas internas de la propia app.
function destinoTrasLoginSeguro() {
    const [, consulta = ""] = location.hash.split("?");
    const candidatos = [
        new URLSearchParams(consulta).get("next"),
        obtenerDestinoTrasLogin(),
        "/"
    ];

    for (const candidato of candidatos) {
        if (
            typeof candidato === "string" &&
            candidato.startsWith("/") &&
            !candidato.startsWith("//") &&
            !candidato.includes("://")
        ) {
            return candidato;
        }
        if (typeof candidato === "string" && candidato.startsWith("#/")) {
            return candidato;
        }
    }

    return "/";
}
