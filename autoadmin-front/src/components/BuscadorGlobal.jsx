import { useEffect, useState } from 'react'
import { Search, Car, Wrench, FileText, X, ArrowRight, History } from 'lucide-react'
import ConsultaPatente from './ConsultaPatente'

// Misma clave que usa ConsultaPatente para recordar las patentes consultadas
const CLAVE_HISTORIAL_PATENTES = 'autoadmin_historial_patentes'

const TIPOS = [
  { id: 'patente', label: 'Patente', icono: Car, placeholder: 'Ej: BC-DF-12', permiso: null },
  { id: 'orden', label: 'Orden de trabajo', icono: Wrench, placeholder: 'N° de orden, ej: 15', permiso: 'Órdenes de trabajo' },
  { id: 'cotizacion', label: 'Cotización', icono: FileText, placeholder: 'N° de cotización, ej: 8', permiso: 'Cotizaciones' }
]

// ---------- Formato ----------
// Convierte lo escrito a formato de patente XX-XX-XX (solo letras/números, máx. 6)
const LARGO_PATENTE = 6
const formatearPatente = (texto) => {
  const limpio = String(texto || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LARGO_PATENTE)
  return limpio.match(/.{1,2}/g)?.join('-') ?? ''
}

const dinero = (valor) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Number(valor) || 0)

// Las columnas de tipo fecha llegan como medianoche UTC: se muestran en UTC para no correr un día
const fecha = (valor) => {
  if (!valor) return '—'
  const f = new Date(valor)
  return Number.isNaN(f.getTime()) ? '—' : f.toLocaleDateString('es-CL', { timeZone: 'UTC' })
}

const montoDeTexto = (texto) => Number(String(texto || '').replace(/[^0-9]/g, '')) || 0

// Misma lectura del campo "detalle" que hace Cotizaciones: SERVICIO | MO: $x | Repuestos: $y | Otros: $z | Nota: ...
function desglosarDetalle(detalle) {
  const partes = String(detalle || '').split('|').map((p) => p.trim()).filter(Boolean)
  const r = { servicio: '', manoObra: null, repuestos: null, otros: null, nota: '' }
  partes.forEach((parte, indice) => {
    if (/^mo\s*:/i.test(parte)) r.manoObra = montoDeTexto(parte)
    else if (/^repuestos\s*:/i.test(parte)) r.repuestos = montoDeTexto(parte)
    else if (/^otros\s*:/i.test(parte)) r.otros = montoDeTexto(parte)
    else if (/^nota\s*:/i.test(parte)) r.nota = parte.replace(/^nota\s*:/i, '').trim()
    else if (indice === 0) r.servicio = parte
  })
  return r
}

function coloresEstado(estado) {
  const e = String(estado || '').toLowerCase()
  if (e.includes('termin') || e.includes('aprob')) return { fondo: '#dcfce7', texto: '#166534' }
  if (e.includes('proces')) return { fondo: '#fef3c7', texto: '#b45309' }
  if (e.includes('pend') || e.includes('rechaz')) return { fondo: '#fee2e2', texto: '#b91c1c' }
  if (e.includes('ingres') || e.includes('emit')) return { fondo: '#dbeafe', texto: '#1d4ed8' }
  return { fondo: '#e2e8f0', texto: '#475569' }
}

function leerRecientes() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_HISTORIAL_PATENTES) || '[]')
    return Array.isArray(lista)
      ? lista.filter((i) => i && i.patente && i.resumen !== 'No encontrado').slice(0, 5)
      : []
  } catch {
    return []
  }
}

