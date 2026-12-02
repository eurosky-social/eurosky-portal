import type { AtUriString } from '@atproto/syntax'
import { usePage } from '@inertiajs/react'
import { useSyncExternalStore } from 'react'
import type { LauncherApp } from '#services/atstore_service'
import { find, preferred, serverSnapshot, snapshot, subscribe } from '~/utils/apps'

/**
 * Find the apps that open something, and the one to prefer:
 * the last one picked, then a favorite, then Mu.
 *
 * @param uri
 *   `at://` URI.
 * @returns
 *   Choices, the preferred one, the page’s `launcherApps`, and the last pick.
 */
export function useLauncher(uri: AtUriString) {
  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const { props } = usePage<{ launcherApps?: Array<LauncherApp> }>()
  const launcherApps = props.launcherApps ?? []
  const favorites = launcherApps.filter((app) => app.favorite).map((app) => app.atUri)
  const choices = find(uri)
  const choice = preferred(choices, value, favorites)
  return { choice, choices, launcherApps, value }
}
