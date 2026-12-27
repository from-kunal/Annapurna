import nodemailer from 'nodemailer';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function createTransport() {
  const sender = process.env.EMAIL_USER || process.env.GOOGLE_USER;
  if (
    sender &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    process.env.GOOGLE_REFRESH_TOKEN
  ) {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        type: 'OAuth2',
        user: sender,
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        refreshToken: process.env.GOOGLE_REFRESH_TOKEN
      }
    });
  }
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error('Email is not configured. Set Gmail OAuth2 credentials or EMAIL_USER and EMAIL_PASS.');
  }
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: Number(process.env.EMAIL_PORT || 587),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
}

export async function sendVerificationEmail(email, name, code) {
  const transporter = createTransport();
  const recipient = email.trim().toLowerCase();
  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || process.env.GOOGLE_USER,
    to: recipient,
    subject: 'Verify your Annapurna account',
    text: `Hello ${name}, your Annapurna verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:32px;color:#18372b">
        <h1 style="font-family:Georgia,serif">Annapurna</h1>
        <p>Hello ${escapeHtml(name)},</p>
        <p>Use this verification code to complete your account registration:</p>
        <div style="font-size:32px;font-weight:bold;letter-spacing:10px;margin:28px 0">${code}</div>
        <p>This code expires in 10 minutes.</p>
      </div>
    `
  });

  const acceptedRecipients = (info.accepted || []).map((address) => String(address).toLowerCase());
  if (!acceptedRecipients.includes(recipient)) {
    throw new Error('Gmail did not accept the verification email for the recipient.');
  }

  console.info(`Verification email accepted by mail provider for ${recipient}.`);
}

export async function sendPasswordResetEmail(email, name, code) {
  const transporter = createTransport();
  const recipient = email.trim().toLowerCase();
  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || process.env.GOOGLE_USER,
    to: recipient,
    subject: 'Reset your Annapurna password',
    text: `Hello ${name}, your Annapurna password reset code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:32px;color:#18372b">
        <h1 style="font-family:Georgia,serif">Annapurna</h1>
        <p>Hello ${escapeHtml(name)},</p>
        <p>Use this one-time code to reset your password:</p>
        <div style="font-size:32px;font-weight:bold;letter-spacing:10px;margin:28px 0">${code}</div>
        <p>This code expires in 10 minutes. If you did not request a reset, ignore this email.</p>
      </div>
    `
  });

  const acceptedRecipients = (info.accepted || []).map((address) => String(address).toLowerCase());
  if (!acceptedRecipients.includes(recipient)) {
    throw new Error('Gmail did not accept the password reset email for the recipient.');
  }
  console.info(`Password reset email accepted by mail provider for ${recipient}.`);
}

export async function sendDonationNotification(listing, ngoEmails) {
  const recipients = [...new Set(ngoEmails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
  if (!recipients.length) return 0;

  const transporter = createTransport();
  const sender = process.env.EMAIL_USER || process.env.GOOGLE_USER;
  const date = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kathmandu'
  }).format(new Date(listing.expiryDate));
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:28px;color:#18372b">
      <h1 style="font-family:Georgia,serif">Annapurna food donation available</h1>
      <h2>${escapeHtml(listing.name)} (${escapeHtml(listing.category)})</h2>
      <p><strong>Quantity:</strong> ${escapeHtml(listing.quantity)} ${escapeHtml(listing.unit)}</p>
      <p><strong>Use by:</strong> ${escapeHtml(date)}</p>
      ${listing.preparedAt ? `<p><strong>Prepared:</strong> ${escapeHtml(new Date(listing.preparedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kathmandu' }))}</p>` : ''}
      ${listing.storageNotes ? `<p><strong>Storage / handling:</strong> ${escapeHtml(listing.storageNotes)}</p>` : ''}
      ${listing.description ? `<p>${escapeHtml(listing.description)}</p>` : ''}
      <hr>
      <p><strong>Donor:</strong> ${escapeHtml(listing.shopName)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(listing.sellerPhone)}</p>
      ${listing.sellerAddress ? `<p><strong>Address:</strong> ${escapeHtml(listing.sellerAddress)}</p>` : ''}
      <p>Log in to Annapurna to view the donation and claim the full quantity.</p>
    </div>
  `;
  const text = [
    'Annapurna food donation available',
    `Food: ${listing.name} (${listing.category})`,
    `Quantity: ${listing.quantity} ${listing.unit}`,
    `Use by: ${date}`,
    listing.preparedAt && `Prepared: ${new Date(listing.preparedAt).toLocaleString('en-IN')}`,
    listing.storageNotes && `Storage / handling: ${listing.storageNotes}`,
    listing.description,
    `Donor: ${listing.shopName}`,
    `Phone: ${listing.sellerPhone}`,
    listing.sellerAddress && `Address: ${listing.sellerAddress}`,
    'Log in to Annapurna to view the donation and claim the full quantity.'
  ].filter(Boolean).join('\n');

  let acceptedCount = 0;
  for (let index = 0; index < recipients.length; index += 40) {
    const batch = recipients.slice(index, index + 40);
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || sender,
      to: sender,
      bcc: batch,
      subject: `Food donation available: ${listing.name}`,
      text,
      html
    });
    const accepted = new Set((info.accepted || []).map((address) => String(address).toLowerCase()));
    acceptedCount += batch.filter((email) => accepted.has(email)).length;
    if (batch.some((email) => !accepted.has(email))) {
      const error = new Error('The mail provider did not accept all NGO notification recipients.');
      error.acceptedCount = acceptedCount;
      throw error;
    }
  }

  console.info(`Food donation email accepted by mail provider for ${acceptedCount} verified NGOs.`);
  return acceptedCount;
}