// ---------- Ventana flotante ----------
function VentanaFlotante({ titulo, insignia, ancho = 780, onCerrar, children }) {
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.key === 'Escape') onCerrar()
    }
    const previo = document.body.style.overflow
    document.addEventListener('keydown', alTeclear)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.body.style.overflow = previo
    }
  }, [onCerrar])

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCerrar()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(2, 6, 23, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        style={{
          // Variables que usan los componentes del sistema (ConsultaPatente), tomadas del tema del inicio
          '--bg-card': 'var(--tarjeta)',
          '--bg-main': 'var(--fondo)',
          '--text-main': 'var(--texto)',
          '--text-muted': 'var(--secundario)',
          '--border-color': 'var(--borde)',
          width: '100%',
          maxWidth: `${ancho}px`,
          maxHeight: '92vh',
          overflowY: 'auto',
          backgroundColor: 'var(--tarjeta)',
          color: 'var(--texto)',
          border: '1px solid var(--borde)',
          borderRadius: '16px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          textAlign: 'left'
        }}
      >
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '16px 20px',
            backgroundColor: 'var(--tarjeta)',
            borderBottom: '1px solid var(--borde)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--texto)' }}>{titulo}</h3>
            {insignia}
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            autoFocus
            style={{
              width: '36px',
              height: '36px',
              flexShrink: 0,
              borderRadius: '10px',
              border: '1px solid var(--borde)',
              backgroundColor: 'var(--boton)',
              color: 'var(--secundario)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>
        <div style={{ padding: '20px' }}>{children}</div>
      </div>
    </div>
  )
}

function Insignia({ estado }) {
  const c = coloresEstado(estado)
  return (
    <span style={{ backgroundColor: c.fondo, color: c.texto, padding: '3px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '700' }}>
      {estado || 'Sin estado'}
    </span>
  )
}

function Campo({ etiqueta, valor }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: '12px', color: 'var(--secundario)', fontWeight: '600', marginBottom: '2px' }}>{etiqueta}</div>
      <div style={{ fontSize: '14px', color: 'var(--texto)', overflowWrap: 'anywhere' }}>{valor || '—'}</div>
    </div>
  )
}

function Cuadricula({ children }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '16px', marginBottom: '20px' }}>
      {children}
    </div>
  )
}

function Seccion({ titulo, children }) {
  return (
    <div style={{ marginBottom: '20px' }}>
      <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--secundario)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '8px' }}>
        {titulo}
      </div>
      {children}
    </div>
  )
}

function Mensaje({ texto, tipo = 'info' }) {
  return (
    <p
      role={tipo === 'error' ? 'alert' : undefined}
      style={{ margin: 0, fontSize: '14px', color: tipo === 'error' ? '#dc2626' : 'var(--secundario)' }}
    >
      {texto}
    </p>
  )
}

function BotonIr({ texto, onClick }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
      <button
        type="button"
        onClick={onClick}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 16px',
          borderRadius: '10px',
          border: 'none',
          backgroundColor: '#2563eb',
          color: '#ffffff',
          fontSize: '14px',
          fontWeight: '600',
          cursor: 'pointer'
        }}
      >
        {texto}
        <ArrowRight size={16} />
      </button>
    </div>
  )
}

// Busca un registro por id dentro de la lista que ya entrega el servidor (respeta el taller del usuario)
function useRegistro(ruta, campoId, id) {
  const [estado, setEstado] = useState({ cargando: true, error: '', registro: null })

  useEffect(() => {
    const control = new AbortController()
    setEstado({ cargando: true, error: '', registro: null })

    fetch(ruta, { signal: control.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error((data && data.error) || 'No se pudo realizar la consulta')
        const lista = Array.isArray(data) ? data : []
        const registro = lista.find((r) => String(r[campoId]) === String(id)) || null
        setEstado({ cargando: false, error: '', registro })
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        setEstado({ cargando: false, error: err.message || 'Error de red', registro: null })
      })

    return () => control.abort()
  }, [ruta, campoId, id])

  return estado
}

