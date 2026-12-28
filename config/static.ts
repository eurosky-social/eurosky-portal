import app from '@adonisjs/core/services/app'
import { defineConfig } from '@adonisjs/static'

/**
 * Configuration options to tweak the static files middleware.
 * The complete set of options are documented on the
 * official documentation website.
 *
 * https://docs.adonisjs.com/guides/basics/static-file-server
 */
const staticServerConfig = defineConfig({
  /**
   * Policy for files starting with a dot.
   */
  dotFiles: 'ignore',

  /**
   * Enable or disable static file serving middleware.
   */
  enabled: true,

  /**
   * Generate ETag headers for client/proxy caching.
   */
  etag: true,

  /**
   * Headers for `assets/`.
   */
  headers(path): Record<string, string> {
    // Vite uses file names based on contents so we can cache for a long time.
    return path.startsWith(app.publicPath('assets/'))
      ? { 'Cache-Control': 'public, max-age=31536000, immutable' }
      : {}
  },

  /**
   * Include Last-Modified headers for conditional requests.
   */
  lastModified: true,

  /**
   * Let browsers keep files, such as icons, for a while.
   */
  maxAge: '1d',
})

export default staticServerConfig
