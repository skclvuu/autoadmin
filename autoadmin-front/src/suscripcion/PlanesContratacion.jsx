import { useState } from 'react'
import { Check, X, AlertTriangle } from 'lucide-react'
import { CSS_SUS } from './estilos'

export const clp = (n) => '$' + Number(n).toLocaleString('es-CL')
export const formatearFecha = (f) => (f ? String(f).slice(0, 10).split('-').reverse().join('-') : '—')

const FUNCIONES = {
  reportes: 'Reportes semanales y mensuales',
  ia: 'Asistente AutoAdmin IA',
  recordatorios: 'Recordatorios de mantención',
  prediccion: 'Predicción de fallas con tu historial'
}

// Mismo cálculo que el backend: precios con IVA incluido (19 %)
function cobroDe(plan, modalidad) {
  const anual = modalidad === 'anual'
  const total = anual ? plan.precio_anual : plan.precio_mensual
  const neto = Math.round(total / 1.19)
  return { total, neto, iva: total - neto, ahorro: anual ? plan.precio_mensual * 12 - plan.precio_anual : 0 }
}

/**
 * Elegir plan → resumen → confirmación de pago SIMULADO → suscripción activada.
 * Sin onCerrar funciona como pantalla obligatoria (prueba o plan vencido).
 */
