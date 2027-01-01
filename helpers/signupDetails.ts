/**
 * Forgets what an abandoned signup left for the code page to save, so it can't
 * be applied to whoever signs in next in the same tab.
 */
export function clearSignupDetails() {
  sessionStorage.removeItem('otp-name')
  sessionStorage.removeItem('otp-newsletter')
  sessionStorage.removeItem('otp-referral-source')
}
