/** Navigation map shared by the sidebar, the phone tab bar and the "Go to" search. */
export const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', short: 'Home', hint: 'Today at a glance and the shift briefing', keywords: 'home kpi briefing' },
      { to: '/analytics', label: 'Analytics', hint: 'Trends, delays and incident statistics', keywords: 'charts stats reports trends on-time' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/flights', label: 'Flights', hint: 'Schedule, status and gate assignments', keywords: 'arrivals departures schedule delays' },
      { to: '/map', label: 'Route map', short: 'Map', hint: 'Airlines, routes and aircraft in the air', keywords: 'map airlines routes planes aircraft live tracking replay' },
      { to: '/gates', label: 'Gates and stands', short: 'Gates', hint: 'Gate status and utilisation', keywords: 'stands terminal utilization' },
      { to: '/staff', label: 'Staff and shifts', short: 'Staff', hint: 'Roster, shift timeline and coverage', keywords: 'roster people crew coverage' },
      { to: '/incidents', label: 'Incidents', hint: 'Reported problems and tasks', keywords: 'issues tasks problems triage' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/automation', label: 'Automation', hint: 'Rules that watch operations and raise alerts', keywords: 'rules jobs' },
      { to: '/users', label: 'Users', hint: 'Accounts and roles', keywords: 'accounts admin roles', admin: true },
    ],
  },
]

export function navGroupsFor(isAdmin) {
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.admin || isAdmin) })).filter((g) => g.items.length)
}

export const ALL_PAGES = NAV_GROUPS.flatMap((g) => g.items)

/** Tabs shown in the bar at the bottom of the screen on phones. */
export const TAB_PATHS = ['/', '/flights', '/gates', '/incidents']

export function pageFor(pathname) {
  return ALL_PAGES.find((p) => (p.to === '/' ? pathname === '/' : pathname.startsWith(p.to)))
}
