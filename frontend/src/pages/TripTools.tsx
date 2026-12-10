import { useEffect, useState } from 'react'
import { requestJson, errorText } from '../api'

type Vehicle = { id: string; make: string; model: string }
type Card = { id: string; cardType: string; lastFour: string }
type Trip = { id: string; seats: number; rider: string; description: string }
type Review = { id: string; rating: number; comment: string | null }

export function AddVehicle({ onSave }: { onSave: (vehicle: Vehicle) => void }) {
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    return <details className='dashboard-card'>
        <summary>Register a vehicle</summary>
        <form onSubmit={async event => {
            event.preventDefault()
            const form = event.currentTarget
            const data = Object.fromEntries(new FormData(form))
            setBusy(true)
            try {
                const vehicle = await requestJson<Vehicle>('/api/driver/vehicles', 'POST', data)
                onSave(vehicle); form.reset(); setMessage('Vehicle added to your offering form.')
            } catch (error) { setMessage(errorText(error)) }
            finally { setBusy(false) }
        }}>
            <p><label>Make <input name="make" required maxLength={25} /></label></p>
            <p><label>Model <input name="model" required maxLength={25} /></label></p>
            <p><label>License plate <input name="plate" required maxLength={9} /></label></p>
            <button disabled={busy}>Add vehicle</button>
        </form><p role="status">{message}</p></details>
}

export function DriverTrips() {
    const [trips, setTrips] = useState<Trip[]>([])
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    async function load() {
        setBusy(true)
        try {
            const rows = await requestJson<Trip[]>('/api/driver/bookings')
            setTrips(rows); setMessage(rows.length ? '' : 'No accepted bookings.')
        } catch (error) { setMessage(errorText(error)) }
        finally { setBusy(false) }
    }
    async function complete(id: string) {
        setBusy(true)
        try {
            await requestJson('/api/driver/bookings/' + id + '/complete', 'PATCH')
            setTrips(trips.filter(trip => trip.id !== id)); setMessage('Ride completed. The rider can now review it.')
        } catch (error) { setMessage(errorText(error)) }
        finally { setBusy(false) }
    }
    return <section className='dashboard-card'><h2>Accepted bookings</h2><button disabled={busy} onClick={load}>Show bookings</button>
        <ul className='ride-results'>{trips.map(trip => <li key={trip.id}>{trip.description} — {trip.rider}, {trip.seats} seat(s)
            <button disabled={busy} onClick={() => complete(trip.id)}>Mark completed</button>
        </li>)}</ul><p role="status">{message}</p></section>
}

export function DemoCard({ onSave }: { onSave: (card: Card) => void }) {
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    return <details><summary>Add a demo payment method</summary><form onSubmit={async event => {
        event.preventDefault()
        const form = event.currentTarget
        setBusy(true)
        try {
            const card = await requestJson<Card>('/api/rider/payment-methods', 'POST', { last_four: new FormData(form).get('last_four') })
            onSave(card); form.reset(); setMessage('Demo card selected.')
        } catch (error) { setMessage(errorText(error)) }
        finally { setBusy(false) }
    }}>
        <label>Four fictional digits <input name="last_four" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required /></label>
        <button disabled={busy}>Save demo card</button>
    </form><p role="status">{message}</p></details>
}

export function OfferingReviews({ rideId }: { rideId: string }) {
    const [items, setItems] = useState<Review[]>([])
    const [message, setMessage] = useState('Loading reviews…')
    useEffect(() => {
        let active = true
        requestJson<Review[]>('/api/rides/' + rideId + '/reviews').then(rows => {
            if (active) { setItems(rows); setMessage(rows.length ? '' : 'No reviews yet.') }
        }).catch(error => { if (active) setMessage(errorText(error)) })
        return () => { active = false }
    }, [rideId])
    return <section><h3>Rider reviews</h3><p role="status">{message}</p>
        <ul>{items.map(item => <li key={item.id}><strong>{item.rating}/5</strong> {item.comment}</li>)}</ul>
    </section>
}
