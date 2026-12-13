import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";

import { studentApi } from "../api/client.ts";
import { AUTH } from "../strings.ts";
import { useToast } from "../ui/Toast.tsx";
import { LOGIN_PATH } from "./next.ts";
import { forgetSession } from "./signed-out.ts";

export async function logoutRequest(): Promise<void> {
  await studentApi.POST("/api/auth/logout");
}

/** «Выйти»: the session is revoked on the server, then the login page; the cache is forgotten after leaving. */
export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  return useMutation({
    mutationFn: logoutRequest,
    onSuccess: async () => {
      await navigate(LOGIN_PATH, { replace: true });
      forgetSession(queryClient);
    },
    onError: () => {
      toast.show(AUTH.logoutFailed, "error");
    },
  });
}
