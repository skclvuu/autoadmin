
import { useEffect, useRef, useState } from 'react'
import {
  Bot, Send, X, LoaderCircle, ClipboardList,
  CarFront, ShieldCheck, AlertCircle, Trash2,
  MessageCircle, Wallet, Eye, ArrowLeft,
  ChevronRight, Wrench, FileText, UserRound,
  Package, Calculator, Boxes, ArrowDownToLine,
  ArrowUpFromLine, RefreshCw, TriangleAlert,
  BarChart3, TrendingUp, Users, CheckCircle2,
  CalendarDays, CircleDollarSign, UserCog,
  UserCheck, UserX, BriefcaseBusiness, Bell,
  BellRing, Info, MapPin
} from 'lucide-react'

// ==========================================
// CONFIGURACIÓN
// ==========================================

const API_PREGUNTAR = '/api/chatbot/preguntar'
const API_LIMPIAR = '/api/chatbot/limpiar'

const PREGUNTAS = [
  '¿Qué necesita atención en el taller?',
  '¿Qué alertas hay de inventario?',
  '¿Qué cotizaciones necesitan seguimiento?',
  '¿Cuánto suman las órdenes de este mes?',
  '¿Cuál es la marca más atendida?',
  '¿Cuál es la cotización más cara?',
  'Muéstrame todas las órdenes de trabajo',
  '¿Qué marca tiene más órdenes de reparación?',
  '¿Qué vehículo ha ingresado más veces?',
  '¿Qué repuestos tienen stock crítico?'
]

const PREGUNTAS_ADMIN = [
  '¿Cuántos trabajadores tenemos?',
  '¿Qué mecánicos están activos?'
]

const BOTON = {
  display: 'inline-flex',
  justifyContent: 'center',
  alignItems: 'center',
  gap: 7,
  padding: '9px 13px',
  border: '1px solid #bfdbfe',
  borderRadius: 9,
  background: '#eff6ff',
  color: '#1d4ed8',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer'
}

// ==========================================
// FORMATEADORES
// ==========================================

function numero(valor) {
  const n = Number(valor)
  return Number.isFinite(n) ? n : 0
}

function cantidad(valor) {
  return numero(valor).toLocaleString('es-CL')
}

function dinero(valor) {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
  }).format(numero(valor))
}

function porcentaje(valor) {
  return `${numero(valor).toLocaleString('es-CL', {
    maximumFractionDigits: 2
  })}%`
}

function fechaChile(valor) {
  if (!valor) return 'Sin fecha'

  const match = String(valor).match(
    /^(\d{4})-(\d{2})-(\d{2})/
  )

  return match
    ? `${match[3]}/${match[2]}/${match[1]}`
    : String(valor)
}

function fechaHoraChile(valor) {
  if (!valor) return 'Sin fecha'

  const fecha = new Date(valor)
  if (Number.isNaN(fecha.getTime())) {
    return String(valor)
  }

  return new Intl.DateTimeFormat('es-CL', {
    timeZone: 'America/Santiago',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(fecha)
}

function mesChile(valor) {
  const match = String(valor || '').match(
    /^(\d{4})-(\d{2})$/
  )

  if (!match) return String(valor || '')

  const fecha = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)
  )

  const nombre = new Intl.DateTimeFormat('es-CL', {
    month: 'short',
    timeZone: 'UTC'
  }).format(fecha)

  return `${nombre} ${match[1]}`
}

function coloresEstado(valor) {
  const estado = String(valor || '').toLowerCase()

  if (
    estado.includes('termin') ||
    estado.includes('aprob') ||
    estado.includes('acept') ||
    estado === 'activo' ||
    estado === 'ok'
  ) {
    return ['#dcfce7', '#166534']
  }

  if (
    estado.includes('proceso') ||
    estado.includes('emitid') ||
    estado === 'entrada'
  ) {
    return ['#dbeafe', '#1d4ed8']
  }

  if (
    estado.includes('pendiente') ||
    estado.includes('ingresad') ||
    estado.includes('crític') ||
    estado.includes('advertencia') ||
    estado === 'ajuste'
  ) {
    return ['#fef3c7', '#92400e']
  }

  if (
    estado.includes('agotad') ||
    estado.includes('rechaz') ||
    estado === 'inactivo' ||
    estado === 'salida'
  ) {
    return ['#fee2e2', '#b91c1c']
  }

  return ['#e2e8f0', '#475569']
}

function Insignia({ valor }) {
  const [fondo, color] = coloresEstado(valor)

  return (
    <span style={{
      display: 'inline-block',
      borderRadius: 999,
      padding: '5px 9px',
      background: fondo,
      color,
      fontSize: 11,
      fontWeight: 700,
      whiteSpace: 'nowrap'
    }}>
      {valor || 'Sin estado'}
    </span>
  )
}

function Dato({ titulo, valor }) {
  const vacio =
    valor === undefined ||
    valor === null ||
    valor === ''

  return (
    <div className="autoia-dato">
      <span>{titulo}</span>
      <strong>
        {vacio ? 'Sin información' : valor}
      </strong>
    </div>
  )
}

function DatosGrid({ children }) {
  return (
    <div className="autoia-datos-grid">
      {children}
    </div>
  )
}

function TituloSeccion({ icono: Icono, children }) {
  return (
    <h3 className="autoia-titulo-seccion">
      <Icono size={18} color="#2563eb" />
      {children}
    </h3>
  )
}

function TarjetaMetrica({ titulo, valor, icono: Icono }) {
  return (
    <div className="autoia-metrica">
      <div className="autoia-metrica-cabecera">
        <span>{titulo}</span>
        {Icono && <Icono size={16} color="#2563eb" />}
      </div>
      <strong>{valor}</strong>
    </div>
  )
}

function Nota({ children }) {
  return <p className="autoia-nota">{children}</p>
}

function ResumenValores({ titulo, datos, nota }) {
  return (
    <div className="autoia-panel-indicadores">
      <strong>{titulo}</strong>

      <div className="autoia-metricas-grid">
        {datos.map(([nombre, valor]) => (
          <TarjetaMetrica
            key={nombre}
            titulo={nombre}
            valor={valor}
          />
        ))}
      </div>

      {nota && <Nota>{nota}</Nota>}
    </div>
  )
}

// ==========================================
// FICHA DE ORDEN
// ==========================================

