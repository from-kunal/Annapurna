import nodemailer from 'nodemailer'

function gmailTransport() {
  const user = process.env.GMAIL_USER?.trim()
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
  if (!user || !appPassword) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be configured')
  }

  return {
    user,
    transporter: nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass: appPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    }),
  }
}

export async function sendVerificationEmail(email, code) {
  const { user, transporter } = gmailTransport()
  await transporter.sendMail({
    from: { name: 'Annapurna', address: user },
    to: email,
    subject: 'Your Annapurna verification code',
    text: `Your Annapurna verification code is ${code}. It expires in 15 minutes.`,
    html: `<p>Your Annapurna verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p><p>This code expires in 15 minutes. If you did not create an account, you can ignore this email.</p>`,
  })
}

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])

const formatPickupTime = (value) =>
  new Intl.DateTimeFormat('en-NP', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kathmandu',
  }).format(new Date(value))

export async function sendDonationNotificationEmail(listing, recipients) {
  const { user, transporter } = gmailTransport()
  const donor = listing.donor?.orgName || listing.donor?.name || 'A local donor'
  const phone = listing.donor?.phone || ''
  const pickupWindow = `${formatPickupTime(listing.pickupFrom)} – ${formatPickupTime(listing.pickupUntil)} NPT`
  const details = [
    `New food donation available in ${listing.city}`,
    '',
    `Donor: ${donor}`,
    `Food: ${listing.title}`,
    `Quantity: ${listing.quantity} ${listing.unit}`,
    `Category: ${listing.category}`,
    `Pickup window: ${pickupWindow}`,
    `Pickup address: ${listing.pickupAddress}`,
    phone ? `Donor contact: ${phone}` : '',
    listing.description ? `Details: ${listing.description}` : '',
    '',
    'Log in to Annapurna to view and claim this donation.',
  ].filter(Boolean)

  const html = `<h2>New food donation available in ${escapeHtml(listing.city)}</h2>
    <p><b>Donor:</b> ${escapeHtml(donor)}</p>
    <p><b>Food:</b> ${escapeHtml(listing.title)}</p>
    <p><b>Quantity:</b> ${escapeHtml(listing.quantity)} ${escapeHtml(listing.unit)}</p>
    <p><b>Category:</b> ${escapeHtml(listing.category)}</p>
    <p><b>Pickup window:</b> ${escapeHtml(pickupWindow)}</p>
    <p><b>Pickup address:</b> ${escapeHtml(listing.pickupAddress)}</p>
    ${phone ? `<p><b>Donor contact:</b> ${escapeHtml(phone)}</p>` : ''}
    ${listing.description ? `<p><b>Details:</b> ${escapeHtml(listing.description)}</p>` : ''}
    <p>Log in to Annapurna to view and claim this donation.</p>`

  const result = await transporter.sendMail({
    from: { name: 'Annapurna', address: user },
    to: 'undisclosed-recipients:;',
    bcc: recipients,
    subject: 'New Annapurna food donation available nearby',
    text: details.join('\n'),
    html,
  })

  return {
    acceptedCount: result.accepted.length,
    rejectedCount: result.rejected.length,
  }
}
