const { Resend } = require('resend');
const cfg = require('../config');

const resend = cfg.resendKey ? new Resend(cfg.resendKey) : null;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function layout(title, bodyHtml, cta) {
  return `<!doctype html><html><body style="margin:0;background:#0b0f14;font-family:Arial,Helvetica,sans-serif;color:#e6edf3">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#121821;border:1px solid #243041;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-size:20px;font-weight:700;color:#2dd4bf">Scoutforge</td></tr>
<tr><td style="padding:8px 28px;font-size:18px;font-weight:700">${esc(title)}</td></tr>
<tr><td style="padding:4px 28px 16px;font-size:14px;line-height:1.6;color:#aab6c3">${bodyHtml}</td></tr>
${cta ? `<tr><td style="padding:8px 28px 28px"><a href="${esc(cta.url)}" style="display:inline-block;background:#2dd4bf;color:#04201c;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px">${esc(cta.label)}</a>
<p style="font-size:12px;color:#6b7a8b;margin:18px 0 0;word-break:break-all">Or paste this link into your browser:<br>${esc(cta.url)}</p></td></tr>` : ''}
</table></td></tr></table></body></html>`;
}

async function send({ to, subject, html }) {
  if (!resend) {
    console.warn(`[mailer] RESEND_API_KEY not set. Would send "${subject}" to ${to}`);
    return { skipped: true };
  }
  try {
    const { data, error } = await resend.emails.send({ from: cfg.fromEmail, to, subject, html });
    if (error) { console.error('[mailer] Resend error:', error); return { error }; }
    return { id: data && data.id };
  } catch (e) {
    console.error('[mailer] send failed:', e.message);
    return { error: e.message };
  }
}

const sendVerification = (user, token) => {
  const url = `${cfg.frontendUrl}/verify-email/?token=${token}`;
  return send({ to: user.email, subject: 'Confirm your Scoutforge email',
    html: layout(`Welcome, ${user.name}!`, 'Confirm your email address to secure your account. This link expires in 24 hours.', { url, label: 'Confirm email' }) });
};
const sendReset = (user, token) => {
  const url = `${cfg.frontendUrl}/reset-password/?token=${token}`;
  return send({ to: user.email, subject: 'Reset your Scoutforge password',
    html: layout('Reset your password', 'We received a request to reset your password. This link expires in 1 hour. If you did not ask for this, you can ignore this email.', { url, label: 'Choose a new password' }) });
};
const sendPlain = (to, subject, title, text) => send({ to, subject, html: layout(title, esc(text).replace(/\n/g, '<br>')) });

module.exports = { send, sendVerification, sendReset, sendPlain };
