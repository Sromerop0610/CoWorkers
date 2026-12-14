import {
    crear,
    obtenerTodos,
    obtenerPorId,
    actualizar
} from "./almacen.js";
import {
    obtenerUsuarioActivo,
    cerrarSesion,
    iniciarSesion
} from "./sesion.js";

// Formulario de registro y edición de perfil: el mismo formulario sirve
// para #/registro (crear cuenta) y #/perfil/editar (actualizar la cuenta),
// según el modo que fija prepararFormularioRegistro().

let registroInicializado = false;
let modoEdicionRegistro = false;
let usuarioEnEdicion = null;
const camposRegistroTocados = new Set();

function camposFormularioRegistro() {
    const campos = [
        document.querySelector("#username"),
        document.querySelector("#email"),
        document.querySelector("#phone"),
        document.querySelector("#birthdate")
    ];

    if (!modoEdicionRegistro) {
        campos.push(document.querySelector("#terms"));
    }

    return campos.filter(Boolean);
}

function validarCampoRegistro(campo) {
    const hoy = new Date();
    const valor = campo.type === "checkbox"
        ? campo.checked
        : campo.value.trim();

    if (campo.required && !valor) {
        return "Este campo es obligatorio.";
    }

    if (campo.id === "username") {
        if (valor.length < campo.minLength) {
            return `Debe tener al menos ${campo.minLength} caracteres.`;
        }

        if (valor.length > campo.maxLength) {
            return `No puede superar los ${campo.maxLength} caracteres.`;
        }
    }

    if (campo.id === "email" && valor) {
        const formatoEmail = /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

        if (!formatoEmail.test(valor)) {
            return "Introduce un correo electrónico válido.";
        }
    }

    if (campo.id === "phone" && valor) {
        const formatoTelefono = new RegExp(campo.pattern);

        if (!formatoTelefono.test(valor)) {
            return "El teléfono debe tener exactamente 9 números.";
        }
    }

    if (campo.id === "birthdate" && valor) {
        const [anioNacimiento, mesNacimiento, diaNacimiento] =
            valor.split("-").map(Number);

        let edad = hoy.getFullYear() - anioNacimiento;

        if (
            hoy.getMonth() + 1 < mesNacimiento ||
            (
                hoy.getMonth() + 1 === mesNacimiento &&
                hoy.getDate() < diaNacimiento
            )
        ) {
            edad--;
        }

        if (edad < 16) {
            return "Debes tener al menos 16 años.";
        }
    }

    if (campo.id === "terms" && !valor && !modoEdicionRegistro) {
        return "Debes aceptar las condiciones de uso.";
    }

    return "";
}

function mostrarErrorRegistro(campo) {
    const mensaje = validarCampoRegistro(campo);
    const elementoError = document.querySelector(`#${campo.id}-error`);

    if (elementoError) {
        elementoError.textContent = mensaje;
    }

    campo.setAttribute("aria-invalid", mensaje ? "true" : "false");

    return mensaje;
}

function estadoRegistro() {
    let estado = document.querySelector("#register-status");

    if (!estado) {
        estado = document.createElement("p");
        estado.id = "register-status";
        estado.setAttribute("role", "status");
        estado.setAttribute("aria-live", "polite");
        document.querySelector("#register-form")
            ?.insertAdjacentElement("afterend", estado);
    }

    return estado;
}

