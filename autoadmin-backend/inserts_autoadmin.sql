--
-- PostgreSQL database dump
--


-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: alerta_stock; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.alerta_stock (
    id_alerta integer NOT NULL,
    id_repuesto integer NOT NULL,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    estado character varying(30) DEFAULT 'Activa'::character varying NOT NULL
);


ALTER TABLE public.alerta_stock OWNER TO postgres;

--
-- Name: alerta_stock_id_alerta_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.alerta_stock_id_alerta_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.alerta_stock_id_alerta_seq OWNER TO postgres;

--
-- Name: alerta_stock_id_alerta_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.alerta_stock_id_alerta_seq OWNED BY public.alerta_stock.id_alerta;


--
-- Name: cliente; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cliente (
    id_cliente integer NOT NULL,
    tipo_cliente character varying(30) DEFAULT 'Persona'::character varying NOT NULL,
    nombre_razon_social character varying(150) NOT NULL,
    rut character varying(20),
    telefono character varying(30),
    email character varying(120),
    direccion text
);


ALTER TABLE public.cliente OWNER TO postgres;

--
-- Name: cliente_id_cliente_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.cliente_id_cliente_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cliente_id_cliente_seq OWNER TO postgres;

--
-- Name: cliente_id_cliente_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.cliente_id_cliente_seq OWNED BY public.cliente.id_cliente;


--
-- Name: cotizacion; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.cotizacion (
    id_cotizacion integer NOT NULL,
    id_vehiculo integer,
    vehiculo_temporal character varying(150),
    fecha_emision date DEFAULT CURRENT_DATE NOT NULL,
    detalle text,
    total numeric(12,2) DEFAULT 0 NOT NULL,
    estado character varying(30) DEFAULT 'Borrador'::character varying NOT NULL
);


ALTER TABLE public.cotizacion OWNER TO postgres;

--
-- Name: cotizacion_id_cotizacion_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.cotizacion_id_cotizacion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cotizacion_id_cotizacion_seq OWNER TO postgres;

--
-- Name: cotizacion_id_cotizacion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.cotizacion_id_cotizacion_seq OWNED BY public.cotizacion.id_cotizacion;


--
-- Name: detalle_presupuesto; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.detalle_presupuesto (
    id_detalle integer NOT NULL,
    id_presupuesto integer NOT NULL,
    tipo_item character varying(40) NOT NULL,
    cantidad numeric(10,2) DEFAULT 1 NOT NULL,
    valor_unitario numeric(12,2) DEFAULT 0 NOT NULL
);


ALTER TABLE public.detalle_presupuesto OWNER TO postgres;

--
-- Name: detalle_presupuesto_id_detalle_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.detalle_presupuesto_id_detalle_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.detalle_presupuesto_id_detalle_seq OWNER TO postgres;

--
-- Name: detalle_presupuesto_id_detalle_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.detalle_presupuesto_id_detalle_seq OWNED BY public.detalle_presupuesto.id_detalle;


