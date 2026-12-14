// Estado en memoria de la SPA.
//
// La sesión se guarda también en sessionStorage para sobrevivir a una
// recarga (así, al recargar #/perfil sigues dentro), pero durante la
// navegación el enrutador y el resto de módulos leen la copia en memoria:
// es la fuente de verdad mientras la página está abierta.

const CLAVE_SESION = "usuarioActivo";

let inicializado = false;
let usuarioActivo = null;
let destinoTrasLogin = null;
let rutaActual = null;
let publicacionesGustadas = new Set();

const CLAVE_GUSTOS = "publicacionesGustadas";

export function inicializarEstado() {
    if (inicializado) {
        return;
    }
    inicializado = true;

    try {
        const datos = sessionStorage.getItem(CLAVE_SESION);
        usuarioActivo = datos ? JSON.parse(datos) : null;
    } catch {
        usuarioActivo = null;
    }

    try {
        const gustos = JSON.parse(sessionStorage.getItem(CLAVE_GUSTOS) || "[]");
        publicacionesGustadas = new Set(gustos.map(String));
    } catch {
        publicacionesGustadas = new Set();
    }
}

export function obtenerUsuarioActivo() {
    inicializarEstado();
    return usuarioActivo;
}

export function haySesionIniciada() {
    return obtenerUsuarioActivo() !== null;
}

export function guardarUsuarioActivo(usuario) {
    inicializarEstado();
    usuarioActivo = usuario;

    try {
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
    } catch {
        // Sin sessionStorage disponible, la sesión vive solo en memoria.
    }
}

export function limpiarUsuarioActivo() {
    inicializarEstado();
    usuarioActivo = null;
    sessionStorage.removeItem(CLAVE_SESION);
}

// Ruta protegida a la que se quería ir antes de pasar por el login.
// El enrutador la fija al redirigir y el login la consume al iniciar sesión.
export function guardarDestinoTrasLogin(destino) {
    destinoTrasLogin = destino;
}

export function obtenerDestinoTrasLogin() {
    return destinoTrasLogin;
}

export function limpiarDestinoTrasLogin() {
    destinoTrasLogin = null;
}

// Me gusta dados en esta sesión: el contador vive en la API, pero qué
// publicaciones ha gustado la persona se recuerda aquí para pintar el
// corazón y poder quitar el me gusta sin duplicar el contador.
export function estaGustada(publicacionId) {
    inicializarEstado();
    return publicacionesGustadas.has(String(publicacionId));
}

export function marcarGustada(publicacionId, gustada) {
    inicializarEstado();

    if (gustada) {
        publicacionesGustadas.add(String(publicacionId));
    } else {
        publicacionesGustadas.delete(String(publicacionId));
    }

    try {
        sessionStorage.setItem(CLAVE_GUSTOS, JSON.stringify([...publicacionesGustadas]));
    } catch {
        // Sin sessionStorage, los gustos solo viven en memoria.
    }
}

// Última ruta resuelta por el enrutador ({ ruta, parametros, segmentos }).
export function guardarRutaActual(ruta) {
    rutaActual = ruta;
}

export function obtenerRutaActual() {
    return rutaActual;
}
