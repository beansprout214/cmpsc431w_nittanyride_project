import { useEffect, useState } from 'react'
import { requestJson, errorText } from '../api'

type Profile = { first_name: string; last_name: string; phone_number: string | null; email: string }

function PersonalFields({ profile }: { profile?: Profile }) {
    return <>
        <p><label>First name <input name="first_name" autoComplete="given-name" required maxLength={25} defaultValue={profile?.first_name} /></label></p>
        <p><label>Last name <input name="last_name" autoComplete="family-name" required maxLength={25} defaultValue={profile?.last_name} /></label></p>
        <p><label>Phone <input name="phone_number" type="tel" maxLength={30} defaultValue={profile?.phone_number ?? ''} /></label></p>
    </>
}

export function RegisterPage({ onBack }: { onBack: () => void }) {
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [created, setCreated] = useState(false)
    return <main className='login-page'><h1>Create account</h1>
        {!created && <form onSubmit={async event => {
            event.preventDefault()
            const data = Object.fromEntries(new FormData(event.currentTarget))
            setBusy(true)
            setMessage('')
            try {
                await requestJson('/api/register', 'POST', data)
                setCreated(true)
                setMessage('Account created. You can now sign in.')
            } catch (error) { setMessage(errorText(error)) }
            finally { setBusy(false) }
        }}>
            <PersonalFields />
            <p><label>Email <input name="email" type="email" autoComplete="email" maxLength={30} required /></label></p>
            <p><label>Password (8 or more characters) <input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label></p>
            <p><label>Role <select name="role"><option value="rider">Rider</option><option value="driver">Driver</option></select></label></p>
            <button disabled={busy}>Create account</button>
        </form>}
        <p role="status">{message}</p><button type="button" onClick={onBack}>Back to sign in</button>
    </main>
}

export function ProfilePage({ onSave }: { onSave: (firstName: string) => void }) {
    const [profile, setProfile] = useState<Profile | null>(null)
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    useEffect(() => {
        let active = true
        requestJson<Profile>('/api/profile').then(data => { if (active) setProfile(data) })
            .catch(error => { if (active) setMessage(errorText(error)) })
        return () => { active = false }
    }, [])
    return <main className='profile-page'><h1>My profile</h1>{profile && <>
        <p>Sign-in email: {profile.email}</p>
        <form className="dashboard-card" onSubmit={async event => {
            event.preventDefault()
            const form = event.currentTarget
            const data = Object.fromEntries(new FormData(form))
            if (!data.new_password) delete data.new_password
            setBusy(true)
            setMessage('')
            try {
                const saved = await requestJson<{ first_name: string }>('/api/profile', 'PATCH', data)
                onSave(saved.first_name)
                for (const input of form.querySelectorAll<HTMLInputElement>('input[type="password"]')) input.value = ''
                setMessage('Profile saved.')
            } catch (error) { setMessage(errorText(error)) }
            finally { setBusy(false) }
        }}>
            <PersonalFields profile={profile} />
            <p><label>Current password (for password changes) <input name="current_password" type="password" autoComplete="current-password" /></label></p>
            <p><label>New password <input name="new_password" type="password" autoComplete="new-password" minLength={8} maxLength={128} /></label></p>
            <button disabled={busy}>Save profile</button>
        </form>
        <details className="dashboard-card">
            <summary>Request an email change</summary>
            <form onSubmit={event => {
                event.preventDefault()
                const next = String(new FormData(event.currentTarget).get('new_email') ?? '').trim()
                const subject = encodeURIComponent('NittanyRide email change request')
                const body = encodeURIComponent('Please review my request to change my account email from ' + profile.email + ' to ' + next + '.')
                const inbox = String(import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim()
                window.location.href = 'mailto:' + encodeURIComponent(inbox) + '?subject=' + subject + '&body=' + body
            }}>
                <label>Requested email <input type="email" name="new_email" maxLength={30} required /></label>
                <button>Open email draft</button>
                <p>Send the draft to your Support Staff contact. Keep using your current sign-in email until they approve the request.</p>
            </form>
        </details>
    </>}<p role="status">{message}</p></main>
}