--
-- Name: historial_mecanico; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.historial_mecanico (
    id_historial integer NOT NULL,
    id_mecanico integer NOT NULL,
    evento character varying(120) NOT NULL,
    detalle text,
    fecha_evento timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.historial_mecanico OWNER TO postgres;

--
-- Name: historial_mecanico_id_historial_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.historial_mecanico_id_historial_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.historial_mecanico_id_historial_seq OWNER TO postgres;

--
-- Name: historial_mecanico_id_historial_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.historial_mecanico_id_historial_seq OWNED BY public.historial_mecanico.id_historial;


--
-- Name: mecanico; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.mecanico (
    id_mecanico integer NOT NULL,
    nombre character varying(120) NOT NULL,
    rut character varying(20),
    cargo character varying(80) DEFAULT 'Mecánico'::character varying NOT NULL,
    correo character varying(120),
    acceso character varying(30) DEFAULT 'Mecánico'::character varying NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.mecanico OWNER TO postgres;

--
-- Name: mecanico_id_mecanico_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.mecanico_id_mecanico_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.mecanico_id_mecanico_seq OWNER TO postgres;

--
-- Name: mecanico_id_mecanico_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.mecanico_id_mecanico_seq OWNED BY public.mecanico.id_mecanico;


--
-- Name: movimiento_inventario; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.movimiento_inventario (
    id_movimiento integer NOT NULL,
    id_repuesto integer NOT NULL,
    id_ot integer,
    id_usuario integer,
    tipo character varying(20) NOT NULL,
    cantidad integer NOT NULL,
    fecha timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    anterior integer,
    nuevo integer,
    motivo text
);


ALTER TABLE public.movimiento_inventario OWNER TO postgres;

--
-- Name: movimiento_inventario_id_movimiento_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.movimiento_inventario_id_movimiento_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.movimiento_inventario_id_movimiento_seq OWNER TO postgres;

--
-- Name: movimiento_inventario_id_movimiento_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.movimiento_inventario_id_movimiento_seq OWNED BY public.movimiento_inventario.id_movimiento;


--
-- Name: orden_trabajo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.orden_trabajo (
    id_ot integer NOT NULL,
    id_vehiculo integer NOT NULL,
    creado_por integer,
    id_mecanico integer,
    fecha_ingreso date DEFAULT CURRENT_DATE NOT NULL,
    fecha_cierre date,
    fecha_entrega date,
    estado character varying(40) DEFAULT 'Pendiente'::character varying NOT NULL,
    diagnostico text,
    plazo_responsabilidad character varying(80),
    total_estimado numeric(12,2) DEFAULT 0 NOT NULL
);


ALTER TABLE public.orden_trabajo OWNER TO postgres;

--
-- Name: orden_trabajo_id_ot_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.orden_trabajo_id_ot_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.orden_trabajo_id_ot_seq OWNER TO postgres;

--
-- Name: orden_trabajo_id_ot_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.orden_trabajo_id_ot_seq OWNED BY public.orden_trabajo.id_ot;


--
-- Name: ot_mecanico; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ot_mecanico (
    id_ot integer NOT NULL,
    id_mecanico integer NOT NULL,
    fecha_asignacion date DEFAULT CURRENT_DATE NOT NULL,
    rol_asignado character varying(60) DEFAULT 'Apoyo'::character varying
);


ALTER TABLE public.ot_mecanico OWNER TO postgres;

--
-- Name: ot_repuesto; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ot_repuesto (
    id_ot integer NOT NULL,
    id_repuesto integer NOT NULL,
    cantidad integer DEFAULT 1 NOT NULL,
    valor_unitario numeric(12,2) DEFAULT 0 NOT NULL
);


ALTER TABLE public.ot_repuesto OWNER TO postgres;

--
-- Name: ot_servicio; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.ot_servicio (
    id_ot_servicio integer NOT NULL,
    id_ot integer NOT NULL,
    servicio_ejecutado text NOT NULL,
    valor numeric(12,2) DEFAULT 0 NOT NULL
);


ALTER TABLE public.ot_servicio OWNER TO postgres;

--
-- Name: ot_servicio_id_ot_servicio_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.ot_servicio_id_ot_servicio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.ot_servicio_id_ot_servicio_seq OWNER TO postgres;

--
-- Name: ot_servicio_id_ot_servicio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.ot_servicio_id_ot_servicio_seq OWNED BY public.ot_servicio.id_ot_servicio;


--
-- Name: presupuesto; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.presupuesto (
    id_presupuesto integer NOT NULL,
    id_ot integer NOT NULL,
    estado character varying(30) DEFAULT 'Pendiente'::character varying NOT NULL,
    total numeric(12,2) DEFAULT 0 NOT NULL
);


ALTER TABLE public.presupuesto OWNER TO postgres;

--
-- Name: presupuesto_id_presupuesto_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.presupuesto_id_presupuesto_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.presupuesto_id_presupuesto_seq OWNER TO postgres;

--
-- Name: presupuesto_id_presupuesto_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.presupuesto_id_presupuesto_seq OWNED BY public.presupuesto.id_presupuesto;


--
-- Name: repuesto; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.repuesto (
    id_repuesto integer NOT NULL,
    codigo character varying(50) NOT NULL,
    nombre character varying(150) NOT NULL,
    stock_actual integer DEFAULT 0 NOT NULL,
    stock_minimo integer DEFAULT 5 NOT NULL,
    ubicacion character varying(80)
);


ALTER TABLE public.repuesto OWNER TO postgres;

--
-- Name: repuesto_id_repuesto_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.repuesto_id_repuesto_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.repuesto_id_repuesto_seq OWNER TO postgres;

--
-- Name: repuesto_id_repuesto_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.repuesto_id_repuesto_seq OWNED BY public.repuesto.id_repuesto;


--
-- Name: rol; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.rol (
    id_rol integer NOT NULL,
    nombre character varying(50) NOT NULL
);


ALTER TABLE public.rol OWNER TO postgres;

--
-- Name: rol_id_rol_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.rol_id_rol_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.rol_id_rol_seq OWNER TO postgres;

--
-- Name: rol_id_rol_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.rol_id_rol_seq OWNED BY public.rol.id_rol;


--
-- Name: usuario; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usuario (
    id_usuario integer NOT NULL,
    id_rol integer,
    email character varying(120) NOT NULL,
    password_hash text NOT NULL,
    creado_en timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE public.usuario OWNER TO postgres;

--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.usuario_id_usuario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.usuario_id_usuario_seq OWNER TO postgres;

--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.usuario_id_usuario_seq OWNED BY public.usuario.id_usuario;


--
-- Name: vehiculo; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.vehiculo (
    id_vehiculo integer NOT NULL,
    id_cliente integer,
    patente character varying(15) NOT NULL,
    marca character varying(60) NOT NULL,
    modelo character varying(60) NOT NULL,
    anio integer
);


ALTER TABLE public.vehiculo OWNER TO postgres;

--
-- Name: vehiculo_id_vehiculo_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.vehiculo_id_vehiculo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.vehiculo_id_vehiculo_seq OWNER TO postgres;

--
-- Name: vehiculo_id_vehiculo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.vehiculo_id_vehiculo_seq OWNED BY public.vehiculo.id_vehiculo;


--
-- Name: alerta_stock id_alerta; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alerta_stock ALTER COLUMN id_alerta SET DEFAULT nextval('public.alerta_stock_id_alerta_seq'::regclass);


--
-- Name: cliente id_cliente; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente ALTER COLUMN id_cliente SET DEFAULT nextval('public.cliente_id_cliente_seq'::regclass);


--
-- Name: cotizacion id_cotizacion; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cotizacion ALTER COLUMN id_cotizacion SET DEFAULT nextval('public.cotizacion_id_cotizacion_seq'::regclass);


--
-- Name: detalle_presupuesto id_detalle; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_presupuesto ALTER COLUMN id_detalle SET DEFAULT nextval('public.detalle_presupuesto_id_detalle_seq'::regclass);


--
-- Name: historial_mecanico id_historial; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historial_mecanico ALTER COLUMN id_historial SET DEFAULT nextval('public.historial_mecanico_id_historial_seq'::regclass);


--
-- Name: mecanico id_mecanico; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mecanico ALTER COLUMN id_mecanico SET DEFAULT nextval('public.mecanico_id_mecanico_seq'::regclass);


--
-- Name: movimiento_inventario id_movimiento; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movimiento_inventario ALTER COLUMN id_movimiento SET DEFAULT nextval('public.movimiento_inventario_id_movimiento_seq'::regclass);


--
-- Name: orden_trabajo id_ot; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orden_trabajo ALTER COLUMN id_ot SET DEFAULT nextval('public.orden_trabajo_id_ot_seq'::regclass);


--
-- Name: ot_servicio id_ot_servicio; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_servicio ALTER COLUMN id_ot_servicio SET DEFAULT nextval('public.ot_servicio_id_ot_servicio_seq'::regclass);


--
-- Name: presupuesto id_presupuesto; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.presupuesto ALTER COLUMN id_presupuesto SET DEFAULT nextval('public.presupuesto_id_presupuesto_seq'::regclass);


--
-- Name: repuesto id_repuesto; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.repuesto ALTER COLUMN id_repuesto SET DEFAULT nextval('public.repuesto_id_repuesto_seq'::regclass);


--
-- Name: rol id_rol; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rol ALTER COLUMN id_rol SET DEFAULT nextval('public.rol_id_rol_seq'::regclass);


--
-- Name: usuario id_usuario; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario ALTER COLUMN id_usuario SET DEFAULT nextval('public.usuario_id_usuario_seq'::regclass);


--
-- Name: vehiculo id_vehiculo; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vehiculo ALTER COLUMN id_vehiculo SET DEFAULT nextval('public.vehiculo_id_vehiculo_seq'::regclass);


--
-- Data for Name: alerta_stock; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (1, 1, '2026-11-27 10:49:05.658964', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (2, 1, '2026-11-27 10:49:08.073963', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (3, 1, '2026-11-27 10:49:10.450299', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (4, 4, '2026-11-27 10:51:47.152797', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (5, 4, '2026-11-27 10:51:48.388092', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (6, 2, '2026-11-27 10:51:53.218623', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (7, 2, '2026-11-27 10:51:54.323463', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (8, 2, '2026-11-27 10:51:55.292414', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (9, 4, '2026-11-27 10:53:56.017843', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (10, 2, '2026-11-27 10:53:57.129572', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (11, 2, '2026-11-27 10:53:57.330334', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (12, 1, '2026-11-27 10:53:59.241407', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (13, 1, '2026-11-27 10:53:59.466766', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (14, 1, '2026-11-27 10:53:59.667819', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (15, 1, '2026-11-27 10:54:06.324513', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (16, 1, '2026-11-27 10:54:14.318137', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (17, 1, '2026-11-27 10:54:15.359113', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (18, 1, '2026-11-27 10:54:17.267534', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (19, 1, '2026-11-27 10:54:17.447956', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (20, 1, '2026-11-27 10:54:17.665934', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (21, 1, '2026-11-27 10:54:17.925362', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (22, 1, '2026-11-27 10:54:18.217958', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (23, 2, '2026-11-27 10:54:19.454561', 'Activa');
INSERT INTO public.alerta_stock (id_alerta, id_repuesto, fecha, estado) VALUES (24, 1, '2026-11-27 11:02:14.303866', 'Activa');


--
-- Data for Name: cliente; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.cliente (id_cliente, tipo_cliente, nombre_razon_social, rut, telefono, email, direccion) VALUES (11, 'Persona', 'Claudio Ibarra', '13.201.969-K', '+56967766774', 'claudio.ibarra.ok@gmail.com', 'Villa San Alejandro Pasaje 2 11');


--
-- Data for Name: cotizacion; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.cotizacion (id_cotizacion, id_vehiculo, vehiculo_temporal, fecha_emision, detalle, total, estado) VALUES (11, 11, NULL, '2026-11-26', 'PONER RUEDAS | MO: $4555 | Repuestos: $555 | Otros: $5555 | Nota: ', 12691.00, 'Borrador');


--
-- Data for Name: detalle_presupuesto; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: historial_mecanico; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.historial_mecanico (id_historial, id_mecanico, evento, detalle, fecha_evento) VALUES (11, 11, 'Registro creado', 'Cargo: Mecánico | Acceso: Mecánico', '2026-11-26 02:07:20.304553');
INSERT INTO public.historial_mecanico (id_historial, id_mecanico, evento, detalle, fecha_evento) VALUES (12, 11, 'Datos actualizados', 'Estado: Activo | Cargo: Mecánico', '2026-11-26 02:09:12.57407');


--
-- Data for Name: mecanico; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.mecanico (id_mecanico, nombre, rut, cargo, correo, acceso, activo, creado_en) VALUES (11, 'Juan', '12345678', 'Mecánico', 'claudio.ibarra.ok@gmail.com', 'Mecánico', true, '2026-11-26 02:07:20.301193');


--
-- Data for Name: movimiento_inventario; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (1, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:49:05.644912', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (2, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:49:08.073188', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (3, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:49:10.449648', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (4, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:49:11.422373', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (5, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:49:12.949066', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (6, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:47.144009', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (7, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:48.386695', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (8, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:50.858922', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (9, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:53.217568', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (10, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:54.32231', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (11, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:54.577953', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (12, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:55.29118', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (13, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:55.925627', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (14, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:56.287883', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (15, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:51:57.672362', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (16, 4, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:55.841788', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (17, 4, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:56.017039', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (18, 2, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:57.128796', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (19, 2, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:57.329762', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (20, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:58.415993', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (21, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:58.622447', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (22, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:59.049946', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (23, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:59.240889', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (24, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:59.466129', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (25, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:53:59.667344', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (26, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:54:06.323847', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (27, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:54:14.317422', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (28, 1, NULL, NULL, 'Salida', 1, '2026-11-27 10:54:15.357975', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (29, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:17.266226', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (30, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:17.4465', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (31, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:17.664659', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (32, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:17.923886', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (33, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:18.216304', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (34, 1, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:18.417821', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (35, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:18.764065', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (36, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:19.452949', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (37, 2, NULL, NULL, 'Entrada', 1, '2026-11-27 10:54:19.67049', NULL, NULL, NULL);
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (38, 4, NULL, NULL, 'Entrada', 1, '2026-11-27 11:02:11.807991', 5, 6, 'Ingreso / reposición');
INSERT INTO public.movimiento_inventario (id_movimiento, id_repuesto, id_ot, id_usuario, tipo, cantidad, fecha, anterior, nuevo, motivo) VALUES (39, 1, NULL, NULL, 'Salida', 1, '2026-11-27 11:02:14.302681', 6, 5, 'Salida / descuento');


--
-- Data for Name: orden_trabajo; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.orden_trabajo (id_ot, id_vehiculo, creado_por, id_mecanico, fecha_ingreso, fecha_cierre, fecha_entrega, estado, diagnostico, plazo_responsabilidad, total_estimado) VALUES (1, 11, NULL, 11, '2026-11-26', NULL, NULL, 'Ingresada', 'Motor hace ruido al acelerar', NULL, 32132.00);


--
-- Data for Name: ot_mecanico; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: ot_repuesto; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: ot_servicio; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: presupuesto; Type: TABLE DATA; Schema: public; Owner: postgres
--



--
-- Data for Name: repuesto; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.repuesto (id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion) VALUES (3, 'REP-003', 'Bujías iridio set x4', 14, 4, 'Estante B1');
INSERT INTO public.repuesto (id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion) VALUES (5, 'REP-005', 'Correa de alternador', 10, 3, 'Estante C3');
INSERT INTO public.repuesto (id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion) VALUES (2, 'REP-002', 'Pastillas de freno delanteras', 7, 6, 'Estante A2');
INSERT INTO public.repuesto (id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion) VALUES (4, 'REP-004', 'Refrigerante verde 5L', 6, 4, 'Bodega Líquidos');
INSERT INTO public.repuesto (id_repuesto, codigo, nombre, stock_actual, stock_minimo, ubicacion) VALUES (1, 'REP-001', 'Filtro de aceite 5W-30', 5, 5, 'Estante A1');


--
-- Data for Name: rol; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.rol (id_rol, nombre) VALUES (1, 'Administrador');
INSERT INTO public.rol (id_rol, nombre) VALUES (2, 'Mecánico');
INSERT INTO public.rol (id_rol, nombre) VALUES (3, 'Recepción');


--
-- Data for Name: usuario; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.usuario (id_usuario, id_rol, email, password_hash, creado_en) VALUES (1, 1, 'admin@autoadmin.cl', '$2b$10$4NixZ7SXBuNLHNqhDqTMbOAsPUCKUNqpDCyMst.eb1.ZnD69sBQUu', '2026-11-26 02:02:08.920203');


--
-- Data for Name: vehiculo; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.vehiculo (id_vehiculo, id_cliente, patente, marca, modelo, anio) VALUES (11, 11, 'AB123CD', 'Toyota', 'Yaris', 2000);


--
-- Name: alerta_stock_id_alerta_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.alerta_stock_id_alerta_seq', 24, true);


--
-- Name: cliente_id_cliente_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cliente_id_cliente_seq', 11, true);


--
-- Name: cotizacion_id_cotizacion_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.cotizacion_id_cotizacion_seq', 11, true);


--
-- Name: detalle_presupuesto_id_detalle_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.detalle_presupuesto_id_detalle_seq', 1, false);


--
-- Name: historial_mecanico_id_historial_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.historial_mecanico_id_historial_seq', 12, true);


--
-- Name: mecanico_id_mecanico_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.mecanico_id_mecanico_seq', 11, true);


--
-- Name: movimiento_inventario_id_movimiento_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.movimiento_inventario_id_movimiento_seq', 39, true);


--
-- Name: orden_trabajo_id_ot_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.orden_trabajo_id_ot_seq', 1, true);


--
-- Name: ot_servicio_id_ot_servicio_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.ot_servicio_id_ot_servicio_seq', 1, false);


--
-- Name: presupuesto_id_presupuesto_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.presupuesto_id_presupuesto_seq', 1, false);


--
-- Name: repuesto_id_repuesto_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.repuesto_id_repuesto_seq', 5, true);


--
-- Name: rol_id_rol_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.rol_id_rol_seq', 3, true);


--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.usuario_id_usuario_seq', 11, true);


--
-- Name: vehiculo_id_vehiculo_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.vehiculo_id_vehiculo_seq', 11, true);


--
-- Name: alerta_stock alerta_stock_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alerta_stock
    ADD CONSTRAINT alerta_stock_pkey PRIMARY KEY (id_alerta);


--
-- Name: cliente cliente_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_pkey PRIMARY KEY (id_cliente);


--
-- Name: cliente cliente_rut_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cliente
    ADD CONSTRAINT cliente_rut_key UNIQUE (rut);


--
-- Name: cotizacion cotizacion_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cotizacion
    ADD CONSTRAINT cotizacion_pkey PRIMARY KEY (id_cotizacion);


--
-- Name: detalle_presupuesto detalle_presupuesto_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_presupuesto
    ADD CONSTRAINT detalle_presupuesto_pkey PRIMARY KEY (id_detalle);


--
-- Name: historial_mecanico historial_mecanico_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historial_mecanico
    ADD CONSTRAINT historial_mecanico_pkey PRIMARY KEY (id_historial);


--
-- Name: mecanico mecanico_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mecanico
    ADD CONSTRAINT mecanico_pkey PRIMARY KEY (id_mecanico);


--
-- Name: mecanico mecanico_rut_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.mecanico
    ADD CONSTRAINT mecanico_rut_key UNIQUE (rut);


--
-- Name: movimiento_inventario movimiento_inventario_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movimiento_inventario
    ADD CONSTRAINT movimiento_inventario_pkey PRIMARY KEY (id_movimiento);


--
-- Name: orden_trabajo orden_trabajo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orden_trabajo
    ADD CONSTRAINT orden_trabajo_pkey PRIMARY KEY (id_ot);


--
-- Name: ot_mecanico ot_mecanico_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_mecanico
    ADD CONSTRAINT ot_mecanico_pkey PRIMARY KEY (id_ot, id_mecanico);


--
-- Name: ot_repuesto ot_repuesto_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_repuesto
    ADD CONSTRAINT ot_repuesto_pkey PRIMARY KEY (id_ot, id_repuesto);


--
-- Name: ot_servicio ot_servicio_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_servicio
    ADD CONSTRAINT ot_servicio_pkey PRIMARY KEY (id_ot_servicio);


--
-- Name: presupuesto presupuesto_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.presupuesto
    ADD CONSTRAINT presupuesto_pkey PRIMARY KEY (id_presupuesto);


--
-- Name: repuesto repuesto_codigo_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.repuesto
    ADD CONSTRAINT repuesto_codigo_key UNIQUE (codigo);


--
-- Name: repuesto repuesto_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.repuesto
    ADD CONSTRAINT repuesto_pkey PRIMARY KEY (id_repuesto);


--
-- Name: rol rol_nombre_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rol
    ADD CONSTRAINT rol_nombre_key UNIQUE (nombre);


--
-- Name: rol rol_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.rol
    ADD CONSTRAINT rol_pkey PRIMARY KEY (id_rol);


--
-- Name: usuario usuario_email_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_email_key UNIQUE (email);


--
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id_usuario);


--
-- Name: vehiculo vehiculo_patente_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_patente_key UNIQUE (patente);


--
-- Name: vehiculo vehiculo_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_pkey PRIMARY KEY (id_vehiculo);


--
-- Name: alerta_stock alerta_stock_id_repuesto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.alerta_stock
    ADD CONSTRAINT alerta_stock_id_repuesto_fkey FOREIGN KEY (id_repuesto) REFERENCES public.repuesto(id_repuesto) ON DELETE CASCADE;


--
-- Name: cotizacion cotizacion_id_vehiculo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.cotizacion
    ADD CONSTRAINT cotizacion_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES public.vehiculo(id_vehiculo) ON DELETE SET NULL;


--
-- Name: detalle_presupuesto detalle_presupuesto_id_presupuesto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.detalle_presupuesto
    ADD CONSTRAINT detalle_presupuesto_id_presupuesto_fkey FOREIGN KEY (id_presupuesto) REFERENCES public.presupuesto(id_presupuesto) ON DELETE CASCADE;


--
-- Name: historial_mecanico historial_mecanico_id_mecanico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.historial_mecanico
    ADD CONSTRAINT historial_mecanico_id_mecanico_fkey FOREIGN KEY (id_mecanico) REFERENCES public.mecanico(id_mecanico) ON DELETE CASCADE;


--
-- Name: movimiento_inventario movimiento_inventario_id_ot_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movimiento_inventario
    ADD CONSTRAINT movimiento_inventario_id_ot_fkey FOREIGN KEY (id_ot) REFERENCES public.orden_trabajo(id_ot) ON DELETE SET NULL;


--
-- Name: movimiento_inventario movimiento_inventario_id_repuesto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movimiento_inventario
    ADD CONSTRAINT movimiento_inventario_id_repuesto_fkey FOREIGN KEY (id_repuesto) REFERENCES public.repuesto(id_repuesto) ON DELETE CASCADE;


--
-- Name: movimiento_inventario movimiento_inventario_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.movimiento_inventario
    ADD CONSTRAINT movimiento_inventario_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuario(id_usuario) ON DELETE SET NULL;


--
-- Name: orden_trabajo orden_trabajo_creado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orden_trabajo
    ADD CONSTRAINT orden_trabajo_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES public.usuario(id_usuario) ON DELETE SET NULL;


--
-- Name: orden_trabajo orden_trabajo_id_mecanico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orden_trabajo
    ADD CONSTRAINT orden_trabajo_id_mecanico_fkey FOREIGN KEY (id_mecanico) REFERENCES public.mecanico(id_mecanico) ON DELETE SET NULL;


--
-- Name: orden_trabajo orden_trabajo_id_vehiculo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orden_trabajo
    ADD CONSTRAINT orden_trabajo_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES public.vehiculo(id_vehiculo) ON DELETE CASCADE;


--
-- Name: ot_mecanico ot_mecanico_id_mecanico_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_mecanico
    ADD CONSTRAINT ot_mecanico_id_mecanico_fkey FOREIGN KEY (id_mecanico) REFERENCES public.mecanico(id_mecanico) ON DELETE CASCADE;


--
-- Name: ot_mecanico ot_mecanico_id_ot_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_mecanico
    ADD CONSTRAINT ot_mecanico_id_ot_fkey FOREIGN KEY (id_ot) REFERENCES public.orden_trabajo(id_ot) ON DELETE CASCADE;


--
-- Name: ot_repuesto ot_repuesto_id_ot_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_repuesto
    ADD CONSTRAINT ot_repuesto_id_ot_fkey FOREIGN KEY (id_ot) REFERENCES public.orden_trabajo(id_ot) ON DELETE CASCADE;


--
-- Name: ot_repuesto ot_repuesto_id_repuesto_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_repuesto
    ADD CONSTRAINT ot_repuesto_id_repuesto_fkey FOREIGN KEY (id_repuesto) REFERENCES public.repuesto(id_repuesto) ON DELETE RESTRICT;


--
-- Name: ot_servicio ot_servicio_id_ot_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.ot_servicio
    ADD CONSTRAINT ot_servicio_id_ot_fkey FOREIGN KEY (id_ot) REFERENCES public.orden_trabajo(id_ot) ON DELETE CASCADE;


--
-- Name: presupuesto presupuesto_id_ot_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.presupuesto
    ADD CONSTRAINT presupuesto_id_ot_fkey FOREIGN KEY (id_ot) REFERENCES public.orden_trabajo(id_ot) ON DELETE CASCADE;


--
-- Name: usuario usuario_id_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_id_rol_fkey FOREIGN KEY (id_rol) REFERENCES public.rol(id_rol) ON DELETE SET NULL;


--
-- Name: vehiculo vehiculo_id_cliente_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_id_cliente_fkey FOREIGN KEY (id_cliente) REFERENCES public.cliente(id_cliente) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--


