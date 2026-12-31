// Where the website lives, for the logo in emails. Optional: without it the mail shows the wordmark only.
const appOrigin = () => process.env.APP_ORIGIN?.replace(/\/+$/, "");

// The code sits on its own line and in the subject, with the words "codice di verifica" next to it: that is what the
// code suggestions of Apple Mail and Gmail look for. Table layout and inline styles, as mail apps need.
export function resetMail(code: string) {
  const text = [
    `Il tuo codice di verifica BECCA è ${code}`,
    "",
    "Inseriscilo nell'app per scegliere una nuova password. Vale 10 minuti.",
    "Non condividerlo con nessuno: BECCA non ti chiederà mai questo codice.",
    "",
    "Se non l'hai richiesto tu, ignora questa email: la tua password resta quella di prima.",
  ].join("\n");

  const origin = appOrigin();
  const logo = origin
    ? `<td width="56" style="padding-right:14px"><img src="${origin}/icons/pwa-192.png" width="56" height="56" alt="" style="display:block;border-radius:16px;border:2px solid #f4f2fa"></td>`
    : "";
  const font = "font-family:'Avenir Next',Arial,Helvetica,sans-serif";

  const html = `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><meta name="x-apple-disable-message-reformatting"><title>Codice di verifica BECCA</title></head>
<body style="margin:0;padding:0;background:#0b0b0f">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#0b0b0f">Il tuo codice di verifica BECCA è ${code}. Vale 10 minuti.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0f"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#17141f;border:2px solid #9b6bff;border-radius:24px">
<tr><td style="padding:26px 26px 6px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo}<td style="${font}">
<div style="font-size:30px;line-height:1;font-weight:900;font-style:italic;letter-spacing:-1px;color:#f4f2fa">BECCA</div>
<div style="margin-top:6px;font-size:9px;font-weight:700;letter-spacing:1.5px;color:#9b6bff">VECCHIA SCUOLA. NUOVA ENERGIA.</div>
</td></tr></table></td></tr>
<tr><td style="padding:22px 26px 0;${font}">
<div style="font-size:24px;line-height:1.15;font-weight:900;font-style:italic;letter-spacing:-.5px;color:#f4f2fa;text-transform:uppercase">Ecco il tuo <span style="color:#d9ff43">codice.</span></div>
<p style="margin:12px 0 0;font-size:15px;line-height:1.55;color:#cfcade">Inseriscilo nell'app per scegliere una nuova password.</p>
</td></tr>
<tr><td style="padding:20px 26px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 8px;background:#d9ff43;border:3px solid #0b0b0f;border-right:7px solid #ff73bf;border-bottom:7px solid #ff73bf;border-radius:16px;color:#0b0b0f;font-family:'Courier New',Courier,monospace;font-size:40px;line-height:1;font-weight:900;letter-spacing:10px">${code}</td></tr></table>
</td></tr>
<tr><td style="padding:16px 26px 0;${font};font-size:14px;line-height:1.5;color:#cfcade;text-align:center">Scade tra <strong style="color:#f4f2fa">10 minuti</strong>.</td></tr>
<tr><td style="padding:22px 26px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 16px;background:#211d2d;border-radius:14px;${font};font-size:13px;line-height:1.55;color:#b9b4c9">
<strong style="color:#f4f2fa">Non condividerlo con nessuno.</strong> BECCA non ti chiederà mai questo codice. Se non l'hai richiesto tu, ignora questa email: la tua password resta quella di prima.
</td></tr></table></td></tr>
<tr><td style="padding:22px 26px 26px;${font};font-size:11px;line-height:1.5;color:#8a85a0;text-align:center">BECCA &middot; Il Beccaccino, dove vuoi tu.</td></tr>
</table></td></tr></table></body></html>`;

  return { subject: `${code} è il tuo codice di verifica BECCA`, text, html };
}
