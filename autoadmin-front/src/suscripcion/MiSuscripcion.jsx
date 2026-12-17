import { useCallback, useEffect, useState } from 'react'
import { cargarSuscripcion } from './useSuscripcion'
import PlanesContratacion, { clp, formatearFecha } from './PlanesContratacion'
import { CSS_SUS } from './estilos'

const ESTADOS = {
  prueba: ['Prueba gratuita', '#dbeafe', '#1d4ed8'],
  activa: ['Activa', '#dcfce7', '#15803d'],
  cancelada: ['Cancelada', '#fef3c7', '#92400e'],
  vencida: ['Vencida', '#fee2e2', '#b91c1c']
}
const MODALIDADES = { mensual: 'Mensual', anual: 'Anual (pago único por 12 meses)' }

function Uso({ titulo, usado, max, ilimitado }) {
  const disponibles = max === null ? null : Math.max(max - usado, 0)
  return (
    <div className="sus-caja">
      <strong>{titulo}</strong>
      <div style={{ marginTop: 6 }}>
        {usado} usados · {disponibles === null ? ilimitado : `${disponibles} disponibles de ${max}`}
      </div>
      {max !== null && <div className="sus-barra"><i style={{ width: `${Math.min(100, Math.round((usado / max) * 100))}%` }} /></div>}
    </div>
  )
}

// Apartado "Mi suscripción" para el módulo Mi taller
export default function MiSuscripcion() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')
  const [vista, setVista] = useState(null) // null | 'planes' | 'renovar'
  const [confirmando, setConfirmando] = useState(false)
  const [procesando, setProcesando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setDatos(await cargarSuscripcion())
      setError('')
    } catch {
      setError('No se pudo cargar la suscripción.')
    }
  }, [])

  useEffect(() => {
    cargar()
    window.addEventListener('autoadmin-suscripcion:cambio', cargar)
    return () => window.removeEventListener('autoadmin-suscripcion:cambio', cargar)
  }, [cargar])

  const cancelar = async () => {
    setProcesando(true)
    try {
      const res = await fetch('/api/suscripcion/cancelar', { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || 'No se pudo cancelar la suscripción.')
      setConfirmando(false)
      window.dispatchEvent(new Event('autoadmin-suscripcion:cambio'))
    } catch (e) {
      setError(e.message)
    } finally {
      setProcesando(false)
    }
  }

  if (!datos) return <p className={error ? 'sus-err' : 'sus-muted'}>{error || 'Cargando suscripción…'}</p>

  const s = datos.suscripcion
  const [etiqueta, fondo, color] = ESTADOS[s.estado] || [s.estado, '#e5e7eb', '#374151']
  const dias = Math.max(s.dias_restantes, 0)

  return (
    <section>
      <style>{CSS_SUS}</style>
      <h2 style={{ margin: '0 0 12px' }}>Mi suscripción</h2>
      <div className="sus-filas">
        <div className="sus-fila"><span>Plan contratado</span><span>{s.plan_nombre}{s.es_prueba ? ' (prueba)' : ''}</span></div>
        <div className="sus-fila"><span>Modalidad de pago</span><span>{MODALIDADES[s.modalidad] || 'Prueba gratuita'}</span></div>
        <div className="sus-fila"><span>Estado</span><span className="sus-badge" style={{ background: fondo, color }}>{etiqueta}</span></div>
        <div className="sus-fila"><span>Fecha de inicio</span><span>{formatearFecha(s.fecha_inicio)}</span></div>
        <div className="sus-fila"><span>Fecha de vencimiento</span><span>{formatearFecha(s.fecha_vencimiento)}</span></div>
        <div className="sus-fila"><span>Días restantes</span><span>{dias}</span></div>
      </div>
      {s.estado === 'cancelada' && (
        <p className="sus-muted" style={{ marginTop: 8 }}>No se renovará. Mantienes el acceso hasta el {formatearFecha(s.fecha_vencimiento)}.</p>
      )}

      <div className="sus-uso">
        <Uso titulo="Usuarios" usado={datos.uso.usuarios} max={s.max_usuarios} ilimitado="ilimitados" />
        <Uso titulo="Órdenes de trabajo este mes" usado={datos.uso.ordenesMes} max={s.max_ot_mes} ilimitado="ilimitadas" />
      </div>

      {error && <p className="sus-err" role="alert">{error}</p>}
      <div className="sus-acciones">
        <button type="button" className="sus-btn pri" onClick={() => setVista('planes')}>Cambiar de plan</button>
        {s.estado === 'activa' && <button type="button" className="sus-btn" onClick={() => setVista('renovar')}>Renovar suscripción</button>}
        {s.estado === 'activa' && !confirmando && <button type="button" className="sus-btn pel" onClick={() => setConfirmando(true)}>Cancelar suscripción</button>}
      </div>
      {confirmando && (
        <div className="sus-sim" style={{ marginTop: 14 }}>
          <span>¿Cancelar la suscripción? Mantendrás el acceso hasta el {formatearFecha(s.fecha_vencimiento)} y no se renovará.</span>
          <button type="button" className="sus-btn pel" onClick={cancelar} disabled={procesando}>Sí, cancelar</button>
          <button type="button" className="sus-btn" onClick={() => setConfirmando(false)}>No</button>
        </div>
      )}

      {datos.pagos.length > 0 && (
        <>
          <h3 style={{ margin: '22px 0 8px', fontSize: 16 }}>Últimos pagos</h3>
          <div className="sus-filas">
            {datos.pagos.slice(0, 5).map((p) => (
              <div className="sus-fila" key={p.id}>
                <span>{formatearFecha(p.pagado_en)} · {MODALIDADES[p.modalidad] ? p.modalidad : ''}{p.simulado ? ' · simulado' : ''}</span>
                <span>{clp(p.monto_total)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {vista && (
        <PlanesContratacion
          key={vista}
          planes={datos.planes}
          suscripcion={s}
          titulo={vista === 'renovar' ? 'Renovar suscripción' : 'Cambiar de plan'}
          planInicial={vista === 'renovar' ? s.plan_codigo : undefined}
          modalidadInicial={s.modalidad || s.modalidad_preferida || 'mensual'}
          onCerrar={() => setVista(null)}
        />
      )}
    </section>
  )
}
