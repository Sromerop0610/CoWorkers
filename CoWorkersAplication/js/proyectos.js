import {
    obtenerTodos,
    obtenerPorId,
    crear,
    actualizar,
    eliminar
} from "./almacen.js";
import { formatearFecha } from "./ui.js";
import { obtenerUsuarioActivo } from "./estado.js";
import { cerrarSesion } from "./sesion.js";

// Proyectos de la comunidad. Colección «proyectos» de la API:
// { id, usuarioId, nombre, descripcion, categoria, modalidad,
//   habilidades, estado, imagen, fecha }.

const ETIQUETAS_CATEGORIA = {
    tecnologia: "Tecnología",
    diseno: "Diseño",
    marketing: "Marketing",
    educacion: "Educación",
    otros: "Otros"
};

const ETIQUETAS_MODALIDAD = {
    remoto: "En remoto",
    presencial: "Presencial",
    hibrido: "Híbrido"
};

export function etiquetaCategoria(valor) {
    return ETIQUETAS_CATEGORIA[valor] || valor || "";
}

export function etiquetaModalidad(valor) {
    return ETIQUETAS_MODALIDAD[valor] || valor || "";
}

function textoProyecto(proyecto) {
    return [
        proyecto.nombre,
        proyecto.descripcion,
        proyecto.habilidades,
        etiquetaCategoria(proyecto.categoria)
    ].join(" ").toLowerCase();
}

// Tarjeta para el listado de proyectos (#/proyectos).
export function tarjetaProyecto(proyecto) {
    const elemento = document.createElement("li");
    const articulo = document.createElement("article");

    const encabezado = document.createElement("header");
    const titulo = document.createElement("h3");
    titulo.textContent = proyecto.nombre;
    const enlace = document.createElement("a");
    enlace.href = `#/proyecto/${encodeURIComponent(proyecto.id)}`;
    enlace.textContent = "Ver →";
    encabezado.append(titulo, enlace);

    const descripcion = document.createElement("p");
    descripcion.textContent = proyecto.descripcion;

    const meta = document.createElement("p");
    meta.textContent =
        `${proyecto.estado || "Buscando colaboradores"} · ${etiquetaCategoria(proyecto.categoria)} · ${etiquetaModalidad(proyecto.modalidad)}`;

    articulo.append(encabezado, descripcion, meta);
    elemento.appendChild(articulo);
    return elemento;
}

// Tarjeta para la sección «Mis proyectos» del perfil propio y público.
export function tarjetaProyectoPerfil(proyecto) {
    const elemento = document.createElement("li");
    elemento.classList.add("project-card");

    const articulo = document.createElement("article");
    const encabezado = document.createElement("header");
    const titulo = document.createElement("h3");
    titulo.textContent = proyecto.nombre;
    const enlace = document.createElement("a");
    enlace.href = `#/proyecto/${encodeURIComponent(proyecto.id)}`;
    enlace.textContent = "Ver →";
    encabezado.append(titulo, enlace);

    const descripcion = document.createElement("p");
    descripcion.textContent = proyecto.descripcion;

    const meta = document.createElement("p");
    meta.classList.add("project-meta");
    meta.textContent =
        `${proyecto.estado || "Buscando colaboradores"} · ${etiquetaCategoria(proyecto.categoria)} · ${etiquetaModalidad(proyecto.modalidad)}`;

    articulo.append(encabezado, descripcion, meta);
    elemento.appendChild(articulo);
    return elemento;
}

// ------------------------------------
// LISTADO
// ------------------------------------

let proyectosInicializado = false;
let proyectosCache = [];
let autoresCache = new Map();

export function inicializarProyectos() {
    if (proyectosInicializado) {
        return;
    }
    proyectosInicializado = true;

    document.querySelector("#project-search")
        ?.addEventListener("input", renderizarProyectosFiltrados);
    document.querySelector("#project-category-filter")
        ?.addEventListener("change", renderizarProyectosFiltrados);
}