export function inicializarRegistro() {
    if (registroInicializado) {
        return;
    }
    registroInicializado = true;

    const formularioRegistro = document.querySelector("#register-form");
    if (!formularioRegistro) {
        return;
    }

    estadoRegistro();

    const campoNombre = document.querySelector("#username");
    const campoCorreo = document.querySelector("#email");
    const campoPrefijo = document.querySelector("#phone-prefix");
    const campoTelefono = document.querySelector("#phone");
    const campoFecha = document.querySelector("#birthdate");
    const campoCondiciones = document.querySelector("#terms");

    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, "0");
    const dia = String(hoy.getDate()).padStart(2, "0");
    campoFecha.max = `${anio}-${mes}-${dia}`;

    campoPrefijo.addEventListener("change", () => {
        localStorage.setItem("prefijoTelefono", campoPrefijo.value);

        if (camposRegistroTocados.has(campoTelefono)) {
            mostrarErrorRegistro(campoTelefono);
        }
    });

    [campoNombre, campoCorreo, campoTelefono, campoFecha, campoCondiciones]
        .forEach(campo => {
            campo.addEventListener("blur", () => {
                camposRegistroTocados.add(campo);
                mostrarErrorRegistro(campo);
            });

            campo.addEventListener("input", () => {
                if (camposRegistroTocados.has(campo)) {
                    mostrarErrorRegistro(campo);
                }
            });

            campo.addEventListener("change", () => {
                if (camposRegistroTocados.has(campo)) {
                    mostrarErrorRegistro(campo);
                }
            });
        });

    formularioRegistro.addEventListener("submit", async evento => {
        evento.preventDefault();
        const estado = estadoRegistro();

        let primerCampoIncorrecto = null;

        camposFormularioRegistro().forEach(campo => {
            camposRegistroTocados.add(campo);

            const mensaje = mostrarErrorRegistro(campo);

            if (mensaje && !primerCampoIncorrecto) {
                primerCampoIncorrecto = campo;
            }
        });

        if (primerCampoIncorrecto) {
            primerCampoIncorrecto.focus();
            return;
        }

        const username = campoNombre.value.trim();
        const email = campoCorreo.value.trim().toLowerCase();
        const phonePrefix = campoPrefijo.value;
        const phone = campoTelefono.value.trim();
        const birthdate = campoFecha.value;
        const profesion = document.querySelector("#profession")?.value.trim() || "";
        const descripcion = document.querySelector("#description")?.value.trim() || "";
        const habilidades = document.querySelector("#skills")?.value.trim() || "";

        let usuarios;
        try {
            usuarios = await obtenerTodos();
        } catch (error) {
            console.error("No se pudieron comprobar los usuarios:", error);
            estado.textContent =
                "No se pudo consultar el servidor. Tus datos siguen en el formulario.";
            return;
        }

        const usuarioExiste = usuarios.some(usuario =>
            usuario.id !== (modoEdicionRegistro ? usuarioEnEdicion.id : null) &&
            usuario.username.toLowerCase() === username.toLowerCase()
        );

        const correoExiste = usuarios.some(usuario =>
            usuario.id !== (modoEdicionRegistro ? usuarioEnEdicion.id : null) &&
            usuario.email.toLowerCase() === email
        );

        if (usuarioExiste) {
            campoNombre.focus();
            document.querySelector("#username-error").textContent =
                "Este nombre de usuario ya está registrado.";
            campoNombre.setAttribute("aria-invalid", "true");
            return;
        }

        if (correoExiste) {
            campoCorreo.focus();
            document.querySelector("#email-error").textContent =
                "Este correo electrónico ya está registrado.";
            campoCorreo.setAttribute("aria-invalid", "true");
            return;
        }

        // MODO EDICIÓN: actualizar el usuario existente.
        if (modoEdicionRegistro) {
            const datosActualizados = {
                ...usuarioEnEdicion,
                username,
                email,
                phonePrefix,
                phone,
                birthdate,
                profesion,
                descripcion,
                habilidades
            };

            estado.textContent = "Guardando los cambios...";

            let usuarioActualizado;
            try {
                usuarioActualizado = await actualizar(
                    "usuarios",
                    usuarioEnEdicion.id,
                    datosActualizados
                );
            } catch (error) {
                console.error("No se pudo actualizar el perfil:", error);
                estado.textContent =
                    "No se pudieron guardar los cambios. Tus datos siguen en el formulario.";
                return;
            }

            iniciarSesion({
                id: usuarioActualizado.id,
                username: usuarioActualizado.username,
                email: usuarioActualizado.email
            });

            location.hash = "#/perfil";
            return;
        }

        // MODO REGISTRO: guardar la cuenta sin almacenar contraseñas.
        estado.textContent = "Guardando la cuenta...";

        try {
            const nuevoUsuario = {
                username,
                email,
                phonePrefix,
                phone,
                birthdate,
                profesion,
                descripcion,
                habilidades
            };

            await crear("usuarios", nuevoUsuario);

            localStorage.setItem("correoUsuario", email);

            let mensajeExito = document.querySelector("#register-success");

            if (!mensajeExito) {
                mensajeExito = document.createElement("p");
                mensajeExito.id = "register-success";
                mensajeExito.setAttribute("role", "status");
                formularioRegistro.insertAdjacentElement("afterend", mensajeExito);
            }

            const enlaceLogin = document.createElement("a");
            enlaceLogin.href = "#/login";
            enlaceLogin.textContent = "Inicia sesión";
            mensajeExito.replaceChildren(
                document.createTextNode("Cuenta creada correctamente. "),
                enlaceLogin
            );
            estado.textContent = "Cuenta creada correctamente.";

        } catch (error) {
            console.error("No se pudo crear la cuenta:", error);
            estado.textContent =
                "No se pudo guardar la cuenta. Tus datos siguen en el formulario.";
        }
    });
}

