import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorText, requestJson } from '../api'
import type { UserPageProps } from '../types'

type EmailChange = { current_email: string; new_email: string }

// Review and approve changes to user emails
export default function SupportStaffPage({ firstName }: UserPageProps) {
    const [request, setRequest] = useState<EmailChange | null>(null)
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState('')
    const [currentEmail, setCurrentEmail] = useState('')
    const [newEmail, setNewEmail] = useState('')

    function review(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const current = currentEmail.trim().toLowerCase()
        const next = newEmail.trim().toLowerCase()
        if (current === next) {
            setMessage('Enter two different email addresses.')
            return
        }
        setMessage('')
        setRequest({ current_email: current, new_email: next })
    }

    async function approve(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!request || busy) return
        setBusy(true)
        setMessage('')
        try {
            const saved = await requestJson<{ new_email: string }>('/api/staff/email-changes/approve', 'POST', request)
            setMessage('Approved. The user can sign in with ' + saved.new_email + ' and their existing password.')
            setCurrentEmail('')
            setNewEmail('')
            setRequest(null)
        } catch (error) {
            setMessage(errorText(error))
        } finally {
            setBusy(false)
        }
    }

    return <main>
        <h1>Support Staff Dashboard</h1>
        <p>Welcome, {firstName}</p>
        <section className="dashboard-card">
            <h2>Email change requests</h2>
            {request === null ? <form onSubmit={review}>
                <p>Use the addresses from the request in your support inbox.</p>
                <p><label>Current account email <input type="email" required maxLength={30} value={currentEmail} onChange={e => setCurrentEmail(e.target.value)} /></label></p>
                <p><label>Requested new email <input type="email" required maxLength={30} value={newEmail} onChange={e => setNewEmail(e.target.value)} /></label></p>
                <button type="submit">Review change</button>
            </form> : <form onSubmit={approve}>
                <p>Change <strong>{request.current_email}</strong> to <strong>{request.new_email}</strong>.</p>
                <p><label><input type="checkbox" required /> I verified the request with the account holder and confirmed they control the new address.</label></p>
                <button type="submit" disabled={busy}>{busy ? 'Approving…' : 'Approve email change'}</button>
                <button type="button" disabled={busy} onClick={() => { setRequest(null); setMessage('') }}>Back</button>
            </form>}
            <p role="status">{message}</p>
        </section>
    </main>
}
