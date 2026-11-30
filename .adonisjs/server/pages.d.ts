import '@adonisjs/inertia/types'

import type React from 'react'
import type { Prettify } from '@adonisjs/core/types/common'

type ExtractProps<T> =
  T extends React.FC<infer Props>
    ? Prettify<Omit<Props, 'children'>>
    : T extends React.Component<infer Props>
      ? Prettify<Omit<Props, 'children'>>
      : never

declare module '@adonisjs/inertia/types' {
  export interface InertiaPages {
    'account/show': ExtractProps<(typeof import('../../inertia/pages/account/show.tsx'))['default']>
    'activity/detail': ExtractProps<(typeof import('../../inertia/pages/activity/detail.tsx'))['default']>
    'activity/show': ExtractProps<(typeof import('../../inertia/pages/activity/show.tsx'))['default']>
    'apps/detail': ExtractProps<(typeof import('../../inertia/pages/apps/detail.tsx'))['default']>
    'apps/show': ExtractProps<(typeof import('../../inertia/pages/apps/show.tsx'))['default']>
    'connections/show': ExtractProps<(typeof import('../../inertia/pages/connections/show.tsx'))['default']>
    'create-account': ExtractProps<(typeof import('../../inertia/pages/create-account.tsx'))['default']>
    'dashboard/apps': ExtractProps<(typeof import('../../inertia/pages/dashboard/apps.tsx'))['default']>
    'dashboard/show': ExtractProps<(typeof import('../../inertia/pages/dashboard/show.tsx'))['default']>
    'errors/not_found': ExtractProps<(typeof import('../../inertia/pages/errors/not_found.tsx'))['default']>
    'errors/server_error': ExtractProps<(typeof import('../../inertia/pages/errors/server_error.tsx'))['default']>
    'faq/show': ExtractProps<(typeof import('../../inertia/pages/faq/show.tsx'))['default']>
    'files/BlobItem': ExtractProps<(typeof import('../../inertia/pages/files/BlobItem.tsx'))['default']>
    'files/show': ExtractProps<(typeof import('../../inertia/pages/files/show.tsx'))['default']>
    'home': ExtractProps<(typeof import('../../inertia/pages/home.tsx'))['default']>
    'login': ExtractProps<(typeof import('../../inertia/pages/login.tsx'))['default']>
    'oauth2/authorize': ExtractProps<(typeof import('../../inertia/pages/oauth2/authorize.tsx'))['default']>
    'onboarding': ExtractProps<(typeof import('../../inertia/pages/onboarding.tsx'))['default']>
  }
}
