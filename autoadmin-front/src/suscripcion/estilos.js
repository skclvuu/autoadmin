// Estilos compartidos de la suscripción. Usan las variables de tema que ya tiene la app.
export const CSS_SUS = `
.sus-fondo{position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,.6);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:24px 14px}
.sus-panel{width:100%;max-width:860px;background:var(--bg-card);color:var(--text-main);border:1px solid var(--border-color);border-radius:16px;padding:clamp(18px,3vw,28px);box-shadow:0 20px 50px rgba(15,23,42,.35);margin:auto}
.sus-cab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px}
.sus-cab h2{margin:0 0 4px;font-size:22px}
.sus-muted{color:var(--text-muted);font-size:14px;margin:0}
.sus-x{background:none;border:none;color:var(--text-muted);cursor:pointer;padding:4px}
.sus-toggle{display:inline-flex;gap:4px;padding:4px;border:1px solid var(--border-color);border-radius:12px;margin-bottom:18px}
.sus-toggle button{border:none;background:none;color:var(--text-muted);font-weight:700;font-size:14px;padding:8px 14px;border-radius:9px;cursor:pointer}
.sus-toggle button.on{background:#2563eb;color:#fff}
.sus-grid{display:grid;grid-template-columns:1fr;gap:18px}
@media(min-width:720px){.sus-grid{grid-template-columns:1fr 1fr}}
.sus-card{position:relative;border:1px solid var(--border-color);border-radius:14px;padding:22px 20px 20px;display:flex;flex-direction:column;gap:8px}
.sus-card.rec{border-color:#2563eb;box-shadow:0 0 0 1px #2563eb}
.sus-insignia{position:absolute;top:-11px;left:18px;background:#2563eb;color:#fff;font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;padding:3px 10px;border-radius:999px}
.sus-card h3{margin:0;font-size:18px}
.sus-precio{font-size:30px;font-weight:800;letter-spacing:-.8px}
.sus-precio small{font-size:13px;font-weight:500;color:var(--text-muted)}
.sus-card ul{list-style:none;margin:6px 0 12px;padding:0;display:grid;gap:7px;font-size:14px}
.sus-card li{display:flex;gap:8px;align-items:flex-start}
.sus-card li svg{flex-shrink:0;margin-top:2px;color:#059669}
.sus-card .sus-btn{margin-top:auto}
.sus-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 18px;border-radius:10px;border:1px solid var(--border-color);background:var(--bg-card);color:var(--text-main);font-weight:700;font-size:14px;cursor:pointer}
.sus-btn.pri{background:#2563eb;border-color:#2563eb;color:#fff}
.sus-btn.pel{color:#dc2626;border-color:#fecaca}
.sus-btn:disabled{opacity:.6;cursor:default}
.sus-filas{border:1px solid var(--border-color);border-radius:12px;overflow:hidden}
.sus-fila{display:flex;justify-content:space-between;gap:12px;padding:11px 14px;font-size:14px;border-bottom:1px solid var(--border-color)}
.sus-fila:last-child{border-bottom:none}
.sus-fila span:first-child{color:var(--text-muted)}
.sus-fila.total{font-weight:800;font-size:16px}
.sus-sim{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;margin:14px 0;border-radius:10px;background:#fef3c7;color:#92400e;font-size:13px;line-height:1.5}
.sus-err{color:#dc2626;font-size:14px;margin:10px 0 0}
.sus-acciones{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.sus-badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700}
.sus-barra{height:8px;border-radius:99px;background:var(--border-color);overflow:hidden;margin-top:8px}
.sus-barra i{display:block;height:100%;background:#2563eb}
.sus-uso{display:grid;gap:14px;grid-template-columns:1fr;margin-top:14px}
@media(min-width:640px){.sus-uso{grid-template-columns:1fr 1fr}}
.sus-caja{border:1px solid var(--border-color);border-radius:12px;padding:14px;font-size:14px}
.sus-pill{position:fixed;left:16px;bottom:16px;z-index:1050;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 14px;border-radius:999px;background:var(--bg-card);color:var(--text-main);border:1px solid #2563eb;box-shadow:0 8px 22px rgba(15,23,42,.2);font-size:13px;font-weight:600}
.sus-pill.urg{border-color:#d97706}
.sus-pill button{border:none;background:#2563eb;color:#fff;border-radius:999px;padding:6px 12px;font-weight:700;font-size:12px;cursor:pointer}
.sus-centro{max-width:520px;margin:60px auto;text-align:center;padding:28px;border:1px solid var(--border-color);border-radius:16px;background:var(--bg-card);color:var(--text-main)}
`
