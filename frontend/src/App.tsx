import { useEffect, useState } from 'react'
import { RegisterPage, ProfilePage } from './pages/AccountPage'
import LoginPage from './pages/LoginPage'
import RiderPage from './pages/RiderPage'
import { formatRole } from './types';
import type { UserPageProps } from './types'
import DriverPage from './pages/DriverPage'
import SupportStaffPage from './pages/SupportStaffPage'

// Check who is signed in and decide what page is supposed to be shown
export default function App() {
  const [user, setUser] = useState<UserPageProps | null>(null)
  const [logoutError, setLogoutError] = useState('')
  const [checkSession, setCheckSession] = useState(true)

  useEffect(() => {
    let active = true

    async function checkSession() {
      try {
        const response = await fetch('/api/me')
        if (!response.ok) return

        const account = await response.json()
        const role = formatRole(account.role)

        if (active && role && typeof account.first_name === 'string') {
          setUser({ firstName: account.first_name, role })
        }
      } catch {
        // If the backend just explodes show the login form.
      } finally {
        if (active) setCheckSession(false)
      }
    }

    checkSession()
    return () => { active = false }
  }, [])

  async function handleLogout() {
    setLogoutError('')

    try {
      const response = await fetch('/api/logout', { method: 'POST' })

      if (!response.ok) {
        setLogoutError('Sign out failed. Please try again!')
        return
      }

      setShowProfile(false)
      setUser(null)
    } catch {
      setLogoutError("Could not reach the server. Please try again!")
    }
  }

  const [registering, setRegistering] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  let roleScreen

  if (checkSession) {
    return <p role="status">Checking your session…</p>
  }
  if (user === null) {
    if (registering) return <RegisterPage onBack={() => setRegistering(false)} />
    return <LoginPage onLogin={setUser} onRegister={() => setRegistering(true)} />
  }
  if (user.role === 'Rider') {
    roleScreen = <RiderPage {...user} />
  }
  else if (user.role === 'Driver') {
    roleScreen = <DriverPage {...user} />
  }
  else {
    roleScreen = <SupportStaffPage {...user} />
  }

  return (
    <>
      <nav className="account-top">
        <strong>Nittany Ride</strong>
        <button type="button" onClick={handleLogout}>Sign Out</button>
        {logoutError && <p role="alert">{logoutError}</p>}
        <button onClick={() => setShowProfile(!showProfile)}>{showProfile ? 'Back to dashboard' : 'My profile'}</button>
        {showProfile ? <ProfilePage onSave={firstName => setUser({ ...user, firstName })} /> : roleScreen}
      </nav>
    </>
  )
}