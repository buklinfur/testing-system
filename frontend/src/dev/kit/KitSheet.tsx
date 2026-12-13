import { useState, type CSSProperties, type ReactNode } from "react";

import { IconAuto, IconFeed, IconMaterials, IconMoon, IconProfile, IconSun, NAV } from "./icons.tsx";

/**
 * The sheet of sketches with the owner's choice of 4.1 (D-110). Throwaway markup: stage 4.2 builds the real
 * components (src/ui/) from it and rebuilds this page on them. The texts are placeholders: the wording is chosen with
 * strings.ts in 4.2.
 */
export function KitSheet({ phone }: { phone: boolean }) {
  return (
    <div className="kit-page">
      <div className="sky-layer" aria-hidden="true">
        <Bubbles count={9} />
      </div>
      <main className="kit-sheet">
        <h1 className="kit-title">Solvr · эскизы оболочки {phone ? "(375 px)" : "(широкий экран)"}</h1>
        <p className="kit-lead">Выбранное в 4.1 (D-110). Компоненты по нему — этап 4.2.</p>
        <SkySection />
        <LogoSection />
        <HeaderSection />
        <BottomBarSection />
        <ButtonSection />
        <ModuleSection />
        <VerdictSection />
        <ThemeButtonSection />
        <LcdSection />
        <FontSection />
        <VibeSection />
      </main>
      <BottomBar className="bbar-live" />
    </div>
  );
}

function Section(props: { n: number; title: string; look: string; children: ReactNode }) {
  return (
    <section className="kit-section">
      <h2>
        {props.n}. {props.title}
      </h2>
      <p className="kit-look">На что смотреть: {props.look}</p>
      <div className="kit-variants">{props.children}</div>
    </section>
  );
}

function Variant(props: { letter: string; name: string; wide?: boolean; children: ReactNode }) {
  return (
    <figure className={props.wide === true ? "kit-variant kit-variant--wide" : "kit-variant"}>
      <figcaption>
        <b>{props.letter}</b> · {props.name}
      </figcaption>
      <div className="kit-variant-body">{props.children}</div>
    </figure>
  );
}

/* ---------------------------------------------------------------------------------------------------- bubbles */

/**
 * Fixed positions (not random: the same picture on every reload). Each bubble: left %, size px, duration s, delay s;
 * --y is where it stays when motion is reduced.
 */
const BUBBLES: readonly (readonly [number, number, number, number])[] = [
  [6, 38, 26, 0], [18, 22, 19, -6], [29, 54, 31, -14], [41, 18, 17, -3], [52, 30, 23, -11],
  [63, 46, 29, -20], [72, 20, 18, -8], [81, 34, 25, -16], [90, 26, 21, -4], [12, 16, 15, -9],
];

