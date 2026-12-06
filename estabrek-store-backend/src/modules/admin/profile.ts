import { prisma } from "../../lib/prisma.js";
import { SITE_ROW_ORDER } from "../../lib/siteRow.js";
import { ALL_PERMISSIONS, OWN_ACCOUNT_PERMISSIONS, cleanPermissions } from "./permissions.js";
import { mainLanguage } from "../../lib/translations.js";
import { editorPrefsOf } from "./editorPrefs.js";

/**
 * The signed-in admin as the admin app needs it: profile, owner or team
 * member, role name and the permissions that decide which pages it shows.
 */
export async function adminProfile(adminId: string) {
  const a = await prisma.adminUser.findUnique({
    where: { id: adminId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      locale: true,
      editor: true,
      phone: true,
      secondEmail: true,
      secondPhone: true,
      twoFactorEnabled: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      staffRole: { select: { id: true, name: true, permissions: true } },
    },
  });
  if (!a) return null;
  // Their own choice, else the store's main language (admin → لغات المتجر).
  const settings = a.locale ? null : await prisma.siteSettings.findFirst({ orderBy: SITE_ROW_ORDER, select: { header: true } });
  const owner = a.role === "SUPERADMIN";
  const permissions = owner
    ? [...ALL_PERMISSIONS, ...OWN_ACCOUNT_PERMISSIONS]
    : [...cleanPermissions(a.staffRole?.permissions ?? []), ...OWN_ACCOUNT_PERMISSIONS];
  const { staffRole, ...rest } = a;
  return {
    ...rest,
    locale: a.locale ?? mainLanguage(settings?.header),
    localeChosen: Boolean(a.locale),
    editor: editorPrefsOf(a.editor),
    owner,
    staffRole: staffRole ? { id: staffRole.id, name: staffRole.name } : null,
    permissions,
  };
}
