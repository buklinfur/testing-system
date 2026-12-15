import { useState } from "react";

import { STUDENT_NAV } from "../../layout/nav.ts";
import { AppShell } from "../../layout/AppShell.tsx";
import { LoadView } from "../../layout/LoadIndicator.tsx";
import { StartDialogText } from "../../student/contests/ContestsPage.tsx";
import type { ContestRow } from "../../student/contests/model.ts";
import { CONTESTS } from "../../strings.ts";
import { ConfirmDialog } from "../../ui/ConfirmDialog.tsx";
import type { LoadOut } from "../../layout/load.ts";
import { VERDICT_SHORT } from "../../strings.ts";
import { Banners88 } from "../../ui/Banners88.tsx";
import { Button } from "../../ui/Button.tsx";
import { EmptyState } from "../../ui/EmptyState.tsx";
import { ErrorState } from "../../ui/ErrorState.tsx";
import { Field, TextInput } from "../../ui/Field.tsx";
import { Guestbook } from "../../ui/Guestbook.tsx";
import { IconAuto, IconMoon, IconSun } from "../../ui/icons.tsx";
import { LcdCounter } from "../../ui/LcdCounter.tsx";
import { Marquee } from "../../ui/Marquee.tsx";
import { ModuleBlock } from "../../ui/ModuleBlock.tsx";
import { Skeleton } from "../../ui/Skeleton.tsx";
import { Spinner } from "../../ui/Spinner.tsx";
import { useToast } from "../../ui/Toast.tsx";
import { GradeBadge, PlaceBadge, StatusBadge, VerdictBadge } from "../../ui/VerdictBadge.tsx";

/**
 * The sheet of /dev/kit: every element of STYLE_BRIEF.md §9 on the real components (src/ui, src/layout). The
 * texts of the samples are samples; the texts of the interface come from strings.ts.
 */
const LOAD_SAMPLE: LoadOut = {
  level: "busy",
  queue_length: 3,
  workers_online: 5,
  workers_busy: 5,
  typical_seconds: 4,
  my_position: null,
  my_wait_seconds: null,
  server_time: "2026-12-14T06:00:00Z",
};

export function KitSheet() {
  return (
    <AppShell
      load={<LoadView load={LOAD_SAMPLE} />}
      aside={
        <ModuleBlock title="Колонка страницы">
          <p>Например, сведения о контесте.</p>
        </ModuleBlock>
      }
    >
      <StartDialogBlock />
      <ModuleBlock title="1. Небо D — фон всей страницы">
        <p>
          Холм слева, вода на всю ширину позади него, пузыри. Ниже — «окно» без панелей: через него видно небо; холм и
          вода — у нижнего края окна браузера.
        </p>
      </ModuleBlock>
      <div className="kit-window">
        <p className="kit-note">окно в небо</p>
      </div>

      <ModuleBlock title="2. Шапка и нижняя панель">
        <p>
          Широкий экран — стеклянная шапка сверху (надпись, разделы, тема). 375 px — узкая стеклянная полоса с надписью
          и глянцевая нижняя панель; тема там — в профиле (этап 6).
        </p>
      </ModuleBlock>

      <ButtonsBlock />
      <FieldsBlock />
      <ModulesBlock />
      <VerdictsBlock />
      <LoadBlock />
      <WaitingBlock />
      <StatesBlock />
      <StandingsBlock />
      <Guestbook
        entries={[
          { id: 1, author: "Мария Ивановна", at: "12.12.2026, 18:40", text: "Хорошее решение, но проверь пустой ввод." },
          { id: 2, author: "Мария Ивановна", at: "13.12.2026, 09:15", text: "Теперь всё верно.\nЗачтено." },
        ]}
      />
      <Guestbook title="Гостевая книга — пустая" entries={[]} />
      <MarqueeBlock />
      <ToastBlock />
      <FontsBlock />
      <IconsBlock />
    </AppShell>
  );
}

function ButtonsBlock() {
  return (
    <ModuleBlock title="3. Кнопки">
      <div className="kit-row">
        <Button>Обычная</Button>
        <Button kind="primary">Отправить</Button>
        <Button kind="danger">Удалить</Button>
        <Button kind="success">Начать контест</Button>
        <Button kind="primary" aria-pressed="true">
          Нажатая
        </Button>
        <Button kind="primary" disabled>
          Отключена
        </Button>
      </div>
      <p className="kit-note">Нажми и держи — блик гаснет; Tab — голубое кольцо фокуса.</p>
    </ModuleBlock>
  );
}