export async function cargarProyectos() {
    inicializarProyectos();

    const lista = document.querySelector("#projects-list");
    const estado = document.querySelector("#projects-status");

    if (!lista) {
        return;
    }

    lista.replaceChildren();
    estado.textContent = "Cargando proyectos…";

    try {
        const [proyectos, usuarios] = await Promise.all([
            obtenerTodos("proyectos"),
            obtenerTodos("usuarios")
        ]);

        proyectosCache = [...proyectos].sort(
            (a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0)
        );
        autoresCache = new Map(usuarios.map(u => [String(u.id), u]));

        rellenarFiltroCategorias(proyectosCache);

        // Al entrar en el listado se muestra completo, sin el filtro
        // de una visita anterior.
        const campoBusqueda = document.querySelector("#project-search");
        const filtroCategoria = document.querySelector("#project-category-filter");
        if (campoBusqueda) campoBusqueda.value = "";
        if (filtroCategoria) filtroCategoria.value = "";

        estado.textContent = "";
        renderizarProyectosFiltrados();
    } catch (error) {
        console.error("No se pudieron cargar los proyectos:", error);
        lista.replaceChildren();
        estado.textContent =
            "No se pudieron cargar los proyectos. Comprueba que la API está activa.";
    }
}

function rellenarFiltroCategorias(proyectos) {
    const filtro = document.querySelector("#project-category-filter");

    if (!filtro) {
        return;
    }

    const seleccionada = filtro.value;
    const categorias = [...new Set(proyectos.map(p => p.categoria).filter(Boolean))]
        .sort((a, b) => etiquetaCategoria(a).localeCompare(etiquetaCategoria(b), "es"));

    filtro.replaceChildren(new Option("Todas las categorías", ""));
    categorias.forEach(categoria => {
        filtro.add(new Option(etiquetaCategoria(categoria), categoria));
    });
    filtro.value = categorias.includes(seleccionada) ? seleccionada : "";
}

function renderizarProyectosFiltrados() {
    const lista = document.querySelector("#projects-list");
    const estado = document.querySelector("#projects-status");

    if (!lista) {
        return;
    }

    const termino = (document.querySelector("#project-search")?.value || "")
        .trim().toLowerCase();
    const categoria = document.querySelector("#project-category-filter")?.value || "";

    const filtrados = proyectosCache.filter(proyecto =>
        (!categoria || proyecto.categoria === categoria) &&
        (!termino || textoProyecto(proyecto).includes(termino))
    );

    lista.replaceChildren();

    if (filtrados.length === 0) {
        estado.textContent = proyectosCache.length === 0
            ? "Todavía no hay proyectos. ¡Presenta el primero!"
            : "No hay proyectos que coincidan con la búsqueda.";
        return;
    }

    estado.textContent = "";
    filtrados.forEach(proyecto => {
        lista.appendChild(tarjetaProyecto(proyecto, autoresCache.get(String(proyecto.usuarioId))));
    });
}

// ------------------------------------
// DETALLE
// ------------------------------------

let proyectoActual = null;
let detalleInicializado = false;

function inicializarDetalleProyecto() {
    if (detalleInicializado) {
        return;
    }
    detalleInicializado = true;

    document.querySelector("#project-delete-button")
        ?.addEventListener("click", async () => {
            if (!proyectoActual) {
                return;
            }

            const confirmar = window.confirm(
                "¿Seguro que quieres eliminar este proyecto? Esta acción no se puede deshacer."
            );

            if (!confirmar) {
                return;
            }

            try {
                await eliminar("proyectos", proyectoActual.id);
                location.hash = "#/proyectos";
            } catch (error) {
                console.error("No se pudo eliminar el proyecto:", error);
                document.querySelector("#project-detail-status").textContent =
                    "No se pudo eliminar el proyecto. Inténtalo de nuevo.";
            }
        });
}

