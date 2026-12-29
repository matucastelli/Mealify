import { useEffect, useRef, useState } from "react";
import { buscarRecetas, obtenerRecetasRandom } from "./lib/api.js";
import { leerReceta, obtenerRecetaCacheada } from "./lib/cacheRecetas.js";
import { armarListaCompras, porcionesEnElPlan } from "./lib/listaCompras.js";
import { porcionesACocinar } from "./lib/porciones.js";
import { parametrosDeFiltros, filtrosElegidos, repartirAlergias, SIN_FILTROS } from "./lib/filtros.js";
import { crearPlanVacio, getAlergias } from "./lib/storage.js";
import { comidaEnFrase, contarRecetas, describirCantidad, diaDeHoy, diaSiguiente, rangoDeSemana, sugerirFranja, ultimaSemanaConRecetas } from "./lib/semana.js";
import { esSimple, nombreSimple } from "./lib/simples.js";
import { CLAVE_SESION, cuentasPrendidas } from "./lib/supabase.js";
import { borrarCuenta, cerrarSesion, PARAMETRO_VUELTA } from "./lib/cuenta.js";
import { AVISO_CUENTA_CREADA } from "./lib/ingreso.js";
import { enfocarEnPlan, enfocarTitulo } from "./lib/foco.js";
import { descartarPendiente, guardarPendiente, tomarPendiente } from "./lib/pendiente.js";
import { useFavoritos } from "./hooks/useFavoritos.js";
import { usePlanSemanal } from "./hooks/usePlanSemanal.js";
import { useSemana } from "./hooks/useSemana.js";
import { useCompras } from "./hooks/useCompras.js";
import { useRecetasDetalle } from "./hooks/useRecetasDetalle.js";
import { useAlergias } from "./hooks/useAlergias.js";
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
import ModalFiltros from "./components/ModalFiltros.jsx";
import ModalSimple from "./components/ModalSimple.jsx";
import ModalIngreso from "./components/ModalIngreso.jsx";
import ModalContrasena from "./components/ModalContrasena.jsx";
import ModalCalendario from "./components/ModalCalendario.jsx";
import ModalVaciarPlan from "./components/ModalVaciarPlan.jsx";
import ModalBorrarCuenta from "./components/ModalBorrarCuenta.jsx";
import ModalMigracion from "./components/ModalMigracion.jsx";
import InvitacionCuenta from "./components/InvitacionCuenta.jsx";
import Aviso from "./components/Aviso.jsx";
import Cortina from "./components/Cortina.jsx";

const CANTIDAD_INICIAL = 4;

// Las recetas al azar no se pueden pedir sin una alergia. Son las primeras de una búsqueda sin texto: cambian
// cada día y la CDN las guarda, así casi no gastan cuota
async function cargarInicialesSin(alergias) {
    const desde = (new Date().getDate() % 5) * 10;
    const { recetas } = await buscarRecetas("", desde, parametrosDeFiltros(SIN_FILTROS, alergias));
    return recetas.slice(0, CANTIDAD_INICIAL);
}

async function cargarRecetasIniciales() {
    const claveCache = "recetasIniciales";
    const recetasGuardadas = JSON.parse(sessionStorage.getItem(claveCache) ?? "[]");
    if (recetasGuardadas.length > 0) {
        return recetasGuardadas;
    }
    const recetasRandoms = await obtenerRecetasRandom(CANTIDAD_INICIAL);
    // Si la API no devolvió nada no se guarda la lista vacía, así se reintenta en la próxima carga
    if (recetasRandoms.length > 0) {
        sessionStorage.setItem(claveCache, JSON.stringify(recetasRandoms));
    }
    return recetasRandoms;
}

const recetasIniciales = new Map();

// Un pedido por cada lista de alergias. Si el anterior falló, se vuelve a intentar
function obtenerRecetasIniciales(alergias) {
    const clave = alergias.join();
    const cargar = () => alergias.length > 0 ? cargarInicialesSin(alergias) : cargarRecetasIniciales();
    const promesa = recetasIniciales.get(clave)?.catch(cargar) ?? cargar();
    // Evita el aviso de "promesa rechazada sin manejar" si falla antes de que alguien la espere
    promesa.catch(() => {});
    recetasIniciales.set(clave, promesa);
    return promesa;
}

