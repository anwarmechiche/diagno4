import nodemailer from "nodemailer"

export type SendEmailInput = {
  to: string
  subject: string
  html: string
  replyTo?: string
  fromName?: string
}

const stripHtml = (html: string) =>
  String(html || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()

export async function sendEmail({ to, subject, html, replyTo, fromName }: SendEmailInput) {
  const host = process.env.SMTP_HOST
  const port = Number(process.env.SMTP_PORT || "587")
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  const secure = String(process.env.SMTP_SECURE || "false").toLowerCase() === "true"
  const from = process.env.SMTP_FROM
  const missing = [
    !host ? 'SMTP_HOST' : null,
    !process.env.SMTP_PORT ? 'SMTP_PORT' : null,
    !user ? 'SMTP_USER' : null,
    !pass ? 'SMTP_PASS' : null,
    !from ? 'SMTP_FROM' : null,
  ].filter(Boolean)

  if (!host || !user || !pass || !from) {
    throw new Error(
      `SMTP non configuré. Variables manquantes: ${missing.join(', ')}. ` +
        `Renseigne-les dans .env.local (en local) ou dans les variables d’environnement du serveur (prod), puis redémarre.`
    )
  }
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  })

  const text = stripHtml(html)

  return transporter.sendMail({
    from: fromName ? `${fromName} <${from}>` : from,
    to,
    subject,
    text,
    html,
    replyTo: replyTo || undefined,
  })
}