export async function cargarDetalleProyecto(id) {
    inicializarDetalleProyecto();
    proyectoActual = null;

    const estado = document.querySelector("#project-detail-status");
    estado.textContent = "Cargando proyecto…";

    try {
        const [proyecto, usuarios] = await Promise.all([
            obtenerPorId("proyectos", id),
            obtenerTodos("usuarios")
        ]);

        proyectoActual = proyecto;
        const autor = usuarios.find(u => String(u.id) === String(proyecto.usuarioId));
        const sesion = obtenerUsuarioActivo();
        const esAutor = sesion && autor && String(sesion.id) === String(autor.id);

        estado.textContent = "";

        document.querySelector("#project-detail-name").textContent = proyecto.nombre;

        const enlaceAutor = document.querySelector("#project-author");
        enlaceAutor.textContent =
            `${autor?.nombre || autor?.username || "Usuario"} · ${autor?.profesion || "Miembro de la comunidad"}`;
        if (autor && enlaceAutor.tagName === "A") {
            enlaceAutor.href = `#/usuario/${encodeURIComponent(autor.id)}`;
        }

        const fecha = document.querySelector("#project-date");
        fecha.dateTime = proyecto.fecha || "";
        fecha.textContent = formatearFecha(proyecto.fecha);

        document.querySelector("#project-detail-description").textContent =
            proyecto.descripcion;
        document.querySelector("#project-detail-meta").textContent =
            `${etiquetaCategoria(proyecto.categoria)} · ${etiquetaModalidad(proyecto.modalidad)} · ${proyecto.estado || "Buscando colaboradores"}`;
        document.querySelector("#project-skills-detail").textContent =
            proyecto.habilidades || "Sin especificar";

        const imagen = document.querySelector("#project-detail-image img");
        imagen.src = proyecto.imagen || "img/postVacio.avif";
        imagen.alt = proyecto.imagen ? proyecto.nombre : "";

        const botonContacto = document.querySelector("#project-contact-button");
        const botonEditar = document.querySelector("#project-edit-button");
        const botonEliminar = document.querySelector("#project-delete-button");

        botonContacto.hidden = esAutor;
        botonEditar.hidden = !esAutor;
        botonEliminar.hidden = !esAutor;

        if (autor) {
            botonContacto.href = `#/mensajes/${encodeURIComponent(autor.id)}`;
        }
        botonEditar.href = `#/proyecto/${encodeURIComponent(proyecto.id)}/editar`;
    } catch (error) {
        console.error("No se pudo cargar el proyecto:", error);
        estado.textContent = error.message.includes("404")
            ? "El proyecto que buscas no existe."
            : "No se pudo cargar el proyecto. Comprueba que la API está activa.";
        document.querySelector("#project-detail-name").textContent =
            "No se pudo mostrar el proyecto";
    }
}

// ------------------------------------
// FORMULARIO DE CREAR / EDITAR
// ------------------------------------

let formularioInicializado = false;
let usuarioProyecto = null;
let proyectoEnEdicion = null;
let modoEdicionProyecto = false;
let urlImagenProyecto = null;
const camposProyectoTocados = new Set();

function validarCampoProyecto(campo) {
    const valor = campo.value.trim();

    if (campo.required && !valor) {
        return "Este campo es obligatorio.";
    }

    if (valor && campo.minLength > 0 && valor.length < campo.minLength) {
        return `Debe tener al menos ${campo.minLength} caracteres.`;
    }

    if (campo.maxLength > 0 && valor.length > campo.maxLength) {
        return `No puede superar los ${campo.maxLength} caracteres.`;
    }

    return "";
}

function mostrarErrorProyecto(campo) {
    const mensaje = validarCampoProyecto(campo);
    const elementoError = document.querySelector(`#${campo.id}-error`);

    if (elementoError) {
        elementoError.textContent = mensaje;
    }

    campo.setAttribute("aria-invalid", mensaje ? "true" : "false");
    return mensaje;
}

