// Access token lives in memory only (section 18.4). Refresh happens via the httpOnly cookie.
// Step 4 adds the full store (user claims, listeners); step 1 only needs the token accessor.

let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}