function FieldsBlock() {
  return (
    <ModuleBlock title="4. Поля ввода">
      <div className="kit-grid">
        <TextInput label="Логин" autoComplete="off" placeholder="ivan.petrov" />
        <TextInput label="Пароль" type="password" hint="Не меньше 10 символов." />
        <TextInput label="Код из приложения" inputMode="numeric" error="Код не подошёл, попробуйте ещё раз." />
        <TextInput label="Отключено" disabled value="нельзя менять" readOnly />
        <Field label="Язык">
          {(control) => (
            <select {...control} style={{ minHeight: 44, borderRadius: 10, padding: "0 8px" }}>
              <option>Python 3</option>
              <option>C++ 17</option>
            </select>
          )}
        </Field>
      </div>
    </ModuleBlock>
  );
}

function ModulesBlock() {
  return (
    <ModuleBlock title="5. Блоки-модули" color="orange">
      <p>Три цвета полосы — по типу раздела:</p>
      <div className="kit-grid">
        {(["blue", "green", "orange"] as const).map((c) => (
          <ModuleBlock key={c} title={c === "blue" ? "Условие" : c === "green" ? "Мои работы" : "Объявление"} color={c} level={3}>
            <p>
              Текст на непрозрачной панели. <a href="#kit">Ссылка</a> и{" "}
              <a href="/dev/kit">посещённая ссылка</a>.
            </p>
          </ModuleBlock>
        ))}
      </div>
    </ModuleBlock>
  );
}

const TEST_NO: Record<string, number> = { WA: 7, PE: 4, TL: 3, ML: 12, RE: 2, OL: 5 };

function VerdictsBlock() {
  const [again, setAgain] = useState(0);
  return (
    <ModuleBlock title="6. Капсулы вердиктов и оценок">
      <div className="kit-row">
        {Object.keys(VERDICT_SHORT).map((code) => (
          <VerdictBadge
            key={code === "OK" ? `OK-${String(again)}` : code}
            verdict={code}
            testNo={TEST_NO[code] ?? null}
            score={60}
            maxScore={100}
            celebrate={code === "OK"}
            title={`(полное название с сервера для ${code})`}
          />
        ))}
        <VerdictBadge verdict="XX" />
      </div>
      <div className="kit-row" style={{ marginTop: 12 }}>
        <StatusBadge status="queued" />
        <StatusBadge status="judging" />
        <GradeBadge kind="points" score={8} max={10} />
        <GradeBadge key={`p-${String(again)}`} kind="passed" passed celebrate />
        <GradeBadge kind="passed" passed={false} />
        <Button
          onClick={() => {
            setAgain((n) => n + 1);
          }}
        >
          Повторить искорку
        </Button>
      </div>
      <p className="kit-note">
        «XX» — неизвестный код: показывается как есть. Подписи — strings.ts; полное название — подсказка с сервера.
      </p>
    </ModuleBlock>
  );
}

const SAMPLE_PERSONAL: ContestRow = {
  slug: "sample",
  title: "Олимпиада 8 класса",
  mode: "full",
  phase: "running",
  state: "published",
  starts_at: "2026-12-01T03:00:00Z",
  ends_at: "2026-12-31T16:00:00Z",
  timing_mode: "personal",
  personal_duration: 5400,
  access_mode: "open",
  has_access: true,
  joined: false,
  joined_via: null,
  started_at: null,
  window: null,
  standings_open: false,
};

function StartDialogBlock() {
  const [open, setOpen] = useState(false);
  return (
    <ModuleBlock title="0. Диалог «Начать»" color="orange">
      <p>
        Окно со стеклянным заголовком; на телефоне — шторка снизу, кнопки во всю ширину. Фокус при открытии — на
        «Отмена»: случайный Enter не запускает таймер. Esc закрывает.
      </p>
      <Button onClick={() => { setOpen(true); }}>Открыть диалог</Button>
      <ConfirmDialog
        open={open}
        title={CONTESTS.startTitle(SAMPLE_PERSONAL.title)}
        confirmLabel={CONTESTS.startConfirm}
        onConfirm={() => { setOpen(false); }}
        onCancel={() => { setOpen(false); }}
      >
        <StartDialogText row={SAMPLE_PERSONAL} zone="Asia/Novosibirsk" />
      </ConfirmDialog>
    </ModuleBlock>
  );
}