function Bubbles({ count }: { count: number }) {
  return (
    <>
      {BUBBLES.slice(0, count).map(([left, size, dur, delay], i) => (
        <span
          key={i}
          className="bubble"
          style={
            {
              left: `${String(left)}%`,
              width: size,
              height: size,
              animationDuration: `${String(dur)}s`,
              animationDelay: `${String(delay)}s`,
              "--y": `${String((i * 37) % 80 + 8)}%`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------------------------------------------- 1. sky */

function SkySection() {
  return (
    <Section n={1} title="Фон-небо — D" look="день, холм слева, вода на всю ширину позади; в тёмной теме — ночь.">
      <Variant letter="D" name="Холм и вода" wide>
        <div className="sky-tile sky-d">
          <Bubbles count={5} />
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- 2. logo */

/** «Solvr»: glossy letters with a light reflection (22 %). */
function Logo() {
  return (
    <span className="logo-r">
      <span className="logo logo-a">Solvr</span>
      <span className="logo-mirror" aria-hidden="true">
        <span className="logo logo-a">Solvr</span>
      </span>
    </span>
  );
}

function LogoSection() {
  return (
    <Section n={2} title="Надпись «Solvr»" look="глянцевые буквы с лёгким отражением; на синей полосе и на стеклянной шапке.">
      <Variant letter="A" name="С отражением 22 %" wide>
        <div className="logo-stage">
          <Logo />
        </div>
        <div className="hdr hdr-c logo-on-glass">
          <Logo />
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- header, theme */

type Theme = "light" | "dark" | "auto";
const THEME_NAME: Record<Theme, string> = { light: "светлая", dark: "тёмная", auto: "как в системе" };

function ThemeSwitch() {
  const [mode, setMode] = useState<Theme>("auto");
  return (
    <div className="theme-seg" role="radiogroup" aria-label="Тема">
      {(["light", "dark", "auto"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          aria-label={THEME_NAME[m]}
          title={THEME_NAME[m]}
          className={mode === m ? "is-on" : undefined}
          onClick={() => {
            setMode(m);
          }}
        >
          {m === "light" ? <IconSun /> : m === "dark" ? <IconMoon /> : <IconAuto />}
        </button>
      ))}
    </div>
  );
}

function Header() {
  return (
    <header className="hdr hdr-c">
      <Logo />
      <nav className="nav nav-c" aria-label="Разделы">
        {NAV.map(({ label }, i) => (
          <a
            key={label}
            href="#kit-nav"
            className={i === 1 ? "is-current" : undefined}
            aria-current={i === 1 ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>
      <ThemeSwitch />
    </header>
  );
}

function HeaderSection() {
  return (
    <Section n={3} title="Шапка (широкий экран) — C, стекло" look="надпись с отражением, переключатель темы B справа.">
      <Variant letter="C" name="Стеклянная плашка над небом" wide>
        <Header />
      </Variant>
    </Section>
  );
}

function ThemeButtonSection() {
  return (
    <Section n={8} title="Кнопка темы — B" look="три положения; на телефоне она будет в профиле, не в нижней панели.">
      <Variant letter="B" name="Гелевый переключатель на три положения">
        <div className="logo-stage">
          <ThemeSwitch />
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- bottom bar */

function BottomBar({ className }: { className: string }) {
  return (
    <nav className={`bbar bbar-a ${className}`} aria-label="Разделы">
      {NAV.map(({ label, Icon }, i) => (
        <a
          key={label}
          href="#kit-nav"
          className={i === 0 ? "is-current" : undefined}
          aria-current={i === 0 ? "page" : undefined}
        >
          {i === 0 ? <Icon tone="blue" /> : <Icon tone="white" />}
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );
}

function BottomBarSection() {
  return (
    <Section
      n={4}
      title="Нижняя панель (телефон) — A, исправленная"
      look="подписи белые на тёмной части полосы, текущий раздел — белый гель с синей подписью; в рамке 375 px та же панель стоит внизу экрана в настоящем размере."
    >
      <Variant letter="A" name="Синий глянец">
        <div className="phone-mock">
          <div className="phone-mock-content">
            <div className="phone-mock-line" />
            <div className="phone-mock-line short" />
            <div className="phone-mock-line" />
          </div>
          <BottomBar className="bbar-mock" />
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- buttons */

function ButtonSection() {
  return (
    <Section n={5} title="Гелевая кнопка — A" look="все состояния; нажми и держи — блик гаснет; Tab — кольцо фокуса.">
      <Variant letter="A" name="Капля (таблетка)" wide>
        <div className="button-grid">
          <button type="button" className="gel gel-a">Обычная</button>
          <button type="button" className="gel gel-a gel--primary">Отправить</button>
          <button type="button" className="gel gel-a gel--danger">Удалить</button>
          <button type="button" className="gel gel-a gel--primary is-pressed">Нажатая</button>
          <button type="button" className="gel gel-a gel--primary" disabled>
            Отключена
          </button>
          <button type="button" className="gel gel-a gel--success">Начать контест</button>
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- modules */

function ModuleSection() {
  const samples = [
    ["blue", "Условие"],
    ["green", "Мои работы"],
    ["orange", "Объявление"],
  ] as const;
  return (
    <Section n={6} title="Блок-модуль — B" look="гелевая вкладка на верхнем крае, три цвета.">
      <Variant letter="B" name="Гелевая вкладка" wide>
        <div className="mod-stack mod-stack--row">
          {samples.map(([color, title]) => (
            <article key={color} className={`mod mod-b mod--${color}`}>
              <h3 className="mod-head">{title}</h3>
              <div className="mod-body">
                <p>
                  Напишите программу, которая читает два числа и выводит их сумму. Подробнее — в{" "}
                  <a href="#kit-link">памятке по вводу</a>, а прочитанная ссылка —{" "}
                  <a href="/dev/kit" className="is-visited">
                    фиолетовая
                  </a>
                  .
                </p>
              </div>
            </article>
          ))}
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- verdicts */

interface Pill {
  kind: string;
  code?: string;
  text: string;
}

const PILLS: readonly Pill[] = [
  { kind: "ok", text: "ЗАЧТЕНО" },
  { kind: "bad", code: "WA", text: "тест 7" },
  { kind: "bad", code: "TL", text: "тест 3" },
  { kind: "bad", code: "ML", text: "тест 12" },
  { kind: "bad", code: "RE", text: "тест 2" },
  { kind: "bad", code: "CE", text: "" },
  { kind: "bad", code: "PE", text: "тест 4" },
  { kind: "bad", code: "OL", text: "тест 5" },
  { kind: "partial", text: "ЧАСТИЧНО 60/100" },
  { kind: "wait", text: "ПРОВЕРЯЕТСЯ" },
  { kind: "queue", text: "В ОЧЕРЕДИ" },
  { kind: "muted", text: "НЕ ПРОВЕРЯЛОСЬ" },
  { kind: "sys", text: "ОШИБКА СИСТЕМЫ" },
  { kind: "grade", text: "8 / 10" },
];

function VerdictSection() {
  const [sparkle, setSparkle] = useState(0);
  return (
    <Section
      n={7}
      title="Капсула вердикта — A"
      look="подписи — заглушки до strings.ts (4.2); искорка на «ЗАЧТЕНО» один раз."
    >
      <Variant letter="A" name="Таблетка с бликом" wide>
        <div className="pill-grid">
          {PILLS.map((pill, j) => (
            <span key={j} className={`pill pill-a pill--${pill.kind}`}>
              {pill.code !== undefined ? <span className="pill-code">{pill.code}</span> : null}
              {pill.code !== undefined && pill.text !== "" ? <span aria-hidden="true"> · </span> : null}
              {pill.text !== "" ? <span>{pill.text}</span> : null}
              {j === 0 ? <span key={sparkle} className="sparkle" aria-hidden="true" /> : null}
            </span>
          ))}
        </div>
        <div className="kit-note">
          <button
            type="button"
            className="kit-plain-button"
            onClick={() => {
              setSparkle((n) => n + 1);
            }}
          >
            Повторить искорку
          </button>
        </div>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- LCD */

function Lcd() {
  return (
    <div className="lcd lcd-a" role="img" aria-label="В очереди 3, проверяется 5">
      <span className="lcd-ghost" aria-hidden="true">
        в очереди: 888 · проверяется: 88
      </span>
      <span className="lcd-text" aria-hidden="true">
        в очереди: 003 · проверяется: 05
      </span>
    </div>
  );
}

function LcdSection() {
  return (
    <Section n={9} title="LCD-табло — A" look="читается в обеих темах.">
      <Variant letter="A" name="Зелёный LCD с «тенью» сегментов">
        <Lcd />
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- fonts */

function FontSection() {
  return (
    <Section n={10} title="Шрифты — PT Sans и JetBrains Mono" look="кириллица, цифры, полужирный; код.">
      <Variant letter="PT Sans" name="основной текст">
        <div className="font-sample">
          <h3>Задача A. Сумма двух чисел</h3>
          <p>
            Даны два целых числа <i>a</i> и <i>b</i> (−10⁹ ≤ a, b ≤ 10⁹). Выведите их сумму. Ввод — из стандартного
            потока, вывод — в стандартный поток.
          </p>
          <p>0123456789 · 60/100 · 12:45 · №7 · <b>Полужирный текст</b></p>
          <p className="font-small">Мелкий текст 14 px: срок сдачи — 15 декабря, 23:59 (Новосибирск)</p>
        </div>
      </Variant>
      <Variant letter="JetBrains Mono" name="код, коды вердиктов, LCD, места">
        <pre className="code-sample">
          {`#include <iostream>
// сумма двух чисел
int main() {
    long long a, b;
    std::cin >> a >> b;
    std::cout << a + b << '\\n';
}   0O 1lI WA TL ML 007`}
        </pre>
      </Variant>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- vibe: mid */

const BANNERS = [
  { cls: "b88-cpp", top: "C/C++", bottom: "powered", alt: "C/C++ powered" },
  { cls: "b88-nsk", top: "Сделано в", bottom: "Новосибирске", alt: "Сделано в Новосибирске" },
  { cls: "b88-any", top: "Лучше всего смотреть", bottom: "в любом браузере", alt: "Лучше всего смотреть в любом браузере" },
] as const;

function VibeSection() {
  return (
    <Section
      n={11}
      title="Насыщенность — средне"
      look="всё выбранное вместе: пузыри, закреплённое объявление бегущей строкой, табло, баннеры 88×31 (без «Python inside»), искорка, гостевая книга."
    >
      <Variant letter="2" name="Средне" wide>
        <div className="mini">
          <div className="mini-bubbles" aria-hidden="true">
            <Bubbles count={5} />
          </div>
          <Header />
          <div className="mini-marquee" role="marquee" aria-label="Объявление" tabIndex={0}>
            <span className="mini-marquee-track">
              Контест «Зимний кубок» начинается в субботу в 10:00 — не забудьте зарядить телефон!
            </span>
          </div>
          <div className="mini-cols">
            <aside className="mini-side">
              <div className="mini-card">
                <span className="mini-avatar" aria-hidden="true">
                  ИП
                </span>
                <b>Ира Петрова</b>
              </div>
              <Lcd />
              <div className="mini-construction">
                <IconProfile tone="orange" />
                <span>Тут пока пусто</span>
              </div>
            </aside>
            <div className="mini-main">
              <article className="mod mod-b mod--blue">
                <h3 className="mod-head">
                  <IconFeed tone="white" /> Лента
                </h3>
                <div className="mod-body">
                  <p>Новое задание: «Циклы, часть 2». Срок — пятница.</p>
                  <span className="pill pill-a pill--ok">
                    ЗАЧТЕНО
                    <span className="sparkle" aria-hidden="true" />
                  </span>
                </div>
              </article>
              <article className="mod mod-b mod--green">
                <h3 className="mod-head">
                  <IconMaterials tone="white" /> Гостевая книга
                </h3>
                <div className="mod-body">
                  <p className="gb-entry">
                    <b>Преподаватель</b> <span className="gb-date">12.12.2026, 18:40</span>
                    <br />
                    Хорошее решение, но проверь пустой ввод.
                  </p>
                </div>
              </article>
            </div>
          </div>
          <footer className="mini-foot">
            <div className="b88-row">
              {BANNERS.map((b) => (
                <span key={b.cls} className={`b88 ${b.cls}`} role="img" aria-label={b.alt}>
                  <span aria-hidden="true">{b.top}</span>
                  <span aria-hidden="true">{b.bottom}</span>
                </span>
              ))}
            </div>
            <span className="mini-foot-note">Solvr · 2026</span>
          </footer>
        </div>
      </Variant>
    </Section>
  );
}
