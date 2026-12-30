export function getRoleDashboardHref(
  role: string | null | undefined
): string {
  switch (role) {
    case "admin":
      return "/admin/dashboard";
    case "operator":
      return "/operator/dashboard";
    case "user":
    default:
      return "/dashboard";
  }
}