function LoadBlock() {
  return (
    <ModuleBlock title="7. LCD-табло и баннеры 88×31" color="green">
      <div className="kit-row">
        <LcdCounter queue={0} judging={0} />
        <LcdCounter queue={3} judging={5} />
        <LcdCounter queue={1234} judging={12} />
      </div>
      <p>
        Под шапкой: на широком экране всегда, на телефоне — только когда посылка ученика в очереди или проверка стоит.
      </p>
      <div className="kit-row">
        <LoadView load={LOAD_SAMPLE} />
        <LoadView load={{ ...LOAD_SAMPLE, my_position: 2, my_wait_seconds: 130 }} />
        <LoadView load={{ ...LOAD_SAMPLE, level: "offline", workers_online: 0, workers_busy: 0 }} />
        <LoadView load={LOAD_SAMPLE} stale />
        <LoadView load={undefined} />
      </div>
      <div style={{ marginTop: 12 }}>
        <Banners88 />
      </div>
    </ModuleBlock>
  );
}

function WaitingBlock() {
  return (
    <ModuleBlock title="8. Ожидание: индикатор и скелетоны">
      <div className="kit-row">
        <Spinner size="s" />
        <Spinner />
        <Spinner size="l" />
      </div>
      <div style={{ marginTop: 12 }}>
        <Skeleton lines={4} />
      </div>
    </ModuleBlock>
  );
}

function StatesBlock() {
  return (
    <>
      <EmptyState action={<Button kind="primary">К контестам</Button>}>
        Здесь появятся ваши работы, когда вы что-нибудь сдадите.
      </EmptyState>
      <ErrorState
        title="Сервер недоступен"
        onRetry={() => {
          /* sample */
        }}
      >
        Проверьте интернет и попробуйте ещё раз.
      </ErrorState>
    </>
  );
}

function StandingsBlock() {
  const rows = [
    ["Ира Петрова", 300],
    ["Саша Ким", 280],
    ["Лёша Смирнов", 250],
    ["Дима Орлов", 190],
    ["Вера Нестерова", 120],
  ] as const;
  return (
    <ModuleBlock title="9. Таблица результатов: топ-3" color="orange">
      <table className="kit-table">
        <thead>
          <tr>
            <th>Место</th>
            <th>Участник</th>
            <th>Баллы</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, points], i) => (
            <tr key={name}>
              <td>
                <PlaceBadge place={i + 1} />
              </td>
              <td>{name}</td>
              <td>{points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="kit-note">Сама таблица — в 5.2; здесь — места и разлиновка.</p>
    </ModuleBlock>
  );
}

function MarqueeBlock() {
  return (
    <ModuleBlock title="10. Закреплённое объявление" color="orange">
      <Marquee
        label="Объявление"
        text="Контест «Зимний кубок» начинается в субботу в 10:00 — не забудьте зарядить телефон!"
      />
      <p className="kit-note">Наведение или касание — пауза; при уменьшении движения — обычный текст.</p>
    </ModuleBlock>
  );
}

function ToastBlock() {
  const toast = useToast();
  return (
    <ModuleBlock title="11. Уведомления">
      <div className="kit-row">
        <Button
          onClick={() => {
            toast.show("Решение отправлено.");
          }}
        >
          Обычное
        </Button>
        <Button
          kind="success"
          onClick={() => {
            toast.show("Сохранено.", "success");
          }}
        >
          Успех
        </Button>
        <Button
          kind="danger"
          onClick={() => {
            toast.show("Не удалось сохранить: нет связи с сервером.", "error");
          }}
        >
          Ошибка
        </Button>
      </div>
      <p className="kit-note">Обычные и успех исчезают сами через 6 с, ошибка — только по крестику.</p>
    </ModuleBlock>
  );
}

function FontsBlock() {
  return (
    <ModuleBlock title="12. Шрифты" color="green">
      <h3>Задача A. Сумма двух чисел</h3>
      <p>
        Даны два целых числа <i>a</i> и <i>b</i> (−10⁹ ≤ a, b ≤ 10⁹). Выведите их сумму. <b>Полужирный</b>, цифры
        0123456789, №7.
      </p>
      <pre style={{ margin: "8px 0 0", padding: 12, background: "var(--code-bg)", borderRadius: 10, overflow: "auto" }}>
        {`#include <iostream>
int main() { long long a, b; std::cin >> a >> b; std::cout << a + b; }   // 0O 1lI`}
      </pre>
    </ModuleBlock>
  );
}

function IconsBlock() {
  return (
    <ModuleBlock title="13. Значки">
      <div className="kit-row kit-icons">
        {STUDENT_NAV.map(({ to, Icon }) => (
          <Icon key={to} />
        ))}
        <IconSun />
        <IconMoon />
        <IconAuto />
        <img src="/icon-192.png" alt="Значок Solvr" />
        <img src="/favicon.ico" alt="favicon" style={{ width: 32, height: 32 }} />
      </div>
      <p className="kit-note">Значок сайта — временный (scripts/make-icons.py), заменяется рисунком владельца.</p>
    </ModuleBlock>
  );
}
