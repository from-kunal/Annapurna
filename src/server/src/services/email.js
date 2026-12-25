import nodemailer from 'nodemailer'

export async function sendVerificationEmail(email, code) {
  const user = process.env.GMAIL_USER?.trim()
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!user || !appPassword) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be configured')
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass: appPassword },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  })

  await transporter.sendMail({
    from: { name: 'Annapurna', address: user },
    to: email,
    subject: 'Your Annapurna verification code',
    text: `Your Annapurna verification code is ${code}. It expires in 15 minutes.`,
    html: `<p>Your Annapurna verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>This code expires in 15 minutes. If you did not create an account, you can ignore this email.</p>`,
  })
}
