import { useState, useEffect, useRef } from 'react'
import VehiculoSelect from './VehiculoSelect'

const ESTADOS_COTIZACION = [
  { id: 'Todas', label: 'Todas' },
  { id: 'Borrador', label: 'Borradores' },
  { id: 'Rechazada', label: 'Rechazadas' },
  { id: 'Aprobada', label: 'Aprobadas' },
  { id: 'Emitida', label: 'Emitidas' }
]

const ESTADOS_EDITABLES = ['Borrador', 'Emitida', 'Aprobada', 'Rechazada']

const montoDeTexto = (texto) => Number(String(texto || '').replace(/[^0-9]/g, '')) || 0

// Mismo formato que arma la creación y que leen el PDF y el correo:
// SERVICIO | MO: $x | Repuestos: $y | Otros: $z | Nota: ...
// (se cambia "|" por "/" dentro de los textos para no romper el formato)
const armarDetalleCotizacion = ({ servicio, mano_obra, repuestos, otros, nota }) =>
  `${String(servicio || '').replace(/\|/g, '/').trim().toUpperCase()} | MO: $${Number(mano_obra) || 0} | Repuestos: $${Number(repuestos) || 0} | Otros: $${Number(otros) || 0} | Nota: ${String(nota || '').replace(/\|/g, '/').trim()}`

// Lee el texto de "detalle" y lo devuelve en campos editables.
// aproximado = la cotización no traía desglose (texto libre): se deja el neto en "Otros".
function parsearDetalleParaEditar(coti) {
  const campos = { servicio: '', mano_obra: '', repuestos: '', otros: '', nota: '' }
  const partes = String(coti.detalle || '').split('|').map((p) => p.trim()).filter(Boolean)

  partes.forEach((parte, indice) => {
    if (/^mo\s*:/i.test(parte)) campos.mano_obra = montoDeTexto(parte) || ''
    else if (/^repuestos\s*:/i.test(parte)) campos.repuestos = montoDeTexto(parte) || ''
    else if (/^otros\s*:/i.test(parte)) campos.otros = montoDeTexto(parte) || ''
    else if (/^nota\s*:/i.test(parte)) campos.nota = parte.replace(/^nota\s*:/i, '').trim()
    else if (indice === 0) campos.servicio = parte
  })

  const suma = (Number(campos.mano_obra) || 0) + (Number(campos.repuestos) || 0) + (Number(campos.otros) || 0)
  let aproximado = false
  if (suma === 0 && Number(coti.total) > 0) {
    campos.otros = Math.round(Number(coti.total) / 1.19)
    aproximado = true
  }
  return { campos, aproximado }
}

