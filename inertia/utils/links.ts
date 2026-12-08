import { createContext, useContext } from 'react'

/**
 * Whether links in rich text and link cards link:
 * off in something that is a link itself, such as a quoted post.
 */
export const LinksContext = createContext(true)

/**
 * @returns
 *   Whether to link.
 */
export function useLinks(): boolean {
  return useContext(LinksContext)
}
