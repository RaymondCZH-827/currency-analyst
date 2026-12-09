import Link from 'next/link';
import Image from 'next/image';
import MytClock from './MytClock';

const NAV = [
  { label: 'Exchange Board', href: '/' },
  { label: 'Converter', href: '/#converter' },
  { label: 'Trends', href: '/analyst/USDMYR' },
  { label: 'Cost Explorer', href: '/simulator' },
  { label: 'News', href: '/news' },
];

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-headerbg">
      <div className="mx-auto flex h-[52px] max-w-[1240px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt="CurrencyAnalyst logo"
            width={1041}
            height={898}
            priority
            className="h-[34px] w-auto"
          />
          <span className="text-[15px] font-bold tracking-tight text-headerink">
            CurrencyAnalyst
          </span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 sm:flex">
          {NAV.map((n, i) => (
            <Link
              key={n.label}
              href={n.href}
              className={
                i === 0
                  ? 'rounded-full bg-highlightbg px-3.5 py-1.5 text-[13px] font-semibold text-highlightink'
                  : 'rounded-full px-3.5 py-1.5 text-[13px] font-medium text-headermuted transition hover:text-headerink'
              }
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          <span className="hidden items-center gap-2 md:flex">
            <span className="live-dot h-2 w-2 rounded-full bg-up" />
            <span className="text-[11px] font-bold tracking-[0.14em] text-up">LIVE</span>
          </span>
          <MytClock />
        </div>
      </div>
    </header>
  );
}
