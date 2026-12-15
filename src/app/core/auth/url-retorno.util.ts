export function validarUrlRetorno(url: string | null | undefined): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//')) {
    return null;
  }

  if (/[\x00-\x20\\]/.test(url)) {
    return null;
  }

  try {
    const destino = new URL(url, 'https://rutaexpress.local');
    const ruta = decodeURIComponent(destino.pathname);

    if (
      destino.origin !== 'https://rutaexpress.local' ||
      ruta.startsWith('//') ||
      ruta.includes('\\') ||
      ruta === '/' ||
      /^\/login(?:\/|;|$)/i.test(ruta)
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}