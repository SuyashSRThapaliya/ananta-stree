const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const paras = (t: string) => t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);

function shell(publication: string, inner: string, footer: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(publication)}</title></head>
<body style="margin:0;background:#fbf8f4;color:#3b322b;font-family:Helvetica,Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:32px 24px;">
<p style="font-family:Georgia,'Playfair Display',serif;font-size:22px;color:#6B5B4F;margin:0 0 24px;">${esc(publication)}</p>
${inner}
<hr style="border:none;border-top:1px solid #ece4da;margin:32px 0 16px;">
<p style="font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#7a6f66;">${footer}</p>
</div></body></html>`;
}

export function confirmationEmail(o: { publication: string; confirmUrl: string; siteUrl: string }) {
  const inner = `<h1 style="font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#6B5B4F;margin:0 0 16px;">Confirm your subscription</h1>
<p style="font-size:17px;line-height:1.6;">Someone (hopefully you) asked to receive new posts from ${esc(o.publication)} by email. Please confirm by following this link:</p>
<p style="margin:24px 0;"><a href="${esc(o.confirmUrl)}" style="background:#e88fa3;color:#fff;padding:12px 24px;border-radius:999px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-size:15px;">Confirm subscription</a></p>
<p style="font-size:15px;line-height:1.6;color:#7a6f66;">The link expires in 48 hours. If you didn't ask for this, ignore this email and you won't hear from us again.</p>`;
  const text = `Confirm your subscription to ${o.publication}\n\nSomeone (hopefully you) asked to receive new posts by email. Confirm here:\n${o.confirmUrl}\n\nThe link expires in 48 hours. If you didn't ask for this, ignore this email.`;
  return { subject: `Confirm your subscription to ${o.publication}`, html: shell(o.publication, inner, `You received this because your address was entered at ${esc(o.siteUrl)}.`), text };
}

export function issueEmail(o: {
  publication: string; title: string; intro: string; articleUrl: string; unsubscribeUrl: string; siteUrl: string; authorName: string;
}) {
  const introHtml = paras(o.intro).map((p) => `<p style="font-size:17px;line-height:1.6;margin:0 0 16px;">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const inner = `<h1 style="font-family:Georgia,serif;font-size:28px;line-height:1.25;font-weight:normal;color:#6B5B4F;margin:0 0 20px;">${esc(o.title)}</h1>
${introHtml}
<p style="margin:24px 0;"><a href="${esc(o.articleUrl)}" style="color:#d1769f;font-size:18px;">Read the post →</a></p>
<p style="font-size:15px;color:#7a6f66;margin:0;">${esc(o.authorName)}</p>`;
  const footer = `You're receiving this because you subscribed to ${esc(o.publication)}. <a href="${esc(o.unsubscribeUrl)}" style="color:#7a6f66;">Unsubscribe</a> at any time; one click is enough.`;
  const text = `${o.title}\n\n${o.intro}\n\nRead the post: ${o.articleUrl}\n\n${o.authorName}\n\n--\nUnsubscribe: ${o.unsubscribeUrl}`;
  return { subject: o.title, html: shell(o.publication, inner, footer), text };
}
