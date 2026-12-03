/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'oauth.logout': {
    methods: ["POST"],
    pattern: '/oauth/logout',
    tokens: [[0,"oauth"],[0,"logout"]],
    types: placeholder as Registry['oauth.logout']['types'],
  },
  'oauth.login': {
    methods: ["POST"],
    pattern: '/oauth/login',
    tokens: [[0,"oauth"],[0,"login"]],
    types: placeholder as Registry['oauth.login']['types'],
  },
  'oauth.signup': {
    methods: ["POST"],
    pattern: '/oauth/signup',
    tokens: [[0,"oauth"],[0,"signup"]],
    types: placeholder as Registry['oauth.signup']['types'],
  },
  'oauth.callback': {
    methods: ["GET","HEAD"],
    pattern: '/oauth/callback',
    tokens: [[0,"oauth"],[0,"callback"]],
    types: placeholder as Registry['oauth.callback']['types'],
  },
  'home': {
    methods: ["GET","HEAD"],
    pattern: '/',
    tokens: [[0,"/"]],
    types: placeholder as Registry['home']['types'],
  },
  'account.create': {
    methods: ["GET","HEAD"],
    pattern: '/create-account',
    tokens: [[0,"create-account"]],
    types: placeholder as Registry['account.create']['types'],
  },
  'auth.login': {
    methods: ["GET","HEAD"],
    pattern: '/login',
    tokens: [[0,"login"]],
    types: placeholder as Registry['auth.login']['types'],
  },
  'auth.forget': {
    methods: ["DELETE"],
    pattern: '/login/accounts/:did',
    tokens: [[0,"login"],[0,"accounts"],[1,"did"]],
    types: placeholder as Registry['auth.forget']['types'],
  },
  'account.show': {
    methods: ["GET","HEAD"],
    pattern: '/account',
    tokens: [[0,"account"]],
    types: placeholder as Registry['account.show']['types'],
  },
  'account.disconnect': {
    methods: ["DELETE"],
    pattern: '/account/connections/:clientId',
    tokens: [[0,"account"],[0,"connections"],[1,"clientId"]],
    types: placeholder as Registry['account.disconnect']['types'],
  },
  'account.dismiss_welcome': {
    methods: ["POST"],
    pattern: '/account/dismiss-welcome',
    tokens: [[0,"account"],[0,"dismiss-welcome"]],
    types: placeholder as Registry['account.dismiss_welcome']['types'],
  },
  'activity.show': {
    methods: ["GET","HEAD"],
    pattern: '/activity',
    tokens: [[0,"activity"]],
    types: placeholder as Registry['activity.show']['types'],
  },
  'activity.detail': {
    methods: ["GET","HEAD"],
    pattern: '/activity/:collection/:rkey',
    tokens: [[0,"activity"],[1,"collection"],[1,"rkey"]],
    types: placeholder as Registry['activity.detail']['types'],
  },
  'discover.favorite': {
    methods: ["POST"],
    pattern: '/apps/:rkey/favorite',
    tokens: [[0,"apps"],[1,"rkey"],[0,"favorite"]],
    types: placeholder as Registry['discover.favorite']['types'],
  },
  'discover.unfavorite': {
    methods: ["DELETE"],
    pattern: '/apps/:rkey/favorite',
    tokens: [[0,"apps"],[1,"rkey"],[0,"favorite"]],
    types: placeholder as Registry['discover.unfavorite']['types'],
  },
  'dashboard.show': {
    methods: ["GET","HEAD"],
    pattern: '/dashboard',
    tokens: [[0,"dashboard"]],
    types: placeholder as Registry['dashboard.show']['types'],
  },
  'dashboard.apps': {
    methods: ["GET","HEAD"],
    pattern: '/dashboard/apps',
    tokens: [[0,"dashboard"],[0,"apps"]],
    types: placeholder as Registry['dashboard.apps']['types'],
  },
  'files.show': {
    methods: ["GET","HEAD"],
    pattern: '/files',
    tokens: [[0,"files"]],
    types: placeholder as Registry['files.show']['types'],
  },
  'oauth2.authorize': {
    methods: ["GET","HEAD"],
    pattern: '/oauth2/authorize',
    tokens: [[0,"oauth2"],[0,"authorize"]],
    types: placeholder as Registry['oauth2.authorize']['types'],
  },
  'oauth2.decide': {
    methods: ["POST"],
    pattern: '/oauth2/authorize',
    tokens: [[0,"oauth2"],[0,"authorize"]],
    types: placeholder as Registry['oauth2.decide']['types'],
  },
  'account.onboarding': {
    methods: ["GET","HEAD"],
    pattern: '/onboarding',
    tokens: [[0,"onboarding"]],
    types: placeholder as Registry['account.onboarding']['types'],
  },
  'account.store_acceptance': {
    methods: ["POST"],
    pattern: '/onboarding',
    tokens: [[0,"onboarding"]],
    types: placeholder as Registry['account.store_acceptance']['types'],
  },
  'dtp.media': {
    methods: ["POST"],
    pattern: '/_dtp/media',
    tokens: [[0,"_dtp"],[0,"media"]],
    types: placeholder as Registry['dtp.media']['types'],
  },
  'health_checks.live': {
    methods: ["GET","HEAD"],
    pattern: '/_health',
    tokens: [[0,"_health"]],
    types: placeholder as Registry['health_checks.live']['types'],
  },
  'health_checks.ready': {
    methods: ["GET","HEAD"],
    pattern: '/_readiness',
    tokens: [[0,"_readiness"]],
    types: placeholder as Registry['health_checks.ready']['types'],
  },
  'discover.apps': {
    methods: ["GET","HEAD"],
    pattern: '/apps',
    tokens: [[0,"apps"]],
    types: placeholder as Registry['discover.apps']['types'],
  },
  'discover.app': {
    methods: ["GET","HEAD"],
    pattern: '/apps/:rkey',
    tokens: [[0,"apps"],[1,"rkey"]],
    types: placeholder as Registry['discover.app']['types'],
  },
  'explore.learn_more': {
    methods: ["GET","HEAD"],
    pattern: '/explore/learn-more',
    tokens: [[0,"explore"],[0,"learn-more"]],
    types: placeholder as Registry['explore.learn_more']['types'],
  },
  'faq.show': {
    methods: ["GET","HEAD"],
    pattern: '/faq',
    tokens: [[0,"faq"]],
    types: placeholder as Registry['faq.show']['types'],
  },
  'legal.show': {
    methods: ["GET","HEAD"],
    pattern: '/legal/:document',
    tokens: [[0,"legal"],[1,"document"]],
    types: placeholder as Registry['legal.show']['types'],
  },
  'oauth2.revoke': {
    methods: ["POST"],
    pattern: '/oauth2/revoke',
    tokens: [[0,"oauth2"],[0,"revoke"]],
    types: placeholder as Registry['oauth2.revoke']['types'],
  },
  'oauth2.token': {
    methods: ["POST"],
    pattern: '/oauth2/token',
    tokens: [[0,"oauth2"],[0,"token"]],
    types: placeholder as Registry['oauth2.token']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
