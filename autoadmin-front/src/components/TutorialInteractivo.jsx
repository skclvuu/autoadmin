import { useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, X, RotateCcw } from 'lucide-react'

const PASOS = [
  { selector: '.mi-bienvenida', titulo: 'Bienvenido a AutoAdmin', texto: 'Desde aquí puedes comenzar a gestionar las actividades de tu taller. Este recorrido te mostrará las áreas principales del sistema.' },
  { selector: '[data-tour="buscador"]', titulo: 'Buscador global', texto: 'Busca rápidamente información relacionada con patentes, órdenes de trabajo o cotizaciones, sin tener que entrar primero a cada módulo.' },
  { selector: '.mi-grid', titulo: 'Módulos de trabajo', texto: 'Estas tarjetas te permiten entrar a las distintas áreas: clientes, vehículos, órdenes, inventario y cotizaciones. Los módulos visibles dependen de tu perfil.' },
  { selector: '[data-tour="sidebar"]', titulo: 'Menú de navegación', texto: 'Dentro de un módulo encontrarás este menú lateral. Desde aquí puedes cambiar de sección o saltar a otro módulo disponible para tu usuario.' },
  { selector: '[data-tour="contenido"]', titulo: 'Área de trabajo', texto: 'En esta zona se muestran los formularios, listados y herramientas del módulo seleccionado. Aquí realizarás las operaciones del taller.' },
  { selector: '[data-tour="asistente"]', titulo: 'AutoAdmin IA', texto: 'El asistente administrativo puede ayudarte a consultar información y orientarte en tareas del sistema, según los permisos de tu cuenta.' },
  { selector: '[data-tour="tema"]', titulo: 'Personaliza la apariencia', texto: 'Puedes alternar entre modo claro y oscuro. La preferencia se conserva al navegar por la aplicación.' }
]

