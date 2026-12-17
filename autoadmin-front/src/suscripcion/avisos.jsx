import { Lock } from 'lucide-react'
import PlanesContratacion from './PlanesContratacion'
import { CSS_SUS } from './estilos'

// Etiqueta flotante con los días que quedan de la prueba gratuita
export function BannerPrueba({ suscripcion, onElegirPlan }) {
  if (!suscripcion.cargada || !suscripcion.esPrueba || suscripcion.dias === null) return null
  const dias = Math.max(suscripcion.dias, 0)
  return (
    <div className={`sus-pill${dias <= 3 ? ' urg' : ''}`} role="status">
      <style>{CSS_SUS}</style>
      <span>Prueba gratuita: {dias} {dias === 1 ? 'día restante' : 'días restantes'}</span>
      <button type="button" onClick={onElegirPlan}>Elegir plan</button>
    </div>
  )
}

// Mensaje cuando se entra a una función exclusiva del plan Profesional
export function FuncionExclusiva({ nombre, onMejorar }) {
  return (
    <div className="sus-centro">
      <style>{CSS_SUS}</style>
      <Lock size={32} style={{ color: '#2563eb' }} />
      <h2 style={{ margin: '12px 0 6px' }}>{nombre} es exclusivo del plan Profesional</h2>
      <p className="sus-muted">Mejora tu plan para usar esta función. Tus datos y registros se mantienen.</p>
      <div className="sus-acciones" style={{ justifyContent: 'center' }}>
        <button type="button" className="sus-btn pri" onClick={onMejorar}>Mejorar mi plan</button>
      </div>
    </div>
  )
}

// Mensaje cuando el servidor rechaza algo por el plan (límite de usuarios u OT, función exclusiva)
export function AvisoLimite({ aviso, onMejorar, onCerrar }) {
  const exclusiva = aviso.codigo === 'FUNCION_EXCLUSIVA'
  return (
    <div className="sus-fondo" role="alertdialog" aria-modal="true" aria-label="Límite del plan">
      <style>{CSS_SUS}</style>
      <div className="sus-panel" style={{ maxWidth: 460, textAlign: 'center' }}>
        <Lock size={30} style={{ color: '#2563eb' }} />
        <h2 style={{ margin: '12px 0 6px', fontSize: 20 }}>
          {exclusiva ? 'Función exclusiva del plan Profesional' : 'Llegaste al límite de tu plan'}
        </h2>
        <p className="sus-muted">{aviso.error}</p>
        <div className="sus-acciones" style={{ justifyContent: 'center' }}>
          <button type="button" className="sus-btn" onClick={onCerrar}>Ahora no</button>
          <button type="button" className="sus-btn pri" onClick={onMejorar}>Mejorar mi plan</button>
        </div>
      </div>
    </div>
  )
}

// Pantalla obligatoria cuando la prueba o la suscripción terminaron
export function PantallaSinSuscripcion({ suscripcion, esAdmin, onCerrarSesion }) {
  const s = suscripcion.datos?.suscripcion
  const titulo = s?.es_prueba ? 'Tu prueba gratuita terminó' : 'Tu suscripción no está vigente'
  const salir = (
    <button type="button" className="sus-btn" onClick={onCerrarSesion} style={{ position: 'fixed', top: 12, right: 14, zIndex: 2100 }}>
      Cerrar sesión
    </button>
  )
  if (esAdmin) {
    return (
      <>
        <PlanesContratacion
          planes={suscripcion.datos?.planes || []}
          suscripcion={s}
          titulo={titulo}
          motivo="Elige un plan para seguir usando AutoAdmin. Tus datos se conservan."
        />
        {salir}
      </>
    )
  }
  return (
    <div className="sus-centro">
      <style>{CSS_SUS}</style>
      <Lock size={32} style={{ color: '#2563eb' }} />
      <h2 style={{ margin: '12px 0 6px' }}>{titulo}</h2>
      <p className="sus-muted">Pide al administrador del taller que elija un plan para continuar.</p>
      <div className="sus-acciones" style={{ justifyContent: 'center' }}>
        <button type="button" className="sus-btn" onClick={onCerrarSesion}>Cerrar sesión</button>
      </div>
    </div>
  )
}