export default function Cotizaciones({ seccionActiva = 'nueva' }) {
  const [cotizaciones, setCotizaciones] = useState([])
  const [vehiculos, setVehiculos] = useState([])
  const [cargando, setCargando] = useState(true)

  const [formulario, setFormulario] = useState({
    id_vehiculo: '',
    fecha: new Date().toISOString().split('T')[0],
    servicio: '',
    mano_obra: '',
    repuestos: '',
    otros: '',
    detalle: '',
    estado: 'Emitida'
  })

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Todas')
  const [paginaActual, setPaginaActual] = useState(1)
  const registrosPorPagina = 20

  // Envío de cotizaciones por correo + aviso no invasivo
  const [enviandoId, setEnviandoId] = useState(null)
  const [notificacion, setNotificacion] = useState(null)
  const temporizadorAviso = useRef(null)

  // Edición completa de una cotización existente
  const [cotiEditando, setCotiEditando] = useState(null)
  const [formEdicion, setFormEdicion] = useState(null)
  const [guardandoEdicion, setGuardandoEdicion] = useState(false)
  const [errorEdicion, setErrorEdicion] = useState('')

  useEffect(() => () => clearTimeout(temporizadorAviso.current), [])

  const cargarDatos = async () => {
    try {
      const resCotizaciones = await fetch('/api/cotizaciones')
      const dataCoti = await resCotizaciones.json()
      setCotizaciones(Array.isArray(dataCoti) ? dataCoti : [])

      const resVehiculos = await fetch('/api/vehiculos')
      const dataVehiculos = await resVehiculos.json()
      setVehiculos(Array.isArray(dataVehiculos) ? dataVehiculos : [])

      setCargando(false)
    } catch (error) {
      console.error('Error conectando al backend:', error)
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  useEffect(() => {
    setPaginaActual(1)
  }, [seccionActiva])

  const manejarCambio = (e) => {
    setFormulario({ ...formulario, [e.target.name]: e.target.value })
  }

  const neto =
    (Number(formulario.mano_obra) || 0) +
    (Number(formulario.repuestos) || 0) +
    (Number(formulario.otros) || 0)
  const iva = Math.round(neto * 0.19)
  const totalEstimado = neto + iva

  const guardarCotizacion = async (e) => {
    e.preventDefault()
    const detalleCompleto = `${formulario.servicio.toUpperCase()} | MO: $${formulario.mano_obra || 0} | Repuestos: $${formulario.repuestos || 0} | Otros: $${formulario.otros || 0} | Nota: ${formulario.detalle}`

    try {
      const respuesta = await fetch('/api/cotizaciones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_vehiculo: formulario.id_vehiculo,
          detalle: detalleCompleto,
          total: totalEstimado,
          estado: formulario.estado || 'Emitida'
        })
      })
      if (respuesta.ok) {
        setFormulario({
          id_vehiculo: '',
          fecha: new Date().toISOString().split('T')[0],
          servicio: '',
          mano_obra: '',
          repuestos: '',
          otros: '',
          detalle: '',
          estado: 'Emitida'
        })
        cargarDatos()
      }
    } catch (error) {
      console.error('Error en POST:', error)
    }
  }

  const cambiarEstadoRapido = async (coti, nuevoEstado) => {
    try {
      await fetch(`/api/cotizaciones/${coti.id_cotizacion}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ detalle: coti.detalle, total: coti.total, estado: nuevoEstado })
      })
      cargarDatos()
    } catch (error) {
      console.error('Error al actualizar estado:', error)
    }
  }

  const abrirEdicion = (coti) => {
    const { campos, aproximado } = parsearDetalleParaEditar(coti)
    setCotiEditando(coti)
    setFormEdicion({
      ...campos,
      id_vehiculo: coti.id_vehiculo ? String(coti.id_vehiculo) : '',
      estado: ESTADOS_EDITABLES.includes(coti.estado) ? coti.estado : 'Borrador',
      aproximado
    })
    setErrorEdicion('')
  }

  const cerrarEdicion = () => {
    if (guardandoEdicion) return
    setCotiEditando(null)
    setFormEdicion(null)
  }

  const manejarCambioEdicion = (e) => {
    const { name, value } = e.target
    setFormEdicion((prev) => ({ ...prev, [name]: value }))
  }

  const guardarEdicion = async (e) => {
    e.preventDefault()
    if (!cotiEditando || !formEdicion || guardandoEdicion) return

    if (!formEdicion.servicio.trim()) {
      setErrorEdicion('Indica el servicio principal.')
      return
    }
    const netoEd =
      (Number(formEdicion.mano_obra) || 0) +
      (Number(formEdicion.repuestos) || 0) +
      (Number(formEdicion.otros) || 0)
    if (netoEd <= 0) {
      setErrorEdicion('Ingresa al menos un monto (mano de obra, repuestos u otros).')
      return
    }

    const cuerpo = {
      detalle: armarDetalleCotizacion(formEdicion),
      total: netoEd + Math.round(netoEd * 0.19),
      estado: formEdicion.estado
    }
    const cambioVehiculo =
      formEdicion.id_vehiculo && String(formEdicion.id_vehiculo) !== String(cotiEditando.id_vehiculo ?? '')
    if (cambioVehiculo) cuerpo.id_vehiculo = Number(formEdicion.id_vehiculo)

    setGuardandoEdicion(true)
    setErrorEdicion('')
    try {
      const res = await fetch(`/api/cotizaciones/${cotiEditando.id_cotizacion}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo)
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorEdicion(data.error || 'No se pudieron guardar los cambios')
        return
      }
      const idGuardado = cotiEditando.id_cotizacion
      setCotiEditando(null)
      setFormEdicion(null)
      await cargarDatos()
      mostrarNotificacion('ok', `Cotización #${idGuardado} actualizada`)
    } catch (error) {
      console.error('Error al editar cotización:', error)
      setErrorEdicion('Error de red al guardar')
    } finally {
      setGuardandoEdicion(false)
    }
  }

  const buscarDatosClienteExtra = async (coti) => {
    const vehLocal = vehiculos.find(
      (v) => String(v.patente || '').trim().toUpperCase() === String(coti.patente || '').trim().toUpperCase()
    )

    let extra = {
      nombre: coti.nombre_cliente || vehLocal?.nombre_cliente || 'Cliente sin registrar',
      rut: coti.rut || coti.cliente_rut || vehLocal?.rut || vehLocal?.cliente_rut || '',
      telefono: coti.telefono || coti.cliente_telefono || vehLocal?.telefono || vehLocal?.cliente_telefono || '',
      email: coti.email || coti.correo || coti.cliente_email || vehLocal?.email || vehLocal?.correo || '',
      direccion: coti.direccion || coti.cliente_direccion || vehLocal?.direccion || vehLocal?.cliente_direccion || ''
    }

    if (coti.patente && (!extra.rut || !extra.telefono || !extra.email)) {
      try {
        const res = await fetch(`/api/patente/${encodeURIComponent(String(coti.patente).trim())}`)
        if (res.ok) {
          const data = await res.json()
          const cli = data?.cliente
          if (cli) {
            extra = {
              nombre: cli.nombre || cli.nombre_razon_social || extra.nombre,
              rut: cli.rut || extra.rut,
              telefono: cli.telefono || extra.telefono,
              email: cli.email || cli.correo || extra.email,
              direccion: cli.direccion || extra.direccion
            }
          }
        }
      } catch {
        // Ignorar si la consulta adicional no responde
      }
    }

    return extra
  }

  const parsearDetalleCotizacion = (coti, netoFallback) => {
    const raw = String(coti.detalle || '').trim()
    const partes = raw.split('|').map((p) => p.trim()).filter(Boolean)

    let servicioPrincipal = 'Servicio automotriz'
    let notaObservacion = ''
    const items = []

    const extraerMonto = (txt) => {
      const limpio = String(txt || '').replace(/[^0-9]/g, '')
      return Number(limpio) || 0
    }

    partes.forEach((parte, index) => {
      if (index === 0 && !parte.includes(':')) {
        servicioPrincipal = parte
        return
      }

      if (/^mo\s*:/i.test(parte)) {
        const val = extraerMonto(parte)
        if (val > 0) {
          items.push({
            descripcion: 'mano de obra',
            cantidad: 1,
            unitario: val,
            subtotal: val
          })
        }
        return
      }

      if (/^repuestos\s*:/i.test(parte)) {
        const val = extraerMonto(parte)
        if (val > 0) {
          items.push({
            descripcion: 'repuestos',
            cantidad: 1,
            unitario: val,
            subtotal: val
          })
        }
        return
      }

      if (/^otros\s*:/i.test(parte)) {
        const val = extraerMonto(parte)
        if (val > 0) {
          items.push({
            descripcion: 'otros costos',
            cantidad: 1,
            unitario: val,
            subtotal: val
          })
        }
        return
      }

      if (/^nota\s*:/i.test(parte)) {
        notaObservacion = parte.replace(/^nota\s*:/i, '').trim()
        return
      }

      if (index === 0) {
        servicioPrincipal = parte
      }
    })

    if (items.length === 0) {
      items.push({
        descripcion: servicioPrincipal || raw || 'Servicio automotriz',
        cantidad: 1,
        unitario: netoFallback,
        subtotal: netoFallback
      })
    }

    return {
      servicioPrincipal: servicioPrincipal.toLowerCase(),
      notaObservacion: notaObservacion || 'Sin observaciones adicionales.',
      items
    }
  }

  const generarPDF = async (coti) => {
    const totalNum = Number(coti.total) || 0
    const netoCalc = Math.round(totalNum / 1.19)
    const ivaCalc = totalNum - netoCalc

    const fechaObj = coti.fecha_emision ? new Date(coti.fecha_emision) : new Date()
    const fechaLarga = Number.isNaN(fechaObj.getTime())
      ? '-'
      : fechaObj.toLocaleDateString('es-CL', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        })

    const clienteExtra = await buscarDatosClienteExtra(coti)
    const { servicioPrincipal, notaObservacion, items } = parsearDetalleCotizacion(coti, netoCalc)
    const logoUrl = `${window.location.origin}/logo-taller.jpeg`

    const filasItemsHtml = items
      .map(
        (it) => `
        <tr>
          <td>${it.descripcion}</td>
          <td class="center">${it.cantidad}</td>
          <td class="right">$${Number(it.unitario).toLocaleString('es-CL')}</td>
          <td class="right bold">$${Number(it.subtotal).toLocaleString('es-CL')}</td>
        </tr>
      `
      )
      .join('')

    const datosClienteHtml = [
      `<div class="meta-item"><strong>Nombre:</strong> ${clienteExtra.nombre || '-'}</div>`,
      clienteExtra.rut ? `<div class="meta-item"><strong>RUT:</strong> ${clienteExtra.rut}</div>` : '',
      clienteExtra.telefono ? `<div class="meta-item"><strong>Teléfono:</strong> ${clienteExtra.telefono}</div>` : '',
      clienteExtra.email ? `<div class="meta-item"><strong>Correo:</strong> ${clienteExtra.email}</div>` : '',
      clienteExtra.direccion ? `<div class="meta-item"><strong>Dirección:</strong> ${clienteExtra.direccion}</div>` : ''
    ]
      .filter(Boolean)
      .join('')

    const html = `
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="UTF-8" />
          <title>Cotización #${coti.id_cotizacion}</title>
          <style>
            @page { size: letter; margin: 10mm 14mm; }
            * { box-sizing: border-box; }
            body {
              font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
              margin: 0;
              padding: 0;
              color: #1e293b;
              background: #ffffff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .sheet {
              width: 100%;
              max-width: 760px;
              margin: 0 auto;
              display: flex;
              flex-direction: column;
              gap: 14px;
            }
            .header-row {
              display: flex;
              justify-content: space-between;
              align-items: flex-start;
              gap: 16px;
              margin-bottom: 10px;
            }
            .brand-left {
              display: flex;
              align-items: flex-start;
              gap: 12px;
            }
            .logo-img {
              width: 76px;
              height: 56px;
              object-fit: cover;
              border-radius: 6px;
              background: #0f172a;
              border: 1px solid #fecaca;
              flex-shrink: 0;
            }
            .brand-name {
              margin: 0;
              font-size: 24px;
              font-weight: 800;
              color: #b91c1c;
              line-height: 1.1;
            }
            .brand-sub {
              margin: 4px 0 2px 0;
              font-size: 12.5px;
              font-weight: 700;
              color: #1e293b;
            }
            .brand-desc {
              margin: 0;
              font-size: 11.5px;
              color: #475569;
            }
            .quote-box {
              width: 230px;
              border: 1.5px solid #dc2626;
              padding: 9px 12px;
              text-align: center;
              background: #ffffff;
              flex-shrink: 0;
            }
            .quote-title {
              font-size: 11px;
              font-weight: 800;
              color: #b91c1c;
              letter-spacing: 0.04em;
            }
            .quote-num {
              font-size: 20px;
              font-weight: 800;
              color: #dc2626;
              margin: 3px 0;
            }
            .quote-note {
              font-size: 9.5px;
              font-weight: 700;
              color: #b91c1c;
              letter-spacing: 0.03em;
            }
            .divider {
              border: none;
              border-top: 1px solid #fca5a5;
              margin: 0 0 8px 0;
            }
            .date-line {
              text-align: right;
              font-size: 11.5px;
              font-weight: 700;
              color: #0f172a;
              margin-bottom: 14px;
            }
            .two-cols {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 24px;
              margin-bottom: 16px;
            }
            .col-heading {
              margin: 0 0 8px 0;
              font-size: 11.5px;
              font-weight: 800;
              color: #b91c1c;
              text-transform: uppercase;
              letter-spacing: 0.03em;
            }
            .meta-item {
              font-size: 12px;
              color: #1e293b;
              margin-bottom: 4px;
            }
            .meta-item strong {
              color: #0f172a;
            }
            table.items-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 16px;
              border: 1px solid #fecaca;
            }
            table.items-table thead tr.banner-row th {
              background: #991b1b;
              color: #ffffff;
              font-size: 11.5px;
              font-weight: 700;
              text-align: center;
              padding: 7px 10px;
              letter-spacing: 0.04em;
            }
            table.items-table thead tr.cols-row th {
              background: #fef2f2;
              color: #991b1b;
              font-size: 11.5px;
              font-weight: 700;
              padding: 7px 10px;
              border: 1px solid #fecaca;
              text-align: left;
            }
            table.items-table thead tr.cols-row th.center { text-align: center; }
            table.items-table thead tr.cols-row th.right { text-align: right; }
            table.items-table tbody td {
              padding: 8px 10px;
              font-size: 12px;
              border: 1px solid #fecaca;
              color: #1e293b;
            }
            table.items-table tbody td.center { text-align: center; }
            table.items-table tbody td.right { text-align: right; white-space: nowrap; }
            table.items-table tbody td.bold { font-weight: 700; color: #0f172a; }
            .obs-box {
              border: 1px solid #fecaca;
              padding: 12px 16px 18px 16px;
              background: #ffffff;
              margin-bottom: 4px;
              break-inside: avoid;
            }
            .obs-title {
              text-align: center;
              font-size: 11.5px;
              font-weight: 800;
              color: #0f172a;
              margin-bottom: 8px;
              letter-spacing: 0.03em;
            }
            .obs-body {
              margin: 0;
              font-size: 12px;
              color: #1e293b;
              line-height: 1.45;
            }
            .bottom-section {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              gap: 20px;
              padding-top: 8px;
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .legal-note {
              font-size: 11px;
              color: #334155;
              line-height: 1.5;
            }
            .legal-note strong {
              color: #0f172a;
            }
            table.totals-table {
              width: 235px;
              border-collapse: collapse;
              border: 1px solid #fecaca;
              flex-shrink: 0;
            }
            table.totals-table td {
              padding: 7px 11px;
              font-size: 12px;
              border-bottom: 1px solid #fecaca;
              color: #0f172a;
            }
            table.totals-table td.label {
              font-weight: 700;
            }
            table.totals-table td.val {
              text-align: right;
              font-weight: 700;
              white-space: nowrap;
            }
            table.totals-table tr.total-final td {
              background: #991b1b;
              color: #ffffff;
              font-weight: 800;
              font-size: 12.5px;
              border-bottom: none;
            }
          </style>
        </head>
        <body>
          <div class="sheet">
            <div>
              <div class="header-row">
                <div class="brand-left">
                  <img
                    src="${logoUrl}"
                    alt="Logo Taller"
                    class="logo-img"
                    onerror="this.style.display='none'"
                  />
                  <div>
                    <h1 class="brand-name">AutoAdmin</h1>
                    <p class="brand-sub">Taller mecánico</p>
                    <p class="brand-desc">Gestión de servicios automotrices</p>
                  </div>
                </div>

                <div class="quote-box">
                  <div class="quote-title">COTIZACIÓN</div>
                  <div class="quote-num">N° ${coti.id_cotizacion}</div>
                  <div class="quote-note">DOCUMENTO NO TRIBUTARIO</div>
                </div>
              </div>

              <hr class="divider" />
              <div class="date-line">Fecha: ${fechaLarga}</div>

              <div class="two-cols">
                <div>
                  <h3 class="col-heading">DATOS DEL CLIENTE</h3>
                  ${datosClienteHtml}
                </div>

                <div>
                  <h3 class="col-heading">INFORMACIÓN DEL SERVICIO</h3>
                  <div class="meta-item"><strong>Patente:</strong> ${coti.patente || '-'}</div>
                  <div class="meta-item"><strong>Estado:</strong> ${coti.estado || 'Emitida'}</div>
                  <div class="meta-item"><strong>Servicio:</strong> ${servicioPrincipal}</div>
                </div>
              </div>

              <table class="items-table">
                <thead>
                  <tr class="banner-row">
                    <th colspan="4">DETALLE DE ÍTEMS Y SERVICIOS</th>
                  </tr>
                  <tr class="cols-row">
                    <th>Descripción</th>
                    <th class="center" style="width: 110px;">Cantidad</th>
                    <th class="right" style="width: 140px;">Precio unitario</th>
                    <th class="right" style="width: 140px;">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  ${filasItemsHtml}
                </tbody>
              </table>

              <div class="obs-box">
                <div class="obs-title">OBSERVACIONES</div>
                <p class="obs-body">${notaObservacion}</p>
              </div>
            </div>

            <div class="bottom-section">
              <div class="legal-note">
                <div><strong>AutoAdmin - Cotización de servicio</strong></div>
                <div>Documento referencial de presupuesto.</div>
                <div>No constituye factura ni comprobante de pago.</div>
              </div>

              <table class="totals-table">
                <tbody>
                  <tr>
                    <td class="label">MONTO NETO</td>
                    <td class="val">$${netoCalc.toLocaleString('es-CL')}</td>
                  </tr>
                  <tr>
                    <td class="label">IVA 19%</td>
                    <td class="val">$${ivaCalc.toLocaleString('es-CL')}</td>
                  </tr>
                  <tr class="total-final">
                    <td class="label">MONTO TOTAL</td>
                    <td class="val">$${totalNum.toLocaleString('es-CL')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <script>
            window.onload = function() {
              setTimeout(function() { window.print(); }, 250);
            };
          </script>
        </body>
      </html>
    `

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }

  const mostrarNotificacion = (tipo, texto) => {
    clearTimeout(temporizadorAviso.current)
    setNotificacion({ tipo, texto })
    temporizadorAviso.current = setTimeout(() => setNotificacion(null), 5000)
  }

  const enviarPorCorreo = async (coti) => {
    if (enviandoId) return
    setEnviandoId(coti.id_cotizacion)
    try {
      // El servidor usa el correo del cliente registrado en la base de datos
      const res = await fetch(`/api/cotizaciones/${coti.id_cotizacion}/enviar`, {
        method: 'POST'
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.pdfAdjunto === false) {
        mostrarNotificacion(
          'error',
          `Cotización #${coti.id_cotizacion} enviada a ${data.destinatario || 'el cliente'}, pero no se pudo adjuntar el PDF.`
        )
      } else if (res.ok) {
        mostrarNotificacion(
          'ok',
          data.destinatario
            ? `Cotización #${coti.id_cotizacion} y PDF enviados a ${data.destinatario}`
            : `Cotización #${coti.id_cotizacion} y PDF enviados por correo`
        )
      } else {
        mostrarNotificacion(
          'error',
          data.error || 'No se pudo enviar la cotización por correo.'
        )
      }
    } catch {
      mostrarNotificacion('error', 'No se pudo conectar con el servidor para enviar el correo.')
    } finally {
      setEnviandoId(null)
    }
  }

  const normalizarEstado = (valor) => String(valor || '').trim().toLowerCase()

  const coincideFiltroEstado = (estadoItem, filtroId) => {
    if (filtroId === 'Todas') return true
    const e = normalizarEstado(estadoItem)
    const f = normalizarEstado(filtroId)
    return e === f || e.startsWith(f.slice(0, -1))
  }

  const filtradas = cotizaciones.filter((coti) => {
    const pasaEstado = coincideFiltroEstado(coti.estado, filtroEstado)
    const q = busqueda.trim().toLowerCase()
    const pasaBusqueda =
      !q ||
      String(coti.id_cotizacion || '').toLowerCase().includes(q) ||
      String(coti.patente || '').toLowerCase().includes(q) ||
      String(coti.nombre_cliente || '').toLowerCase().includes(q) ||
      String(coti.detalle || '').toLowerCase().includes(q)
    return pasaEstado && pasaBusqueda
  })

  const totalPaginas = Math.ceil(filtradas.length / registrosPorPagina)
  const paginadas = filtradas.slice(
    (paginaActual - 1) * registrosPorPagina,
    paginaActual * registrosPorPagina
  )

  const formatearDinero = (monto) =>
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(monto)

  const obtenerColorEstado = (estado) => {
    switch (normalizarEstado(estado)) {
      case 'emitida':
      case 'emitidas':
        return { bg: '#ffedd5', text: '#c2410c' }
      case 'aprobada':
      case 'aprobadas':
        return { bg: '#dbeafe', text: '#1d4ed8' }
      case 'rechazada':
      case 'rechazadas':
        return { bg: '#fee2e2', text: '#b91c1c' }
      default:
        return { bg: '#f1f5f9', text: '#475569' }
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    marginTop: '6px',
    fontSize: '14px',
    fontFamily: 'inherit',
    color: 'var(--text-main)',
    backgroundColor: 'transparent',
    boxSizing: 'border-box'
  }

  const renderFormularioNueva = () => (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        padding: '24px',
        borderRadius: '12px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        border: '1px solid var(--border-color)',
        marginBottom: '32px'
      }}
    >
      <h3 style={{ margin: '0 0 24px 0', fontSize: '18px', color: 'var(--text-main)' }}>
        Nueva cotización
      </h3>

      <form onSubmit={guardarCotizacion}>
        <div className="grid-2" style={{ marginBottom: '20px' }}>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Vehículo (Cliente)</label>
            <VehiculoSelect
              name="id_vehiculo"
              vehiculos={vehiculos}
              value={formulario.id_vehiculo}
              onChange={manejarCambio}
              required
              style={inputStyle}
              placeholder="Seleccione un vehículo..."
              formato={(v) => `${v.patente} - ${v.nombre_cliente}`}
            />
          </div>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Fecha de cotización</label>
            <input
              type="date"
              name="fecha"
              value={formulario.fecha}
              onChange={manejarCambio}
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Servicio principal</label>
            <input
              type="text"
              name="servicio"
              value={formulario.servicio}
              onChange={manejarCambio}
              placeholder="Ej: Cambio de frenos"
              required
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Mano de obra (Neto)</label>
            <input
              type="number"
              name="mano_obra"
              value={formulario.mano_obra}
              onChange={manejarCambio}
              placeholder="Ej: 25000"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Costo de repuestos (Neto)</label>
            <input
              type="number"
              name="repuestos"
              value={formulario.repuestos}
              onChange={manejarCambio}
              placeholder="Ej: 35000"
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Otros costos (Neto)</label>
            <input
              type="number"
              name="otros"
              value={formulario.otros}
              onChange={manejarCambio}
              placeholder="Ej: 8000"
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ marginBottom: '24px' }}>
          <label style={{ fontSize: '14px', fontWeight: '500' }}>
            Detalle adicional de la cotización
          </label>
          <textarea
            name="detalle"
            value={formulario.detalle}
            onChange={manejarCambio}
            rows="4"
            placeholder="Ej: Se considera cambio de pastillas delanteras..."
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </div>

        <div
          className="total-box"
          style={{
            backgroundColor: 'rgba(148, 163, 184, 0.08)',
            padding: '20px',
            borderRadius: '8px',
            border: '1px solid var(--border-color)',
            marginBottom: '24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div>
            <h4 style={{ margin: '0 0 8px 0', fontSize: '14px', color: 'var(--text-muted)' }}>
              Total estimado (IVA Incluido)
            </h4>
            <p style={{ margin: 0, fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>
              ${totalEstimado.toLocaleString('es-CL')}
            </p>
          </div>
          {totalEstimado > 0 && (
            <div style={{ textAlign: 'right', color: 'var(--text-muted)', fontSize: '14px' }}>
              <div>Neto: ${neto.toLocaleString('es-CL')}</div>
              <div>IVA: ${iva.toLocaleString('es-CL')}</div>
            </div>
          )}
        </div>

        <button
          type="submit"
          style={{
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            padding: '10px 24px',
            borderRadius: '6px',
            fontWeight: '500',
            cursor: 'pointer'
          }}
        >
          Guardar cotización
        </button>
      </form>
    </div>
  )

  const renderTablaCotizaciones = (conFiltrosEstado = false) => (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        padding: '24px',
        borderRadius: '12px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        border: '1px solid var(--border-color)'
      }}
    >
      <div className="header-flex" style={{ marginBottom: conFiltrosEstado ? '18px' : '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>
            {conFiltrosEstado ? 'Todas las cotizaciones' : 'Cotizaciones registradas'}
          </h3>
          <span
            style={{
              backgroundColor: '#eff6ff',
              color: '#1d4ed8',
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: '600'
            }}
          >
            {filtradas.length} {filtradas.length === 1 ? 'resultado' : 'resultados'}
          </span>
        </div>
        <div className="search-box">
          <input
            type="text"
            placeholder="Buscar patente o cliente..."
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPaginaActual(1)
            }}
            style={{ ...inputStyle, marginTop: 0, borderColor: '#38bdf8' }}
          />
        </div>
      </div>

      {conFiltrosEstado && (
        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '22px',
            paddingBottom: '16px',
            borderBottom: '1px solid var(--border-color)'
          }}
        >
          {ESTADOS_COTIZACION.map((est) => {
            const activo = filtroEstado === est.id
            const cantidad = cotizaciones.filter((c) => coincideFiltroEstado(c.estado, est.id)).length

            return (
              <button
                key={est.id}
                type="button"
                onClick={() => {
                  setFiltroEstado(est.id)
                  setPaginaActual(1)
                }}
                style={{
                  padding: '7px 14px',
                  borderRadius: '999px',
                  border: activo ? '1px solid #2563eb' : '1px solid var(--border-color)',
                  backgroundColor: activo ? '#2563eb' : 'transparent',
                  color: activo ? '#ffffff' : 'var(--text-main)',
                  fontSize: '13px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <span>{est.label}</span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '1px 7px',
                    borderRadius: '999px',
                    backgroundColor: activo ? 'rgba(255,255,255,0.2)' : 'rgba(148,163,184,0.18)',
                    color: activo ? '#ffffff' : 'var(--text-muted)'
                  }}
                >
                  {cantidad}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {cargando ? (
        <p style={{ color: 'var(--text-muted)' }}>Cargando cotizaciones...</p>
      ) : (
        <>
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', marginBottom: '24px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '14px' }}>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Nº</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Patente</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Cliente</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '30%' }}>Detalle</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Total</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600' }}>Estado</th>
                  <th style={{ padding: '0 8px 16px 8px', fontWeight: '600', width: '180px' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {paginadas.length > 0 ? (
                  paginadas.map((coti) => {
                    const colores = obtenerColorEstado(coti.estado)
                    return (
                      <tr key={coti.id_cotizacion} style={{ borderBottom: '1px solid var(--border-color)', fontSize: '14px' }}>
                        <td style={{ padding: '16px 8px', fontWeight: '500' }}>#{coti.id_cotizacion}</td>
                        <td style={{ padding: '16px 8px', fontWeight: '600' }}>{coti.patente}</td>
                        <td style={{ padding: '16px 8px' }}>{coti.nombre_cliente}</td>
                        <td style={{ padding: '16px 8px' }}>{coti.detalle}</td>
                        <td style={{ padding: '16px 8px', fontWeight: '600' }}>{formatearDinero(coti.total)}</td>

                        <td style={{ padding: '16px 8px' }}>
                          <select
                            value={coti.estado || 'Borrador'}
                            onChange={(e) => cambiarEstadoRapido(coti, e.target.value)}
                            title="Haz clic para cambiar estado"
                            style={{
                              backgroundColor: colores.bg,
                              color: colores.text,
                              padding: '4px 8px',
                              borderRadius: '20px',
                              border: 'none',
                              fontSize: '12px',
                              fontWeight: '700',
                              cursor: 'pointer',
                              outline: 'none'
                            }}
                          >
                            <option value="Borrador">Borrador</option>
                            <option value="Emitida">Emitida</option>
                            <option value="Aprobada">Aprobada</option>
                            <option value="Rechazada">Rechazada</option>
                          </select>
                        </td>

                        <td style={{ padding: '16px 8px' }}>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => abrirEdicion(coti)}
                              title="Editar cotización"
                              style={{ backgroundColor: '#059669', color: 'white', border: 'none', padding: '8px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => generarPDF(coti)}
                              title="Generar PDF"
                              style={{ backgroundColor: '#ef4444', color: 'white', border: 'none', padding: '4px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: 'bold' }}
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => enviarPorCorreo(coti)}
                              disabled={enviandoId === coti.id_cotizacion}
                              title="Enviar por correo al cliente"
                              style={{ backgroundColor: '#3b82f6', color: 'white', border: 'none', padding: '8px 10px', borderRadius: '4px', cursor: enviandoId === coti.id_cotizacion ? 'wait' : 'pointer', opacity: enviandoId === coti.id_cotizacion ? 0.7 : 1, fontSize: '11px', fontWeight: 'bold' }}
                            >
                              {enviandoId === coti.id_cotizacion ? 'Enviando…' : 'Email'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan="7" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No se encontraron cotizaciones.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPaginaActual(num)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '6px',
                    border: num === paginaActual ? 'none' : '1px solid var(--border-color)',
                    backgroundColor: num === paginaActual ? '#2563eb' : 'transparent',
                    color: num === paginaActual ? 'white' : 'var(--text-main)',
                    cursor: 'pointer',
                    fontWeight: '500'
                  }}
                >
                  {num}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )

  const modalEdicion = cotiEditando && formEdicion && (() => {
    const netoEd =
      (Number(formEdicion.mano_obra) || 0) +
      (Number(formEdicion.repuestos) || 0) +
      (Number(formEdicion.otros) || 0)
    const ivaEd = Math.round(netoEd * 0.19)
    return (
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 900,
          backgroundColor: 'rgba(0,0,0,0.55)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}
      >
        <form
          onSubmit={guardarEdicion}
          style={{
            width: '100%',
            maxWidth: '640px',
            maxHeight: '92vh',
            overflowY: 'auto',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '24px',
            boxSizing: 'border-box'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>
              Editar cotización #{cotiEditando.id_cotizacion}
            </h3>
            <button
              type="button"
              onClick={cerrarEdicion}
              aria-label="Cerrar"
              style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '22px', cursor: 'pointer', lineHeight: 1 }}
            >
              ×
            </button>
          </div>

          {formEdicion.aproximado && (
            <p style={{ margin: '0 0 16px 0', padding: '10px 12px', borderRadius: '8px', fontSize: '13px', backgroundColor: 'rgba(245, 158, 11, 0.12)', color: 'var(--text-main)' }}>
              Esta cotización no tenía desglose de montos: el neto quedó en "Otros". Repártelo entre mano de obra, repuestos y otros si quieres.
            </p>
          )}

          <div style={{ marginBottom: '16px' }}>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Vehículo (Cliente)</label>
            <VehiculoSelect
              name="id_vehiculo"
              vehiculos={vehiculos}
              value={formEdicion.id_vehiculo}
              onChange={manejarCambioEdicion}
              style={inputStyle}
              placeholder="Seleccione un vehículo..."
              formato={(v) => `${v.patente} - ${v.nombre_cliente}`}
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Servicio principal</label>
            <input
              type="text"
              name="servicio"
              value={formEdicion.servicio}
              onChange={manejarCambioEdicion}
              required
              style={inputStyle}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '16px', marginBottom: '16px' }}>
            {[
              ['mano_obra', 'Mano de obra ($)'],
              ['repuestos', 'Repuestos ($)'],
              ['otros', 'Otros ($)']
            ].map(([nombre, etiqueta]) => (
              <div key={nombre}>
                <label style={{ fontSize: '14px', fontWeight: '500' }}>{etiqueta}</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  name={nombre}
                  value={formEdicion[nombre]}
                  onChange={manejarCambioEdicion}
                  style={inputStyle}
                />
              </div>
            ))}
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Detalle adicional</label>
            <textarea
              name="nota"
              value={formEdicion.nota}
              onChange={manejarCambioEdicion}
              rows="3"
              style={{ ...inputStyle, resize: 'vertical' }}
            />
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ fontSize: '14px', fontWeight: '500' }}>Estado</label>
            <select name="estado" value={formEdicion.estado} onChange={manejarCambioEdicion} style={inputStyle}>
              {ESTADOS_EDITABLES.map((est) => (
                <option key={est} value={est}>{est}</option>
              ))}
            </select>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              padding: '14px 16px',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              backgroundColor: 'rgba(148, 163, 184, 0.08)',
              marginBottom: '16px'
            }}
          >
            <div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Total (IVA incluido)</div>
              <div style={{ fontSize: '26px', fontWeight: 'bold', color: 'var(--text-main)' }}>
                ${(netoEd + ivaEd).toLocaleString('es-CL')}
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: '13px', color: 'var(--text-muted)' }}>
              <div>Neto: ${netoEd.toLocaleString('es-CL')}</div>
              <div>IVA: ${ivaEd.toLocaleString('es-CL')}</div>
            </div>
          </div>

          {errorEdicion && (
            <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#dc2626' }}>{errorEdicion}</p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              onClick={cerrarEdicion}
              disabled={guardandoEdicion}
              style={{ padding: '10px 18px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--text-main)', cursor: 'pointer', fontWeight: '600' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardandoEdicion}
              style={{ padding: '10px 18px', borderRadius: '8px', border: 'none', backgroundColor: guardandoEdicion ? '#64748b' : '#2563eb', color: '#ffffff', cursor: guardandoEdicion ? 'wait' : 'pointer', fontWeight: '700' }}
            >
              {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    )
  })()

  const avisoFlotante = notificacion && (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        right: '24px',
        bottom: '24px',
        zIndex: 1000,
        maxWidth: '380px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px 16px',
        borderRadius: '10px',
        fontSize: '14px',
        fontWeight: '500',
        boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
        backgroundColor: notificacion.tipo === 'ok' ? '#dcfce7' : '#fee2e2',
        border: `1px solid ${notificacion.tipo === 'ok' ? '#86efac' : '#fca5a5'}`,
        color: notificacion.tipo === 'ok' ? '#166534' : '#991b1b'
      }}
    >
      <span style={{ flex: 1 }}>{notificacion.texto}</span>
      <button
        type="button"
        onClick={() => setNotificacion(null)}
        aria-label="Cerrar aviso"
        style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: '16px', lineHeight: 1 }}
      >
        ×
      </button>
    </div>
  )

  if (seccionActiva === 'todas') {
    return (
      <>
        {avisoFlotante}
        {modalEdicion}
        <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
          Consulta y seguimiento de cotizaciones por estado en AutoAdmin
        </p>
        {renderTablaCotizaciones(true)}
      </>
    )
  }

  return (
    <>
      <p style={{ color: 'var(--text-muted)', margin: '0 0 32px 0' }}>
        Creación de cotizaciones para servicios y reparaciones del taller
      </p>
      {renderFormularioNueva()}
      {renderTablaCotizaciones(false)}
      {avisoFlotante}
      {modalEdicion}
    </>
  )
}