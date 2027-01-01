export function getAuthContinuation(params: Pick<URLSearchParams, 'get'>) {
  const requestedPath = params.get('returnTo')
  // Resolve dot segments before checking the path that will be used for navigation.
  let returnTo = '/'
  if (requestedPath?.startsWith('/') && !requestedPath.startsWith('//') && !/[\\\s]/.test(requestedPath)) {
    const url = new URL(requestedPath, 'https://local.invalid')
    if (!url.pathname.startsWith('//')) {
      returnTo = url.pathname + url.search + url.hash
    }
  }
  return {
    returnTo,
    pendingRecipe: returnTo === '/recipe' && params.get('pendingRecipe') === 'true',
  }
}

export function getAuthContinuationParams(returnTo: string, pendingRecipe: boolean) {
  const params = new URLSearchParams({ returnTo })
  if (pendingRecipe) params.set('pendingRecipe', 'true')
  return params
}
