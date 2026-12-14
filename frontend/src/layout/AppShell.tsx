import type { ReactNode } from "react";
import { NavLink } from "react-router";

import { NAV, SHELL } from "../strings.ts";
import { Banners88 } from "../ui/Banners88.tsx";
import { Logo } from "../ui/Logo.tsx";
import { SkyBackground } from "../ui/SkyBackground.tsx";
import { ThemeSwitch } from "../ui/ThemeSwitch.tsx";
import { cx } from "../ui/cx.ts";
import styles from "./AppShell.module.css";
import { STUDENT_NAV, type NavItem } from "./nav.ts";

export interface AppShellProps {
  children: ReactNode;
  /** The narrow left column on a wide screen (profile, facts of a contest); above the content on a phone. */
  aside?: ReactNode;
  /** The sections; none (the login pages): no section links and no bottom bar. */
  nav?: readonly NavItem[];
  /** The signed-in user and «Выйти» at the right of the header (wide screens; on a phone — in the profile). */
  account?: ReactNode;
  /** The load display of a signed-in user: a strip under the header, at the right (it decides itself when to hide). */
  load?: ReactNode;
}

/**
 * The frame of every page (D-110, D-111): the sky behind; ≥ 768 px — a glass header with the name, the sections and
 * the theme switch, two columns; < 768 px — a slim glass bar with the name, one column and a glossy bottom bar with
 * icons and labels (the theme switch lives in the profile there). A footer with the 88×31 banners.
 */
export function AppShell({ children, aside, nav = STUDENT_NAV, account, load }: AppShellProps) {
  const hasNav = nav.length > 0;
  return (
    <div className={cx(styles.shell, hasNav && styles.withBar)}>
      <SkyBackground />
      <a className={styles.skip} href="#main">
        {SHELL.skipToContent}
      </a>
      <header className={styles.header}>
        <NavLink to="/" className={cx(styles.home)} aria-label={SHELL.footer}>
          <Logo />
        </NavLink>
        <div className={styles.end}>
          {hasNav ? (
            <nav className={styles.nav} aria-label={NAV.label}>
              {nav.map((item) => (
                <NavLink key={item.to} to={item.to} className={cx(styles.navLink)}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          ) : null}
          {account === undefined ? null : <div className={styles.account}>{account}</div>}
          <div className={styles.theme}>
            <ThemeSwitch />
          </div>
        </div>
      </header>
      {load === undefined ? null : <div className={styles.strip}>{load}</div>}
      <div className={cx(styles.body, aside !== undefined && styles.twoColumns)}>
        {aside === undefined ? null : <aside className={styles.aside}>{aside}</aside>}
        <main id="main" className={styles.main} tabIndex={-1}>
          {children}
        </main>
      </div>
      <footer className={styles.footer}>
        <Banners88 />
        <span className={styles.footerNote}>{SHELL.footer}</span>
      </footer>
      {hasNav ? (
        <nav className={styles.bottomBar} aria-label={NAV.label}>
          {nav.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={cx(styles.barLink)}>
              {({ isActive }) => (
                <>
                  {isActive ? <Icon tone="blue" /> : <Icon tone="white" />}
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
