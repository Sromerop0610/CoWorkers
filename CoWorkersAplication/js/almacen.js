const URL_API = "http://localhost:3000";

// Capa de acceso a la API organizada con orientación a objetos:
// una clase base con el CRUD común y una subclase por colección.
// Las funciones exportadas al final conservan las firmas anteriores,
// así el resto de la aplicación no necesita cambios.

class RecursoApi {
    #urlApi;

    constructor(nombreColeccion, urlApi = URL_API) {
        this.nombreColeccion = nombreColeccion;
        this.#urlApi = urlApi;
    }

    urlDeColeccion(parametros) {
        const url = new URL(`${this.#urlApi}/${this.nombreColeccion}`);

        if (parametros) {
            const consulta = parametros instanceof URLSearchParams
                ? parametros
                : new URLSearchParams(parametros);

            consulta.forEach((valor, clave) => url.searchParams.set(clave, valor));
        }

        return url.toString();
    }

    urlDeRecurso(id) {
        return `${this.#urlApi}/${this.nombreColeccion}/${encodeURIComponent(id)}`;
    }

    async #peticion(metodo, operacion, url, datos) {
        const opciones = { method: metodo };

        if (datos !== undefined) {
            opciones.headers = { "Content-Type": "application/json" };
            opciones.body = JSON.stringify(datos);
        }

        const respuesta = await fetch(url, opciones);

        if (!respuesta.ok) {
            throw new Error(
                `Error ${respuesta.status} al ${operacion} en ${this.nombreColeccion}.`
            );
        }

        return respuesta;
    }

    // GET: devuelve todos los elementos de la colección.
    async obtenerTodos(parametros) {
        const respuesta = await this.#peticion(
            "GET",
            "consultar",
            this.urlDeColeccion(parametros)
        );
        return respuesta.json();
    }

    // GET: devuelve un elemento por identificador.
    async obtenerPorId(id) {
        const respuesta = await this.#peticion(
            "GET",
            "consultar",
            this.urlDeRecurso(id)
        );
        return respuesta.json();
    }

    // POST: el servidor genera el identificador.
    async crear(dato) {
        const datosSinId = { ...dato };
        delete datosSinId.id;

        const respuesta = await this.#peticion(
            "POST",
            "crear",
            this.urlDeColeccion(),
            datosSinId
        );
        return respuesta.json();
    }

    // PUT: sustituye el registro completo.
    async actualizar(id, dato) {
        const respuesta = await this.#peticion(
            "PUT",
            "actualizar",
            this.urlDeRecurso(id),
            { ...dato, id }
        );
        return respuesta.json();
    }

    // PATCH: modifica solo los campos enviados.
    async actualizarParcial(id, cambios) {
        const datosSinId = { ...cambios };
        delete datosSinId.id;

        const respuesta = await this.#peticion(
            "PATCH",
            "actualizar parcialmente",
            this.urlDeRecurso(id),
            datosSinId
        );
        return respuesta.json();
    }

    // DELETE: borra un elemento.
    async eliminar(id) {
        const respuesta = await this.#peticion(
            "DELETE",
            "eliminar",
            this.urlDeRecurso(id)
        );

        if (respuesta.status === 204) {
            return true;
        }

        await respuesta.json();
        return true;
    }
}

// Cada subclase fija su colección en el constructor y hereda el CRUD
// completo de RecursoApi; publicaciones y mensajes añaden sus alias
// de dominio sobre los métodos heredados.
class UsuariosApi extends RecursoApi {
    constructor() {
        super("usuarios");
    }
}

class PublicacionesApi extends RecursoApi {
    constructor() {
        super("publicaciones");
    }

    obtenerTodasLasPublicaciones(parametros) {
        return this.obtenerTodos(parametros);
    }

    obtenerPublicacionPorId(id) {
        return this.obtenerPorId(id);
    }

    crearPublicacion(dato) {
        return this.crear(dato);
    }

    actualizarPublicacion(id, cambios) {
        return this.actualizarParcial(id, cambios);
    }

    eliminarPublicacion(id) {
        return this.eliminar(id);
    }
}

class MensajesApi extends RecursoApi {
    constructor() {
        super("mensajes");
    }

