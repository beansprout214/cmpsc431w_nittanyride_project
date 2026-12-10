import { useRef, useState } from 'react'
import { requestJson, errorText } from '../api'
import { DemoCard, OfferingReviews } from './TripTools'
import type { UserPageProps } from '../types'


type Ride = {
    id: string
    description: string
    fareRate: number
    availability: string
    vehicle: string
    category_name: string
    driver: string
    seats: number
    driverRating: number | null
}

type PaymentMethod = {
    id: string
    cardType: string
    lastFour: string
}

type CheckoutProps = {
    rideId: string
    seats: number
    onBooked: () => void
}

type Category = {
    id: string
    name: string
}

type BookedRide = {
    id: string
    status: string
    seats: number
    total: number
    vehicle: string
    driver: string
    rating: number | null
    comment: string | null
}
// Riders can search for rides, book seats and review completed trips.
function Checkout({ rideId, seats, onBooked }: CheckoutProps) {
    const [cards, setCards] = useState<PaymentMethod[] | null>(null)
    const [selectedCardId, seSelectedCardId] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    async function openCheckout() {
        setLoading(true)
        setError('')

        try {
            const response = await fetch('/api/rider/payment-methods')
            if (!response.ok) {
                setError(`Could not load payment methods (${response.status}).`)
                return
            }
            const methods: PaymentMethod[] = await response.json()
            setCards(methods)
        } catch {
            setError('Could not reach the server. Please try again!'
            )
        } finally {
            setLoading(false)
        }
    }
    async function confirmBooking() {
        if (!selectedCardId || loading) return

        setLoading(true)
        setError('')

        try {
            const response = await fetch('/api/rides/book', {
                method: 'POST',
                headers: { 'Content-type': 'application/json' },
                body: JSON.stringify({
                    ride_id: rideId,
                    seats: seats,
                    card_id: selectedCardId,
                }),
            })
            if (!response.ok) {
                if (response.status === 409) {
                    setError('Those seats are no longer available. Search again to see the latest availability.')
                } else {
                    setError(`Booking Failed (${response.status}).`)
                }
                return
            }
            onBooked()
        } catch {
            setError('Could not confirm whether the booking went through. Check before trying again!')
        } finally {
            setLoading(false)
        }
    }
    if (cards === null) {
        return (
            <>
                <button type="button" onClick={openCheckout} disabled={loading}>
                    {loading ? 'loading cards...' : 'Continue to checkout'}
                </button>
                {error && <p role='alert'>{error}</p>}
            </>
        )
    }
    return (
        <fieldset>
            <legend>Choose payment method</legend>
            <DemoCard onSave={card => { setCards(current => [...(current ?? []), card]); seSelectedCardId(card.id) }} />
            {cards.length === 0 && <p>No saved cards.</p>}
            {cards.map((card => (
                <label key={card.id}>
                    <input type="radio" name="paymentMethod" value={card.id} checked={selectedCardId === card.id}
                        onChange={() => seSelectedCardId(card.id)}
                    />
                    {card.cardType} ending in {card.lastFour}
                </label>
            )))}
            <button type="button" onClick={confirmBooking} disabled={!selectedCardId || loading}>
                {loading ? 'Confirming booking...' : 'confirm booking'}
            </button>

            {error && <p role="alert">{error}</p>}
        </fieldset>
    )
}
function CategoryBrowser({ onBrowse, disabled }: { onBrowse: (id: string | null) => void; disabled: boolean }) {
    const [path, setPath] = useState<Category[]>([])
    const [items, setItems] = useState<Category[]>([])
    const [message, setMessage] = useState('')
    const [loading, setLoading] = useState(false)

    async function open(next: Category[]) {
        const current = next.at(-1)
        setLoading(true)
        try {
            const url = current ? '/api/rider/categories?parent_id=' + encodeURIComponent(current.id) : '/api/rider/categories'
            const rows = await requestJson<Category[]>(url)
            setPath(next)
            setItems(rows)
            setMessage('')
            onBrowse(current?.id ?? null)
        } catch (error) { setMessage(errorText(error)) }
        finally { setLoading(false) }
    }
    return <section><h3>Browse by category</h3>
        <button type="button" disabled={loading || disabled} onClick={() => open([])}>All categories</button>
        {path.length === 2 && <p>Showing rides in {path[0].name} whose descriptions mention {path[1].name}.</p>}
        {path.length > 0 && <>
            <span> {path.map(item => item.name).join(' / ')} </span>
            <button type="button" disabled={loading || disabled} onClick={() => open(path.slice(0, -1))}>Back one level</button>
        </>}
        <ul>{items.map(item => <li key={item.id}>
            <button type="button" disabled={loading || disabled} onClick={() => open([...path, item])}>{item.name}</button>
        </li>)}</ul><p role="status">{message}</p>
    </section>
}
function MyRides() {
    const [rides, setRides] = useState<BookedRide[]>([])
    const [message, setMessage] = useState('')
    const [loading, setLoading] = useState(false)

    async function loadmyRides() {
        setLoading(true)
        setMessage('')
        setRides([])

        try {
            const response = await fetch('/api/rider/rides')
            if (!response.ok) {
                setMessage(`Could not load your rides (${response.status}).`)
                return
            }

            const data: BookedRide[] = await response.json()
            setRides(data)
            if (data.length === 0) setMessage('You have no ride requests yet.')
        } catch {
            setMessage("Could not reach the server, try again.")
        } finally {
            setLoading(false)
        }
    }
    async function saveReview(requestId: string, form: FormData) {
        setLoading(true)
        setMessage('')

        try {
            const response = await fetch(`/api/rider/rides/${requestId}/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    rating: Number(form.get('rating')),
                    comment: String(form.get('comment') ?? ''),
                }),
            })

            if (!response.ok) {
                const error = await response.json().catch(() => ({}))
                setMessage(
                    typeof error.detail === 'string'
                        ? error.detail
                        : `Review failed (${response.status})`
                )
                return
            }

            await loadmyRides()
        } catch {
            setMessage('Could not reach the server. Try again!')
        } finally {
            setLoading(false)
        }
    }

    return (
        <section className="dashboard-card">
            <h2>My rides</h2>
            <button type="button" onClick={loadmyRides} disabled={loading}>
                {loading ? 'Loasding...' : 'Show my rides'}
            </button>

            <p role="status">{message}</p>
            <ul className="ride-results">
                {rides.map(ride => (
                    <li key={ride.id}>
                        <strong>{ride.vehicle}</strong> with {ride.driver}
                        <div>Status: {ride.status}</div>
                        <div>Seats: {ride.seats} | Total: ${ride.total.toFixed(2)}</div>
                        {ride.status === 'Completed' && (
                            <div>
                                {ride.rating === null ? (
                                    <form onSubmit={(event) => {
                                        event.preventDefault()
                                        saveReview(ride.id, new FormData(event.currentTarget))
                                    }}>
                                        <label>
                                            Rating
                                            <select name="rating" defaultValue="" required>
                                                <option value="" disabled>Choose a rating</option>
                                                {[1, 2, 3, 4, 5].map(score => (
                                                    <option key={score} value={score}>{score}/5</option>
                                                ))}
                                            </select>
                                        </label>
                                        <p>
                                            <label>
                                                Comment (optional)<br />
                                                <textarea name="comment" maxLength={250} />
                                            </label>
                                        </p>

                                        <button type="submit" disabled={loading}> Submit review</button>
                                    </form>
                                ) : (
                                    <>
                                        <p>Your rating: {ride.rating}/5</p>
                                        {ride.comment && <p>{ride.comment}</p>}
                                    </>
                                )}
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}
export default function WelcomePage({ firstName, role }: UserPageProps) {
    const [searchMethod, setSearchMethod] = useState('')
    const [results, setResults] = useState<Ride[]>([])
    const [selectedRide, setSelectedRide] = useState<Ride | null>(null)
    const [reviewedSeats, setReviewedSeats] = useState<number | null>(null)


    const lastSearch = useRef(0)
    async function search(params: URLSearchParams) {
        const sequence = ++lastSearch.current
        setResults([])
        setSearchMethod('Searching...')
        try {
            const rides = await requestJson<Ride[]>('/api/rides/search?' + params)
            if (sequence !== lastSearch.current) return
            setResults(rides)
            setSearchMethod(rides.length ? 'Rides found: ' + rides.length : 'No rides found.')
        } catch (error) {
            if (sequence === lastSearch.current) setSearchMethod(errorText(error))
        }
    }

    return (
        <main>
            <h1> {role} Dashboard</h1>
            <p>Welcome, {firstName}</p>
            {role == 'Rider' && (
                <section className="dashboard-card" hidden={selectedRide !== null}>
                    <h2> Find a ride</h2>

                    <form id="ride-search" onSubmit={async (event) => {
                        event.preventDefault()
                        const form = new FormData(event.currentTarget)
                        const params = new URLSearchParams()
                        for (const key of ['keyword', 'zone', 'min_fare', 'max_fare']) {
                            const value = String(form.get(key) ?? '').trim()
                            if (value) params.set(key, value)
                        }
                        await search(params)
                    }}>
                        <p>
                            <label htmlFor="keyword">Vehicle, driver, category or keyword</label><br />
                            <input id="keyword" name="keyword" type="search" />
                        </p>
                        <p>
                            <label>Pickup zone in ride description <input name="zone" type="search" placeholder="e.g. Downtown" /></label>
                        </p><p>
                            <label htmlFor="min_fare">Minimum Fare</label><br />
                            <input id="min_fare" name="min_fare" type="number" min="0" step="0.01" />
                        </p>
                        <p>
                            <label htmlFor="max_fare">Maximum Fare</label><br />
                            <input id="max_fare" name="max_fare" type="number" min="0" step="0.01" />
                        </p>
                        <button type="submit" disabled={searchMethod === 'Searching...'}>
                            Search rides
                        </button>
                    </form>
                    <CategoryBrowser disabled={searchMethod === 'Searching...'} onBrowse={id => {
                        if (id) { void search(new URLSearchParams({ category_id: id })) }
                        else { ++lastSearch.current; setResults([]); setSearchMethod('') }
                    }} />
                    <p role="status">{searchMethod}</p>
                    {results.length > 0 && (
                        <ul className="ride-results">
                            {results.map((ride) => (
                                <li key={ride.id}>
                                    <strong> {ride.vehicle}</strong> | ${ride.fareRate.toFixed(2)} per seat
                                    <div>Driver: {ride.driver}</div>
                                    <div>Category: {ride.category_name} | {ride.availability}</div>
                                    <div>{ride.description}</div>
                                    <button type="button" onClick={() => {
                                        setReviewedSeats(null)
                                        setSelectedRide(ride)
                                    }}>
                                        View details
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            {selectedRide && (
                <section>
                    <h2>{selectedRide.vehicle}</h2>
                    <OfferingReviews key={selectedRide.id} rideId={selectedRide.id} />
                    <p>{selectedRide.description}</p>
                    <p>Driver: {selectedRide.driver}</p>
                    <p>Driver Rating: {selectedRide.driverRating ?? 'Not yet rated'}</p>
                    <p>Category: {selectedRide.category_name}</p>
                    <p>Fare per Seat: ${selectedRide.fareRate.toFixed(2)}</p>
                    <p>Available seats: {selectedRide.seats}</p>
                    <form onSubmit={(event) => {
                        event.preventDefault()
                        const form = new FormData(event.currentTarget)
                        setReviewedSeats(Number(form.get('seats')))
                    }}>
                        <label htmlFor="seats">Seats to request</label>
                        <input id="seats" name="seats" type="number" min={1} max={selectedRide.seats} step={1} defaultValue={1} onChange={() => setReviewedSeats(null)}
                            required
                        />
                        <button type="submit">Review request</button>
                    </form>
                    {reviewedSeats !== null && (
                        <section>
                            <h3>Review your ride request</h3>
                            <p>Driver rating: {selectedRide.driverRating ?? 'Not yet rated'}</p>
                            <Checkout
                                rideId={selectedRide.id}
                                seats={reviewedSeats}
                                onBooked={() => {
                                    setSelectedRide(null)
                                    setReviewedSeats(null)
                                    setResults([])
                                    setSearchMethod('Booking confirmed with ' + selectedRide.driver + '. Driver rating: ' + (selectedRide.driverRating ?? 'Not yet rated'))
                                }}
                            />
                            <p>{selectedRide.vehicle} with {selectedRide.driver}</p>
                            <p>{reviewedSeats} * ${selectedRide.fareRate.toFixed(2)} per seats</p>
                            <p><strong>Total: ${(reviewedSeats * selectedRide.fareRate).toFixed(2)}</strong></p>
                        </section>
                    )}
                    <button type="button" onClick={() => setSelectedRide(null)}>
                        Back to results
                    </button>
                </section>
            )}
            {role === 'Rider' && selectedRide === null && <MyRides />}
        </main>
    )
}