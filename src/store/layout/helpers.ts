export function buildSpecificLayoutName(
  username: string | null,
  breakpoint: string,
  dashboardSideTabId: string | null
): string {
  if (!username) {
    return dashboardSideTabId ? `dashboard-tab-${dashboardSideTabId}` : 'dashboard'
  }

  // encode . and % to avoid issues with Moonraker DB keys (dots are JSON path separators)
  const encodedUsername = username.replace(
    /[%.]/g,
    m => `%${m.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
  )

  const tabSegment = dashboardSideTabId ? `tab-${dashboardSideTabId}-` : ''

  return `dashboard-${tabSegment}${breakpoint}-${encodedUsername}`
}
