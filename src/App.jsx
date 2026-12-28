import { useEffect, useRef, useState } from "react";
import { buscarRecetas, obtenerRecetasRandom } from "./lib/api.js";
import { obtenerRecetaCacheada } from "./lib/cacheRecetas.js";
import { armarListaCompras, vecesEnElPlan } from "./lib/listaCompras.js";
import { describirFranja } from "./lib/constantes.js";
import { CLAVE_SESION, cuentasPrendidas } from "./lib/supabase.js";
import { borrarCuenta, cerrarSesion, PARAMETRO_VUELTA } from "./lib/cuenta.js";
import { AVISO_CUENTA_CREADA } from "./lib/ingreso.js";
import { descartarPendiente, guardarPendiente, tomarPendiente } from "./lib/pendiente.js";
import { useFavoritos } from "./hooks/useFavoritos.js";
import { usePlanSemanal } from "./hooks/usePlanSemanal.js";
import { useCompras } from "./hooks/useCompras.js";
import { useRecetasDetalle } from "./hooks/useRecetasDetalle.js";
import { usePerfil } from "./hooks/usePerfil.js";
import { useNavegacion } from "./hooks/useNavegacion.js";
import { useSesion } from "./hooks/useSesion.js";
import { terminarDeGuardar, useSincronizacion } from "./hooks/useSincronizacion.js";
import Landing from "./components/Landing.jsx";
import Header from "./components/Header.jsx";
import Buscar from "./components/Buscar.jsx";
import Favoritos from "./components/Favoritos.jsx";
import Planificador from "./components/Planificador.jsx";
import ListaCompras from "./components/ListaCompras.jsx";
import MiProgreso from "./components/MiProgreso.jsx";
import Bienvenida from "./components/Bienvenida.jsx";
import ModalReceta from "./components/ModalReceta.jsx";
import ModalAsignar from "./components/ModalAsignar.jsx";
import ModalElegirReceta from "./components/ModalElegirReceta.jsx";
import ModalIngreso from "./components/ModalIngreso.jsx";
import ModalContrasena from "./components/ModalContrasena.jsx";
import ModalBorrarCuenta from "./components/ModalBorrarCuenta.jsx";
import ModalMigracion from "./components/ModalMigracion.jsx";
import InvitacionCuenta from "./components/InvitacionCuenta.jsx";
import Aviso from "./components/Aviso.jsx";
import Cortina from "./components/Cortina.jsx";

async function cargarRecetasIniciales() {
    const claveCache = "recetasIniciales";
    const recetasGuardadas = JSON.parse(sessionStorage.getItem(claveCache) ?? "[]");
    if (recetasGuardadas.length > 0) {
        return recetasGuardadas;
    }
    const recetasRandoms = await obtenerRecetasRandom(4);
    // Si la API no devolvió nada no se guarda la lista vacía, así se reintenta en la próxima carga
    if (recetasRandoms.length > 0) {
        sessionStorage.setItem(claveCache, JSON.stringify(recetasRandoms));
    }
    return recetasRandoms;
}

// Se piden apenas carga la página, mientras el usuario todavía está en la landing
let promesaRecetasIniciales = cargarRecetasIniciales();
// Evita el aviso de "promesa rechazada sin manejar" si falla antes de que alguien la espere
promesaRecetasIniciales.catch(() => {});

// Si el pedido anterior falló, se vuelve a intentar
function obtenerRecetasIniciales() {
    promesaRecetasIniciales = promesaRecetasIniciales.catch(cargarRecetasIniciales);
    return promesaRecetasIniciales;
}

// Al volver de la página de Google, o con una sesión guardada, se abre directo la app, sin pasar
// por la portada
const vuelveDeGoogle = cuentasPrendidas && new URLSearchParams(window.location.search).has(PARAMETRO_VUELTA);
const abrirApp = vuelveDeGoogle || (cuentasPrendidas && localStorage.getItem(CLAVE_SESION) != null);
// Si se recargó o se volvió atrás en medio del ingreso, no se retoma nada
if (!vuelveDeGoogle) descartarPendiente();