function validarImagenProyecto() {
    const imagen = document.querySelector("#project-image");
    const elementoError = document.querySelector("#project-image-error");
    const vistaPrevia = document.querySelector("#project-form .image-preview");

    if (!imagen || !elementoError) {
        return "";
    }

    const archivo = imagen.files[0];

    if (urlImagenProyecto) {
        URL.revokeObjectURL(urlImagenProyecto);
        urlImagenProyecto = null;
    }

    if (vistaPrevia) {
        vistaPrevia.hidden = true;
        vistaPrevia.removeAttribute("src");
    }

    if (!archivo) {
        elementoError.textContent = "";
        imagen.setAttribute("aria-invalid", "false");
        return "";
    }

    if (!["image/jpeg", "image/png"].includes(archivo.type)) {
        const mensaje = "La imagen debe estar en formato JPG o PNG.";
        elementoError.textContent = mensaje;
        imagen.setAttribute("aria-invalid", "true");
        return mensaje;
    }

    if (archivo.size > 5 * 1024 * 1024) {
        const mensaje = "La imagen no puede superar los 5 MB.";
        elementoError.textContent = mensaje;
        imagen.setAttribute("aria-invalid", "true");
        return mensaje;
    }

    urlImagenProyecto = URL.createObjectURL(archivo);

    if (vistaPrevia) {
        vistaPrevia.src = urlImagenProyecto;
        vistaPrevia.hidden = false;
    }

    elementoError.textContent = "";
    imagen.setAttribute("aria-invalid", "false");
    return "";
}

function convertirImagenBase64(archivo) {
    return new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(lector.error);
        lector.readAsDataURL(archivo);
    });
}

export function inicializarFormularioProyecto() {
    if (formularioInicializado) {
        return;
    }
    formularioInicializado = true;

    const formulario = document.querySelector("#project-form");
    if (!formulario) {
        return;
    }

    const campos = [
        document.querySelector("#project-name"),
        document.querySelector("#project-description"),
        document.querySelector("#project-category"),
        document.querySelector("#collaboration-mode"),
        document.querySelector("#project-skills")
    ];
    const imagen = document.querySelector("#project-image");
    const estado = document.querySelector("#project-status");
    const botonEnviar = document.querySelector("#project-submit");

    const vistaPrevia = document.createElement("img");
    vistaPrevia.alt = "Vista previa de la imagen del proyecto";
    vistaPrevia.hidden = true;
    vistaPrevia.classList.add("image-preview");
    imagen.insertAdjacentElement("afterend", vistaPrevia);

    campos.forEach(campo => {
        campo.addEventListener("blur", () => {
            camposProyectoTocados.add(campo);
            mostrarErrorProyecto(campo);
        });
        campo.addEventListener("input", () => {
            if (camposProyectoTocados.has(campo)) {
                mostrarErrorProyecto(campo);
            }
        });
        campo.addEventListener("change", () => {
            if (camposProyectoTocados.has(campo)) {
                mostrarErrorProyecto(campo);
            }
        });
    });

    imagen.addEventListener("change", validarImagenProyecto);

    formulario.addEventListener("submit", async evento => {
        evento.preventDefault();

        let primerCampoIncorrecto = null;
        campos.forEach(campo => {
            camposProyectoTocados.add(campo);
            if (mostrarErrorProyecto(campo) && !primerCampoIncorrecto) {
                primerCampoIncorrecto = campo;
            }
        });

        const errorImagen = validarImagenProyecto();
        if (errorImagen && !primerCampoIncorrecto) {
            primerCampoIncorrecto = imagen;
        }

        if (primerCampoIncorrecto) {
            primerCampoIncorrecto.focus();
            return;
        }

        const sesion = obtenerUsuarioActivo();
        if (!sesion || !usuarioProyecto || String(sesion.id) !== String(usuarioProyecto.id)) {
            cerrarSesion();
            return;
        }

        const datos = {
            nombre: document.querySelector("#project-name").value.trim(),
            descripcion: document.querySelector("#project-description").value.trim(),
            categoria: document.querySelector("#project-category").value,
            modalidad: document.querySelector("#collaboration-mode").value,
            habilidades: document.querySelector("#project-skills").value.trim()
        };

        try {
            const imagenBase64 = imagen.files[0]
                ? await convertirImagenBase64(imagen.files[0])
                : null;

            botonEnviar.disabled = true;

            if (modoEdicionProyecto && proyectoEnEdicion) {
                estado.textContent = "Guardando los cambios…";
                await actualizar("proyectos", proyectoEnEdicion.id, {
                    ...proyectoEnEdicion,
                    ...datos,
                    imagen: imagenBase64 || proyectoEnEdicion.imagen || null
                });
                location.hash = `#/proyecto/${encodeURIComponent(proyectoEnEdicion.id)}`;
                return;
            }

            estado.textContent = "Creando el proyecto…";
            const creado = await crear("proyectos", {
                usuarioId: usuarioProyecto.id,
                ...datos,
                estado: "Buscando colaboradores",
                imagen: imagenBase64,
                fecha: new Date().toISOString()
            });

            formulario.reset();
            validarImagenProyecto();
            location.hash = `#/proyecto/${encodeURIComponent(creado.id)}`;
        } catch (error) {
            console.error("No se pudo guardar el proyecto:", error);
            estado.textContent =
                "No se pudo guardar el proyecto. Tus datos siguen en el formulario.";
        } finally {
            botonEnviar.disabled = false;
        }
    });
}

