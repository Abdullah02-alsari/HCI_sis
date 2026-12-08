import { useLayoutEffect, useState } from 'react';

const sizes = [100, 125, 150];

export function TextSizeControl({ language }: { language: 'ar' | 'en' }) {
  const [size, setSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('sis-text-size'));
      return sizes.includes(saved) ? saved : 100;
    } catch { return 100; }
  });

  useLayoutEffect(() => {
    document.documentElement.style.fontSize = size + '%';
    try { localStorage.setItem('sis-text-size', String(size)); } catch { /* Session preference still applies. */ }
  }, [size]);

  const label = language === 'ar' ? 'حجم النص' : 'Text size';
  return (
    <button type="button" className="rounded border px-2 py-1 text-xs bg-white text-slate-800"
      title={language === 'ar' ? 'تغيير حجم النص' : 'Change text size'}
      onClick={() => setSize(current => sizes[(sizes.indexOf(current) + 1) % sizes.length])}>
      {label} <bdi>{size}%</bdi>
    </button>
  );
}
