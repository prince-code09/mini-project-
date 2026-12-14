import { useEffect } from 'react';

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  if (!href) return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSeo({
  title,
  description,
  canonicalPath,
  noindex = false,
  ogType = 'website',
  ogImage = '/images/hero-farm.jpg',
  jsonLd = null,
}) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) upsertMeta('name', 'description', description);

    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

    const origin = window.location.origin;
    const url = canonicalPath ? `${origin}${canonicalPath}` : window.location.href;
    if (!noindex) {
      upsertCanonical(url);
    }

    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:image', ogImage.startsWith('http') ? ogImage : `${origin}${ogImage}`);
    upsertMeta('name', 'twitter:card', 'summary_large_image');

    const scriptId = 'fth-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) existingScript.remove();

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById(scriptId);
      if (s) s.remove();
    };
  }, [title, description, canonicalPath, noindex, ogType, ogImage, JSON.stringify(jsonLd)]);
}