export async function prepararFormularioProyecto(idEdicion = null) {
    inicializarFormularioProyecto();

    const formulario = document.querySelector("#project-form");
    const estado = document.querySelector("#project-status");
    const botonEnviar = document.querySelector("#project-submit");
    const tituloPagina = document.querySelector("#project-page-title");

    if (!formulario) {
        return;
    }

    const sesion = obtenerUsuarioActivo();
    usuarioProyecto = null;
    let errorUsuario = null;

    if (sesion) {
        try {
            usuarioProyecto = await obtenerPorId("usuarios", sesion.id);
        } catch (error) {
            errorUsuario = error;
            console.error("No se pudo comprobar la sesión:", error);
        }
    }

    if (!usuarioProyecto) {
        if (errorUsuario && !errorUsuario.message.includes("404")) {
            estado.textContent =
                "No se pudo comprobar tu sesión. Comprueba que la API está activa.";
            botonEnviar.disabled = true;
        } else {
            cerrarSesion();
        }
        return;
    }

    botonEnviar.disabled = false;
    estado.textContent = "";
    camposProyectoTocados.clear();
    ["project-name", "project-description", "project-category",
        "collaboration-mode", "project-skills", "project-image"].forEach(id => {
        const elementoError = document.querySelector(`#${id}-error`);
        if (elementoError) {
            elementoError.textContent = "";
        }
    });

    if (idEdicion) {
        let proyecto;
        try {
            proyecto = await obtenerPorId("proyectos", idEdicion);
        } catch (error) {
            console.error("No se pudo cargar el proyecto a editar:", error);
            estado.textContent = "No se pudo cargar el proyecto que quieres editar.";
            botonEnviar.disabled = true;
            return;
        }

        if (String(proyecto.usuarioId) !== String(usuarioProyecto.id)) {
            estado.textContent = "No puedes editar un proyecto de otra persona.";
            botonEnviar.disabled = true;
            return;
        }

        proyectoEnEdicion = proyecto;
        modoEdicionProyecto = true;

        document.querySelector("#project-name").value = proyecto.nombre || "";
        document.querySelector("#project-description").value = proyecto.descripcion || "";
        document.querySelector("#project-category").value = proyecto.categoria || "";
        document.querySelector("#collaboration-mode").value = proyecto.modalidad || "remoto";
        document.querySelector("#project-skills").value = proyecto.habilidades || "";

        tituloPagina.textContent = "Editar proyecto";
        botonEnviar.textContent = "Guardar cambios";
        validarImagenProyecto();
        return;
    }

    if (modoEdicionProyecto) {
        formulario.reset();
    }

    proyectoEnEdicion = null;
    modoEdicionProyecto = false;
    tituloPagina.textContent = "Crear proyecto";
    botonEnviar.textContent = "Crear Proyecto";
    validarImagenProyecto();
}