export default function PlanesContratacion({
  planes, suscripcion, motivo, titulo = 'Elige tu plan', planInicial, modalidadInicial, onCerrar
}) {
  const [modalidad, setModalidad] = useState(modalidadInicial || suscripcion?.modalidad_preferida || 'mensual')
  const [plan, setPlan] = useState(() => planes.find((p) => p.codigo === planInicial) || null)
  const [paso, setPaso] = useState(plan ? 'resumen' : 'elegir')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState(null)

  const confirmar = async () => {
    setEnviando(true)
    setError('')
    try {
      const res = await fetch('/api/suscripcion/contratar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: plan.codigo, modalidad })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'No se pudo completar la contratación.')
      setResultado(data)
      setPaso('listo')
    } catch (e) {
      setError(e.message)
    } finally {
      setEnviando(false)
    }
  }

  // Recién aquí se avisa a la app, para que no desmonte esta pantalla antes de mostrar la confirmación
  const terminar = () => {
    window.dispatchEvent(new Event('autoadmin-suscripcion:cambio'))
    onCerrar?.()
  }

  const cobro = plan ? cobroDe(plan, modalidad) : null

  return (
    <div className="sus-fondo" role="dialog" aria-modal="true" aria-label={titulo}>
      <style>{CSS_SUS}</style>
      <div className="sus-panel">
        <div className="sus-cab">
          <div>
            <h2>{paso === 'listo' ? 'Suscripción activada' : titulo}</h2>
            {motivo && paso !== 'listo' && <p className="sus-muted">{motivo}</p>}
          </div>
          {onCerrar && paso !== 'listo' && (
            <button type="button" className="sus-x" onClick={onCerrar} aria-label="Cerrar"><X size={20} /></button>
          )}
        </div>

        {paso === 'elegir' && (
          <>
            <div className="sus-toggle" role="group" aria-label="Modalidad de pago">
              <button type="button" className={modalidad === 'mensual' ? 'on' : ''} onClick={() => setModalidad('mensual')}>Mensual</button>
              <button type="button" className={modalidad === 'anual' ? 'on' : ''} onClick={() => setModalidad('anual')}>Anual · ≈ 5 % dto.</button>
            </div>
            <div className="sus-grid">
              {planes.map((p) => {
                const c = cobroDe(p, modalidad)
                const esActual = suscripcion?.plan_codigo === p.codigo && suscripcion?.estado === 'activa'
                const lista = [
                  p.max_usuarios ? `Hasta ${p.max_usuarios} usuarios` : 'Usuarios ilimitados',
                  p.max_ot_mes ? `${p.max_ot_mes} órdenes de trabajo al mes` : 'Órdenes de trabajo ilimitadas',
                  ...(p.funcionalidades || []).map((f) => FUNCIONES[f] || f)
                ]
                return (
                  <article key={p.codigo} className={`sus-card${p.codigo === 'profesional' ? ' rec' : ''}`}>
                    {p.codigo === 'profesional' && <span className="sus-insignia">Recomendado</span>}
                    <h3>{p.nombre}</h3>
                    {suscripcion?.plan_preferido === p.codigo && suscripcion?.estado !== 'activa' && (
                      <span className="sus-muted">Tu elección al registrarte</span>
                    )}
                    <div className="sus-precio">{clp(c.total)} <small>{modalidad === 'anual' ? '/año' : '/mes'} · IVA incluido</small></div>
                    <p className="sus-muted" style={{ minHeight: 20 }}>
                      {modalidad === 'anual' ? `Ahorras ${clp(c.ahorro)} · pago único por 12 meses` : 'Sin permanencia mínima'}
                    </p>
                    <ul>{lista.map((t) => <li key={t}><Check size={16} strokeWidth={2.4} /><span>{t}</span></li>)}</ul>
                    <button type="button" className={`sus-btn${(suscripcion?.plan_preferido ? suscripcion.plan_preferido === p.codigo : p.codigo === 'profesional') ? ' pri' : ''}`} onClick={() => { setPlan(p); setPaso('resumen') }}>
                      {esActual ? 'Renovar este plan' : `Elegir ${p.nombre}`}
                    </button>
                  </article>
                )
              })}
            </div>
          </>
        )}

        {paso === 'resumen' && plan && (
          <>
            <div className="sus-filas">
              <div className="sus-fila"><span>Plan</span><span>{plan.nombre}</span></div>
              <div className="sus-fila"><span>Modalidad</span><span>{modalidad === 'anual' ? 'Anual (pago único por 12 meses)' : 'Mensual'}</span></div>
              <div className="sus-fila"><span>Subtotal (neto)</span><span>{clp(cobro.neto)}</span></div>
              <div className="sus-fila"><span>IVA 19 %</span><span>{clp(cobro.iva)}</span></div>
              {cobro.ahorro > 0 && <div className="sus-fila"><span>Descuento anual incluido</span><span>−{clp(cobro.ahorro)}</span></div>}
              <div className="sus-fila total"><span>Total (IVA incluido)</span><span>{clp(cobro.total)}</span></div>
            </div>
            {modalidad === 'anual' && <p className="sus-muted" style={{ marginTop: 10 }}>Precio garantizado durante los 12 meses de la suscripción.</p>}
            <div className="sus-sim">
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <span><strong>Pago simulado.</strong> Esta contratación es una demostración del proyecto: no se realizará ningún cobro real.</span>
            </div>
            {error && <p className="sus-err" role="alert">{error}</p>}
            <div className="sus-acciones">
              {!planInicial && <button type="button" className="sus-btn" onClick={() => { setPaso('elegir'); setError('') }}>Volver</button>}
              <button type="button" className="sus-btn pri" onClick={confirmar} disabled={enviando}>
                {enviando ? 'Procesando…' : 'Confirmar pago simulado'}
              </button>
            </div>
          </>
        )}

        {paso === 'listo' && resultado && (
          <>
            <div className="sus-filas">
              <div className="sus-fila"><span>Plan</span><span>{resultado.suscripcion.plan_nombre}</span></div>
              <div className="sus-fila"><span>Vigente hasta</span><span>{formatearFecha(resultado.suscripcion.fecha_vencimiento)}</span></div>
              <div className="sus-fila"><span>Pago simulado</span><span>{clp(resultado.cobro.total)}</span></div>
            </div>
            <div className="sus-acciones">
              <button type="button" className="sus-btn pri" onClick={terminar}>Continuar</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
