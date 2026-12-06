// src/api/account.api.ts
import { api } from "./http";
import { ENDPOINTS } from "./endpoints";

export type UpdateProfileInput = {
  name?: string;
  phone?: string | null;
  secondEmail?: string | null;
  secondPhone?: string | null;
  /** The admin's language for this member; null = the store's main language. */
  locale?: "ar" | "en" | "he" | null;
  /** The page editor as this member keeps it (studio/editorMode.ts): the keys sent replace theirs, the others stay. */
  editor?: { mode?: "basic" | "full"; welcomed?: boolean };
};

export async function getAdminMe() {
  const res = await api.get(ENDPOINTS.admin.account.me);
  return res.data as any;
}

export async function updateAdminProfile(body: UpdateProfileInput) {
  const res = await api.patch(ENDPOINTS.admin.account.profile, body);
  return res.data as any;
}

export async function requestEmailChange(newEmail: string) {
  const res = await api.post(ENDPOINTS.admin.account.emailChangeRequest, { newEmail });
  return res.data as any;
}

export async function confirmEmailChange(token: string) {
  const res = await api.post(ENDPOINTS.admin.account.emailChangeConfirm, { token });
  return res.data as any;
}
