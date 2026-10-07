import Link from 'next/link';
export function LogoMark({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="rgb(var(--c-accent))" />
      <path d="M14 22a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V22Z" fill="none" stroke="rgb(var(--c-on-accent))" strokeWidth="4" />
      <path d="m16 23 16 12 16-12" fill="none" stroke="rgb(var(--c-on-accent))" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export default function Logo({ href = '/', className = '' }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${className}`}>
      <LogoMark /> Scoutforge
    </Link>
  );
}
