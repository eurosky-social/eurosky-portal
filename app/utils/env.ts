/**
 * Create a parser of comma-separated environment variables.
 *
 * @param validate
 *   Validate and turn each item into a value (optional);
 *   such as `Env.schema.string({ format: 'url' })`.
 * @returns
 *   Parser, which gives the items (trimmed, empty ones dropped) or `undefined`
 *   if not set.
 */
export function commaSeparated(
  validate?: (key: string, value: string) => string
): (key: string, value?: string) => Array<string> | undefined {
  return function (key, value) {
    if (!value) return

    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => (validate ? validate(key, item) : item))
  }
}

/**
 * Parse a WebSocket URL (`ws:` or `wss:`);
 * `Env.schema.string({ format: 'url' })` only allows `http:`, `https:`, and
 * `ftp:`.
 *
 * @param key
 *   Name of the variable.
 * @param value
 *   Value, if set.
 * @returns
 *   URL, or `undefined` if not set.
 * @throws
 *   When not a WebSocket URL.
 */
export function webSocketUrl(key: string, value?: string): string | undefined {
  if (!value) return
  const url = URL.parse(value)
  if (url && (url.protocol === 'ws:' || url.protocol === 'wss:')) return value
  throw new Error(`Expected \`${key}\` to be a \`ws:\` or \`wss:\` URL, not \`${value}\``)
}