export default function App() {
    // Sin sección se ve la portada
    const { seccion, irA } = useNavegacion(abrirApp);
    const mostrarApp = seccion != null;
    const seccionActiva = seccion ?? "buscar";

    const [textoBusqueda, setTextoBusqueda] = useState("");
    const [recetas, setRecetas] = useState([]);
    const [mostrarSugerencias, setMostrarSugerencias] = useState(true);
    const [estadoBusqueda, setEstadoBusqueda] = useState("inicial");
    const [terminoBuscado, setTerminoBuscado] = useState("");
    const ultimaBusqueda = useRef(0);

    const [recetaDetalle, setRecetaDetalle] = useState(null);
    const [modalRecetaAbierto, setModalRecetaAbierto] = useState(false);
    // Receta de "Agregar al plan", o null. `retomada` si se eligió antes de entrar a la cuenta
    const [recetaParaAsignar, setRecetaParaAsignar] = useState(null);
    // Día y comida de "Agregar al plan": se recuerdan entre aperturas
    const [seleccionAsignar, setSeleccionAsignar] = useState({ dia: "lunes", franja: "desayuno" });
    // { id, origen: { dia, franja }, destino: { dia, franja } } mientras está abierto "Mover receta"
    const [movimiento, setMovimiento] = useState(null);
    // { dia, franja } mientras está abierto "+ Agregar" de una franja
    const [franjaParaAgregar, setFranjaParaAgregar] = useState(null);
    // Error del modal de día y comida (solo hay uno abierto a la vez)
    const [errorAsignar, setErrorAsignar] = useState("");
    const [idCargandoDetalle, setIdCargandoDetalle] = useState(null);
    const ultimoDetalle = useRef(0);
    const [aviso, setAviso] = useState(null);
    const [bienvenidaAbierta, setBienvenidaAbierta] = useState(false);
    // Lo que pasó justo antes de la bienvenida y ella taparía: { cuentaCreada, previo }
    const [antesDeBienvenida, setAntesDeBienvenida] = useState({});
    // Fase de la cortina naranja entre la portada y la app: "cubriendo", "descubriendo" o null
    const [faseCortina, setFaseCortina] = useState(null);
    // Ventana de la cuenta abierta: "ingreso", "contrasena", "borrar" o null
    const [ventanaCuenta, setVentanaCuenta] = useState(null);
    // Lo que se quiso hacer sin cuenta, mientras está abierto el ingreso (ver lib/pendiente.js)
    const [pendiente, setPendiente] = useState(null);
    const cuentaCreada = useRef(false);
    const { estado: estadoSesion, usuario } = useSesion();
    const { migracion, cargada, elegirPlan } = useSincronizacion({ estado: estadoSesion, usuario }, setAviso);
    // Sin cuenta solo se puede buscar y ver recetas. Mientras se lee la sesión todavía no se sabe
    const sinCuenta = cuentasPrendidas && estadoSesion === "sinCuenta";
    const faltaAvisarVuelta = useRef(vuelveDeGoogle);

    const { favoritos, alternarFavorito, restaurarFavorito } = useFavoritos();
    const { plan, asignar, eliminar, restaurar: restaurarEnPlan, mover } = usePlanSemanal();
    const { marcadas, ocultas, personas, alternarCompra, limpiarMarcadas, mostrar, restaurar, cambiarPersonas } = useCompras();
    const { perfil, objetivo, pesos, omitido, guardar: guardarPerfil, cargarPeso, borrarPeso, omitir: omitirPerfil } = usePerfil();

    const veces = vecesEnElPlan(plan);
    // Sin cuenta el plan no se ve: no hace falta pedir sus recetas
    const idsPlan = sinCuenta ? [] : [...veces.keys()];
    const { recetas: recetasPlan, fallidas, cargando: cargandoPlan, reintentando, reintentar } = useRecetasDetalle(idsPlan);
    const noDisponibles = idsPlan.filter(id => recetasPlan.get(id) === null && !fallidas.has(id)).length;
    const ingredientes = armarListaCompras(idsPlan.map(id => recetasPlan.get(id)), ocultas, { veces, personas });

    async function mostrarRecetasIniciales() {
        const idBusqueda = ++ultimaBusqueda.current;
        setEstadoBusqueda("inicial");
        try {
            const recetasIniciales = await obtenerRecetasIniciales();
            if (idBusqueda === ultimaBusqueda.current) setRecetas(recetasIniciales);
        } catch (error) {
            if (idBusqueda !== ultimaBusqueda.current) return;
            setRecetas([]);
            setEstadoBusqueda(error.sinConexion ? "sinConexion" : "error");
        }
    }

    // La primera vez que se ve la app, por la portada o directo. Si se vuelve a la portada y se
    // entra de nuevo, queda la búsqueda que había
    const appAbierta = useRef(false);
    useEffect(() => {
        if (!mostrarApp || appAbierta.current) return;
        appAbierta.current = true;
        mostrarRecetasIniciales();
        if (faseCortina == null) ofrecerPrimerosDatos();
    }, [mostrarApp]);

    // La primera vez se piden los datos para el objetivo (se puede saltear). Con cuentas, después
    // de entrar
    function ofrecerPrimerosDatos() {
        if (!cuentasPrendidas && perfil == null && !omitido) setBienvenidaAbierta(true);
    }

    // Cuando ya se sabe si Google dejó la sesión iniciada: avisa y limpia la dirección
    useEffect(() => {
        if (!faltaAvisarVuelta.current || estadoSesion === "cargando") return;
        faltaAvisarVuelta.current = false;
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.hash);
        setAviso({ texto: estadoSesion === "conCuenta" ? "Ya entraste a tu cuenta" : "No pudimos entrar con Google. Probá de nuevo." });
    }, [estadoSesion]);

    // Con cuentas, al entrar y cuando ya se sabe qué tiene la cuenta: primero se retoma lo que quedó
    // pendiente y después, si no tiene perfil, se ofrece la bienvenida. Una vez por cuenta: si no se
    // pudo guardar el "Ahora no", no insiste
    const bienvenidaOfrecidaA = useRef(null);
    const hayVentana = ventanaCuenta != null || migracion != null || modalRecetaAbierto
        || recetaParaAsignar != null || movimiento != null || franjaParaAgregar != null;
    const puedeSeguir = cargada && mostrarApp && faseCortina == null && !hayVentana && !bienvenidaAbierta;
    const faltaPerfil = perfil == null && !omitido;
    useEffect(() => {
        if (!puedeSeguir) return;
        const retomada = tomarPendiente();
        if (retomada?.tipo === "plan") {
            // Al cerrarse esa ventana se vuelve a pasar por acá
            setRecetaParaAsignar({ ...retomada.receta, retomada: true });
            return;
        }
        const avisoFavorito = retomada && guardarFavoritoPendiente(retomada.receta);
        if (!faltaPerfil || bienvenidaOfrecidaA.current === usuario.id) return;
        bienvenidaOfrecidaA.current = usuario.id;
        const previo = avisoFavorito ?? aviso?.texto;
        setAntesDeBienvenida({
            cuentaCreada: cuentaCreada.current,
            previo: previo === AVISO_CUENTA_CREADA ? undefined : previo,
        });
        setBienvenidaAbierta(true);
    }, [puedeSeguir, faltaPerfil, usuario]);

    function guardarFavoritoPendiente(receta) {
        const texto = restaurarFavorito(receta)
            ? `Guardamos ${receta.title} en favoritos`
            : `${receta.title} ya estaba en tus favoritos`;
        setAviso({ texto });
        return texto;
    }

    // No se llegó a entrar, o la sesión se cerró (quizás desde otra pestaña): no queda nada pendiente
    // ni abierto que necesite la cuenta
    useEffect(() => {
        if (!sinCuenta) return;
        descartarPendiente();
        cuentaCreada.current = false;
        setBienvenidaAbierta(false);
        setRecetaParaAsignar(null);
        setMovimiento(null);
        setFranjaParaAgregar(null);
        // Un "Deshacer" de antes escribiría en el dispositivo datos de la cuenta que se cerró
        setAviso(actual => actual?.accion ? null : actual);
    }, [sinCuenta]);

    async function buscar(texto) {
        const termino = texto.trim();
        if (termino === "") return;
        // Si llega la respuesta de una búsqueda vieja (o ya se volvió al inicio), se descarta
        const idBusqueda = ++ultimaBusqueda.current;
        setMostrarSugerencias(false);
        setTerminoBuscado(termino);
        setEstadoBusqueda("buscando");
        try {
            const resultados = await buscarRecetas(termino);
            if (idBusqueda !== ultimaBusqueda.current) return;
            setRecetas(resultados);
            setEstadoBusqueda("listo");
        } catch (error) {
            // Error de red o del servidor: no es lo mismo que "no hay resultados"
            if (idBusqueda !== ultimaBusqueda.current) return;
            setRecetas([]);
            setEstadoBusqueda(error.sinConexion ? "sinConexion" : "error");
        }
    }

    // Las sugerencias solo se ven antes de buscar: si están visibles, falló la carga inicial
    function reintentarBusqueda() {
        if (mostrarSugerencias) mostrarRecetasIniciales();
        else buscar(terminoBuscado);
    }

    async function abrirDetalleReceta(id) {
        // Si se toca otra receta mientras carga, la respuesta vieja se descarta
        const idPedido = ++ultimoDetalle.current;
        setIdCargandoDetalle(id);
        let receta;
        try {
            receta = await obtenerRecetaCacheada(id);
        } catch {
            receta = undefined;
        }
        if (idPedido !== ultimoDetalle.current) return;
        setIdCargandoDetalle(null);

        if (receta === undefined) {
            setAviso({ texto: "No pudimos cargar la receta. Probá de nuevo." });
        } else if (receta === null) {
            setAviso({ texto: "No encontramos el detalle de esta receta." });
        } else {
            setRecetaDetalle(receta);
            setModalRecetaAbierto(true);
        }
    }

    // Devuelve false si la receta ya estaba en ese día y comida
    function agregarAlPlan(idReceta, dia, franja) {
        if (!asignar(idReceta, dia, franja)) return false;

        setAviso({
            texto: `Agregada al plan: ${describirFranja(dia, franja)}`,
            // Desde el planificador no hace falta ofrecer ir al plan
            accion: seccionActiva === "planificador"
                ? undefined
                : { texto: "Ver plan", onClick: () => irA("planificador") },
        });
        volverAMostrarIngredientes(idReceta);
        return true;
    }

    // Si sus ingredientes se habían limpiado de la lista de compras, vuelven a aparecer
    async function volverAMostrarIngredientes(idReceta) {
        const receta = await obtenerRecetaCacheada(idReceta).catch(() => null);
        if (receta) mostrar(armarListaCompras([receta], []).map(ingrediente => ingrediente.clave));
    }

    function confirmarAsignacion() {
        if (recetaParaAsignar == null) return;
        if (!agregarAlPlan(recetaParaAsignar.id, seleccionAsignar.dia, seleccionAsignar.franja)) {
            setErrorAsignar("Esa receta ya está asignada a este día y comida.");
            return;
        }
        cerrarModalAsignar();
    }

    function cerrarModalAsignar() {
        setRecetaParaAsignar(null);
        setErrorAsignar("");
    }

    function abrirMover(id, dia, franja) {
        setMovimiento({ id, origen: { dia, franja }, destino: { dia, franja } });
    }

    function confirmarMovimiento() {
        const { id, origen, destino } = movimiento;
        if (origen.dia === destino.dia && origen.franja === destino.franja) {
            cerrarModalMover();
            return;
        }
        if (!mover(id, origen.dia, origen.franja, destino.dia, destino.franja)) {
            setErrorAsignar("Esa receta ya está en ese día y comida.");
            return;
        }
        cerrarModalMover();
        setAviso({ texto: `Movida a ${describirFranja(destino.dia, destino.franja)}` });
    }

    function cerrarModalMover() {
        setMovimiento(null);
        setErrorAsignar("");
    }

    function soltarEnPlan(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino) {
        if (!mover(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino)) {
            setAviso({ texto: "Esa receta ya está en ese día y comida." });
        }
    }

    // `alDeshacer` lleva el foco a la receta que volvió: el botón "Deshacer" desaparece
    function avisarQuitada(titulo, deshacer, alDeshacer) {
        setAviso({
            texto: `Quitamos ${titulo ?? "la receta"}`,
            accion: { texto: "Deshacer", onClick: () => { deshacer(); alDeshacer(); } },
        });
    }

    function quitarDelPlan({ id, titulo, dia, franja, indice }, alDeshacer) {
        eliminar(id, dia, franja);
        avisarQuitada(titulo, () => restaurarEnPlan(id, dia, franja, indice), alDeshacer);
    }

    function quitarDeFavoritos(receta, alDeshacer) {
        alternarFavorito(receta);
        avisarQuitada(receta.title, () => restaurarFavorito(receta), alDeshacer);
    }

    function elegirRecetaParaFranja(idReceta) {
        agregarAlPlan(idReceta, franjaParaAgregar.dia, franjaParaAgregar.franja);
        setFranjaParaAgregar(null);
    }

    // Deja la franja preelegida en "Agregar al plan" y lleva a buscar
    function buscarParaFranja() {
        const { dia, franja } = franjaParaAgregar;
        setSeleccionAsignar({ dia, franja });
        setFranjaParaAgregar(null);
        irA("buscar");
        setAviso({ texto: `Elegí una receta para ${describirFranja(dia, franja)}` });
    }

    // "Empezar ahora" solo arranca la cortina; el cambio a la app se hace cuando tapa todo
    function empezar() {
        if (faseCortina == null) setFaseCortina("cubriendo");
    }

    function terminarFaseCortina(fase) {
        if (fase === "cubriendo") {
            irA("buscar");
            setFaseCortina("descubriendo");
            return;
        }
        setFaseCortina(null);
        // Recién ahora, así no queda debajo de la cortina. Con Atrás se pudo volver a la portada
        if (mostrarApp) ofrecerPrimerosDatos();
    }

    // La bienvenida no se cierra: pasa a mostrar el objetivo calculado
    function terminarBienvenida(valores) {
        guardarPerfil(valores);
    }

    function omitirBienvenida() {
        omitirPerfil();
        setBienvenidaAbierta(false);
    }

    function volverAlInicio() {
        irA("buscar");
        limpiarBusqueda();
    }

    function limpiarBusqueda() {
        setTextoBusqueda("");
        setMostrarSugerencias(true);
        mostrarRecetasIniciales();
    }

    // Favoritos guarda la misma forma que traen los resultados de búsqueda, no la receta
    // completa con ingredientes y pasos
    function alternarFavoritoDetalle() {
        const { id, title, image, imageType } = recetaDetalle;
        alternarFavorito({ id, title, image, imageType });
    }

    // Se cierra el detalle antes de abrir "Agregar al plan": así no quedan dos modales
    // apilados y, al terminar, el foco vuelve al botón que abrió el detalle
    function agregarAlPlanDesdeDetalle() {
        setModalRecetaAbierto(false);
        setRecetaParaAsignar(recetaDetalle);
    }

    // `queda` es lo que se retoma al entrar. Si está abierto el detalle, se cierra antes: así no
    // quedan dos ventanas apiladas
    function abrirIngreso(queda) {
        if (queda) guardarPendiente(queda);
        else descartarPendiente();
        setPendiente(queda);
        setModalRecetaAbierto(false);
        setVentanaCuenta("ingreso");
    }

    const pedirIngreso = () => abrirIngreso(null);
    const pedirIngresoPara = tipo => receta => abrirIngreso({ tipo, receta });

    function cerrarIngreso() {
        // Al elegir la contraseña nueva ya se entró: lo pendiente se retoma igual
        if (sinCuenta) descartarPendiente();
        setVentanaCuenta(null);
    }

    function terminarIngreso(texto, esNueva) {
        cuentaCreada.current = esNueva;
        terminarVentanaCuenta(texto);
    }

    function terminarVentanaCuenta(texto) {
        setVentanaCuenta(null);
        setAviso({ texto });
    }

    async function terminarMigracion(plan) {
        await elegirPlan(plan);
        setAviso({ texto: plan === "cuenta" ? "Listo: seguís con lo de tu cuenta" : "Listo: pasamos este plan a tu cuenta" });
    }

    async function salir(texto = "Cerraste sesión") {
        // Si lo último no se pudo guardar, ya salió el aviso: no se cierra para que se pueda repetir
        if (!await terminarDeGuardar()) return;
        try {
            await cerrarSesion();
            setAviso({ texto });
        } catch (error) {
            setAviso({ texto: error.message });
        }
    }

    async function borrarMiCuenta() {
        // Que no quede un guardado a medias: fallaría y avisaría de más
        await terminarDeGuardar();
        await borrarCuenta();
        terminarVentanaCuenta("Borramos tu cuenta y tus datos");
    }

    const cuenta = cuentasPrendidas ? {
        estado: estadoSesion,
        usuario,
        onEntrar: pedirIngreso,
        onCambiarContrasena: () => setVentanaCuenta("contrasena"),
        onSalir: () => salir(),
        onBorrar: () => setVentanaCuenta("borrar"),
    } : null;

    const accionesReceta = {
        onToggleFavorito: sinCuenta ? pedirIngresoPara("favorito") : alternarFavorito,
        onVerReceta: abrirDetalleReceta,
        onAgregarPlan: sinCuenta ? pedirIngresoPara("plan") : setRecetaParaAsignar,
    };

    return (
        <>
            <Landing oculto={mostrarApp} onEmpezar={empezar} />

            <div id="app" className={mostrarApp ? "" : "oculto"}>
                <Header seccionActiva={seccionActiva} onCambiarSeccion={irA} onClickMarca={volverAlInicio} cuenta={cuenta} />
                <Buscar
                    oculto={seccionActiva !== "buscar"}
                    texto={textoBusqueda}
                    onCambiarTexto={setTextoBusqueda}
                    onBuscar={buscar}
                    onLimpiar={limpiarBusqueda}
                    mostrarSugerencias={mostrarSugerencias}
                    recetas={recetas}
                    estadoBusqueda={estadoBusqueda}
                    terminoBuscado={terminoBuscado}
                    onReintentar={reintentarBusqueda}
                    favoritos={favoritos}
                    idCargandoDetalle={idCargandoDetalle}
                    accionesReceta={accionesReceta}
                />
                {sinCuenta ? (
                    seccionActiva !== "buscar" && (
                        <InvitacionCuenta seccion={seccionActiva} datos={{ favoritos, plan, pesos, perfil }} onEntrar={pedirIngreso} />
                    )
                ) : (
                    <>
                        <Favoritos
                            oculto={seccionActiva !== "favoritos"}
                            favoritos={favoritos}
                            idCargandoDetalle={idCargandoDetalle}
                            accionesReceta={accionesReceta}
                            onQuitar={quitarDeFavoritos}
                            onIrABuscar={() => irA("buscar")}
                        />
                        <Planificador
                            oculto={seccionActiva !== "planificador"}
                            plan={plan}
                            recetas={recetasPlan}
                            fallidas={fallidas}
                            reintentando={reintentando}
                            onReintentar={reintentar}
                            favoritos={favoritos}
                            objetivo={objetivo}
                            onIrAProgreso={() => irA("progreso")}
                            onVerReceta={abrirDetalleReceta}
                            onEliminar={quitarDelPlan}
                            onSoltar={soltarEnPlan}
                            onAbrirMover={abrirMover}
                            onAbrirAgregar={(dia, franja) => setFranjaParaAgregar({ dia, franja })}
                        />
                        <ListaCompras
                            oculto={seccionActiva !== "compras"}
                            planVacio={idsPlan.length === 0}
                            ingredientes={ingredientes}
                            cargando={cargandoPlan}
                            fallidas={fallidas.size}
                            noDisponibles={noDisponibles}
                            reintentando={reintentando}
                            onReintentar={reintentar}
                            marcadas={marcadas}
                            personas={personas}
                            onCambiarPersonas={cambiarPersonas}
                            onToggleCompra={alternarCompra}
                            hayOcultas={ocultas.length > 0}
                            onLimpiar={limpiarMarcadas}
                            onRestaurar={restaurar}
                        />
                        <MiProgreso
                            oculto={seccionActiva !== "progreso"}
                            perfil={perfil}
                            objetivo={objetivo}
                            pesos={pesos}
                            onGuardar={guardarPerfil}
                            onCargarPeso={cargarPeso}
                            onBorrarPeso={borrarPeso}
                            onAviso={setAviso}
                        />
                    </>
                )}
            </div>

            <ModalReceta
                abierto={modalRecetaAbierto}
                receta={recetaDetalle}
                esFavorito={favoritos.some(fav => fav.id === recetaDetalle?.id)}
                onToggleFavorito={sinCuenta ? () => pedirIngresoPara("favorito")(recetaDetalle) : alternarFavoritoDetalle}
                onAgregarPlan={sinCuenta ? () => pedirIngresoPara("plan")(recetaDetalle) : agregarAlPlanDesdeDetalle}
                onCerrar={() => setModalRecetaAbierto(false)}
            />
            <ModalAsignar
                abierto={recetaParaAsignar != null}
                titulo={recetaParaAsignar?.retomada ? `Agregar ${recetaParaAsignar.title} al plan` : "Agregar al plan"}
                seleccion={seleccionAsignar}
                error={errorAsignar}
                onCambiarSeleccion={(seleccion) => { setSeleccionAsignar(seleccion); setErrorAsignar(""); }}
                onConfirmar={confirmarAsignacion}
                onCerrar={cerrarModalAsignar}
            />
            {movimiento && (
                <ModalAsignar
                    abierto
                    titulo="Mover receta"
                    seleccion={movimiento.destino}
                    error={errorAsignar}
                    onCambiarSeleccion={(destino) => { setMovimiento({ ...movimiento, destino }); setErrorAsignar(""); }}
                    onConfirmar={confirmarMovimiento}
                    onCerrar={cerrarModalMover}
                />
            )}
            <ModalElegirReceta
                destino={franjaParaAgregar}
                favoritos={favoritos}
                idsEnFranja={franjaParaAgregar ? plan[franjaParaAgregar.dia][franjaParaAgregar.franja] : []}
                onElegir={elegirRecetaParaFranja}
                onBuscar={buscarParaFranja}
                onCerrar={() => setFranjaParaAgregar(null)}
            />
            <Bienvenida
                // Con otra cuenta arranca de cero, sin lo que cargó la anterior
                key={usuario?.id}
                abierta={bienvenidaAbierta}
                objetivo={objetivo}
                {...antesDeBienvenida}
                onGuardar={terminarBienvenida}
                onOmitir={omitirBienvenida}
                onCerrar={() => setBienvenidaAbierta(false)}
                onEmpezar={() => { setBienvenidaAbierta(false); irA("planificador"); }}
            />
            {ventanaCuenta === "ingreso" && <ModalIngreso pendiente={pendiente} onCerrar={cerrarIngreso} onListo={terminarIngreso} />}
            {ventanaCuenta === "contrasena" && <ModalContrasena email={usuario?.email} onCerrar={() => setVentanaCuenta(null)} onListo={terminarVentanaCuenta} />}
            {ventanaCuenta === "borrar" && <ModalBorrarCuenta onBorrar={borrarMiCuenta} onCerrar={() => setVentanaCuenta(null)} />}
            {/* Espera a que se vea la app: no va sobre la portada ni sobre otra ventana */}
            {migracion && mostrarApp && faseCortina == null && !bienvenidaAbierta && ventanaCuenta == null && (
                <ModalMigracion
                    {...migracion}
                    onElegir={terminarMigracion}
                    onCancelar={() => salir("No entraste: tus datos siguen en este dispositivo")}
                />
            )}
            <Cortina fase={faseCortina} onTerminarFase={terminarFaseCortina} />
            <Aviso aviso={aviso} onCerrar={() => setAviso(null)} />
        </>
    );
}