    obtenerMensajes(parametros) {
        return this.obtenerTodos(parametros);
    }

    obtenerMensajePorId(id) {
        return this.obtenerPorId(id);
    }

    crearMensaje(dato) {
        return this.crear(dato);
    }

    actualizarMensaje(id, dato) {
        return this.actualizar(id, dato);
    }

    actualizarMensajeParcial(id, cambios) {
        return this.actualizarParcial(id, cambios);
    }

    eliminarMensaje(id) {
        return this.eliminar(id);
    }
}

class ProyectosApi extends RecursoApi {
    constructor() {
        super("proyectos");
    }
}

class ComentariosApi extends RecursoApi {
    constructor() {
        super("comentarios");
    }
}

const usuariosApi = new UsuariosApi();
const publicacionesApi = new PublicacionesApi();
const mensajesApi = new MensajesApi();
const proyectosApi = new ProyectosApi();
const comentariosApi = new ComentariosApi();

const recursos = new Map([
    ["usuarios", usuariosApi],
    ["publicaciones", publicacionesApi],
    ["mensajes", mensajesApi],
    ["proyectos", proyectosApi],
    ["comentarios", comentariosApi]
]);

// Devuelve el objeto de la colección pedida. Todas las instancias
// comparten la misma interfaz (obtenerTodos, crear…), aunque cada una
// actúa sobre su endpoint: eso es el polimorfismo de esta jerarquía.
function recursoPara(coleccion = "usuarios") {
    return recursos.get(coleccion) || new RecursoApi(coleccion);
}

// Funciones exportadas con las firmas anteriores (incluida la forma
// corta sin colección, que se aplica a «usuarios»).
export function obtenerTodos(coleccion = "usuarios", parametros) {
    return recursoPara(coleccion).obtenerTodos(parametros);
}

export function obtenerPorId(coleccion, id) {
    if (id === undefined) {
        id = coleccion;
        coleccion = "usuarios";
    }

    return recursoPara(coleccion).obtenerPorId(id);
}

export function crear(coleccion, dato) {
    if (dato === undefined) {
        dato = coleccion;
        coleccion = "usuarios";
    }

    return recursoPara(coleccion).crear(dato);
}

export function actualizar(coleccion, id, dato) {
    if (dato === undefined) {
        dato = id;
        id = coleccion;
        coleccion = "usuarios";
    }

    return recursoPara(coleccion).actualizar(id, dato);
}

export function actualizarParcial(coleccion, id, cambios) {
    return recursoPara(coleccion).actualizarParcial(id, cambios);
}

export function eliminar(coleccion, id) {
    if (id === undefined) {
        id = coleccion;
        coleccion = "usuarios";
    }

    return recursoPara(coleccion).eliminar(id);
}

// Adaptadores de dominio de publicaciones y mensajes.
export function obtenerTodasLasPublicaciones(parametros) {
    return publicacionesApi.obtenerTodasLasPublicaciones(parametros);
}

export function obtenerPublicacionPorId(id) {
    return publicacionesApi.obtenerPublicacionPorId(id);
}

export function crearPublicacion(dato) {
    return publicacionesApi.crearPublicacion(dato);
}

export function actualizarPublicacion(id, dato) {
    return publicacionesApi.actualizarPublicacion(id, dato);
}

export function actualizarPublicacionParcial(id, cambios) {
    return publicacionesApi.actualizarPublicacion(id, cambios);
}

export function eliminarPublicacion(id) {
    return publicacionesApi.eliminarPublicacion(id);
}

export function obtenerMensajes(parametros) {
    return mensajesApi.obtenerMensajes(parametros);
}

export function obtenerMensajePorId(id) {
    return mensajesApi.obtenerMensajePorId(id);
}

export function crearMensaje(dato) {
    return mensajesApi.crearMensaje(dato);
}

export function actualizarMensaje(id, dato) {
    return mensajesApi.actualizarMensaje(id, dato);
}

export function actualizarMensajeParcial(id, cambios) {
    return mensajesApi.actualizarMensajeParcial(id, cambios);
}

export function eliminarMensaje(id) {
    return mensajesApi.eliminarMensaje(id);
}
