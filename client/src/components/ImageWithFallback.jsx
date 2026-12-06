import { useState } from 'react';
import { FALLBACK_HOTEL_IMAGE } from '../utils/format.js';

export default function ImageWithFallback({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={failed || !src ? FALLBACK_HOTEL_IMAGE : src}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
