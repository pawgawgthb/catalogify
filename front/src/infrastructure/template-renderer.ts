import DOMPurify from 'dompurify';
export function templateDocument(html: string, css: string) {
  const clean = DOMPurify.sanitize(html, {
    FORBID_TAGS: [
      'style',
      'iframe',
      'object',
      'embed',
      'form',
      'input',
      'button',
      'video',
      'audio',
    ],
    FORBID_ATTR: ['srcset'],
  });
  // The opaque-origin sandbox and CSP isolate arbitrary designer markup and CSS.
  const safeCss = css.replace(/<\/style/gi, '<\\/style');
  return `<!doctype html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src https: http: data:; font-src https: data:; base-uri 'none'; form-action 'none'"><style>html,body{width:210mm;height:297mm;overflow:hidden}*{box-sizing:border-box}${safeCss}</style></head><body>${clean}</body></html>`;
}
