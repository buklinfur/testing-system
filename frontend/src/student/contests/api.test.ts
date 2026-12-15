import { describe, expect, it } from "vitest";

import { ApiError, networkError } from "../../api/errors.ts";
import { refusalText } from "./api.ts";

describe("refusalText", () => {
  it("a wrong code, a closed contest and the other refusals in words", () => {
    expect(refusalText(new ApiError({ status: 403, code: "wrong_code" }))).toBe(
      "Код не подошёл. Проверьте его у учителя.",
    );
    expect(refusalText(new ApiError({ status: 409, code: "contest_over" }))).toBe("Контест уже закончился.");
    expect(refusalText(new ApiError({ status: 409, code: "something_new" }))).toBe(
      "Не получилось. Обновите страницу и попробуйте снова.",
    );
  });

  it("too many attempts: the wait, counted down by the caller", () => {
    const limited = new ApiError({ status: 429, code: "rate_limited", retryAfterS: 125 });
    expect(refusalText(limited)).toBe("Слишком много попыток. Попробовать снова можно через 2:05.");
    expect(refusalText(limited, 9)).toBe("Слишком много попыток. Попробовать снова можно через 0:09.");
  });

  it("no answer and a broken server are not «refused»", () => {
    expect(refusalText(networkError(new TypeError("x")))).toBe("Нет связи с сервером. Попробуйте ещё раз.");
    expect(refusalText(new ApiError({ status: 502, code: "bad_gateway" }))).toBe(
      "Сервер не смог ответить. Попробуйте ещё раз чуть позже.",
    );
  });
});
