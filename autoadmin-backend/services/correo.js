// Envío de correos por la API HTTPS de Resend (la misma que ya usas en las cotizaciones).
// Variables de entorno que ya tienes: RESEND_API_KEY y EMAIL_FROM.
// Requiere Node 18+ (fetch incluido).
const enviarCorreo = async ({ para, asunto, html, texto }) => {
  const apiKey = process.env.RESEND_API_KEY;
  const remitente = process.env.EMAIL_FROM;
  if (!apiKey || !remitente) {
    throw new Error('Falta configurar RESEND_API_KEY o EMAIL_FROM');
  }

  const respuesta = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: remitente,
      to: [para],
      subject: asunto,
      html,
      text: texto
    })
  });

  if (!respuesta.ok) {
    throw new Error(`Resend respondió ${respuesta.status}: ${await respuesta.text()}`);
  }
};

module.exports = { enviarCorreo };
