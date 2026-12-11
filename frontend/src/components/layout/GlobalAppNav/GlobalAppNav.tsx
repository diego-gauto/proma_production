'use client';

import Image from 'next/image';
import Link from 'next/link';
import styles from './GlobalAppNav.module.css';

const ticketsUrl = 'https://tickets.promatex.com.ar/tickets';
const financeUrl = 'https://tickets.promatex.com.ar/finantials';
const settingsUrl = 'https://tickets.promatex.com.ar/usuarios';

type GlobalAppNavProps = { userFullName?: string; userEmail?: string };

export function GlobalAppNav({ userFullName, userEmail }: GlobalAppNavProps) {
  const initials = (userFullName || userEmail || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U';
  const items = [
    { label: 'Tickets', href: ticketsUrl, iconClass: styles.ticket, external: true },
    { label: 'Pedidos', href: '/pedidos', iconClass: styles.orders },
    { label: 'Stock', href: '/', iconClass: styles.stock, active: true },
    { label: 'Finanzas', href: financeUrl, iconClass: styles.finance, external: true },
    { label: 'Configuración', href: settingsUrl, iconClass: styles.settings, external: true },
  ];

  return <header className={styles.globalBar}>
    <Link href="/" className={styles.brand} aria-label="Promatex Gestión">
      <Image src="/promatex-gestion-logo-white.png" alt="Promatex Gestión" width={124} height={42} priority />
    </Link>
    <nav className={styles.nav} aria-label="Aplicaciones">
      {items.map(({ label, href, iconClass, external, active }) => external ? (
        <a key={label} href={href} className={styles.link + (active ? ' ' + styles.active : '')}>
          <span className={styles.icon + ' ' + iconClass} aria-hidden="true" /><span>{label}</span>{external ? <span className={styles.external} aria-hidden="true">↗</span> : null}
        </a>
      ) : (
        <Link key={label} href={href} className={styles.link + (active ? ' ' + styles.active : '')} aria-current={active ? 'page' : undefined}>
          <span className={styles.icon + ' ' + iconClass} aria-hidden="true" /><span>{label}</span>
        </Link>
      ))}
    </nav>
    <div className={styles.user}>
      <div><strong>{userFullName || userEmail || 'Usuario'}</strong>{userEmail ? <small>{userEmail}</small> : null}</div>
      <span className={styles.avatar}>{initials}</span>
    </div>
  </header>;
}
