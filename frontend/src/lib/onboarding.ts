// The presentation of the study method opens by itself once, for someone who has not studied yet.
// "Seen" is remembered per account in this browser.

const key = (email: string) => `deutsch.tour.${email || 'local'}`

export function tourSeen(email: string): boolean {
  try {
    return localStorage.getItem(key(email)) !== null
  } catch {
    // Without storage it would open on every visit.
    return true
  }
}

export function markTourSeen(email: string) {
  try {
    localStorage.setItem(key(email), new Date().toISOString())
  } catch {
    return
  }
}
