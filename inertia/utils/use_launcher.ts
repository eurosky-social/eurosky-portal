import type { AtUriString } from '@atproto/syntax'
import { usePage } from '@inertiajs/react'
import { useSyncExternalStore } from 'react'
import type { LauncherApp } from '#services/atstore_service'
import { find, preferred, serverSnapshot, snapshot, subscribe, toUri } from '~/utils/apps'

/**
 * Get the apps that open things, with their icons and whether they are a
 * favorite (`launcherApps` of the page).
 *
 * @returns
 *   Apps.
 */
export function useLauncherApps(): Array<LauncherApp> {
  const { props } = usePage<{ launcherApps?: Array<LauncherApp> }>()
  return props.launcherApps ?? []
}

/**
 * Find the apps that open something, and the one to prefer:
 * the last one picked, then a favorite, then Mu.
 *
 * @param uri
 *   `at://` URI.
 * @returns
 *   Choices, the preferred one and its app, and the last pick.
 */
export function useLauncher(uri: AtUriString) {
  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const launcherApps = useLauncherApps()
  const favorites = launcherApps.filter((app) => app.favorite).map((app) => app.atUri)
  const choices = find(uri)
  const choice = preferred(choices, value, favorites)
  const app = launcherApps.find((d) => d.atUri === choice?.[0])
  return { app, choice, choices, value }
}

/**
 * Get the URL to open a web URL in the preferred app,
 * for URLs that apps open (such as `https://bsky.app/profile/…`).
 *
 * @param href
 *   URL.
 * @returns
 *   URL in the preferred app, if any.
 */
export function useLaunchUrl(href: string | undefined): string | undefined {
  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const favorites = useLauncherApps()
    .filter((app) => app.favorite)
    .map((app) => app.atUri)
  const atUri = href ? toUri(href) : undefined
  return atUri ? preferred(find(atUri), value, favorites)?.[1] : undefined
}
