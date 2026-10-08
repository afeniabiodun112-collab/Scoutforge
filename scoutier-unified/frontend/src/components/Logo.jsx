import Link from 'next/link';

export function LogoMark({ size = 32 }) {
  return <img src="/brand/scoutforge.svg" width={size} height={size} alt="" aria-hidden="true" />;
}

export default function Logo({ href = '/', className = '' }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${className}`}>
      <LogoMark />
      <span>Scoutforge</span>
    </Link>
  );
}