// Se piden apenas carga la página, mientras el usuario todavía está en la landing
obtenerRecetasIniciales(getAlergias());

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

    // Al cambiar de sección el foco va a su título: si no, los lectores de pantalla no se enteran y el teclado
    // empieza de cero. Al cargar la página no
    const seccionEnfocada = useRef(seccion);
    useEffect(() => {
        if (seccionEnfocada.current === seccion) return;
        seccionEnfocada.current = seccion;
        enfocarTitulo();
    }, [seccion]);

    const [textoBusqueda, setTextoBusqueda] = useState("");
    const [recetas, setRecetas] = useState([]);
    const [mostrarSugerencias, setMostrarSugerencias] = useState(true);
    const [estadoBusqueda, setEstadoBusqueda] = useState("inicial");
    const [terminoBuscado, setTerminoBuscado] = useState("");
    // Cuántas recetas hay en total para lo que se buscó
    const [totalBusqueda, setTotalBusqueda] = useState(0);
    const [cargandoMas, setCargandoMas] = useState(false);
    // Una comida del plan es siempre { semana, dia, franja }.
    // Comida para la que se busca, si se llegó desde "+ Agregar" del plan, o null
    const [destinoBusqueda, setDestinoBusqueda] = useState(null);
    // Filtros de Buscar: no se guardan, valen hasta cerrar la app
    const [filtros, setFiltros] = useState(SIN_FILTROS);
    const [filtrosAbiertos, setFiltrosAbiertos] = useState(false);
    const ultimaBusqueda = useRef(0);
    // Filtros y alergias con los que se pidió lo que se ve en Buscar
    const pedidoCon = useRef(null);

    const [recetaDetalle, setRecetaDetalle] = useState(null);
    const [porcionesDetalle, setPorcionesDetalle] = useState(null);
    const [modalRecetaAbierto, setModalRecetaAbierto] = useState(false);
    // Receta de "Agregar al plan", o null
    const [recetaParaAsignar, setRecetaParaAsignar] = useState(null);
    // La semana que se ve en el plan y en la lista de compras. Al abrir la app, la actual
    const { semana, actual, elegir: elegirSemana } = useSemana();
    // Comida de "Agregar al plan": el día y la comida se recuerdan entre aperturas
    const [seleccionAsignar, setSeleccionAsignar] = useState(() => ({ semana: actual, dia: diaDeHoy(), franja: "almuerzo" }));
    // Día que muestra el planificador en el celular
    const [diaPlan, setDiaPlan] = useState(() => diaDeHoy());
    // { item, origen, destino, repetir } mientras está abierto "Mover receta" o "Repetir receta"
    const [movimiento, setMovimiento] = useState(null);
    // Comida del "+ Agregar" abierto, o null
    const [franjaParaAgregar, setFranjaParaAgregar] = useState(null);
    // Ese "+ Agregar" muestra la lista de cosas simples en lugar de las recetas
    const [eligiendoSimple, setEligiendoSimple] = useState(false);
    // { alVaciar, alDeshacer } mientras está abierta la pregunta de "Vaciar esta semana"
    const [vaciado, setVaciado] = useState(null);
    // { paraCopiar, alCopiar } mientras está abierto el calendario. `paraCopiar`: el mes en que abre
    const [calendario, setCalendario] = useState(null);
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
    const { planes, plan, asignar, eliminar, restaurar: restaurarEnPlan, mover, elegirPorciones, reemplazar: reemplazarPlan } = usePlanSemanal(semana);
    const { marcadas, ocultas, personas, alternarCompra, pasar: pasarCompras, mostrar, borrar: borrarCompras, reponer, cambiarPersonas, revisar: revisarCompras, faltaMas, volverATildar } = useCompras(usuario?.id, semana);
    const { perfil, objetivo, pesos, omitido, guardar: guardarPerfil, cargarPeso, borrarPeso, omitir: omitirPerfil } = usePerfil();
    const { alergias, alternar: alternarAlergia, sumar: sumarAlergias } = useAlergias();

    const enElPlan = porcionesEnElPlan(plan);
    // Sin cuenta el plan no se ve: no hace falta pedir sus recetas
    const idsPlan = sinCuenta ? [] : [...enElPlan.keys()];
    const { recetas: recetasPlan, fallidas, cargando: cargandoPlan, reintentando, reintentar } = useRecetasDetalle(idsPlan);
    const noDisponibles = idsPlan.filter(id => recetasPlan.get(id) === null && !fallidas.has(id)).length;
    const ingredientes = armarListaCompras(idsPlan.map(id => recetasPlan.get(id)), [], { enElPlan, personas });
    // En "Agregar al plan" se puede elegir otra semana: hacen falta los nombres de lo que ya tiene
    const planAsignar = planes[seleccionAsignar.semana] ?? crearPlanVacio();
    useRecetasDetalle(recetaParaAsignar && seleccionAsignar.semana !== semana ? [...porcionesEnElPlan(planAsignar).keys()] : []);

    // Empezó otra semana con la app abierta: si se pasó a ella, se ve el día de hoy
    const semanaActual = useRef(actual);
    useEffect(() => {
        if (semanaActual.current === actual) return;
        semanaActual.current = actual;
        if (semana === actual) setDiaPlan(diaDeHoy());
    }, [actual, semana]);

    // El aviso de lo que ya no alcanza, con su "Deshacer", es de la semana que se veía
    useEffect(() => {
        setAviso(anterior => anterior?.esDeCompras ? anterior.previo ?? null : anterior);
    }, [semana]);

    // Cambiaron las recetas, las porciones o las personas: lo ya comprado puede no alcanzar, y vuelve a pendientes.
    // Con alguna receta sin cargar no se sabe. Si no cambió nada, no hace nada
    useEffect(() => {
        if (sinCuenta || cargandoPlan || reintentando || fallidas.size > 0) return;
        const faltan = revisarCompras(ingredientes);
        if (faltan != null) avisarFaltantes(faltan);
    });

    async function mostrarRecetasIniciales(conFiltros = filtros) {
        const idBusqueda = ++ultimaBusqueda.current;
        pedidoCon.current = parametrosDeFiltros(conFiltros, alergias);
        setEstadoBusqueda("inicial");
        try {
            const iniciales = await obtenerRecetasIniciales(repartirAlergias(conFiltros, alergias).aplicadas);
            if (idBusqueda === ultimaBusqueda.current) setRecetas(iniciales);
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

    // Cambiaron las alergias propias (en Mi progreso, o llegaron con la cuenta): lo que se ve en Buscar puede
    // tener algo que ya no va. Se espera a volver ahí, así tocar varias seguidas es un solo pedido
    const pedidoActual = parametrosDeFiltros(filtros, alergias);
    useEffect(() => {
        if (!appAbierta.current || seccionActiva !== "buscar" || pedidoCon.current === pedidoActual) return;
        actualizarBusqueda(terminoBuscado);
    }, [pedidoActual, seccionActiva]);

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
        || recetaParaAsignar != null || movimiento != null || franjaParaAgregar != null || vaciado != null || calendario != null || filtrosAbiertos;
    const puedeSeguir = cargada && mostrarApp && faseCortina == null && !hayVentana && !bienvenidaAbierta;
    const faltaPerfil = perfil == null && !omitido;
    useEffect(() => {
        if (!puedeSeguir) return;
        const retomada = tomarPendiente();
        if (retomada?.tipo === "plan") {
            // Al cerrarse esa ventana se vuelve a pasar por acá
            abrirAsignar(retomada.receta);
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
        setVaciado(null);
        setCalendario(null);
        setDestinoBusqueda(null);
        setFiltros(SIN_FILTROS);
        setFiltrosAbiertos(false);
        elegirSemana(actual);
        // Un "Deshacer" de antes escribiría en el dispositivo datos de la cuenta que se cerró
        setAviso(actual => actual?.accion ? null : actual);
    }, [sinCuenta]);

    // Sin texto se puede buscar solo con los filtros
    async function buscar(texto, conFiltros = filtros) {
        const termino = texto.trim();
        if (termino === "" && filtrosElegidos(conFiltros, alergias).length === 0) return;
        // Si llega la respuesta de una búsqueda vieja (o ya se volvió al inicio), se descarta
        const idBusqueda = ++ultimaBusqueda.current;
        pedidoCon.current = parametrosDeFiltros(conFiltros, alergias);
        setMostrarSugerencias(false);
        setTerminoBuscado(termino);
        setEstadoBusqueda("buscando");
        try {
            const resultado = await buscarRecetas(termino, 0, pedidoCon.current);
            if (idBusqueda !== ultimaBusqueda.current) return;
            setRecetas(resultado.recetas);
            setTotalBusqueda(resultado.total);
            setEstadoBusqueda("listo");
        } catch (error) {
            // Error de red o del servidor: no es lo mismo que "no hay resultados"
            if (idBusqueda !== ultimaBusqueda.current) return;
            setRecetas([]);
            setEstadoBusqueda(error.sinConexion ? "sinConexion" : "error");
        }
    }

    // Devuelve true si llegaron más. Una receta puede venir repetida si cambió el orden
    async function verMasRecetas() {
        if (cargandoMas) return false;
        const idBusqueda = ultimaBusqueda.current;
        setCargandoMas(true);
        try {
            const resultado = await buscarRecetas(terminoBuscado, recetas.length, pedidoCon.current);
            if (idBusqueda !== ultimaBusqueda.current) return false;
            const nuevas = resultado.recetas.filter(({ id }) => !recetas.some(receta => receta.id === id));
            setRecetas([...recetas, ...nuevas]);
            // Si no vino ninguna nueva, no quedan más: el botón se va
            setTotalBusqueda(nuevas.length > 0 ? resultado.total : recetas.length);
            return nuevas.length > 0;
        } catch {
            if (idBusqueda === ultimaBusqueda.current) setAviso({ texto: "No pudimos cargar más recetas. Probá de nuevo." });
            return false;
        } finally {
            setCargandoMas(false);
        }
    }

    // Las sugerencias solo se ven antes de buscar: si están visibles, falló la carga inicial
    function reintentarBusqueda() {
        if (mostrarSugerencias) mostrarRecetasIniciales();
        else buscar(terminoBuscado);
    }

    // `porciones` son las de esa comida, si se abre desde el plan
    async function abrirDetalleReceta(id, porciones = null) {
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
            setAviso({
                texto: "No pudimos cargar la receta.",
                accion: { texto: "Reintentar", onClick: () => abrirDetalleReceta(id, porciones) },
            });
        } else if (receta === null) {
            setAviso({ texto: "No encontramos el detalle de esta receta." });
        } else {
            setRecetaDetalle(receta);
            setPorcionesDetalle(porciones);
            setModalRecetaAbierto(true);
        }
    }

    function verSemana(enSemana, dia) {
        elegirSemana(enSemana);
        setDiaPlan(dia);
    }

    const volverAEstaSemana = () => verSemana(actual, diaDeHoy());

    const comoItem = (idReceta) => ({ id: String(idReceta), porciones: 1 });

    // Devuelve false si ya estaba en esa comida
    function agregarAlPlan(item, comida) {
        if (!asignar(item, comida)) return false;
        const donde = comidaEnFrase(comida, actual);

        // Desde otra sección, el plan se abre en ese día
        if (seccionActiva !== "planificador") setDiaPlan(comida.dia);
        setAviso({
            texto: esSimple(item.id) ? `Agregamos ${nombreSimple(item)} al ${donde}` : `Agregada al ${donde}`,
            // Desde el planificador no hace falta ofrecer ir al plan
            accion: seccionActiva === "planificador"
                ? undefined
                : { texto: "Ver plan", onClick: () => { verSemana(comida.semana, comida.dia); irA("planificador"); } },
        });
        if (!esSimple(item.id)) volverAMostrarIngredientes(item.id, comida.semana);
        return true;
    }

    // Si alguno de sus ingredientes se había tildado o limpiado, vuelve a pendientes. En la semana que
    // se ve, solo los que no estaban en la lista: de los demás se sabe si lo comprado alcanza
    async function volverAMostrarIngredientes(idReceta, enSemana) {
        const enLaLista = enSemana === semana ? ingredientes.map(ingrediente => ingrediente.clave) : [];
        const receta = await obtenerRecetaCacheada(idReceta).catch(() => null);
        if (receta == null) return;
        const claves = armarListaCompras([receta], []).map(ingrediente => ingrediente.clave).filter(clave => !enLaLista.includes(clave));
        if (claves.length > 0) mostrar(claves, enSemana);
    }

    // Si se estaba eligiendo para una comida del plan va directo; si no, pregunta día y comida
    function pedirAsignar(receta) {
        if (destinoBusqueda == null) {
            abrirAsignar(receta);
            return;
        }
        if (agregarAlPlan(comoItem(receta.id), destinoBusqueda)) setDestinoBusqueda(null);
        else setAviso({ texto: `Esa receta ya está en el ${comidaEnFrase(destinoBusqueda, actual)}. Elegí otra.` });
    }

    // Empieza en la semana que se ve. Se recuerda el último día elegido, y la comida sale del tipo de receta
    function abrirAsignar(receta) {
        const { dia, franja } = seleccionAsignar;
        setSeleccionAsignar({ semana, dia, franja: sugerirFranja(receta.dishTypes, plan[dia], { id: String(receta.id), recordada: franja }) });
        setRecetaParaAsignar(receta);
    }

    function nombreEnPlan(item) {
        if (esSimple(item.id)) return nombreSimple(item);
        const { id } = item;
        return leerReceta(id)?.title ?? favoritos.find(fav => String(fav.id) === id)?.title ?? "Receta sin cargar";
    }

    function fotoEnPlan(id) {
        return recetasPlan.get(id)?.image ?? favoritos.find(fav => String(fav.id) === id)?.image;
    }

    function confirmarAsignacion() {
        if (recetaParaAsignar == null) return;
        if (!agregarAlPlan(comoItem(recetaParaAsignar.id), seleccionAsignar)) {
            setErrorAsignar("Esa receta ya está asignada a este día y comida. Podés cambiar sus porciones en el plan.");
            return;
        }
        cerrarModalAsignar();
    }

    function cerrarModalAsignar() {
        setRecetaParaAsignar(null);
        setErrorAsignar("");
    }

    function abrirMover(item, dia, franja) {
        const origen = { semana, dia, franja };
        setMovimiento({ item, origen, destino: origen });
    }

    // Propone la misma comida del día siguiente, en la misma semana
    function abrirRepetir(item, dia, franja) {
        setMovimiento({ item, origen: { semana, dia, franja }, destino: { semana, dia: diaSiguiente(dia), franja }, repetir: true });
    }

    const textoYaEsta = (item) => `${esSimple(item.id) ? nombreSimple(item) : "Esa receta"} ya está en ese día y comida.`;

    function confirmarMovimiento() {
        const { item, origen, destino, repetir } = movimiento;
        if (repetir) {
            if (agregarAlPlan(item, destino)) cerrarModalMover();
            else setErrorAsignar(`${textoYaEsta(item)} Podés cambiar sus porciones en el plan.`);
            return;
        }
        if (origen.dia === destino.dia && origen.franja === destino.franja) {
            cerrarModalMover();
            return;
        }
        const indice = lugarEnPlan(item.id, origen);
        const alFinal = plan[destino.dia][destino.franja].length;
        if (!mover(item.id, origen, destino)) {
            setErrorAsignar(textoYaEsta(item));
            return;
        }
        cerrarModalMover();
        avisarMovida(item, origen, destino, indice);
        // El botón que abrió la ventana se fue con la receta
        enfocarEnPlan({ ...destino, indice: alFinal }, { ...origen, indice });
    }

    const lugarEnPlan = (id, { dia, franja }) => plan[dia][franja].findIndex(item => item.id === id);

    function avisarMovida(item, origen, destino, indice) {
        const donde = comidaEnFrase(destino, actual);
        setAviso({
            texto: esSimple(item.id) ? `Pasamos ${nombreSimple(item)} al ${donde}` : `Movida al ${donde}`,
            accion: {
                texto: "Deshacer",
                onClick: () => {
                    verSemana(origen.semana, origen.dia);
                    mover(item.id, destino, origen, indice);
                    enfocarEnPlan({ ...origen, indice });
                },
            },
        });
    }

    function cerrarModalMover() {
        setMovimiento(null);
        setErrorAsignar("");
    }

    function soltarEnPlan(id, diaOrigen, franjaOrigen, diaDestino, franjaDestino, indiceDestino) {
        const origen = { semana, dia: diaOrigen, franja: franjaOrigen };
        const destino = { semana, dia: diaDestino, franja: franjaDestino };
        const indice = lugarEnPlan(id, origen);
        const item = plan[diaOrigen][franjaOrigen][indice];
        if (!mover(id, origen, destino, indiceDestino)) setAviso({ texto: textoYaEsta(item) });
        // Cambiar el orden dentro de la misma comida no se avisa: se ve
        else if (diaOrigen !== diaDestino || franjaOrigen !== franjaDestino) avisarMovida(item, origen, destino, indice);
    }

    // `alDeshacer` lleva el foco a la receta que volvió: el botón "Deshacer" desaparece
    function avisarQuitada(titulo, deshacer, alDeshacer) {
        setAviso({
            texto: `Quitamos ${titulo ?? "la receta"}`,
            accion: { texto: "Deshacer", onClick: () => { deshacer(); alDeshacer(); } },
        });
    }

    function quitarDelPlan({ item, titulo, dia, franja, indice }, alDeshacer) {
        const comida = { semana, dia, franja };
        eliminar(item.id, comida);
        avisarQuitada(titulo, () => { verSemana(semana, dia); restaurarEnPlan(item, comida, indice); }, alDeshacer);
    }

    // Cambia todo el plan de la semana que se ve. Lo tildado en la lista de compras era de las recetas
    // de antes: se borra
    function cambiarSemanaEntera(nuevoPlan, texto, alDeshacer) {
        const anterior = { plan, marcadas, ocultas };
        reemplazarPlan(semana, nuevoPlan);
        borrarCompras(semana);
        setAviso({
            texto,
            accion: {
                texto: "Deshacer",
                onClick: () => {
                    elegirSemana(semana);
                    reemplazarPlan(semana, anterior.plan);
                    borrarCompras(semana);
                    reponer(semana, anterior);
                    alDeshacer();
                },
            },
        });
    }

    function vaciarSemana() {
        setVaciado(null);
        cambiarSemanaEntera(crearPlanVacio(), "Vaciamos la semana y su lista de compras", vaciado.alDeshacer);
        vaciado.alVaciar();
    }

    function copiarSemana(desde, alDeshacer) {
        cambiarSemanaEntera(planes[desde], `Copiamos ${describirCantidad(planes[desde])} de la semana del ${rangoDeSemana(desde)}`, alDeshacer);
    }

    // Abre en el mes de la última semana con recetas o, si no hay anteriores, en el de la primera
    function elegirSemanaParaCopiar(alCopiar) {
        setCalendario({ paraCopiar: ultimaSemanaConRecetas(planes, semana) ?? Object.keys(planes).sort()[0], alCopiar });
    }

    function elegirEnCalendario(enSemana, dia) {
        const { paraCopiar, alCopiar } = calendario;
        setCalendario(null);
        if (!paraCopiar) {
            verSemana(enSemana, dia);
            return;
        }
        copiarSemana(enSemana, alCopiar);
        alCopiar();
    }

    // Lo tildado que ya no alcanza volvió a pendientes. Si había un aviso de recién (por ejemplo,
    // "Agregada al plan"), se le suma; si después alcanza, ya no hay nada para deshacer
    function avisarFaltantes(total) {
        const texto = `${total === 1 ? "1 ingrediente volvió" : `${total} ingredientes volvieron`} a pendientes: ahora hace falta más`;
        setAviso(anterior => {
            const previo = anterior?.previo ?? (anterior?.esDeCompras ? null : anterior);
            if (total === 0) return anterior?.esDeCompras ? previo : anterior;
            if (previo && seccionActiva !== "compras") return { ...previo, esDeCompras: true, previo, texto: `${previo.texto}. ${texto}` };
            return { esDeCompras: true, texto, accion: { texto: "Deshacer", onClick: volverATildar } };
        });
    }

    // Desmarcar no avisa, y cierra el aviso de lo último que se tildó
    function tildarCompra({ clave, nombre }) {
        const seTilda = !marcadas.includes(clave);
        alternarCompra(clave);
        if (!seTilda) {
            setAviso(anterior => anterior?.tildado ? null : anterior);
            return;
        }
        setAviso({
            tildado: true,
            texto: `Tildaste ${nombre}`,
            accion: { texto: "Deshacer", onClick: () => mostrar([clave], semana) },
        });
    }

    const contarIngredientes = (cantidad) => cantidad === 1 ? "1 ingrediente" : `${cantidad} ingredientes`;

    function limpiarCompras() {
        const claves = marcadas;
        const visibles = ingredientes.filter(({ clave }) => claves.includes(clave)).length;
        pasarCompras(claves, "ocultas");
        setAviso({
            texto: `Limpiamos ${contarIngredientes(visibles)}`,
            accion: { texto: "Deshacer", onClick: () => pasarCompras(claves, "marcadas", semana) },
        });
    }

    // Lo limpiado vuelve a "Ya comprados", que es donde estaba
    function restaurarCompras() {
        const claves = ocultas;
        const visibles = ingredientes.filter(({ clave }) => claves.includes(clave)).length;
        pasarCompras(claves, "marcadas");
        setAviso({
            texto: `${visibles === 1 ? "Volvió" : "Volvieron"} ${contarIngredientes(visibles)} a "Ya comprados"`,
            accion: { texto: "Deshacer", onClick: () => pasarCompras(claves, "ocultas", semana) },
        });
    }

    // Desde Buscar y desde la receta. En Favoritos la tarjeta desaparece y el foco va a otro lado
    function alternarConAviso(receta) {
        if (favoritos.some(fav => fav.id === receta.id)) quitarDeFavoritos(receta, () => {});
        else alternarFavorito(receta);
    }

    function quitarDeFavoritos(receta, alDeshacer) {
        alternarFavorito(receta);
        avisarQuitada(receta.title, () => restaurarFavorito(receta), alDeshacer);
    }

    // En desayuno, merienda y colaciones se empieza por la lista de cosas simples; en las demás, por las recetas
    function abrirAgregar(dia, franja) {
        setEligiendoSimple(["desayuno", "merienda", "colaciones"].includes(franja));
        setFranjaParaAgregar({ semana, dia, franja });
    }

    // Devuelve false, y queda abierto, si ya estaba en esa comida
    function elegirParaFranja(item) {
        if (!agregarAlPlan(item, franjaParaAgregar)) return false;
        setFranjaParaAgregar(null);
        return true;
    }

    // Lleva a buscar, y arriba queda a la vista para qué comida se está eligiendo
    function buscarParaFranja() {
        setDestinoBusqueda(franjaParaAgregar);
        setFranjaParaAgregar(null);
        irA("buscar");
    }

    // "Empezar ahora" solo arranca la cortina; el cambio a la app se hace cuando tapa todo. Con
    // "Ya tengo cuenta", al terminar se abre el ingreso
    const ingresarAlLlegar = useRef(false);
    function empezar(ingresar) {
        ingresarAlLlegar.current = ingresar;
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
        if (!mostrarApp) return;
        if (ingresarAlLlegar.current && sinCuenta) pedirIngreso();
        else ofrecerPrimerosDatos();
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
        setTextoBusqueda("");
        setFiltros(SIN_FILTROS);
        actualizarBusqueda("", SIN_FILTROS);
    }

    function limpiarBusqueda() {
        setTextoBusqueda("");
        actualizarBusqueda("");
    }

    // Busca con ese texto y esos filtros o, si no hay ninguno, vuelve a las recetas del principio
    function actualizarBusqueda(texto, conFiltros = filtros) {
        if (texto.trim() !== "" || filtrosElegidos(conFiltros, alergias).length > 0) {
            buscar(texto, conFiltros);
            return;
        }
        setMostrarSugerencias(true);
        setTerminoBuscado("");
        setRecetas([]);
        mostrarRecetasIniciales(conFiltros);
    }

    function cambiarFiltros(nuevos) {
        setFiltros(nuevos);
        setFiltrosAbiertos(false);
        actualizarBusqueda(textoBusqueda, nuevos);
    }

    // Favoritos guarda la misma forma que traen los resultados de búsqueda, no la receta
    // completa con ingredientes y pasos
    function alternarFavoritoDetalle() {
        const { id, title, image, imageType } = recetaDetalle;
        alternarConAviso({ id, title, image, imageType });
    }

    // Se cierra el detalle antes de abrir "Agregar al plan": así no quedan dos modales
    // apilados y, al terminar, el foco vuelve al botón que abrió el detalle
    function agregarAlPlanDesdeDetalle() {
        setModalRecetaAbierto(false);
        pedirAsignar(recetaDetalle);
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

    const selectorSemana = {
        semana,
        actual,
        onCambiarSemana: elegirSemana,
        onAbrirCalendario: () => setCalendario({}),
        onVolver: volverAEstaSemana,
    };

    const accionesReceta = {
        onToggleFavorito: sinCuenta ? pedirIngresoPara("favorito") : alternarConAviso,
        onVerReceta: abrirDetalleReceta,
        onAgregarPlan: sinCuenta ? pedirIngresoPara("plan") : pedirAsignar,
    };

    return (
        <>
            <Landing oculto={mostrarApp} onEmpezar={() => empezar(false)} onYaTengoCuenta={() => empezar(true)} />

            <div id="app" className={mostrarApp ? "" : "oculto"}>
                {/* Un botón y no un enlace: la dirección es la de la sección */}
                <button type="button" className="saltar-contenido" onClick={enfocarTitulo}>Ir al contenido</button>
                <Header seccionActiva={seccionActiva} onCambiarSeccion={irA} onClickMarca={volverAlInicio} cuenta={cuenta} />
                <main>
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
                        total={totalBusqueda}
                        cargandoMas={cargandoMas}
                        onVerMas={verMasRecetas}
                        filtros={filtros}
                        alergias={alergias}
                        onAbrirFiltros={() => setFiltrosAbiertos(true)}
                        onCambiarFiltros={cambiarFiltros}
                        destino={destinoBusqueda}
                        onCancelarDestino={() => setDestinoBusqueda(null)}
                        onReintentar={reintentarBusqueda}
                        favoritos={favoritos}
                        idCargandoDetalle={idCargandoDetalle}
                        accionesReceta={accionesReceta}
                    />
                    {sinCuenta ? (
                        seccionActiva !== "buscar" && (
                            <InvitacionCuenta seccion={seccionActiva} datos={{ favoritos, planes, pesos, perfil, alergias }} onEntrar={pedirIngreso} />
                        )
                    ) : (
                        <>
                            <Favoritos
                                oculto={seccionActiva !== "favoritos"}
                                favoritos={favoritos}
                                alergias={alergias}
                                destino={destinoBusqueda}
                                onCancelarDestino={() => setDestinoBusqueda(null)}
                                idCargandoDetalle={idCargandoDetalle}
                                accionesReceta={accionesReceta}
                                onQuitar={quitarDeFavoritos}
                                onIrABuscar={() => irA("buscar")}
                            />
                            <Planificador
                                personas={personas}
                                oculto={seccionActiva !== "planificador"}
                                {...selectorSemana}
                                onCopiar={copiarSemana}
                                onElegirParaCopiar={elegirSemanaParaCopiar}
                                planes={planes}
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
                                onCambiarPorciones={(id, dia, franja, porciones) => elegirPorciones(id, { semana, dia, franja }, porciones)}
                                onSoltar={soltarEnPlan}
                                onAbrirMover={abrirMover}
                                onAbrirRepetir={abrirRepetir}
                                diaVisible={diaPlan}
                                onCambiarDia={setDiaPlan}
                                onVaciar={setVaciado}
                                onAbrirAgregar={abrirAgregar}
                            />
                            <ListaCompras
                                oculto={seccionActiva !== "compras"}
                                {...selectorSemana}
                                sinRecetas={idsPlan.length === 0}
                                planVacio={contarRecetas(plan) === 0}
                                ingredientes={ingredientes}
                                cargando={cargandoPlan}
                                fallidas={fallidas.size}
                                noDisponibles={noDisponibles}
                                reintentando={reintentando}
                                onReintentar={reintentar}
                                marcadas={marcadas}
                                ocultas={ocultas}
                                personas={personas}
                                faltaMas={faltaMas}
                                onCambiarPersonas={cambiarPersonas}
                                onToggleCompra={tildarCompra}
                                onLimpiar={limpiarCompras}
                                onRestaurar={restaurarCompras}
                                onIrAlPlan={() => irA("planificador")}
                            />
                            <MiProgreso
                                oculto={seccionActiva !== "progreso"}
                                perfil={perfil}
                                objetivo={objetivo}
                                pesos={pesos}
                                alergias={alergias}
                                onAlternarAlergia={alternarAlergia}
                                onSumarAlergias={sumarAlergias}
                                onGuardar={guardarPerfil}
                                onCargarPeso={cargarPeso}
                                onBorrarPeso={borrarPeso}
                                onAviso={setAviso}
                            />
                        </>
                    )}
                </main>
            </div>

            <ModalReceta
                abierto={modalRecetaAbierto}
                receta={recetaDetalle}
                alergias={alergias}
                porcionesPlan={porcionesDetalle && porcionesACocinar(porcionesDetalle, personas, recetaDetalle?.macros?.calorias)}
                esFavorito={favoritos.some(fav => fav.id === recetaDetalle?.id)}
                onToggleFavorito={sinCuenta ? () => pedirIngresoPara("favorito")(recetaDetalle) : alternarFavoritoDetalle}
                onAgregarPlan={sinCuenta ? () => pedirIngresoPara("plan")(recetaDetalle) : agregarAlPlanDesdeDetalle}
                onCerrar={() => setModalRecetaAbierto(false)}
            />
            {filtrosAbiertos && (
                <ModalFiltros filtros={filtros} propias={alergias} sinCuenta={sinCuenta} onAplicar={cambiarFiltros} onCerrar={() => setFiltrosAbiertos(false)} />
            )}
            {recetaParaAsignar && (
                <ModalAsignar
                    etiqueta="Agregar al plan"
                    accion="Agregar al"
                    receta={recetaParaAsignar}
                    conSemana
                    actual={actual}
                    plan={planAsignar}
                    nombreDe={nombreEnPlan}
                    seleccion={seleccionAsignar}
                    error={errorAsignar}
                    onCambiarSeleccion={(seleccion) => { setSeleccionAsignar(seleccion); setErrorAsignar(""); }}
                    onConfirmar={confirmarAsignacion}
                    onCerrar={cerrarModalAsignar}
                />
            )}
            {movimiento && (
                <ModalAsignar
                    etiqueta={`${movimiento.repetir ? "Repetir" : "Mover"}${esSimple(movimiento.item.id) ? "" : " receta"}`}
                    accion={movimiento.repetir ? "Repetir el" : "Mover al"}
                    receta={{
                        title: nombreEnPlan(movimiento.item),
                        image: fotoEnPlan(movimiento.item.id),
                        icono: esSimple(movimiento.item.id) ? "fa-apple-whole" : undefined,
                    }}
                    actual={actual}
                    plan={planes[movimiento.origen.semana] ?? crearPlanVacio()}
                    nombreDe={nombreEnPlan}
                    seleccion={movimiento.destino}
                    error={errorAsignar}
                    onCambiarSeleccion={(destino) => { setMovimiento({ ...movimiento, destino }); setErrorAsignar(""); }}
                    onConfirmar={confirmarMovimiento}
                    onCerrar={cerrarModalMover}
                />
            )}
            {franjaParaAgregar && (eligiendoSimple ? (
                <ModalSimple
                    destino={franjaParaAgregar}
                    onElegir={elegirParaFranja}
                    onElegirReceta={() => setEligiendoSimple(false)}
                    onCerrar={() => setFranjaParaAgregar(null)}
                />
            ) : (
                <ModalElegirReceta
                    destino={franjaParaAgregar}
                    favoritos={favoritos}
                    idsEnFranja={(planes[franjaParaAgregar.semana]?.[franjaParaAgregar.dia][franjaParaAgregar.franja] ?? []).map(item => item.id)}
                    onElegir={(idReceta) => elegirParaFranja(comoItem(idReceta))}
                    onBuscar={buscarParaFranja}
                    onElegirSimple={() => setEligiendoSimple(true)}
                    onCerrar={() => setFranjaParaAgregar(null)}
                />
            ))}
            {vaciado && (
                <ModalVaciarPlan
                    rango={semana === actual ? null : rangoDeSemana(semana)}
                    plan={plan}
                    hayComprados={marcadas.length + ocultas.length > 0}
                    onVaciar={vaciarSemana}
                    onCerrar={() => setVaciado(null)}
                />
            )}
            {calendario && (
                <ModalCalendario
                    semana={semana}
                    dia={diaPlan}
                    actual={actual}
                    planes={planes}
                    paraCopiar={calendario.paraCopiar}
                    onElegir={elegirEnCalendario}
                    onCerrar={() => setCalendario(null)}
                />
            )}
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
