'use strict';
// AutoAdmin IA: consultas de solo lectura, SQL predefinido y aislado por taller.
const express = require('express');
const db = require('../db');
const { parsearDetalle } = require('../pdfCotizacion');
const { limiteIA } = require('../middlewares/seguridad');
const router = express.Router();
const sesiones = new Map();
const MAX_SESIONES = 400;
const OPS = ['listar','detalle','mayor','menor','ranking','contar','sumar','promedio'];
const AREAS = ['cotizaciones','ordenes','vehiculos','clientes','mecanicos','repuestos'];
const DIM = ['marca','modelo','vehiculo','cliente','mecanico','estado','mes','repuesto'];
const FORMATO = n => '$' + Number(n || 0).toLocaleString('es-CL', {maximumFractionDigits:0});
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const rol = req => req.usuario?.rol === 'Admin' ? 'Administrador' : String(req.usuario?.rol || '');
const can = (req,area) => area === 'mecanicos' ? rol(req) === 'Administrador' : area === 'cotizaciones' || area === 'clientes' ? ['Administrador','Recepción'].includes(rol(req)) : ['Administrador','Recepción','Mecánico'].includes(rol(req));
const STOCK_CRITICO = 'COALESCE(r.stock_actual, 0) <= COALESCE(r.stock_minimo, 0)';
function consultaAlertas(pregunta, previo) {
  const t = norm(pregunta);
  const inventario = /inventario|repuesto|stock|bodega|existencias/.test(t);
  const alerta = /alerta|critic|agotad|bajo(?:s)? (?:el )?minimo|stock bajo|stock minimo|sin stock|poco stock|requiere.*atencion|urgente|prioridad/.test(t);
  const continuacion = previo?.area === 'repuestos' && !/vehiculo|patente|seguridad|cotiza|orden|cliente|mecanic/.test(t);
  if (!(alerta && (inventario || continuacion || /^(?:dime |muestra(?:me)? |solo |y |las |los )*(?:alertas|criticos|agotados)[?.! ]*$/.test(t)))) return null;
  return {area:'repuestos', operacion:/cuant[oa]s?|cantidad|numero de/.test(t)?'contar':'listar',
    soloCritico:true, soloAgotado:/agotad|sin stock/.test(t) && !/critic|bajo(?:s)? (?:el )?minimo/.test(t), offset:0};
}
const key = req => `${req.usuario?.id_taller}:${req.usuario?.id_usuario}`;
function remember(req, spec) { const k=key(req); sesiones.delete(k); sesiones.set(k,{spec,updated:Date.now()}); if(sesiones.size>MAX_SESIONES) sesiones.delete(sesiones.keys().next().value); }
function guess(pregunta, previo) {
  const t=norm(pregunta);
  const area= /cotiza|presupuesto/.test(t)?'cotizaciones': /repuesto|stock|inventario/.test(t)?'repuestos': /mecanic|trabajador|personal/.test(t)?'mecanicos': /cliente|propietario/.test(t)?'clientes': /vehiculo|auto|patente|marca|modelo/.test(t)?'vehiculos': /orden|trabajo|reparacion|falla|ingreso/.test(t)?'ordenes': previo?.area || 'ordenes';
  let operacion = /mas car[ao]|mayor (precio|valor|monto|cotiza)|mas alt[ao]|de mayor valor|mas costoso/.test(t)?'mayor': /mas barat[ao]|menor (precio|valor|monto)|de menor valor/.test(t)?'menor': /promedio|media/.test(t)?'promedio': /cuanto sum|suma|monto total|valor total|total acumulado/.test(t)?'sumar': /ranking|top |cuales.*mas|que marca.*mas|que modelo.*mas|quien.*mas|frecuen|mas fallas|mas reparaciones|mas ordenes/.test(t)?'ranking': /cuant[oa]s?\b|cantidad|numero de/.test(t)?'contar': /detalle|numero\s*#?\s*\d+|n[°º.]\s*\d+/.test(t)?'detalle':'listar';
  let dimension = /marca/.test(t)?'marca': /modelo/.test(t)?'modelo': /mecanic|trabajador/.test(t)?'mecanico': /cliente/.test(t)?'cliente': /estado/.test(t)?'estado': /mes/.test(t)?'mes': 'marca';
  if (/falla|reparacion|orden/.test(t) && /marca|modelo/.test(t)) return {area:'ordenes',operacion:'ranking',dimension: /modelo/.test(t)?'modelo':'marca'};
  if (/marca.*mas|modelo.*mas/.test(t)) return {area:'ordenes',operacion:'ranking',dimension};
  if (/cotiza/.test(t) && /mas car|mayor|mas barat|menor/.test(t)) return {area:'cotizaciones',operacion: /mas barat|menor/.test(t)?'menor':'mayor',dimension:'marca'};
  const otMatch=t.match(/(?:orden|ot|n[°º.]|numero)\s*(?:de trabajo)?\s*(?:n[°º.]\s*)?#?\s*(\d+)\b/);
  const cotMatch=t.match(/(?:cotizacion|presupuesto)\s*(?:n[°º.]\s*)?#?\s*(\d+)\b/);
  if(otMatch) return {area:'ordenes',operacion:'detalle',id:Number(otMatch[1])};
  if(cotMatch) return {area:'cotizaciones',operacion:'detalle',id:Number(cotMatch[1])};
  const patenteMatch=t.match(/\b([a-z]{2}[- ]?[a-z]{2}[- ]?\d{2}|[a-z]{2}[- ]?\d{2}[- ]?\d{2})\b/i);
  if(patenteMatch && /patente|vehiculo|orden|trabajo|historial/.test(t)) return {area:/orden|trabajo|historial/.test(t)?'ordenes':'vehiculos',operacion:'listar',patente:patenteMatch[1].toUpperCase()};
  if (previo && /siguientes|otra pagina|mas resultados/.test(t)) return {...previo,operacion:'listar',offset:(Number(previo.offset)||0)+(Number(previo.limite)||20)};
  if (previo?.marcaSeleccionada && /esa marca|de esa marca|sus modelos|esos autos/.test(t)) return {...previo,area:/orden|trabajo|reparacion/.test(t)?'ordenes':'ordenes',operacion:/modelo/.test(t)?'ranking':'listar',dimension:/modelo/.test(t)?'modelo':'marca',marca:previo.marcaSeleccionada,offset:0};
  if (/^y\b|^de es[ao]s|^muestrame es[ao]s|^que trabajos/.test(t) && previo) return {...previo,operacion:/detalle|trabajo|orden/.test(t)?'listar':previo.operacion,offset:0};
  return {area,operacion,dimension};
}
// Reglas fijas que se aplican siempre, responda o no Gemini
function ajustar(spec, pregunta) {
  const t=norm(pregunta);
  if(/vehiculo|auto|patente/.test(t) && /(ingresado|venido|entrado) mas/.test(t)) return {area:'ordenes',operacion:'ranking',dimension:'vehiculo'};
  if(/ingresamos|ingresos|facturamos|facturacion|ganamos|ganancia/.test(t)) Object.assign(spec,{area:'ordenes',operacion:'sumar'});
  const estados = spec.area==='ordenes' ? {pendiente:'pend','en proceso':'proces',terminad:'termin','ordenes ingresadas':'ingresad'}
    : spec.area==='cotizaciones' ? {aprobad:'aprobad',rechazad:'rechazad',emitid:'emitid',borrador:'borrador'} : {};
  for(const [palabra,estado] of Object.entries(estados)) if(t.includes(palabra)) spec.estado=estado;
  const hoy=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
  if(/este mes/.test(t)) Object.assign(spec,{desde:hoy.slice(0,8)+'01',hasta:hoy});
  else if(/\bhoy\b/.test(t)) Object.assign(spec,{desde:hoy,hasta:hoy});
  const stock=/stock\b.*?\bdel?\s+(.+?)\s*\??$/i.exec(pregunta);
  if(spec.area==='repuestos' && stock && !/repuestos|inventario|critico|cr\u00edtico/i.test(stock[1])) Object.assign(spec,{operacion:'listar',nombre:stock[1]});
  return spec;
}
let ai=null;
async function interpret(pregunta, previo) {
  const alerta = consultaAlertas(pregunta, previo);
  if (alerta) return alerta;
  if (previo?.soloCritico && /siguientes|otra pagina|mas resultados/.test(norm(pregunta))) return {...previo,operacion:'listar',offset:(Number(previo.offset)||0)+(Number(previo.limite)||20)};
  const fallback=guess(pregunta,previo);
  const x=norm(pregunta);
  // No delegar superlativos financieros a IA: son operaciones inequívocas.
  if (/cotiza|presupuesto/.test(x) && /mas car|mayor (precio|valor|monto)|mas barat|menor (precio|valor|monto)/.test(x)) return {...fallback,area:'cotizaciones',operacion:/mas barat|menor/.test(x)?'menor':'mayor'};
  if (!process.env.GEMINI_API_KEY) return fallback;
  try {
    if (!ai) { const {GoogleGenAI}=await import('@google/genai'); ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY}); }
    const prompt=`Eres SOLO un clasificador de consultas del taller. Devuelve exclusivamente JSON válido, sin markdown, sin SQL. Opciones: area=${AREAS.join('|')}; operacion=${OPS.join('|')}; dimension=${DIM.join('|')}. Campos opcionales: id (entero), patente (texto), marca (texto), modelo (texto), estado (texto), nombre (texto), desde (YYYY-MM-DD), hasta (YYYY-MM-DD), limite (entero 1 a 50). Reglas: "cotización más cara" = {"area":"cotizaciones","operacion":"mayor"}, NUNCA sumar; "qué marca presenta más fallas" = {"area":"ordenes","operacion":"ranking","dimension":"marca"} (cantidad de órdenes registradas, no diagnóstico de fiabilidad); "muéstrame órdenes" = listar. "¿Cuánto suman...?"=sumar. Para seguimientos usa contexto anterior; mantén filtros pertinentes. No inventes valores o filtros ausentes. No incluyas identificadores del taller ni usuario. Fecha actual en Chile: ${new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}. Contexto anterior: ${JSON.stringify(previo||null)}. Pregunta: ${JSON.stringify(pregunta)}`;
    const ctrl = new AbortController(); const timer=setTimeout(()=>ctrl.abort(),12000);
    let r;
    try {r=await ai.models.generateContent({model:process.env.GEMINI_MODEL||'gemini-2.5-flash',contents:prompt,config:{temperature:0,responseMimeType:'application/json',maxOutputTokens:450,abortSignal:ctrl.signal}});} finally {clearTimeout(timer);}
    const parsed=JSON.parse(String(r.text||'').replace(/^```(?:json)?\s*|\s*```$/g,''));
    if(!AREAS.includes(parsed.area)||!OPS.includes(parsed.operacion)) return fallback;
    return {...parsed,dimension:DIM.includes(parsed.dimension)?parsed.dimension:'marca'};
  } catch(e){console.warn('AutoAdmin IA clasificación fallback:',e.message);return fallback;}
}
function filters(spec, cols, params) {
  let s='';
  const add=(sql,val)=>{params.push(val);s+=` AND ${sql.replace('?',`$${params.length}`)}`;};
  if(spec.id && Number.isSafeInteger(Number(spec.id)) && Number(spec.id)>0 && cols.id) add(`${cols.id} = ?`,Number(spec.id));
  if(spec.patente && cols.patente) add(`UPPER(REPLACE(REPLACE(${cols.patente},'-',''),' ','')) = ?`,String(spec.patente).replace(/[\s-]/g,'').toUpperCase());
  if(spec.marca && cols.marca) add(`LOWER(${cols.marca}) = LOWER(?)`,String(spec.marca).slice(0,70));
  if(spec.modelo && cols.modelo) add(`LOWER(${cols.modelo}) = LOWER(?)`,String(spec.modelo).slice(0,70));
  if(spec.estado && cols.estado) add(`LOWER(${cols.estado}) LIKE LOWER(?)`,'%'+String(spec.estado).slice(0,40)+'%');
  if(spec.nombre && cols.nombre) add(`LOWER(${cols.nombre}) LIKE LOWER(?)`,'%'+String(spec.nombre).slice(0,80)+'%');
  if(spec.desde && cols.fecha && /^\d{4}-\d{2}-\d{2}$/.test(spec.desde)) add(`${cols.fecha} >= ?::date`,spec.desde);
  if(spec.hasta && cols.fecha && /^\d{4}-\d{2}-\d{2}$/.test(spec.hasta)) add(`${cols.fecha} < (?::date + INTERVAL '1 day')`,spec.hasta);
  return s;
}
function fuente(area) {
  switch(area) {
    case 'cotizaciones': return {from:`cotizacion c LEFT JOIN vehiculo v ON v.id_vehiculo=c.id_vehiculo AND v.id_taller=c.id_taller LEFT JOIN cliente cl ON cl.id_cliente=v.id_cliente AND cl.id_taller=c.id_taller`,select:`c.id_cotizacion,c.fecha_emision AS fecha_cotizacion,c.estado,c.total,c.detalle,c.vehiculo_temporal,v.patente,CONCAT_WS(' ',v.marca,v.modelo) AS vehiculo,cl.nombre_razon_social AS nombre_cliente`,cols:{id:'c.id_cotizacion',patente:'v.patente',marca:'v.marca',modelo:'v.modelo',estado:'c.estado',nombre:'cl.nombre_razon_social',fecha:'c.fecha_emision'},order:'c.fecha_emision DESC NULLS LAST,c.id_cotizacion DESC',valor:'c.total',pk:'c.id_cotizacion'};
    case 'ordenes': return {from:`orden_trabajo o JOIN vehiculo v ON v.id_vehiculo=o.id_vehiculo AND v.id_taller=o.id_taller LEFT JOIN cliente cl ON cl.id_cliente=v.id_cliente AND cl.id_taller=o.id_taller LEFT JOIN mecanico m ON m.id_mecanico=o.id_mecanico AND m.id_taller=o.id_taller`,select:`o.id_ot AS numero_orden,o.fecha_ingreso AS fecha_servicio,o.fecha_ingreso,o.fecha_cierre,o.estado,o.diagnostico AS trabajo,o.diagnostico_tecnico,o.total_estimado,o.mano_obra,v.patente,CONCAT_WS(' ',v.marca,v.modelo) AS vehiculo,cl.nombre_razon_social AS cliente,m.nombre AS mecanico`,cols:{id:'o.id_ot',patente:'v.patente',marca:'v.marca',modelo:'v.modelo',estado:'o.estado',nombre:'m.nombre',fecha:'o.fecha_ingreso'},order:'o.fecha_ingreso DESC NULLS LAST,o.id_ot DESC',valor:'o.total_estimado',pk:'o.id_ot'};
    case 'vehiculos': return {from:`vehiculo v JOIN cliente c ON c.id_cliente=v.id_cliente AND c.id_taller=v.id_taller`,select:`v.id_vehiculo,v.patente,v.marca,v.modelo,v.anio,c.nombre_razon_social AS cliente,(SELECT COUNT(*)::int FROM orden_trabajo o WHERE o.id_vehiculo=v.id_vehiculo AND o.id_taller=v.id_taller) AS total_ordenes`,cols:{id:'v.id_vehiculo',patente:'v.patente',marca:'v.marca',modelo:'v.modelo',nombre:'c.nombre_razon_social'},order:'v.id_vehiculo DESC',pk:'v.id_vehiculo'};
    case 'clientes':return {from:`cliente c`,select:`c.id_cliente,c.nombre_razon_social AS nombre,c.tipo_cliente,(SELECT COUNT(*)::int FROM vehiculo v WHERE v.id_cliente=c.id_cliente AND v.id_taller=c.id_taller) AS total_vehiculos`,cols:{id:'c.id_cliente',nombre:'c.nombre_razon_social'},order:'c.id_cliente DESC',pk:'c.id_cliente'};
    case 'mecanicos':return {from:`mecanico m`,select:`m.id_mecanico,m.id_mecanico AS id_personal,m.nombre AS nombre_completo,m.nombre,m.cargo,m.activo,(SELECT COUNT(*)::int FROM ot_mecanico om JOIN orden_trabajo o ON o.id_ot=om.id_ot AND o.id_taller=m.id_taller WHERE om.id_mecanico=m.id_mecanico) AS total_ordenes`,cols:{id:'m.id_mecanico',nombre:'m.nombre'},order:'m.id_mecanico DESC',pk:'m.id_mecanico'};
    case 'repuestos':return {from:`repuesto r`,select:`r.id_repuesto,r.codigo,r.nombre,r.stock_actual,r.stock_minimo,r.ubicacion,r.categoria,(${STOCK_CRITICO}) AS critico`,cols:{id:'r.id_repuesto',nombre:'r.nombre'},order:'r.id_repuesto DESC',pk:'r.id_repuesto'};
  }
}
function dimSql(area, dim){
  if(area==='ordenes'||area==='cotizaciones') {const p=area==='ordenes'?'o':'c';return ({marca:'v.marca',modelo:'v.modelo',vehiculo:'v.patente',cliente:'cl.nombre_razon_social',estado:`${p}.estado`,mes:`TO_CHAR(${area==='ordenes'?'o.fecha_ingreso':'c.fecha_emision'},'YYYY-MM')`,mecanico:area==='ordenes'?'m.nombre':null})[dim]||'v.marca';}
  if(area==='vehiculos') return ({marca:'v.marca',modelo:'v.modelo',cliente:'c.nombre_razon_social'})[dim]||'v.marca';
  if(area==='mecanicos')return 'm.nombre';
  if(area==='repuestos')return ({repuesto:'r.nombre',estado:`CASE WHEN r.stock_actual<=r.stock_minimo THEN 'Crítico' ELSE 'Normal' END`})[dim]||'r.nombre';
  return 'c.nombre_razon_social';
}
function rankedTitle(area,dim){return ({marca:'marcas',modelo:'modelos',vehiculo:'vehículos',cliente:'clientes',mecanico:'mecánicos',estado:'estados',mes:'meses',repuesto:'repuestos'})[dim]||area;}
async function ejecutar(spec, req) {
  const area=spec.area, op=spec.operacion, f=fuente(area), base=area==='cotizaciones'?'c':area==='ordenes'?'o':area==='vehiculos'?'v':area==='clientes'?'c':area==='mecanicos'?'m':'r';
  const params=[Number(req.usuario.id_taller)];
  const where=`WHERE ${base}.id_taller=$1`+filters(spec,f.cols,params)+(area==='repuestos' && spec.soloCritico?' AND '+STOCK_CRITICO:'')+(area==='repuestos' && spec.soloAgotado?' AND COALESCE(r.stock_actual,0)<=0':'');
  const limit=Math.min(50,Math.max(1,Number(spec.limite)||20));
  const offset=Math.min(10000,Math.max(0,Number(spec.offset)||0));
  const q=(sql,p=params)=>db.query(sql,p);
  if(op==='ranking') {
    const dim=dimSql(area,spec.dimension);
    const r=await q(`SELECT COALESCE(NULLIF(TRIM((${dim})::text),''),'Sin especificar') AS nombre,COUNT(*)::int AS cantidad FROM ${f.from} ${where} GROUP BY 1 ORDER BY cantidad DESC,nombre ASC LIMIT ${limit}`);
    return {tipo:'ranking',respuesta:`Ranking de ${rankedTitle(area,spec.dimension)} según registros de ${area}:`,total:r.rows.length,ranking:r.rows,nota:area==='ordenes'?'Se cuentan órdenes registradas, no fallas confirmadas por fabricante.':null};
  }
  if(op==='contar'){
    const r=await q(`SELECT COUNT(*)::int AS n FROM ${f.from} ${where}`);
    return {tipo:'conteo',respuesta:spec.soloCritico?`${r.rows[0].n} repuestos ${spec.soloAgotado?'agotados':'en alerta crítica'}.`:`${r.rows[0].n} registros de ${area} encontrados.`,total:r.rows[0].n};
  }
  if(['sumar','promedio'].includes(op)) {
    if(!f.valor) return {tipo:'aclarar',respuesta:`La tabla ${area} no tiene un monto monetario aplicable a esta consulta.`};
    const ag=op==='sumar'?'SUM':'AVG';const r=await q(`SELECT COUNT(*)::int AS n,COALESCE(${ag}(${f.valor}),0) AS importe FROM ${f.from} ${where}`);
    return {tipo:'conteo',respuesta:`${op==='sumar'?'Suma':'Promedio'} de ${area}${area==='ordenes'?' (montos estimados por fecha de ingreso)':''}: ${FORMATO(r.rows[0].importe)} (${r.rows[0].n} registros).`,total:r.rows[0].n};
  }
  const count=await q(`SELECT COUNT(*)::int AS n FROM ${f.from} ${where}`);
  const total=count.rows[0].n;
  let order=area==='repuestos' && spec.soloCritico?'COALESCE(r.stock_actual,0) ASC,r.id_repuesto ASC':f.order;
  if(op==='mayor'||op==='menor'){
    if(!f.valor) return {tipo:'aclarar',respuesta:`No hay un monto comparable para ${area}.`};
    order=`${f.valor} ${op==='mayor'?'DESC':'ASC'} NULLS LAST,${f.pk} ASC`;
  }
  const paramsRows=[...params,op==='detalle'||op==='mayor'||op==='menor'?1:limit, offset];
  const r=await q(`SELECT ${f.select} FROM ${f.from} ${where} ORDER BY ${order} LIMIT $${paramsRows.length-1} OFFSET $${paramsRows.length}`,paramsRows);
  const data=r.rows;
  // Los ítems salen del campo "detalle" (no existe la tabla cotizacion_item)
  if(area==='cotizaciones') for(const row of data) {
    const d=parsearDetalle(row.detalle, Math.round((Number(row.total)||0)/1.19));
    row.servicio=d.servicio;
    row.items=d.items.map(x=>({descripcion:x.descripcion,tipo:'Neto',cantidad:x.cantidad,precio_unitario:x.unitario,subtotal:x.subtotal}));
  }
  if(area==='ordenes' && data.length){
    const ids=data.map(x=>x.numero_orden);
    const rr=await q('SELECT orp.id_ot,r.nombre,orp.cantidad,orp.precio_unitario FROM ot_repuesto orp JOIN repuesto r ON r.id_repuesto=orp.id_repuesto AND r.id_taller=orp.id_taller WHERE orp.id_taller=$1 AND orp.id_ot=ANY($2::int[])',[Number(req.usuario.id_taller),ids]);
    for(const row of data) row.repuestos_utilizados=rr.rows.filter(i=>i.id_ot===row.numero_orden);
  }
  const tipo=area==='mecanicos'?'personal':area;
  const extra={tipo,total:op==='mayor'||op==='menor'?data.length:total,truncado:total>offset+data.length};
  if(op==='detalle' && !data.length) return {...extra,respuesta:'No encontré el registro solicitado.'};
  if(op==='mayor'||op==='menor')return {...extra,respuesta:data.length?`${area==='cotizaciones'?'Cotización':area==='ordenes'?'Orden':'Registro'} ${op==='mayor'?'de mayor':'de menor'} monto: N.º ${data[0].id_cotizacion||data[0].numero_orden}, ${FORMATO(data[0].total??data[0].total_estimado)}.`:'No hay registros que coincidan.' ,[tipo==='personal'?'trabajadores':tipo]:data};
  const verbo=op==='detalle'?'Detalle encontrado':`${total} registros encontrados`;
  return {...extra,respuesta:area==='repuestos' && spec.soloCritico?(total?`${total} repuestos ${spec.soloAgotado?'agotados':'en alerta crítica (stock igual o inferior al mínimo)'}.`:'No hay repuestos '+(spec.soloAgotado?'agotados.':'en alerta crítica.') ):`${verbo} en ${area}.`,[tipo==='personal'?'trabajadores':tipo]:data};
}
router.post('/limpiar',(req,res)=>{sesiones.delete(key(req));res.json({contexto_limpiado:true});});
const esAtencion = req => !consultaAlertas(req.body?.pregunta, sesiones.get(key(req))?.spec) && /requiere.*atencion|atencion hoy|urgente|prioridad/.test(norm(req.body?.pregunta));
router.post('/preguntar',(req,res,next)=>esAtencion(req)?next('route'):next(),limiteIA,async(req,res)=>{
  try {
    if(!req.usuario?.id_taller||!req.usuario?.id_usuario) return res.status(401).json({error:'Sesión sin taller o usuario asociado.'});
    const pregunta=String(req.body?.pregunta||'').trim();
    if(pregunta.length<2||pregunta.length>500)return res.status(400).json({error:'Escribe una pregunta de entre 2 y 500 caracteres.'});
    const anterior=sesiones.get(key(req))?.spec;
    const alerta=consultaAlertas(pregunta,anterior);
    const spec=alerta || ajustar(await interpret(pregunta,anterior),pregunta);
    const t=norm(pregunta);
    if(spec.area==='ordenes' && /mecanic.*mas.*orden|mecanic.*mas.*trabaj|quien.*mas.*orden/.test(t)) {spec.operacion='ranking';spec.dimension='mecanico';}
    if(spec.area==='repuestos' && /critico|agotad|stock bajo|stock minimo/.test(t)) spec.soloCritico=true;
    if(!can(req,spec.area))return res.status(403).json({error:'No tienes permisos para consultar esa información.'});
    // El mecánico no ve nombres de clientes
    if(rol(req)==='Mecánico') {
      if(spec.dimension==='cliente') return res.status(403).json({error:'No tienes permisos para consultar esa información.'});
      if(spec.area!=='repuestos') delete spec.nombre;
    }
    // No se acepta SQL, nombres de tablas, rol ni id_taller del modelo.
    const r=await ejecutar(spec,req);
    if(spec.operacion==='ranking' && spec.dimension==='marca' && r.ranking?.length) spec.marcaSeleccionada=r.ranking[0].nombre;
    if(rol(req)==='Mecánico') for(const fila of [...(r.ordenes||[]),...(r.vehiculos||[])]) delete fila.cliente;
    remember(req,spec);
    res.json(r);
  }catch(err){console.error('Error chatbot administrativo:',err);res.status(500).json({error:'No se pudo completar la consulta. Revisa el registro del servidor.'});}
});
module.exports=router;
// Acceso para pruebas sin iniciar el servidor.
module.exports.pruebas={consultaAlertas,ejecutar,interpret};
