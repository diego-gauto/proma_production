import { LoginResponse } from "../api/client";

type AuthenticatedUser = LoginResponse["user"];

export function getLandingPath(user: AuthenticatedUser): "/pedidos" | "/ordenes" {
  const hasGlobalOrderManagement = user.permissions?.some((permission) =>
    permission.isAllowed &&
    permission.sectorCode === null &&
    (permission.action === "ADMINISTRAR" || permission.action === "CREAR"),
  ) ?? false;

  const isLegacyProductionAccount = user.email === "proveedores@promatesrl.com" || user.email === "proveedores@promatexsrl.com";

  if (user.role === "ADMIN" || user.isProduction || isLegacyProductionAccount || user.isDesign || user.isExpedition || hasGlobalOrderManagement) {
    return "/pedidos";
  }

  return "/ordenes";
}
