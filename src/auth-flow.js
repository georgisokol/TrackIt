import { GoogleAuthProvider, linkWithPopup, signInWithPopup } from 'firebase/auth'

export async function connectGoogle(auth) {
  if (auth.currentUser && !auth.currentUser.isAnonymous) return { status: 'signed-in' }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    if (auth.currentUser?.isAnonymous) await linkWithPopup(auth.currentUser, provider)
    else await signInWithPopup(auth, provider)
    return { status: 'signed-in' }
  } catch (exception) {
    if (['auth/credential-already-in-use', 'auth/email-already-in-use'].includes(exception.code)) {
      const credential = GoogleAuthProvider.credentialFromError(exception)
      if (credential) return { status: 'existing-account', credential }
    }
    throw exception
  }
}

export function authErrorMessage(exception) {
  const messages = {
    'auth/popup-closed-by-user': 'Sign-in was cancelled. Your existing data has not changed.',
    'auth/cancelled-popup-request': 'Another sign-in window is already open. Finish or close it first.',
    'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow popups for BiteDay and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled for this Firebase project.',
    'auth/unauthorized-domain': 'This address is not authorized for Google sign-in in Firebase.',
    'auth/network-request-failed': 'Could not connect to Google sign-in. Check your connection and try again.',
  }
  return messages[exception.code] || exception.message || 'Sign-in failed. Please try again.'
}