// ---------- Detalle: orden de trabajo ----------
function DetalleOrden({ id, onCerrar, onIrAModulo }) {
  const { cargando, error, registro: o } = useRegistro('/api/ordenes', 'id_orden', id)

  return (
    <VentanaFlotante
      titulo={`Orden de trabajo #${id}`}
      insignia={o ? <Insignia estado={o.estado} /> : null}
      onCerrar={onCerrar}
    >
      {cargando && <Mensaje texto="Buscando la orden..." />}
      {!cargando && error && <Mensaje tipo="error" texto={error} />}
      {!cargando && !error && !o && <Mensaje texto={`No existe la orden #${id} en este taller.`} />}

      {o && (() => {
        const repuestos = Array.isArray(o.repuestos) ? o.repuestos : []
        const subtotalRepuestos = repuestos.reduce(
          (a, r) => a + (Number(r.cantidad) || 0) * (Number(r.precio_unitario) || 0),
          0
        )
        return (
          <>
            <Cuadricula>
              <Campo etiqueta="Patente" valor={o.patente} />
              <Campo etiqueta="Cliente" valor={o.nombre_cliente} />
              <Campo etiqueta="Mecánicos" valor={o.nombres_mecanicos} />
              <Campo etiqueta="Fecha de ingreso" valor={fecha(o.fecha_ingreso)} />
              <Campo etiqueta="Fecha de cierre" valor={o.fecha_cierre ? fecha(o.fecha_cierre) : null} />
              <Campo etiqueta="Fecha de entrega" valor={o.fecha_entrega ? fecha(o.fecha_entrega) : null} />
            </Cuadricula>

            {o.descripcion_falla && (
              <Seccion titulo="Falla reportada">
                <div style={{ fontSize: '14px', whiteSpace: 'pre-wrap' }}>{o.descripcion_falla}</div>
              </Seccion>
            )}
            {o.diagnostico_tecnico && (
              <Seccion titulo="Diagnóstico técnico">
                <div style={{ fontSize: '14px', whiteSpace: 'pre-wrap' }}>{o.diagnostico_tecnico}</div>
              </Seccion>
            )}

            <Seccion titulo="Repuestos asignados">
              {repuestos.length === 0 ? (
                <Mensaje texto="Sin repuestos asignados." />
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                    <thead>
                      <tr style={{ textAlign: 'left', color: 'var(--secundario)', borderBottom: '1px solid var(--borde)' }}>
                        <th style={{ padding: '0 8px 8px 0' }}>Repuesto</th>
                        <th style={{ padding: '0 8px 8px 8px', textAlign: 'right' }}>Cant.</th>
                        <th style={{ padding: '0 8px 8px 8px', textAlign: 'right' }}>Precio</th>
                        <th style={{ padding: '0 0 8px 8px', textAlign: 'right' }}>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {repuestos.map((r) => (
                        <tr key={r.id_repuesto} style={{ borderBottom: '1px solid var(--borde)' }}>
                          <td style={{ padding: '8px 8px 8px 0' }}>{r.nombre} <span style={{ color: 'var(--secundario)' }}>({r.codigo})</span></td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>{r.cantidad}</td>
                          <td style={{ padding: '8px', textAlign: 'right' }}>{dinero(r.precio_unitario)}</td>
                          <td style={{ padding: '8px 0 8px 8px', textAlign: 'right' }}>
                            {dinero((Number(r.cantidad) || 0) * (Number(r.precio_unitario) || 0))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Seccion>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end', fontSize: '14px' }}>
              <div>Repuestos: <strong>{dinero(subtotalRepuestos)}</strong></div>
              <div>Mano de obra: <strong>{dinero(o.mano_obra)}</strong></div>
              <div style={{ fontSize: '18px' }}>Total: <strong>{dinero(o.total_estimado)}</strong></div>
            </div>

            {onIrAModulo && <BotonIr texto="Abrir Órdenes de trabajo" onClick={() => onIrAModulo('Órdenes de trabajo')} />}
          </>
        )
      })()}
    </VentanaFlotante>
  )
}

// ---------- Detalle: cotización ----------
function DetalleCotizacion({ id, onCerrar, onIrAModulo }) {
  const { cargando, error, registro: c } = useRegistro('/api/cotizaciones', 'id_cotizacion', id)

  return (
    <VentanaFlotante
      titulo={`Cotización #${id}`}
      insignia={c ? <Insignia estado={c.estado} /> : null}
      onCerrar={onCerrar}
      ancho={680}
    >
      {cargando && <Mensaje texto="Buscando la cotización..." />}
      {!cargando && error && <Mensaje tipo="error" texto={error} />}
      {!cargando && !error && !c && <Mensaje texto={`No existe la cotización #${id} en este taller.`} />}

      {c && (() => {
        const d = desglosarDetalle(c.detalle)
        const hayDesglose = d.manoObra !== null || d.repuestos !== null || d.otros !== null
        const total = Number(c.total) || 0
        const neto = Math.round(total / 1.19)
        const filas = [
          ['Mano de obra', d.manoObra],
          ['Repuestos', d.repuestos],
          ['Otros', d.otros]
        ].filter(([, valor]) => valor !== null)

        return (
          <>
            <Cuadricula>
              <Campo etiqueta="Cliente" valor={c.nombre_cliente} />
              <Campo etiqueta="Patente" valor={c.patente === 'S/P' ? 'Sin patente' : c.patente} />
              <Campo etiqueta="Fecha de emisión" valor={fecha(c.fecha_emision)} />
              <Campo etiqueta="Correo" valor={c.email} />
            </Cuadricula>

            <Seccion titulo="Servicio">
              <div style={{ fontSize: '14px', whiteSpace: 'pre-wrap' }}>
                {hayDesglose ? d.servicio || '—' : c.detalle || '—'}
              </div>
            </Seccion>

            {hayDesglose && filas.length > 0 && (
              <Seccion titulo="Desglose (neto)">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                  <tbody>
                    {filas.map(([etiqueta, valor]) => (
                      <tr key={etiqueta} style={{ borderBottom: '1px solid var(--borde)' }}>
                        <td style={{ padding: '8px 0' }}>{etiqueta}</td>
                        <td style={{ padding: '8px 0', textAlign: 'right' }}>{dinero(valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Seccion>
            )}

            {d.nota && (
              <Seccion titulo="Detalle adicional">
                <div style={{ fontSize: '14px', whiteSpace: 'pre-wrap' }}>{d.nota}</div>
              </Seccion>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end', fontSize: '14px' }}>
              <div>Neto: <strong>{dinero(neto)}</strong></div>
              <div>IVA (19%): <strong>{dinero(total - neto)}</strong></div>
              <div style={{ fontSize: '18px' }}>Total: <strong>{dinero(total)}</strong></div>
            </div>

            {onIrAModulo && <BotonIr texto="Abrir Cotizaciones" onClick={() => onIrAModulo('Cotizaciones')} />}
          </>
        )
      })()}
    </VentanaFlotante>
  )
}

// ---------- Detalle: patente (reutiliza la consulta con IA del sistema) ----------
function DetallePatente({ patente, onCerrar }) {
  return (
    <VentanaFlotante titulo={`Consulta de patente ${patente}`} onCerrar={onCerrar} ancho={1000}>
      <ConsultaPatente patenteInicial={patente} modoModal seccionActiva="consultar" />
    </VentanaFlotante>
  )
}

// ---------- Buscador de la pantalla de inicio ----------
const ESTILOS = `
.bg-caja { max-width: 760px; margin: 0 auto clamp(24px, 4vw, 40px); }
.bg-tipos { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 12px; }
.bg-tipo {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 14px; border-radius: 999px; cursor: pointer;
  font-size: 13px; font-weight: 600;
  border: 1px solid var(--borde); background-color: var(--tarjeta); color: var(--texto);
}
.bg-tipo[aria-pressed='true'] { background-color: #2563eb; border-color: #2563eb; color: #ffffff; }
.bg-form { display: flex; gap: 10px; }
.bg-campo {
  flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px;
  padding: 0 14px; border-radius: 12px;
  border: 1px solid var(--borde); background-color: var(--tarjeta); color: var(--secundario);
  box-shadow: var(--sombra);
}
.bg-campo:focus-within { border-color: #2563eb; }
.bg-campo input {
  flex: 1; min-width: 0; height: 50px; border: none; outline: none; background: transparent;
  color: var(--texto); font-size: 15px; font-family: inherit;
}
.bg-boton {
  padding: 0 22px; border-radius: 12px; border: none; cursor: pointer;
  background-color: #2563eb; color: #ffffff; font-size: 14px; font-weight: 700; font-family: inherit;
}
.bg-error { margin: 8px 4px 0; font-size: 13px; color: #dc2626; text-align: left; }
.bg-recientes { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; font-size: 12px; color: var(--secundario); }
.bg-reciente {
  padding: 4px 10px; border-radius: 999px; cursor: pointer; font-size: 12px; font-weight: 600; font-family: inherit;
  border: 1px solid var(--borde); background-color: var(--tarjeta); color: var(--texto);
}
@media (max-width: 480px) {
  .bg-form { flex-direction: column; }
  .bg-boton { height: 46px; }
}
`

export default function BuscadorGlobal({ puedeVer = () => true, onIrAModulo }) {
  const tiposDisponibles = TIPOS.filter((t) => !t.permiso || puedeVer(t.permiso))

  const [tipo, setTipo] = useState('patente')
  const [valor, setValor] = useState('')
  const [error, setError] = useState('')
  const [abierto, setAbierto] = useState(null) // { tipo, valor }
  const [recientes, setRecientes] = useState(leerRecientes)

  const tipoActual = tiposDisponibles.find((t) => t.id === tipo) || tiposDisponibles[0]

  const abrir = (tipoBusqueda, dato) => {
    setError('')
    setAbierto({ tipo: tipoBusqueda, valor: dato })
  }

  const cerrar = () => {
    setAbierto(null)
    setRecientes(leerRecientes()) // la consulta de patente pudo agregar una nueva
  }

  const buscar = (e) => {
    e.preventDefault()
    const texto = valor.trim()
    if (!texto) {
      setError('Escribe lo que quieres buscar.')
      return
    }
    if (tipoActual.id === 'patente') {
      if (texto.replace(/-/g, '').length !== LARGO_PATENTE) {
        setError('La patente debe tener 6 caracteres, por ejemplo BC-DF-12.')
        return
      }
      abrir('patente', texto)
      return
    }
    const coincidencia = texto.match(/^(?:#|ot|cot|n[°º]?)?\s*-?\s*(\d{1,9})$/i)
    if (!coincidencia) {
      setError(
        tipoActual.id === 'orden'
          ? 'Ingresa el número de la orden, por ejemplo 15.'
          : 'Ingresa el número de la cotización, por ejemplo 8.'
      )
      return
    }
    abrir(tipoActual.id, Number(coincidencia[1]))
  }

  const IconoTipo = tipoActual.icono

  return (
    <div className="bg-caja">
      <style>{ESTILOS}</style>

      <div className="bg-tipos" role="group" aria-label="Qué quieres buscar">
        {tiposDisponibles.map((t) => {
          const Icono = t.icono
          return (
            <button
              key={t.id}
              type="button"
              className="bg-tipo"
              aria-pressed={tipoActual.id === t.id}
              onClick={() => {
                setTipo(t.id)
                setValor((actual) => (t.id === 'patente' ? formatearPatente(actual) : actual.replace(/-/g, '')))
                setError('')
              }}
            >
              <Icono size={15} />
              {t.label}
            </button>
          )
        })}
      </div>

      <form className="bg-form" onSubmit={buscar}>
        <label className="bg-campo">
          <IconoTipo size={18} style={{ flexShrink: 0 }} />
          <input
            type="text"
            value={valor}
            onChange={(e) => {
              const texto = e.target.value
              setValor(tipoActual.id === 'patente' ? formatearPatente(texto) : texto)
              if (error) setError('')
            }}
            placeholder={tipoActual.placeholder}
            aria-label={`Buscar ${tipoActual.label.toLowerCase()}`}
            maxLength={tipoActual.id === 'patente' ? 8 : 20}
            autoComplete="off"
            autoCapitalize={tipoActual.id === 'patente' ? 'characters' : 'off'}
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        <button type="submit" className="bg-boton">
          <Search size={16} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
          Buscar
        </button>
      </form>

      {error && <div className="bg-error" role="alert">{error}</div>}

      {tipoActual.id === 'patente' && recientes.length > 0 && (
        <div className="bg-recientes">
          <History size={13} />
          Recientes:
          {recientes.map((r) => (
            <button key={r.patente} type="button" className="bg-reciente" onClick={() => abrir('patente', r.patente)}>
              {r.patente}
            </button>
          ))}
        </div>
      )}

      {abierto?.tipo === 'patente' && <DetallePatente patente={abierto.valor} onCerrar={cerrar} />}
      {abierto?.tipo === 'orden' && (
        <DetalleOrden id={abierto.valor} onCerrar={cerrar} onIrAModulo={(m) => { cerrar(); onIrAModulo?.(m) }} />
      )}
      {abierto?.tipo === 'cotizacion' && (
        <DetalleCotizacion id={abierto.valor} onCerrar={cerrar} onIrAModulo={(m) => { cerrar(); onIrAModulo?.(m) }} />
      )}
    </div>
  )
}