function FichaOrden({ orden }) {
  return (
    <>
      <DatosGrid>
        <Dato
          titulo="N.º de orden"
          valor={orden.numero_orden}
        />
        <Dato
          titulo="Fecha del servicio"
          valor={fechaChile(orden.fecha_servicio)}
        />
        <Dato titulo="Patente" valor={orden.patente} />
        <Dato titulo="Vehículo" valor={orden.vehiculo} />
        <Dato titulo="Cliente" valor={orden.cliente} />
        <Dato titulo="Mecánico" valor={orden.mecanico} />
        <Dato
          titulo="Estado"
          valor={<Insignia valor={orden.estado} />}
        />
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={ClipboardList}>
          Trabajo registrado
        </TituloSeccion>
        <div className="autoia-descripcion">
          {orden.trabajo || 'Sin descripción registrada'}
        </div>
      </section>

      {orden.diagnostico_tecnico && (
        <section className="autoia-seccion">
          <TituloSeccion icono={Wrench}>Diagnóstico técnico</TituloSeccion>
          <div className="autoia-descripcion">{orden.diagnostico_tecnico}</div>
        </section>
      )}

      {Array.isArray(orden.repuestos_utilizados) && orden.repuestos_utilizados.length > 0 && (
        <section className="autoia-seccion">
          <TituloSeccion icono={Package}>Repuestos utilizados</TituloSeccion>
          <div className="autoia-tabla-scroll"><table className="autoia-tabla">
            <thead><tr><th>Repuesto</th><th>Cantidad</th><th>Precio unitario</th></tr></thead>
            <tbody>{orden.repuestos_utilizados.map((r, i) => (
              <tr key={i}><td>{r.nombre}</td><td>{cantidad(r.cantidad)}</td><td>{dinero(r.precio_unitario)}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}

      <div className="autoia-total">
        <span>Monto estimado</span>
        <strong>{dinero(orden.total_estimado)}</strong>
      </div>

      <Nota>
        Es un monto estimado. No confirma
        facturación ni un pago recibido.
      </Nota>
    </>
  )
}

// ==========================================
// FICHA DE VEHÍCULO
// ==========================================

function FichaVehiculo({ vehiculo, onVerOrden }) {
  const ordenes = Array.isArray(vehiculo.historial_ordenes)
    ? vehiculo.historial_ordenes
    : []

  return (
    <>
      <DatosGrid>
        <Dato titulo="Patente" valor={vehiculo.patente} />
        <Dato titulo="Marca" valor={vehiculo.marca} />
        <Dato titulo="Modelo" valor={vehiculo.modelo} />
        <Dato titulo="Año" valor={vehiculo.anio} />
        <Dato titulo="Propietario" valor={vehiculo.cliente} />
        <Dato
          titulo="Registro"
          valor={fechaChile(vehiculo.fecha_registro)}
        />
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={Wrench}>
          Historial de órdenes
        </TituloSeccion>

        <div className="autoia-resumen-azul">
          {cantidad(vehiculo.total_ordenes)} órdenes
          registradas para este vehículo.
        </div>

        {!ordenes.length && (
          <div className="autoia-sin-datos">
            No existen órdenes vinculadas.
          </div>
        )}

        <div className="autoia-lista">
          {ordenes.map((orden) => (
            <article
              key={orden.numero_orden}
              className="autoia-registro"
            >
              <div className="autoia-registro-cabecera">
                <strong>
                  Orden N.º {orden.numero_orden}
                </strong>
                <Insignia valor={orden.estado} />
              </div>

              <p className="autoia-secundario">
                {fechaChile(orden.fecha_servicio)}
                {' · '}
                {dinero(orden.total_estimado)}
              </p>

              <p className="autoia-texto-registro">
                {orden.trabajo || 'Sin descripción'}
              </p>

              <button
                type="button"
                style={BOTON}
                onClick={() => onVerOrden(orden)}
              >
                <Eye size={15} />
                Ver orden
              </button>
            </article>
          ))}
        </div>

        {vehiculo.historial_incompleto && (
          <div className="autoia-aviso">
            Se muestran las 50 órdenes más recientes.
          </div>
        )}
      </section>
    </>
  )
}

// ==========================================
// FICHA DE CLIENTE
// ==========================================

function FichaCliente({ cliente, onVerVehiculo }) {
  const vehiculos = Array.isArray(cliente.vehiculos)
    ? cliente.vehiculos
    : []

  return (
    <>
      <DatosGrid>
        <Dato
          titulo="N.º de cliente"
          valor={cliente.id_cliente}
        />
        <Dato
          titulo="Nombre o razón social"
          valor={cliente.nombre}
        />
        <Dato
          titulo="Tipo"
          valor={cliente.tipo_cliente}
        />
        <Dato
          titulo="Registro"
          valor={fechaChile(cliente.fecha_registro)}
        />
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={CarFront}>
          Vehículos asociados ({vehiculos.length})
        </TituloSeccion>

        {!vehiculos.length && (
          <div className="autoia-sin-datos">
            No hay vehículos asociados.
          </div>
        )}

        <div className="autoia-lista">
          {vehiculos.map((vehiculo) => (
            <article
              key={vehiculo.id_vehiculo}
              className="autoia-registro"
            >
              <div className="autoia-registro-cabecera">
                <strong>
                  {vehiculo.marca} {vehiculo.modelo}
                </strong>
                <Insignia
                  valor={`${vehiculo.total_ordenes || 0} órdenes`}
                />
              </div>

              <p className="autoia-secundario">
                {vehiculo.patente} · Año{' '}
                {vehiculo.anio || 'No indicado'}
              </p>

              <button
                type="button"
                style={{ ...BOTON, width: '100%' }}
                onClick={() => onVerVehiculo(vehiculo)}
              >
                <Eye size={15} />
                Ver vehículo e historial
              </button>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

// ==========================================
// FICHA DE COTIZACIÓN
// ==========================================

function FichaCotizacion({ cotizacion }) {
  const items = Array.isArray(cotizacion.items)
    ? cotizacion.items
    : []

  return (
    <>
      <DatosGrid>
        <Dato
          titulo="N.º de cotización"
          valor={cotizacion.id_cotizacion}
        />
        <Dato
          titulo="Fecha"
          valor={fechaChile(cotizacion.fecha_cotizacion)}
        />
        <Dato
          titulo="Estado"
          valor={<Insignia valor={cotizacion.estado} />}
        />
        <Dato
          titulo="Cliente"
          valor={cotizacion.nombre_cliente}
        />
        <Dato
          titulo="Vehículo"
          valor={
            cotizacion.vehiculo ||
            cotizacion.vehiculo_temporal
          }
        />
        <Dato
          titulo="Patente"
          valor={cotizacion.patente}
        />
      </DatosGrid>

      {(cotizacion.servicio || cotizacion.detalle) && (
        <section className="autoia-seccion">
          <TituloSeccion icono={FileText}>
            Descripción
          </TituloSeccion>

          <div className="autoia-descripcion">
            {cotizacion.servicio && (
              <p>
                <strong>Servicio: </strong>
                {cotizacion.servicio}
              </p>
            )}
            {cotizacion.detalle && (
              <p>
                <strong>Detalle: </strong>
                {cotizacion.detalle}
              </p>
            )}
          </div>
        </section>
      )}

      <section className="autoia-seccion">
        <TituloSeccion icono={Package}>
          Ítems de la cotización ({items.length})
        </TituloSeccion>

        {!items.length ? (
          <div className="autoia-sin-datos">
            Sin ítems individuales registrados.
          </div>
        ) : (
          <div className="autoia-tabla-scroll">
            <table className="autoia-tabla">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Precio unitario</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={item.id_item || i}>
                    <td>{item.descripcion}</td>
                    <td>{item.tipo}</td>
                    <td>{cantidad(item.cantidad)}</td>
                    <td>{dinero(item.precio_unitario)}</td>
                    <td>{dinero(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="autoia-seccion">
        <TituloSeccion icono={Calculator}>
          Resumen económico
        </TituloSeccion>

        <DatosGrid>
          <Dato
            titulo="Mano de obra"
            valor={dinero(cotizacion.mano_obra)}
          />
          <Dato
            titulo="Repuestos"
            valor={dinero(cotizacion.repuestos)}
          />
          <Dato
            titulo="Otros"
            valor={dinero(cotizacion.otros)}
          />
        </DatosGrid>
      </section>

      <div className="autoia-total">
        <span>Total cotizado</span>
        <strong>{dinero(cotizacion.total)}</strong>
      </div>

      {cotizacion.nota_adicional && (
        <section className="autoia-seccion">
          <TituloSeccion icono={FileText}>
            Observaciones
          </TituloSeccion>
          <div className="autoia-descripcion">
            {cotizacion.nota_adicional}
          </div>
        </section>
      )}

      <Nota>
        El total cotizado no equivale a un ingreso cobrado.
      </Nota>
    </>
  )
}

// ==========================================
// FICHA DE REPUESTO
// ==========================================

function FichaRepuesto({ repuesto }) {
  const stock = numero(repuesto.stock_actual)
  const minimo = numero(repuesto.stock_minimo)

  return (
    <>
      <DatosGrid>
        <Dato titulo="ID" valor={repuesto.id_repuesto} />
        <Dato titulo="Código" valor={repuesto.codigo} />
        <Dato titulo="Nombre" valor={repuesto.nombre} />
        <Dato
          titulo="Stock actual"
          valor={`${cantidad(stock)} unidades`}
        />
        <Dato
          titulo="Stock mínimo"
          valor={`${cantidad(minimo)} unidades`}
        />
        <Dato
          titulo="Ubicación"
          valor={repuesto.ubicacion}
        />
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={Boxes}>
          Estado de inventario
        </TituloSeccion>

        <div className="autoia-flex-resumen">
          <TarjetaMetrica
            titulo="Unidades disponibles"
            valor={cantidad(stock)}
            icono={Package}
          />
          <Insignia
            valor={
              stock === 0
                ? 'AGOTADO'
                : repuesto.critico
                  ? 'CRÍTICO'
                  : 'OK'
            }
          />
        </div>

        {repuesto.critico && (
          <div className="autoia-aviso">
            <TriangleAlert size={15} />
            {' '}Para superar el stock mínimo
            se necesitan{' '}
            <strong>
              {cantidad(
                repuesto.unidades_para_superar_minimo
              )}
            </strong>{' '}
            unidades adicionales.
          </div>
        )}
      </section>

      <Nota>
        Consulta informativa. No modifica existencias.
      </Nota>
    </>
  )
}

// ==========================================
// FICHA DE MOVIMIENTO
// ==========================================

function FichaMovimiento({ movimiento }) {
  return (
    <>
      <DatosGrid>
        <Dato
          titulo="N.º de movimiento"
          valor={movimiento.id_movimiento}
        />
        <Dato
          titulo="Tipo"
          valor={
            <Insignia valor={movimiento.tipo_movimiento} />
          }
        />
        <Dato
          titulo="Fecha"
          valor={fechaHoraChile(
            movimiento.fecha_movimiento
          )}
        />
        <Dato
          titulo="Repuesto"
          valor={movimiento.nombre_repuesto}
        />
        <Dato
          titulo="Código"
          valor={movimiento.codigo_repuesto}
        />
        <Dato
          titulo="Cantidad"
          valor={`${cantidad(movimiento.cantidad)} unidades`}
        />
        <Dato
          titulo="Stock anterior"
          valor={cantidad(movimiento.stock_anterior)}
        />
        <Dato
          titulo="Stock resultante"
          valor={cantidad(movimiento.stock_nuevo)}
        />
        <Dato
          titulo="Responsable"
          valor={movimiento.usuario_email}
        />
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={RefreshCw}>
          Cambio de existencias
        </TituloSeccion>
        <div className="autoia-flex-resumen">
          <TarjetaMetrica
            titulo="Antes"
            valor={cantidad(movimiento.stock_anterior)}
          />
          <ChevronRight size={20} />
          <TarjetaMetrica
            titulo="Después"
            valor={cantidad(movimiento.stock_nuevo)}
          />
        </div>
      </section>

      {movimiento.motivo && (
        <section className="autoia-seccion">
          <TituloSeccion icono={ClipboardList}>
            Motivo
          </TituloSeccion>
          <div className="autoia-descripcion">
            {movimiento.motivo}
          </div>
        </section>
      )}
    </>
  )
}

// ==========================================
// FICHA DE PERSONAL
// ==========================================

function FichaPersonal({
  trabajador,
  onVerOrden,
  onConsultarDetalle
}) {
  const ordenes = Array.isArray(trabajador.ordenes)
    ? trabajador.ordenes
    : null

  return (
    <>
      <DatosGrid>
        <Dato
          titulo="N.º de trabajador"
          valor={trabajador.id_personal}
        />
        <Dato
          titulo="Nombre"
          valor={trabajador.nombre_completo}
        />
        <Dato
          titulo="Cargo"
          valor={trabajador.cargo}
        />
        <Dato
          titulo="Situación"
          valor={
            <Insignia
              valor={
                trabajador.activo ? 'Activo' : 'Inactivo'
              }
            />
          }
        />
        <Dato
          titulo="Fecha de ingreso"
          valor={fechaChile(trabajador.fecha_ingreso)}
        />
        <Dato
          titulo="ID de mecánico"
          valor={trabajador.id_mecanico}
        />
      </DatosGrid>

      {trabajador.id_mecanico && (
        <section className="autoia-seccion">
          <TituloSeccion icono={Wrench}>
            Órdenes asignadas
          </TituloSeccion>

          <div className="autoia-metricas-grid">
            <TarjetaMetrica
              titulo="Total asignadas"
              valor={cantidad(trabajador.total_ordenes)}
            />
            {trabajador.ordenes_terminadas !== undefined && (
              <TarjetaMetrica
                titulo="Terminadas"
                valor={cantidad(
                  trabajador.ordenes_terminadas
                )}
              />
            )}
            {trabajador.ordenes_pendientes !== undefined && (
              <TarjetaMetrica
                titulo="Pendientes"
                valor={cantidad(
                  trabajador.ordenes_pendientes
                )}
              />
            )}
            {trabajador.ordenes_en_proceso !== undefined && (
              <TarjetaMetrica
                titulo="En proceso"
                valor={cantidad(
                  trabajador.ordenes_en_proceso
                )}
              />
            )}
          </div>

          {trabajador.monto_estimado_ordenes !== undefined && (
            <div className="autoia-resumen-azul">
              Monto estimado de órdenes asignadas:{' '}
              <strong>
                {dinero(
                  trabajador.monto_estimado_ordenes
                )}
              </strong>
            </div>
          )}

          {ordenes === null && (
            <button
              type="button"
              style={{ ...BOTON, marginTop: 13 }}
              onClick={() =>
                onConsultarDetalle(trabajador.id_personal)
              }
            >
              <Eye size={15} />
              Consultar historial
            </button>
          )}

          {ordenes && (
            <div className="autoia-lista">
              {!ordenes.length && (
                <div className="autoia-sin-datos">
                  No hay órdenes asignadas.
                </div>
              )}

              {ordenes.map((orden) => (
                <article
                  key={orden.numero_orden}
                  className="autoia-registro"
                >
                  <div className="autoia-registro-cabecera">
                    <strong>
                      Orden N.º {orden.numero_orden}
                    </strong>
                    <Insignia valor={orden.estado} />
                  </div>

                  <p className="autoia-secundario">
                    {orden.vehiculo}
                    {' · '}
                    {orden.patente}
                    {' · '}
                    {fechaChile(orden.fecha_servicio)}
                  </p>

                  <p className="autoia-texto-registro">
                    {orden.trabajo}
                  </p>

                  <p className="autoia-registro-monto">
                    {dinero(orden.total_estimado)}
                  </p>

                  <button
                    type="button"
                    style={BOTON}
                    onClick={() => onVerOrden(orden)}
                  >
                    <Eye size={15} />
                    Ver orden
                  </button>
                </article>
              ))}
            </div>
          )}

          {trabajador.historial_incompleto && (
            <div className="autoia-aviso">
              Se muestran hasta 50 órdenes asignadas.
            </div>
          )}
        </section>
      )}

      <Nota>
        Una orden asignada no demuestra necesariamente
        que el trabajador ejecutó personalmente cada tarea.
      </Nota>
    </>
  )
}

// ==========================================
// ALERTAS — NUEVO
// ==========================================

const NOMBRES_CATEGORIA = {
  ordenes: 'Órdenes de trabajo',
  cotizaciones: 'Cotizaciones',
  inventario: 'Inventario'
}

function iconoAlerta(categoria) {
  if (categoria === 'ordenes') return ClipboardList
  if (categoria === 'cotizaciones') return FileText
  return Package
}

function ResumenAlertas({ resumen, nota }) {
  if (!resumen) return null

  return (
    <div className="autoia-panel-indicadores">
      <div className="autoia-panel-titulo">
        <BellRing size={19} color="#2563eb" />
        <strong>Resumen de seguimiento administrativo</strong>
      </div>

      <div className="autoia-metricas-grid">
        <TarjetaMetrica
          titulo="Registros para revisar"
          valor={cantidad(resumen.total_alertas)}
          icono={Bell}
        />
        <TarjetaMetrica
          titulo="Órdenes por revisar"
          valor={cantidad(resumen.ordenes_por_revisar)}
          icono={ClipboardList}
        />
        <TarjetaMetrica
          titulo="Cotizaciones por revisar"
          valor={cantidad(
            resumen.cotizaciones_por_revisar
          )}
          icono={FileText}
        />
        <TarjetaMetrica
          titulo="Repuestos críticos"
          valor={cantidad(resumen.repuestos_criticos)}
          icono={Package}
        />
        <TarjetaMetrica
          titulo="Repuestos agotados"
          valor={cantidad(resumen.repuestos_agotados)}
          icono={TriangleAlert}
        />
      </div>

      <Nota>
        {nota ||
          'Estas alertas se basan en estados y mínimos de stock; no indican necesariamente vencimientos.'}
      </Nota>
    </div>
  )
}

function FichaAlerta({ alerta }) {
  const esOrden = alerta.categoria === 'ordenes'
  const esCotizacion = alerta.categoria === 'cotizaciones'
  const esInventario = alerta.categoria === 'inventario'

  const Icono = iconoAlerta(alerta.categoria)

  return (
    <>
      <div className="autoia-resumen-azul">
        <Icono size={17} style={{ verticalAlign: 'middle' }} />
        {' '}
        <strong>
          {NOMBRES_CATEGORIA[alerta.categoria] ||
            'Seguimiento administrativo'}
        </strong>
      </div>

      <DatosGrid>
        <Dato
          titulo="Registro"
          valor={alerta.titulo}
        />
        <Dato
          titulo="Estado"
          valor={<Insignia valor={alerta.estado} />}
        />
        <Dato
          titulo="Nivel"
          valor={<Insignia valor={alerta.nivel} />}
        />
        {(esOrden || esCotizacion) && (
          <>
            <Dato
              titulo="Fecha de referencia"
              valor={fechaChile(alerta.fecha_referencia)}
            />
            <Dato
              titulo="Cliente"
              valor={alerta.cliente}
            />
            <Dato
              titulo="Patente"
              valor={alerta.patente}
            />
          </>
        )}
        {esOrden && (
          <Dato
            titulo="Vehículo"
            valor={alerta.vehiculo}
          />
        )}
        {esInventario && (
          <>
            <Dato
              titulo="Código"
              valor={alerta.codigo}
            />
            <Dato
              titulo="Ubicación"
              valor={alerta.ubicacion}
            />
            <Dato
              titulo="Stock actual"
              valor={`${cantidad(alerta.stock_actual)} unidades`}
            />
            <Dato
              titulo="Stock mínimo"
              valor={`${cantidad(alerta.stock_minimo)} unidades`}
            />
            <Dato
              titulo="Unidades para superar mínimo"
              valor={cantidad(
                alerta.unidades_para_superar_minimo
              )}
            />
          </>
        )}
      </DatosGrid>

      <section className="autoia-seccion">
        <TituloSeccion icono={Info}>
          Descripción del registro
        </TituloSeccion>
        <div className="autoia-descripcion">
          {alerta.descripcion || 'Sin descripción'}
        </div>
      </section>

      <section className="autoia-seccion">
        <TituloSeccion icono={BellRing}>
          Motivo del seguimiento
        </TituloSeccion>
        <div className="autoia-descripcion">
          {alerta.motivo ||
            'El registro cumple un criterio de seguimiento.'}
        </div>
      </section>

      {(esOrden || esCotizacion) && (
        <div className="autoia-total">
          <span>
            {esOrden
              ? 'Monto estimado'
              : 'Monto cotizado'}
          </span>
          <strong>
            {dinero(
              esOrden
                ? alerta.monto_estimado
                : alerta.monto_cotizado
            )}
          </strong>
        </div>
      )}

      <Nota>
        Esta alerta no demuestra por sí sola
        que el registro esté vencido o atrasado.
        El chatbot no modifica el registro.
      </Nota>
    </>
  )
}

// ==========================================
// FINANZAS Y ESTADÍSTICAS
// ==========================================

function ResumenFinanciero({ resumen }) {
  if (!resumen) return null

  return (
    <ResumenValores
      titulo="Montos estimados de órdenes"
      datos={[
        ['Órdenes consideradas', cantidad(resumen.cantidad_ordenes)],
        ['Suma estimada', dinero(resumen.total_estimado)],
        ['Promedio por orden', dinero(resumen.promedio_estimado)],
        ['Mayor monto', dinero(resumen.mayor_estimado)],
        ['Menor monto', dinero(resumen.menor_estimado)],
        ['Órdenes sin monto', cantidad(resumen.ordenes_sin_monto)]
      ]}
      nota="Los montos estimados no son ingresos cobrados ni utilidades."
    />
  )
}

function ResumenActividad({ resumen }) {
  if (!resumen) return null

  const avance = Math.max(
    0,
    Math.min(100, numero(resumen.porcentaje_terminadas))
  )

  return (
    <div className="autoia-panel-indicadores">
      <div className="autoia-panel-titulo">
        <BarChart3 size={19} color="#2563eb" />
        <strong>Actividad del taller</strong>
      </div>

      <div className="autoia-metricas-grid">
        {[
          ['Órdenes', resumen.total_ordenes],
          ['Vehículos atendidos', resumen.vehiculos_atendidos],
          ['Clientes atendidos', resumen.clientes_atendidos],
          ['Terminadas', resumen.terminadas],
          ['Pendientes', resumen.pendientes],
          ['En proceso', resumen.en_proceso],
          ['Ingresadas', resumen.ingresadas],
          ['Otros estados', resumen.otros_estados]
        ].map(([nombre, valor]) => (
          <TarjetaMetrica
            key={nombre}
            titulo={nombre}
            valor={cantidad(valor)}
          />
        ))}
      </div>

      <section className="autoia-seccion">
        <div className="autoia-grafico-encabezado">
          <strong>Órdenes terminadas</strong>
          <strong>{porcentaje(avance)}</strong>
        </div>
        <div className="autoia-barra-fondo">
          <div
            className="autoia-barra-progreso"
            style={{ width: `${avance}%` }}
          />
        </div>
      </section>

      <div className="autoia-resumen-azul">
        Suma estimada de las órdenes:{' '}
        <strong>{dinero(resumen.suma_estimada)}</strong>
      </div>

      <Nota>
        Los estados reflejan el valor actual
        registrado para cada orden.
      </Nota>
    </div>
  )
}

function GraficoDistribucion({ agrupaciones, agrupacion }) {
  const filas = Array.isArray(agrupaciones)
    ? agrupaciones
    : []

  const mayor = Math.max(
    1,
    ...filas.map((fila) => numero(fila.cantidad))
  )

  return (
    <div className="autoia-panel-indicadores">
      <div className="autoia-panel-titulo">
        <BarChart3 size={19} color="#2563eb" />
        <strong>Distribución por {agrupacion}</strong>
      </div>

      {!filas.length && (
        <div className="autoia-sin-datos">
          Sin resultados para la distribución.
        </div>
      )}

      <div className="autoia-grafico-lista">
        {filas.map((fila, i) => (
          <div
            key={`${fila.categoria}-${i}`}
            className="autoia-grafico-fila"
          >
            <div className="autoia-grafico-encabezado">
              <strong>
                {agrupacion === 'mes'
                  ? mesChile(fila.categoria)
                  : fila.categoria}
              </strong>
              <span>{cantidad(fila.cantidad)} órdenes</span>
            </div>

            <div className="autoia-barra-fondo">
              <div
                className="autoia-barra-progreso"
                style={{
                  width: `${
                    (numero(fila.cantidad) / mayor) * 100
                  }%`
                }}
              />
            </div>

            <p className="autoia-secundario">
              Vehículos distintos:{' '}
              {cantidad(fila.vehiculos_distintos)}
              {' · '}
              Estimado: {dinero(fila.monto_estimado)}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function GraficoMensual({ meses, nota }) {
  const filas = Array.isArray(meses) ? meses : []

  const mayor = Math.max(
    1,
    ...filas.map((mes) => numero(mes.cantidad_ordenes))
  )

  const totalOrdenes = filas.reduce(
    (suma, mes) => suma + numero(mes.cantidad_ordenes),
    0
  )

  const totalEstimado = filas.reduce(
    (suma, mes) => suma + numero(mes.monto_estimado),
    0
  )

  return (
    <div className="autoia-panel-indicadores">
      <div className="autoia-panel-titulo">
        <TrendingUp size={19} color="#2563eb" />
        <strong>Evolución mensual</strong>
      </div>

      <div className="autoia-metricas-grid">
        <TarjetaMetrica
          titulo="Meses mostrados"
          valor={cantidad(filas.length)}
          icono={CalendarDays}
        />
        <TarjetaMetrica
          titulo="Órdenes mostradas"
          valor={cantidad(totalOrdenes)}
          icono={ClipboardList}
        />
        <TarjetaMetrica
          titulo="Suma estimada mostrada"
          valor={dinero(totalEstimado)}
          icono={Wallet}
        />
      </div>

      <section className="autoia-seccion">
        <TituloSeccion icono={BarChart3}>
          Órdenes por mes
        </TituloSeccion>

        {!filas.length && (
          <div className="autoia-sin-datos">
            No hay actividad mensual registrada.
          </div>
        )}

        <div className="autoia-grafico-lista">
          {filas.map((mes) => (
            <div
              key={mes.mes}
              className="autoia-grafico-fila"
            >
              <div className="autoia-grafico-encabezado">
                <strong>{mesChile(mes.mes)}</strong>
                <span>
                  {cantidad(mes.cantidad_ordenes)} órdenes
                </span>
              </div>

              <div className="autoia-barra-fondo">
                <div
                  className="autoia-barra-progreso"
                  style={{
                    width: `${
                      (numero(mes.cantidad_ordenes) / mayor) *
                      100
                    }%`
                  }}
                />
              </div>

              <p className="autoia-secundario">
                Vehículos:{' '}
                {cantidad(mes.vehiculos_distintos)}
                {' · '}
                Estimado: {dinero(mes.monto_estimado)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <Nota>
        {nota || 'Montos estimados, no ingresos cobrados.'}
        {' '}Se muestran hasta doce meses con actividad.
      </Nota>
    </div>
  )
}

// ==========================================
// RESÚMENES DE MÓDULOS
// ==========================================

function ResumenCotizaciones({ resumen }) {
  if (!resumen) return null

  return (
    <ResumenValores
      titulo="Resumen de cotizaciones"
      datos={[
        ['Suma', dinero(resumen.suma_total)],
        ['Promedio', dinero(resumen.promedio_total)],
        ['Mayor valor', dinero(resumen.mayor_total)],
        ['Menor valor', dinero(resumen.menor_total)]
      ]}
      nota="Los montos cotizados no son pagos recibidos."
    />
  )
}

function ResumenInventario({ resumen }) {
  if (!resumen) return null

  return (
    <ResumenValores
      titulo="Resumen de inventario"
      datos={[
        ['Repuestos', cantidad(resumen.total_repuestos)],
        ['Críticos', cantidad(resumen.repuestos_criticos)],
        ['Agotados', cantidad(resumen.repuestos_agotados)],
        ['Unidades totales', cantidad(resumen.unidades_totales)]
      ]}
    />
  )
}

function ResumenMovimientos({ resumen }) {
  if (!resumen) return null

  return (
    <ResumenValores
      titulo="Resumen de movimientos"
      datos={[
        ['Movimientos', cantidad(resumen.total_movimientos)],
        ['Unidades de entrada', cantidad(resumen.unidades_entrada)],
        ['Unidades de salida', cantidad(resumen.unidades_salida)],
        ['Ajustes', cantidad(resumen.cantidad_ajustes)]
      ]}
    />
  )
}

function ResumenPersonal({ resumen }) {
  if (!resumen) return null

  return (
    <ResumenValores
      titulo="Resumen de personal"
      datos={[
        ['Trabajadores', cantidad(resumen.total)],
        ['Activos', cantidad(resumen.activos)],
        ['Inactivos', cantidad(resumen.inactivos)],
        ['Mecánicos', cantidad(resumen.mecanicos)],
        ['Administradores', cantidad(resumen.administradores)],
        ['Secretarias', cantidad(resumen.secretarias)]
      ]}
    />
  )
}

// ==========================================
// TARJETAS DE RESULTADOS
// ==========================================

function Resultados({ mensaje, onAbrir }) {
  const tipo = mensaje.tipoResultado

  if (tipo === 'ranking') {
    return (
      <div className="autoia-panel-indicadores" style={{ marginTop: 10 }}>
        <strong>Ranking de registros</strong>
        <div className="autoia-tabla-scroll" style={{ marginTop: 10 }}>
          <table className="autoia-tabla">
            <thead><tr><th>Posición</th><th>Registro</th><th>Cantidad</th></tr></thead>
            <tbody>{(mensaje.ranking || []).map((fila, i) => (
              <tr key={`${fila.nombre}-${i}`}>
                <td>{i + 1}</td>
                <td>{fila.nombre}</td>
                <td>{cantidad(fila.cantidad)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {mensaje.nota && <Nota>{mensaje.nota}</Nota>}
      </div>
    )
  }

  if (tipo === 'finanzas') {
    return (
      <ResumenFinanciero
        resumen={mensaje.resumenFinanciero}
      />
    )
  }

  if (tipo === 'estadisticas') {
    if (mensaje.subtipo === 'distribucion') {
      return (
        <GraficoDistribucion
          agrupaciones={mensaje.agrupaciones}
          agrupacion={mensaje.agrupacion}
        />
      )
    }

    if (mensaje.subtipo === 'evolucion_mensual') {
      return (
        <GraficoMensual
          meses={mensaje.meses}
          nota={mensaje.nota}
        />
      )
    }

    return (
      <ResumenActividad
        resumen={mensaje.resumenEstadistico}
      />
    )
  }

  const colecciones = {
    ordenes: mensaje.ordenes,
    clientes: mensaje.clientes,
    vehiculos: mensaje.vehiculos,
    cotizaciones: mensaje.cotizaciones,
    repuestos: mensaje.repuestos,
    movimientos: mensaje.movimientos,
    personal: mensaje.trabajadores,
    alertas: mensaje.alertas
  }

  const registros = Array.isArray(colecciones[tipo])
    ? colecciones[tipo]
    : []

  const resumenes = {
    cotizaciones: (
      <ResumenCotizaciones
        resumen={mensaje.resumenEconomico}
      />
    ),
    repuestos: (
      <ResumenInventario
        resumen={mensaje.resumenInventario}
      />
    ),
    movimientos: (
      <ResumenMovimientos
        resumen={mensaje.resumenMovimientos}
      />
    ),
    personal: (
      <ResumenPersonal
        resumen={mensaje.resumenPersonal}
      />
    ),
    alertas: (
      <ResumenAlertas
        resumen={mensaje.resumenAlertas}
        nota={mensaje.nota}
      />
    )
  }

  if (
    !registros.length &&
    ![
      mensaje.resumenEconomico,
      mensaje.resumenInventario,
      mensaje.resumenMovimientos,
      mensaje.resumenPersonal,
      mensaje.resumenAlertas
    ].some(Boolean)
  ) {
    return null
  }

  return (
    <div style={{ marginTop: 10 }}>
      {resumenes[tipo] || null}

      {registros.length > 0 && (
        <strong className="autoia-resultados-titulo">
          {cantidad(mensaje.total)} registros encontrados
        </strong>
      )}

      {registros.map((registro, indice) => {
        let titulo = ''
        let subtitulo = ''
        let adicional = null
        let monto = null
        let Icono = ClipboardList

        if (tipo === 'ordenes') {
          titulo = `Orden N.º ${registro.numero_orden}`
          subtitulo =
            `${registro.vehiculo} · ${registro.patente}` +
            ` · ${fechaChile(registro.fecha_servicio)}`
          adicional = <Insignia valor={registro.estado} />
          monto = dinero(registro.total_estimado)
        }

        if (tipo === 'clientes') {
          titulo = registro.nombre
          subtitulo = fechaChile(registro.fecha_registro)
          adicional =
            `${registro.total_vehiculos || 0} vehículos`
          Icono = UserRound
        }

        if (tipo === 'vehiculos') {
          titulo = [registro.marca, registro.modelo]
            .filter(Boolean).join(' ')
          subtitulo = registro.patente
          adicional =
            `${registro.total_ordenes || 0} órdenes`
          Icono = CarFront
        }

        if (tipo === 'cotizaciones') {
          titulo = `Cotización N.º ${registro.id_cotizacion}`
          subtitulo =
            `${registro.nombre_cliente || 'Cliente de paso'}` +
            ` · ${fechaChile(registro.fecha_cotizacion)}`
          adicional = <Insignia valor={registro.estado} />
          monto = dinero(registro.total)
          Icono = FileText
        }

        if (tipo === 'repuestos') {
          titulo = registro.nombre
          subtitulo =
            `Código: ${registro.codigo}` +
            ` · ${registro.ubicacion}`
          monto =
            `Stock: ${cantidad(registro.stock_actual)}` +
            ` · Mínimo: ${cantidad(registro.stock_minimo)}`
          adicional = (
            <Insignia
              valor={
                numero(registro.stock_actual) === 0
                  ? 'AGOTADO'
                  : registro.critico
                    ? 'CRÍTICO'
                    : 'OK'
              }
            />
          )
          Icono = Package
        }

        if (tipo === 'movimientos') {
          titulo =
            `Movimiento N.º ${registro.id_movimiento}`
          subtitulo =
            `${registro.nombre_repuesto}` +
            ` · ${registro.codigo_repuesto}`
          monto =
            `${cantidad(registro.cantidad)} unidades` +
            ` · ${fechaHoraChile(
              registro.fecha_movimiento
            )}`
          adicional = (
            <Insignia valor={registro.tipo_movimiento} />
          )
          Icono =
            registro.tipo_movimiento === 'ENTRADA'
              ? ArrowDownToLine
              : registro.tipo_movimiento === 'SALIDA'
                ? ArrowUpFromLine
                : RefreshCw
        }

        if (tipo === 'personal') {
          titulo = registro.nombre_completo
          subtitulo =
            `${registro.cargo} · ` +
            `${cantidad(registro.total_ordenes)} órdenes asignadas`
          adicional = (
            <Insignia
              valor={registro.activo ? 'Activo' : 'Inactivo'}
            />
          )
          Icono = UserCog
        }

        if (tipo === 'alertas') {
          titulo = registro.titulo
          subtitulo =
            `${NOMBRES_CATEGORIA[registro.categoria] || 'Alerta'}` +
            ` · ${registro.descripcion || ''}`
          adicional = <Insignia valor={registro.estado} />
          monto =
            registro.categoria === 'ordenes'
              ? `Estimado: ${dinero(registro.monto_estimado)}`
              : registro.categoria === 'cotizaciones'
                ? `Cotizado: ${dinero(registro.monto_cotizado)}`
                : null
          Icono = iconoAlerta(registro.categoria)
        }

        return (
          <article
            key={`${tipo}-${registro.id || indice}`}
            className="autoia-registro"
            style={{ marginTop: 9 }}
          >
            <div className="autoia-registro-cabecera">
              <div className="autoia-registro-nombre">
                <Icono size={17} color="#2563eb" />
                <strong>{titulo}</strong>
              </div>
              {adicional}
            </div>

            <p className="autoia-secundario">
              {subtitulo}
            </p>

            {monto && (
              <p className="autoia-registro-monto">
                {monto}
              </p>
            )}

            {tipo === 'alertas' && (
              <p className="autoia-texto-registro">
                {registro.motivo}
              </p>
            )}

            <button
              type="button"
              style={{ ...BOTON, width: '100%' }}
              onClick={() => onAbrir({
                tipo,
                registro
              })}
            >
              <Eye size={15} />
              Ver detalle completo
            </button>
          </article>
        )
      })}

      {mensaje.truncado && (
        <div className="autoia-aviso">
          Hay más registros que los mostrados.
          Puedes realizar una consulta más específica.
        </div>
      )}
    </div>
  )
}

// ==========================================
// MODAL DE DETALLE
// ==========================================

function ModalDetalle({
  detalle,
  onCerrar,
  onConsultarPersonal
}) {
  const [pila, setPila] = useState([detalle])
  const actual = pila[pila.length - 1]

  function navegar(tipo, registro) {
    setPila((anterior) => [
      ...anterior,
      { tipo, registro }
    ])
  }

  function volver() {
    setPila((anterior) =>
      anterior.length > 1
        ? anterior.slice(0, -1)
        : anterior
    )
  }

  useEffect(() => {
    function tecla(evento) {
      if (evento.key === 'Escape') onCerrar()
    }

    window.addEventListener('keydown', tecla)

    return () => {
      window.removeEventListener('keydown', tecla)
    }
  }, [onCerrar])

  const r = actual.registro
  let titulo = 'Detalle administrativo'
  let subtitulo = 'Información de AutoAdmin'

  if (actual.tipo === 'ordenes') {
    titulo = `Orden #${r.numero_orden}`
    subtitulo = 'Orden de trabajo'
  } else if (actual.tipo === 'clientes') {
    titulo = r.nombre
    subtitulo = `Cliente N.º ${r.id_cliente}`
  } else if (actual.tipo === 'vehiculos') {
    titulo = `${r.marca || ''} ${r.modelo || ''}`.trim()
    subtitulo = `Vehículo · ${r.patente}`
  } else if (actual.tipo === 'cotizaciones') {
    titulo = `Cotización #${r.id_cotizacion}`
    subtitulo = 'Propuesta económica'
  } else if (actual.tipo === 'repuestos') {
    titulo = r.nombre
    subtitulo = `Repuesto · ${r.codigo}`
  } else if (actual.tipo === 'movimientos') {
    titulo = `Movimiento #${r.id_movimiento}`
    subtitulo = 'Historial de inventario'
  } else if (actual.tipo === 'personal') {
    titulo = r.nombre_completo
    subtitulo = `Trabajador N.º ${r.id_personal}`
  } else if (actual.tipo === 'alertas') {
    titulo = r.titulo
    subtitulo =
      `Seguimiento · ${
        NOMBRES_CATEGORIA[r.categoria] || 'Administrativo'
      }`
  }

  return (
    <div
      className="autoia-modal-fondo"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) {
          onCerrar()
        }
      }}
    >
      <section
        className="autoia-modal"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
      >
        <header className="autoia-modal-header">
          <div style={{ flex: 1, minWidth: 0 }}>
            {pila.length > 1 && (
              <button
                type="button"
                style={{ ...BOTON, marginBottom: 12 }}
                onClick={volver}
              >
                <ArrowLeft size={15} />
                Volver
              </button>
            )}

            <h2>{titulo}</h2>
            <p>{subtitulo}</p>
          </div>

          <button
            type="button"
            className="autoia-cerrar"
            aria-label="Cerrar"
            onClick={onCerrar}
          >
            <X size={22} />
          </button>
        </header>

        <div className="autoia-modal-contenido">
          {actual.tipo === 'ordenes' && (
            <FichaOrden orden={r} />
          )}

          {actual.tipo === 'clientes' && (
            <FichaCliente
              cliente={r}
              onVerVehiculo={(vehiculo) =>
                navegar('vehiculos', vehiculo)
              }
            />
          )}

          {actual.tipo === 'vehiculos' && (
            <FichaVehiculo
              vehiculo={r}
              onVerOrden={(orden) =>
                navegar('ordenes', orden)
              }
            />
          )}

          {actual.tipo === 'cotizaciones' && (
            <FichaCotizacion cotizacion={r} />
          )}

          {actual.tipo === 'repuestos' && (
            <FichaRepuesto repuesto={r} />
          )}

          {actual.tipo === 'movimientos' && (
            <FichaMovimiento movimiento={r} />
          )}

          {actual.tipo === 'personal' && (
            <FichaPersonal
              trabajador={r}
              onVerOrden={(orden) =>
                navegar('ordenes', orden)
              }
              onConsultarDetalle={onConsultarPersonal}
            />
          )}

          {actual.tipo === 'alertas' && (
            <FichaAlerta alerta={r} />
          )}
        </div>

        <footer className="autoia-modal-footer">
          <button
            type="button"
            className="autoia-boton-cerrar"
            onClick={onCerrar}
          >
            Cerrar
          </button>
        </footer>
      </section>
    </div>
  )
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function ChatbotAdministrativo({ user, ocultarBoton = false }) {
  const [abierto, setAbierto] = useState(false)
  const [pregunta, setPregunta] = useState('')
  const [cargando, setCargando] = useState(false)
  const [limpiando, setLimpiando] = useState(false)
  const [mensajes, setMensajes] = useState([])
  const [detalleActivo, setDetalleActivo] = useState(null)

  const contenedorRef = useRef(null)
  const ultimoRef = useRef(null)
  const controladorRef = useRef(null)
  const ocupadoRef = useRef(false)
  const limpiandoRef = useRef(false)
  const generacionRef = useRef(0)
  const contadorRef = useRef(0)

  // Sin tildes: "Recepción" y "recepcion" cuentan igual
  const rol = String(user?.rol || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

  const autorizado =
    rol === 'administrador' ||
    rol === 'secretaria' ||
    rol === 'recepcion'

  const esAdministrador = rol === 'administrador'

  const preguntas = esAdministrador
    ? [...PREGUNTAS, ...PREGUNTAS_ADMIN]
    : PREGUNTAS

  function nuevoId() {
    contadorRef.current += 1
    return `mensaje-${contadorRef.current}`
  }

  // ========================================
  // DESPLAZAMIENTO DEL CHAT
  // ========================================

  useEffect(() => {
    if (!abierto) return

    const contenedor = contenedorRef.current
    const ultimo = ultimoRef.current

    if (!contenedor || !ultimo) return

    const mensaje = mensajes[mensajes.length - 1]

    if (mensaje?.tipo === 'asistente') {
      const posicion =
        ultimo.getBoundingClientRect().top -
        contenedor.getBoundingClientRect().top +
        contenedor.scrollTop

      contenedor.scrollTo({
        top: Math.max(0, posicion - 10),
        behavior: 'smooth'
      })
    } else {
      contenedor.scrollTo({
        top: contenedor.scrollHeight,
        behavior: 'smooth'
      })
    }
  }, [mensajes, abierto])

  useEffect(() => {
    return () => controladorRef.current?.abort()
  }, [])

  // ========================================
  // CONSULTAR GEMINI Y POSTGRESQL
  // ========================================

  async function enviarPregunta(valor) {
    const consulta = String(valor || '').trim()

    if (
      consulta.length < 4 ||
      consulta.length > 350 ||
      ocupadoRef.current ||
      limpiandoRef.current
    ) {
      return
    }

    const token = localStorage.getItem('token')

    if (!token) {
      setMensajes((actuales) => [
        ...actuales,
        {
          id: nuevoId(),
          tipo: 'error',
          texto:
            'La sesión ha expirado. Inicia sesión nuevamente.'
        }
      ])
      return
    }

    ocupadoRef.current = true
    setCargando(true)

    const generacion = generacionRef.current
    const controlador = new AbortController()
    controladorRef.current = controlador

    setMensajes((actuales) => [
      ...actuales,
      {
        id: nuevoId(),
        tipo: 'usuario',
        texto: consulta
      }
    ])

    setPregunta('')

    try {
      const respuesta = await fetch(API_PREGUNTAR, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ pregunta: consulta }),
        signal: controlador.signal
      })

      const datos = await respuesta.json()

      if (
        controlador.signal.aborted ||
        generacion !== generacionRef.current
      ) {
        return
      }

      if (!respuesta.ok) {
        throw new Error(
          datos.error || `Error HTTP ${respuesta.status}`
        )
      }

      setMensajes((actuales) => [
        ...actuales,
        {
          id: nuevoId(),
          tipo: 'asistente',
          texto: datos.respuesta || 'Consulta realizada.',
          tipoResultado: datos.tipo || 'aclarar',
          subtipo: datos.subtipo || '',
          agrupacion: datos.agrupacion || '',
          nota: datos.nota || '',
          total: numero(datos.total),
          truncado: Boolean(datos.truncado),

          ordenes: Array.isArray(datos.ordenes)
            ? datos.ordenes : [],
          clientes: Array.isArray(datos.clientes)
            ? datos.clientes : [],
          vehiculos: Array.isArray(datos.vehiculos)
            ? datos.vehiculos : [],
          cotizaciones: Array.isArray(datos.cotizaciones)
            ? datos.cotizaciones : [],
          repuestos: Array.isArray(datos.repuestos)
            ? datos.repuestos : [],
          movimientos: Array.isArray(datos.movimientos)
            ? datos.movimientos : [],
          trabajadores: Array.isArray(datos.trabajadores)
            ? datos.trabajadores : [],
          alertas: Array.isArray(datos.alertas)
            ? datos.alertas : [],

          resumenEconomico:
            datos.resumen_economico || null,
          resumenInventario:
            datos.resumen_inventario || null,
          resumenMovimientos:
            datos.resumen_movimientos || null,
          resumenFinanciero:
            datos.resumen_financiero || null,
          resumenEstadistico:
            datos.resumen_estadistico || null,
          resumenPersonal:
            datos.resumen_personal || null,
          resumenAlertas:
            datos.resumen_alertas || null,

          agrupaciones: Array.isArray(datos.agrupaciones)
            ? datos.agrupaciones : [],
          ranking: Array.isArray(datos.ranking)
            ? datos.ranking : [],
          meses: Array.isArray(datos.meses)
            ? datos.meses : []
        }
      ])

      if (
        esAdministrador &&
        datos.tipo === 'personal' &&
        Array.isArray(datos.trabajadores) &&
        datos.trabajadores.length === 1 &&
        Array.isArray(datos.trabajadores[0].ordenes)
      ) {
        setDetalleActivo({
          tipo: 'personal',
          registro: datos.trabajadores[0]
        })
      }
    } catch (error) {
      if (
        error.name === 'AbortError' ||
        generacion !== generacionRef.current
      ) {
        return
      }

      setMensajes((actuales) => [
        ...actuales,
        {
          id: nuevoId(),
          tipo: 'error',
          texto:
            error.message ||
            'No fue posible completar la consulta.'
        }
      ])
    } finally {
      if (controladorRef.current === controlador) {
        controladorRef.current = null
        ocupadoRef.current = false
        setCargando(false)
      }
    }
  }

  // ========================================
  // DETALLE DE PERSONAL
  // ========================================

  async function consultarDetallePersonal(idPersonal) {
    if (!esAdministrador) return

    setDetalleActivo(null)

    await enviarPregunta(
      `Muéstrame el detalle del trabajador número ${idPersonal}`
    )
  }

  // ========================================
  // LIMPIAR MEMORIA
  // ========================================

  async function limpiarConversacion() {
    if (limpiandoRef.current) return

    limpiandoRef.current = true
    setLimpiando(true)
    generacionRef.current += 1

    controladorRef.current?.abort()
    controladorRef.current = null
    ocupadoRef.current = false
    setCargando(false)

    try {
      const token = localStorage.getItem('token')

      if (!token) {
        throw new Error('No hay una sesión activa.')
      }

      const respuesta = await fetch(API_LIMPIAR, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      })

      const datos = await respuesta.json()

      if (
        !respuesta.ok ||
        datos.contexto_limpiado !== true
      ) {
        throw new Error(
          datos.error ||
          'El backend no confirmó la limpieza.'
        )
      }

      setMensajes([])
      setPregunta('')
      setDetalleActivo(null)
    } catch (error) {
      setMensajes((actuales) => [
        ...actuales,
        {
          id: nuevoId(),
          tipo: 'error',
          texto:
            'No se pudo limpiar la memoria: ' +
            error.message
        }
      ])
    } finally {
      limpiandoRef.current = false
      setLimpiando(false)
    }
  }

  function enviarFormulario(evento) {
    evento.preventDefault()
    enviarPregunta(pregunta)
  }

  // Permite abrir/cerrar el chat desde un botón externo (por ejemplo, el de la barra superior)
  useEffect(() => {
    const alternar = () => setAbierto((v) => !v)
    window.addEventListener('autoadmin-ia:alternar', alternar)
    return () => window.removeEventListener('autoadmin-ia:alternar', alternar)
  }, [])

  if (!autorizado) return null

  return (
    <>
      <style>{`
        @keyframes autoia-girar {
          to { transform: rotate(360deg); }
        }

        .autoia-spinner {
          animation: autoia-girar 1s linear infinite;
        }

        .autoia-boton-flotante {
          position: fixed;
          right: 22px;
          bottom: 105px;
          z-index: 1200;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 13px 17px;
          border: 0;
          border-radius: 999px;
          background: #2563eb;
          color: white;
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 8px 26px rgba(37,99,235,.35);
        }

        .autoia-chat {
          position: fixed;
          right: 20px;
          bottom: 24px;
          z-index: 1201;
          width: min(420px, calc(100vw - 32px));
          height: min(560px, calc(100dvh - 130px));
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border: 1px solid #cbd5e1;
          border-radius: 18px;
          background: white;
          box-shadow: 0 16px 55px rgba(15,23,42,.25);
          font-family: Inter, "Segoe UI", Arial, sans-serif;
        }

        .autoia-mensajes {
          flex: 1;
          min-height: 0;
          display: flex;
          flex-direction: column;
          gap: 15px;
          overflow-y: auto;
          padding: 15px;
          background: #f8fafc;
        }

        .autoia-registro {
          padding: 15px;
          border: 1px solid #dbe3ee;
          border-radius: 11px;
          background: white;
          color: #0f172a;
        }

        .autoia-registro-cabecera {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 9px;
          font-size: 13px;
        }

        .autoia-registro-nombre {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .autoia-secundario {
          margin: 9px 0 12px;
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .autoia-texto-registro {
          color: #334155;
          font-size: 13px;
          line-height: 1.6;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .autoia-registro-monto {
          margin: 0 0 11px;
          color: #334155;
          font-size: 12px;
          font-weight: 700;
        }

        .autoia-resultados-titulo {
          display: block;
          margin-bottom: 9px;
          color: #475569;
          font-size: 12px;
        }

        .autoia-lista {
          display: grid;
          gap: 11px;
        }

        .autoia-sin-datos {
          padding: 18px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          background: #f8fafc;
          color: #64748b;
          font-size: 13px;
          line-height: 1.6;
        }

        .autoia-aviso {
          margin-top: 12px;
          padding: 13px;
          border-radius: 9px;
          background: #fef3c7;
          color: #92400e;
          font-size: 12px;
          line-height: 1.7;
        }

        .autoia-resumen-azul {
          padding: 13px 16px;
          margin: 12px 0;
          border-radius: 10px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 13px;
          line-height: 1.6;
        }

        .autoia-seccion {
          margin-top: 26px;
        }

        .autoia-titulo-seccion {
          display: flex;
          align-items: center;
          gap: 9px;
          margin: 0 0 15px;
          color: #0f172a;
          font-size: 17px;
        }

        .autoia-descripcion {
          padding: 19px;
          border: 1px solid #dbe3ee;
          border-left: 4px solid #2563eb;
          border-radius: 11px;
          background: #f8fafc;
          color: #334155;
          font-size: 14px;
          line-height: 1.8;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .autoia-total {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 23px;
          padding: 19px;
          border-radius: 11px;
          background: #eff6ff;
          color: #475569;
          font-size: 14px;
        }

        .autoia-total strong {
          color: #1d4ed8;
          font-size: 21px;
        }

        .autoia-nota {
          margin: 12px 0 0;
          color: #64748b;
          font-size: 11px;
          line-height: 1.7;
        }

        .autoia-datos-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0,1fr));
          gap: 22px;
          padding: 21px;
          border-radius: 12px;
          background: #f1f5f9;
        }

        .autoia-dato {
          min-width: 0;
        }

        .autoia-dato span {
          display: block;
          margin-bottom: 7px;
          color: #64748b;
          font-size: 12px;
        }

        .autoia-dato strong {
          color: #0f172a;
          font-size: 14px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .autoia-modal-fondo {
          position: fixed;
          inset: 0;
          z-index: 4000;
          display: flex;
          justify-content: center;
          align-items: center;
          padding: 18px;
          box-sizing: border-box;
          background: rgba(15,23,42,.72);
          font-family: Inter, "Segoe UI", Arial, sans-serif;
        }

        .autoia-modal {
          width: min(1050px, 100%);
          max-height: min(90dvh, 900px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: 16px;
          background: white;
          color: #0f172a;
          box-shadow: 0 22px 70px rgba(0,0,0,.32);
        }

        .autoia-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 15px;
          padding: 24px 27px;
          border-bottom: 1px solid #e2e8f0;
          flex-shrink: 0;
        }

        .autoia-modal-header h2 {
          margin: 0;
          font-size: 23px;
          color: #0f172a;
          overflow-wrap: anywhere;
        }

        .autoia-modal-header p {
          margin: 7px 0 0;
          color: #64748b;
          font-size: 13px;
        }

        .autoia-modal-contenido {
          flex: 1;
          min-height: 0;
          padding: 25px 27px;
          overflow-y: auto;
        }

        .autoia-modal-footer {
          display: flex;
          justify-content: flex-end;
          padding: 16px 25px;
          border-top: 1px solid #e2e8f0;
        }

        .autoia-cerrar {
          display: grid;
          place-items: center;
          flex-shrink: 0;
          width: 40px;
          height: 40px;
          border: 0;
          border-radius: 9px;
          background: #f1f5f9;
          color: #0f172a;
          cursor: pointer;
        }

        .autoia-boton-cerrar {
          padding: 10px 21px;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          background: white;
          color: #334155;
          cursor: pointer;
        }

        .autoia-tabla-scroll {
          overflow-x: auto;
          border: 1px solid #e2e8f0;
          border-radius: 11px;
        }

        .autoia-tabla {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          font-size: 12px;
        }

        .autoia-tabla th {
          padding: 13px 12px;
          background: #f1f5f9;
          color: #475569;
          white-space: nowrap;
        }

        .autoia-tabla td {
          padding: 13px 12px;
          border-top: 1px solid #e2e8f0;
          color: #334155;
        }

        .autoia-panel-indicadores {
          margin: 10px 0 12px;
          padding: 14px;
          border: 1px solid #bfdbfe;
          border-radius: 11px;
          background: #eff6ff;
          color: #0f172a;
          font-size: 12px;
        }

        .autoia-panel-titulo {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 14px;
          font-size: 13px;
        }

        .autoia-metricas-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 10px;
          margin-top: 12px;
        }

        .autoia-metrica {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 0;
          padding: 12px;
          border: 1px solid #dbeafe;
          border-radius: 9px;
          background: white;
        }

        .autoia-metrica-cabecera {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
        }

        .autoia-metrica-cabecera span {
          color: #64748b;
          font-size: 11px;
          line-height: 1.4;
        }

        .autoia-metrica > strong {
          color: #1d4ed8;
          font-size: 17px;
          overflow-wrap: anywhere;
        }

        .autoia-grafico-lista {
          display: grid;
          gap: 17px;
        }

        .autoia-grafico-fila {
          padding-bottom: 12px;
          border-bottom: 1px solid #dbeafe;
        }

        .autoia-grafico-encabezado {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 9px;
          font-size: 12px;
        }

        .autoia-barra-fondo {
          height: 12px;
          overflow: hidden;
          border-radius: 999px;
          background: #dbeafe;
        }

        .autoia-barra-progreso {
          height: 100%;
          border-radius: 999px;
          background: #2563eb;
          transition: width .25s ease;
        }

        .autoia-flex-resumen {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 13px;
          border-radius: 11px;
          background: #f8fafc;
        }

        @media (max-width: 600px) {
          .autoia-chat {
            right: 8px;
            bottom: 8px;
            width: calc(100vw - 16px);
            height: calc(100dvh - 90px);
          }

          .autoia-boton-flotante {
            right: 12px;
            bottom: 82px;
          }

          .autoia-modal {
            max-height: calc(100dvh - 24px);
          }

          .autoia-modal-header,
          .autoia-modal-contenido {
            padding: 17px;
          }

          .autoia-datos-grid {
            grid-template-columns: 1fr;
            gap: 15px;
          }

          .autoia-metricas-grid {
            gap: 7px;
          }

          .autoia-metrica > strong {
            font-size: 14px;
          }
        }
      `}</style>

      {!abierto && !ocultarBoton && (
        <button
          type="button"
          className="autoia-boton-flotante"
          onClick={() => setAbierto(true)}
        >
          <MessageCircle size={20} />
          AutoAdmin IA
        </button>
      )}

      {abierto && (
        <section
          className="autoia-chat"
          role="dialog"
          aria-label="Asistente administrativo"
        >
          <header style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: 15,
            background: '#0f172a',
            color: 'white',
            flexShrink: 0
          }}>
            <div style={{
              display: 'flex',
              padding: 9,
              borderRadius: 10,
              background: '#2563eb'
            }}>
              <Bot size={23} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <strong style={{ fontSize: 14 }}>
                Asistente Administrativo IA
              </strong>

              <div style={{
                marginTop: 4,
                color: '#cbd5e1',
                fontSize: 11
              }}>
                Consultas internas de AutoAdmin
              </div>
            </div>

            <button
              type="button"
              title="Limpiar conversación y memoria"
              aria-label="Limpiar conversación y memoria"
              onClick={limpiarConversacion}
              disabled={limpiando}
              style={{
                padding: 5,
                border: 0,
                background: 'transparent',
                color: 'white',
                cursor: 'pointer'
              }}
            >
              {limpiando ? (
                <LoaderCircle
                  size={18}
                  className="autoia-spinner"
                />
              ) : <Trash2 size={18} />}
            </button>

            <button
              type="button"
              title="Cerrar"
              aria-label="Cerrar chatbot"
              onClick={() => setAbierto(false)}
              style={{
                padding: 5,
                border: 0,
                background: 'transparent',
                color: 'white',
                cursor: 'pointer'
              }}
            >
              <X size={21} />
            </button>
          </header>

          <div
            className="autoia-mensajes"
            ref={contenedorRef}
          >
            {mensajes.length === 0 && (
              <div style={{
                textAlign: 'center',
                padding: '16px 3px'
              }}>
                <Bot size={36} color="#2563eb" />

                <h3 style={{
                  color: '#0f172a',
                  fontSize: 17
                }}>
                  ¿Qué deseas consultar?
                </h3>

                <p style={{
                  color: '#475569',
                  fontSize: 13,
                  lineHeight: 1.6
                }}>
                  Consulta órdenes, cotizaciones,
                  inventario, personal, estadísticas
                  y alertas administrativas.
                </p>

                <div style={{
                  display: 'grid',
                  gap: 8,
                  marginTop: 18
                }}>
                  {preguntas.map((ejemplo) => (
                    <button
                      key={ejemplo}
                      type="button"
                      style={{
                        ...BOTON,
                        justifyContent: 'flex-start',
                        textAlign: 'left'
                      }}
                      disabled={cargando || limpiando}
                      onClick={() => enviarPregunta(ejemplo)}
                    >
                      {ejemplo}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mensajes.map((mensaje, indice) => (
              <div
                key={mensaje.id}
                ref={
                  indice === mensajes.length - 1
                    ? ultimoRef
                    : null
                }
                style={{
                  alignSelf:
                    mensaje.tipo === 'usuario'
                      ? 'flex-end'
                      : 'flex-start',
                  width:
                    mensaje.tipo === 'usuario'
                      ? 'auto'
                      : '100%',
                  maxWidth:
                    mensaje.tipo === 'usuario'
                      ? '88%'
                      : '100%'
                }}
              >
                <div style={{
                  padding: '11px 13px',
                  borderRadius: 12,
                  fontSize: 13,
                  lineHeight: 1.6,
                  overflowWrap: 'anywhere',
                  background:
                    mensaje.tipo === 'usuario'
                      ? '#2563eb'
                      : mensaje.tipo === 'error'
                        ? '#fef2f2'
                        : '#fff',
                  color:
                    mensaje.tipo === 'usuario'
                      ? '#fff'
                      : mensaje.tipo === 'error'
                        ? '#b91c1c'
                        : '#0f172a',
                  border:
                    mensaje.tipo === 'usuario'
                      ? 'none'
                      : '1px solid #e2e8f0'
                }}>
                  {mensaje.tipo === 'error' && (
                    <AlertCircle
                      size={15}
                      style={{
                        verticalAlign: 'middle',
                        marginRight: 6
                      }}
                    />
                  )}

                  {mensaje.texto}
                </div>

                {mensaje.tipo === 'asistente' && (
                  <Resultados
                    mensaje={mensaje}
                    onAbrir={setDetalleActivo}
                  />
                )}
              </div>
            ))}

            {(cargando || limpiando) && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: '#64748b',
                fontSize: 12
              }}>
                <LoaderCircle
                  size={17}
                  className="autoia-spinner"
                />
                {limpiando
                  ? 'Limpiando memoria...'
                  : 'Consultando información del taller...'}
              </div>
            )}
          </div>

          <form
            onSubmit={enviarFormulario}
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: 8,
              padding: 12,
              borderTop: '1px solid #e2e8f0',
              background: 'white',
              flexShrink: 0
            }}
          >
            <textarea
              value={pregunta}
              rows={2}
              maxLength={350}
              disabled={cargando || limpiando}
              aria-label="Pregunta administrativa"
              placeholder="Escribe tu consulta..."
              onChange={(evento) =>
                setPregunta(evento.target.value)
              }
              onKeyDown={(evento) => {
                if (
                  evento.key === 'Enter' &&
                  !evento.shiftKey
                ) {
                  evento.preventDefault()

                  if (!cargando && !limpiando) {
                    enviarPregunta(pregunta)
                  }
                }
              }}
              style={{
                flex: 1,
                minWidth: 0,
                padding: 10,
                resize: 'none',
                border: '1px solid #cbd5e1',
                borderRadius: 10,
                fontSize: 13,
                background: 'white',
                color: '#0f172a',
                boxSizing: 'border-box'
              }}
            />

            <button
              type="submit"
              title="Enviar pregunta"
              disabled={
                cargando ||
                limpiando ||
                pregunta.trim().length < 4
              }
              style={{
                width: 43,
                height: 43,
                flexShrink: 0,
                border: 0,
                borderRadius: 10,
                background:
                  cargando || limpiando
                    ? '#94a3b8'
                    : '#2563eb',
                color: 'white',
                cursor:
                  cargando || limpiando
                    ? 'not-allowed'
                    : 'pointer'
              }}
            >
              {cargando || limpiando ? (
                <LoaderCircle
                  size={19}
                  className="autoia-spinner"
                />
              ) : <Send size={19} />}
            </button>
          </form>

          <footer style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 7,
            padding: '0 10px 10px',
            background: 'white',
            color: '#64748b',
            fontSize: 10
          }}>
            <ShieldCheck size={13} />
            Personal autorizado · Consultas de lectura
          </footer>
        </section>
      )}

      {detalleActivo && (
        <ModalDetalle
          key={`${detalleActivo.tipo}-${
            detalleActivo.registro.id ||
            detalleActivo.registro.id_personal ||
            detalleActivo.registro.id_movimiento ||
            detalleActivo.registro.id_repuesto ||
            detalleActivo.registro.id_cotizacion ||
            detalleActivo.registro.id_cliente ||
            detalleActivo.registro.id_vehiculo ||
            detalleActivo.registro.numero_orden
          }`}
          detalle={detalleActivo}
          onCerrar={() => setDetalleActivo(null)}
          onConsultarPersonal={consultarDetallePersonal}
        />
      )}
    </>
  )
}
