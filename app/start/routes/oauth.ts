import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import { throttleAuth } from '#start/limiter'

// This is necessary for handling the controllers not yet being updated
try {
  // Not `/oauth/*`: that is the PDS, on the same host.
  router.post('/auth/logout', [controllers.Oauth, 'logout']).use(middleware.auth())

  router.group(() => {
    router.post('/auth/login', [controllers.Oauth, 'login']).use(throttleAuth)
    router.post('/auth/signup', [controllers.Oauth, 'signup']).use(throttleAuth)
    router.get('/auth/callback', [controllers.Oauth, 'callback'])
  })
} catch (err) {
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof err.message === 'string' &&
    err.message.includes("Cannot read properties of undefined (reading 'name')")
  ) {
    // ignore, as #generated/controllers hasn't been updated
  } else {
    throw err
  }
}
