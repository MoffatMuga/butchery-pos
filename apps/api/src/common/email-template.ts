/** Branded HTML for the emails Kilo Pay POS sends. Inline styles only, since mail apps ignore stylesheets. */
const HEADER = '#0B4A37';
const BRAND = '#047857';

export function logoUrl(webUrl?: string): string | null {
  const base = (webUrl ?? '').trim().replace(/\/+$/, '');
  return base ? `${base}/logo.png` : null;
}

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function codeEmail(opts: {
  webUrl?: string;
  heading: string;
  intro: string;
  code: string;
  minutes: number;
  footer: string;
}): string {
  const logo = logoUrl(opts.webUrl);
  const mark = logo
    ? `<img src="${logo}" width="64" height="64" alt="Kilo Pay POS" style="display:block;margin:0 auto 12px;border-radius:14px;border:2px solid #A7F3D0" />`
    : '';
  return `<!doctype html><html><body style="margin:0;padding:0;background:#F6F8F6;font-family:Poppins,Segoe UI,Arial,sans-serif;color:#1C1917">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F8F6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E7E5E4">
<tr><td align="center" style="background:${HEADER};padding:28px 20px 20px;color:#ffffff">${mark}<div style="font-size:20px;font-weight:700;letter-spacing:.2px">Kilo Pay POS</div></td></tr>
<tr><td style="padding:28px 28px 8px">
<h1 style="margin:0 0 10px;font-size:22px;line-height:1.3">${esc(opts.heading)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#57534E">${esc(opts.intro)}</p>
<div style="text-align:center;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:18px 8px;margin:0 0 16px">
<div style="font-size:12px;color:#065F46;margin-bottom:6px;text-transform:uppercase;letter-spacing:1px">Your code</div>
<div style="font-size:34px;font-weight:700;letter-spacing:10px;color:${BRAND}">${esc(opts.code)}</div></div>
<p style="margin:0 0 20px;font-size:13px;color:#78716C;text-align:center">This code works for ${opts.minutes} minutes.</p>
<p style="margin:0 0 24px;font-size:13px;line-height:1.6;color:#78716C">${esc(opts.footer)}</p>
</td></tr>
<tr><td style="padding:16px 28px;background:#F6F8F6;font-size:12px;color:#A8A29E;text-align:center">Kilo Pay POS · Simple sales and stock for your shop</td></tr>
</table></td></tr></table></body></html>`;
}