export default function TutorialInteractivo({ user }) {
  const [activo, setActivo] = useState(false)
  const [indice, setIndice] = useState(0)
  const [rect, setRect] = useState(null)
  const pasos = useMemo(() => PASOS.filter((p) => {
    if (p.selector === '[data-tour="asistente"]') return ['administrador', 'secretaria'].includes(String(user?.rol || '').toLowerCase())
    return true
  }), [user])
  const paso = pasos[indice]

  const iniciar = () => { setIndice(0); setActivo(true) }
  const cerrar = (completado = false) => {
    setActivo(false)
    if (completado) {
      try { localStorage.setItem(`autoadmin_tutorial_visto_${String(user?.rol || 'usuario').toLowerCase()}`, 'true') } catch {}
    }
  }

  useEffect(() => {
    if (!user) return
    const clave = `autoadmin_tutorial_visto_${String(user?.rol || 'usuario').toLowerCase()}`
    try {
      if (localStorage.getItem(clave) !== 'true') {
        const timer = setTimeout(() => setActivo(true), 900)
        return () => clearTimeout(timer)
      }
    } catch {}
  }, [user])

  useEffect(() => {
    if (!activo || !paso) return
    const actualizar = () => {
      const el = document.querySelector(paso.selector)
      if (!el) { setRect(null); return }
      const r = el.getBoundingClientRect()
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height })
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
    const timer = setTimeout(actualizar, 80)
    window.addEventListener('resize', actualizar)
    window.addEventListener('scroll', actualizar, true)
    return () => { clearTimeout(timer); window.removeEventListener('resize', actualizar); window.removeEventListener('scroll', actualizar, true) }
  }, [activo, indice, paso])

  useEffect(() => {
    if (!activo) return
    const tecla = (e) => {
      if (e.key === 'Escape') cerrar(false)
      if (e.key === 'ArrowRight') setIndice((v) => Math.min(v + 1, pasos.length - 1))
      if (e.key === 'ArrowLeft') setIndice((v) => Math.max(v - 1, 0))
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [activo, pasos.length])

  return <>
    <button type="button" onClick={iniciar} title="Iniciar tutorial" aria-label="Iniciar tutorial de AutoAdmin" style={{ position: 'fixed', left: 18, bottom: 18, zIndex: 1200, display: 'flex', alignItems: 'center', gap: 8, padding: '11px 15px', border: '1px solid #2563eb', borderRadius: 12, background: '#1d4ed8', color: '#fff', fontWeight: 700, cursor: 'pointer', boxShadow: '0 5px 18px #0f172a33' }}><BookOpen size={17}/> Tutorial</button>
    {activo && paso && <div style={{ position: 'fixed', inset: 0, zIndex: 2000 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(2, 6, 23, .70)', backdropFilter: 'blur(1px)' }} />
      {rect && <div aria-hidden="true" style={{ position: 'fixed', top: Math.max(4, rect.top - 7), left: Math.max(4, rect.left - 7), width: Math.max(0, rect.width + 14), height: Math.max(0, rect.height + 14), border: '2px solid #60a5fa', borderRadius: 13, boxShadow: '0 0 0 9999px rgba(2,6,23,.70), 0 0 22px #60a5fa88', pointerEvents: 'none', transition: 'all .2s ease' }} />}
      <section role="dialog" aria-modal="true" aria-labelledby="tour-titulo" style={{ position: 'absolute', left: '50%', bottom: 'max(22px, env(safe-area-inset-bottom))', transform: 'translateX(-50%)', width: 'min(520px, calc(100% - 28px))', background: '#fff', color: '#0f172a', borderRadius: 18, padding: 22, boxShadow: '0 20px 60px #0006' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}><span style={{ color: '#2563eb', fontSize: 12, fontWeight: 800, letterSpacing: '.08em' }}>RECORRIDO GUIADO · {indice + 1}/{pasos.length}</span><button type="button" onClick={() => cerrar(false)} aria-label="Cerrar tutorial" style={{ border: 0, background: 'transparent', cursor: 'pointer', color: '#64748b', padding: 5 }}><X size={20}/></button></div>
        <div style={{ height: 5, background: '#e2e8f0', borderRadius: 9, margin: '13px 0 17px', overflow: 'hidden' }}><div style={{ height: '100%', width: `${((indice + 1) / pasos.length) * 100}%`, background: '#2563eb', transition: 'width .2s' }}/></div>
        <h2 id="tour-titulo" style={{ fontSize: 21, fontWeight: 800, margin: '0 0 8px' }}>{paso.titulo}</h2><p style={{ color: '#475569', fontSize: 14, lineHeight: 1.65, margin: 0 }}>{paso.texto}</p>
        {!rect && <p style={{ color: '#b45309', fontSize: 12, margin: '10px 0 0' }}>Este elemento no está visible en esta pantalla. Puedes continuar con el recorrido.</p>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 20 }}><button type="button" onClick={iniciar} style={{ display: 'flex', alignItems: 'center', gap: 6, border: 0, background: 'transparent', color: '#64748b', cursor: 'pointer', fontWeight: 600, padding: 8 }}><RotateCcw size={15}/> Reiniciar</button><div style={{ display: 'flex', gap: 8 }}><button type="button" disabled={indice === 0} onClick={() => setIndice((v) => v - 1)} style={{ padding: '10px 13px', border: '1px solid #cbd5e1', borderRadius: 9, background: '#fff', color: '#334155', cursor: indice === 0 ? 'not-allowed' : 'pointer', opacity: indice === 0 ? .45 : 1 }}><ChevronLeft size={17}/></button><button type="button" onClick={() => indice === pasos.length - 1 ? cerrar(true) : setIndice((v) => v + 1)} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '10px 16px', border: 0, borderRadius: 9, background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{indice === pasos.length - 1 ? 'Finalizar' : 'Siguiente'} {indice !== pasos.length - 1 && <ChevronRight size={17}/>}</button></div></div>
      </section>
    </div>}
  </>
}
