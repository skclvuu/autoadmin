import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'

const CAMPOS = [
  ['nombre', 'Nombre del taller', 80],
  ['rut', 'RUT', 12],
  ['telefono', 'Teléfono o WhatsApp', 30],
  ['email', 'Correo de contacto', 120],
  ['direccion', 'Dirección', 150],
  ['comuna', 'Comuna', 80]
]

const caja = {
  background: 'var(--bg-card)', border: '1px solid var(--border-color)',
  borderRadius: 12, padding: 20
}
const control = {
  width: '100%', boxSizing: 'border-box', padding: '10px 12px', marginTop: 4,
  borderRadius: 8, border: '1px solid var(--border-color)',
  background: 'transparent', color: 'var(--text-main)', fontSize: 14
}
const boton = {
  padding: '10px 16px', borderRadius: 8, border: '1px solid var(--border-color)',
  background: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 600
}

export default function ConfiguracionTaller({ onVolver }) {
  const [datos, setDatos] = useState({})
  const [cargado, setCargado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState('')

  useEffect(() => {
    fetch('/api/taller')
      .then(async (res) => {
        const json = await res.json()
        if (!res.ok) throw new Error(json.error)
        setDatos(json)
        setCargado(true)
      })
      .catch(() => setMensaje('No se pudieron cargar los datos. Vuelve a entrar para reintentar.'))
  }, [])

  const cambiar = (campo, valor) => {
    setDatos((d) => ({ ...d, [campo]: valor }))
    setMensaje('')
  }

  const elegirLogo = (e) => {
    const archivo = e.target.files[0]
    e.target.value = ''
    if (!archivo) return
    if (!['image/png', 'image/jpeg'].includes(archivo.type) || archivo.size > 500 * 1024) {
      setMensaje('El logo debe ser PNG o JPG de hasta 500 KB.')
      return
    }
    const lector = new FileReader()
    lector.onload = () => cambiar('logo', lector.result)
    lector.readAsDataURL(archivo)
  }

  const guardar = async (e) => {
    e.preventDefault()
    setGuardando(true)
    try {
      const res = await fetch('/api/taller', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setDatos(json)
      setMensaje('Cambios guardados.')
    } catch (error) {
      setMensaje(error.message || 'No se pudieron guardar los cambios.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: 20, color: 'var(--text-main)' }}>
      <button type="button" style={{ ...boton, display: 'flex', gap: 8, alignItems: 'center' }} onClick={onVolver}>
        <ArrowLeft size={16} /> Volver al inicio
      </button>
      <h1 style={{ fontSize: 24 }}>Mi taller</h1>
      <p style={{ color: 'var(--text-muted)' }}>Estos datos aparecen en tus cotizaciones.</p>

      {/* Vista previa del encabezado de la cotización */}
      <div style={{ ...caja, display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16, overflowWrap: 'anywhere' }}>
        {datos.logo && <img src={datos.logo} alt="Logo del taller" style={{ width: 64, height: 64, objectFit: 'contain' }} />}
        <div>
          <strong style={{ fontSize: 18 }}>{datos.nombre || 'Nombre del taller'}</strong>
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {[datos.rut, datos.telefono, datos.email].filter(Boolean).join(' | ')}
            <br />
            {[datos.direccion, datos.comuna].filter(Boolean).join(', ')}
          </div>
        </div>
      </div>

      <form onSubmit={guardar} style={{ ...caja, display: 'grid', gap: 14 }}>
        <label>
          Logo (PNG o JPG, máximo 500 KB)
          <input type="file" accept="image/png,image/jpeg" onChange={elegirLogo} style={control} />
        </label>
        {datos.logo && (
          <button type="button" style={boton} onClick={() => cambiar('logo', null)}>Quitar logo</button>
        )}
        {CAMPOS.map(([campo, etiqueta, max]) => (
          <label key={campo}>
            {etiqueta}
            <input
              type={campo === 'email' ? 'email' : 'text'}
              value={datos[campo] || ''}
              maxLength={max}
              required={campo === 'nombre'}
              onChange={(e) => cambiar(campo, e.target.value)}
              style={control}
            />
          </label>
        ))}
        <button type="submit" disabled={!cargado || guardando} style={{ ...boton, background: '#2563eb', color: '#fff' }}>
          {guardando ? 'Guardando...' : 'Guardar cambios'}
        </button>
        <div role="status">{mensaje}</div>
      </form>
    </main>
  )
}
