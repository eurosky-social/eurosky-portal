import { BaseEvent } from '@adonisjs/core/events'

/**
 * Options for {@linkcode ActivityFeedViewed}.
 */
interface Options {
  /**
   * Client IP.
   */
  ip: string

  /**
   * Client user agent.
   */
  userAgent?: string | undefined
}

/**
 * Activity feed viewed.
 */
export default class ActivityFeedViewed extends BaseEvent {
  ip: string
  userAgent: string | undefined

  constructor(options: Options) {
    super()
    this.ip = options.ip
    this.userAgent = options.userAgent
  }
}