// Prepara el formulario según la ruta: #/registro (crear cuenta) o
// #/perfil/editar (mismo formulario en modo edición).
export async function prepararFormularioRegistro(modo) {
    inicializarRegistro();

    const formularioRegistro = document.querySelector("#register-form");
    if (!formularioRegistro) {
        return;
    }

    const campoNombre = document.querySelector("#username");
    const campoCorreo = document.querySelector("#email");
    const campoPrefijo = document.querySelector("#phone-prefix");
    const campoTelefono = document.querySelector("#phone");
    const campoFecha = document.querySelector("#birthdate");
    const campoCondiciones = document.querySelector("#terms");
    const campoCondicionesContenedor = document.querySelector("#terms-field");
    const titulo = document.querySelector("#register-title");
    const descripcion = document.querySelector("#register-description");
    const leyenda = document.querySelector("#register-legend");
    const botonEnviar = document.querySelector("#register-submit");
    const pieFormulario = document.querySelector("#register-footer");
    const estado = estadoRegistro();

    camposRegistroTocados.clear();
    ["username", "email", "phone", "birthdate", "terms"].forEach(id => {
        const error = document.querySelector(`#${id}-error`);
        if (error) {
            error.textContent = "";
        }
    });
    estado.textContent = "";
    botonEnviar.disabled = false;

    if (modo === "edicion") {
        const usuarioActivo = obtenerUsuarioActivo();

        if (!usuarioActivo) {
            location.hash = "#/login?next=%2Fperfil%2Feditar";
            return;
        }

        let errorUsuario = null;
        try {
            usuarioEnEdicion = await obtenerPorId("usuarios", usuarioActivo.id);
        } catch (error) {
            usuarioEnEdicion = null;
            errorUsuario = error;
            console.error("No se pudo consultar la cuenta activa:", error);
        }

        // Si la sesión apunta a un usuario que ya no existe, se cierra.
        if (!usuarioEnEdicion && (!errorUsuario || errorUsuario.message.includes("404"))) {
            cerrarSesion();
            return;
        }

        if (errorUsuario) {
            estado.textContent =
                "No se pudo conectar con el servidor. Inténtalo de nuevo más tarde.";
            botonEnviar.disabled = true;
            return;
        }

        modoEdicionRegistro = true;

        titulo.textContent = "Editar perfil";
        descripcion.textContent = "Modifica los datos de tu cuenta.";
        leyenda.textContent = "Datos personales";
        botonEnviar.textContent = "Guardar cambios";

        campoNombre.value = usuarioEnEdicion.username;
        campoCorreo.value = usuarioEnEdicion.email;
        campoPrefijo.value = usuarioEnEdicion.phonePrefix || "+34";
        campoTelefono.value = usuarioEnEdicion.phone || "";
        campoFecha.value = usuarioEnEdicion.birthdate;

        const campoProfesion = document.querySelector("#profession");
        const campoDescripcion = document.querySelector("#description");
        const campoHabilidades = document.querySelector("#skills");
        if (campoProfesion) campoProfesion.value = usuarioEnEdicion.profesion || "";
        if (campoDescripcion) campoDescripcion.value = usuarioEnEdicion.descripcion || "";
        if (campoHabilidades) {
            campoHabilidades.value = Array.isArray(usuarioEnEdicion.habilidades)
                ? usuarioEnEdicion.habilidades.join(", ")
                : (usuarioEnEdicion.habilidades || "");
        }

        campoCondicionesContenedor.hidden = true;
        campoCondiciones.required = false;
        pieFormulario.hidden = true;
        return;
    }

    // Modo registro.
    modoEdicionRegistro = false;
    usuarioEnEdicion = null;

    titulo.textContent = "Únete a CO-WORKERS";
    descripcion.textContent = "Crea tu cuenta y empieza a conectar con otros profesionales.";
    leyenda.textContent = "Datos de registro";
    botonEnviar.textContent = "Crear cuenta";

    campoCondicionesContenedor.hidden = false;
    campoCondiciones.required = true;
    pieFormulario.hidden = false;

    // Recupera lo guardado la vez anterior si el campo está vacío
    // (sin borrar lo que la persona ya haya escrito en esta visita).
    const correoGuardado = localStorage.getItem("correoUsuario");
    if (correoGuardado && !campoCorreo.value) {
        campoCorreo.value = correoGuardado;
    }

    const prefijoGuardado = localStorage.getItem("prefijoTelefono");
    if (prefijoGuardado && campoPrefijo.selectedIndex === 0) {
        campoPrefijo.value = prefijoGuardado;
    }
}
