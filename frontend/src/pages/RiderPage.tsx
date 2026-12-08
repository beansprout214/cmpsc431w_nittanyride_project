import { useState } from 'react'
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
function CategoryBrowser() {
    const [items, setItems] = useState<Category[]>([])
    const [parent, setParent] = useState<Category | null>(null)
    const [message, setMessage] = useState('')
    const [loading, setLoading] = useState(false)

    async function loadCategories(category: Category | null) {
        let url = '/api/rider/categories'
        if (category) {
            url += `?parent_id=${encodeURIComponent(category.id)}`
        }

        setLoading(true)
        setMessage('Loading Categories...')

        try {
            const response = await fetch(url)
            if (!response.ok) throw new Error()

            const rows: Category[] = await response.json()
            setItems(rows)
            setParent(category)
            setMessage(rows.length === 0 ? 'No categories found.' : '')
        } catch {
            setMessage('Could not load categories. PLease try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div>
            <button type='button' disabled={loading} onClick={() => loadCategories(null)}>
                {parent ? 'Back to all catyegories' : 'Browse categories'}
            </button>

            {parent && <h3>{parent.name} subcategories</h3>}
            {parent && (
                <button type="submit" form="ride-search" name="category_id" value={parent.id} disabled={loading}>
                    Show {parent.name} rides
                </button>
            )}
            <p role="status">{message}</p>

            <ul>
                {items.map(item => (
                    <li key={item.id}>
                        {parent ? item.name : (
                            <button type="button" disabled={loading} onClick={() => loadCategories(item)}>
                                {item.name}
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </div>
    )
}
export default function WelcomePage({ firstName, role }: UserPageProps) {
    const [searchMethod, setSearchMethod] = useState('')
    const [results, setResults] = useState<Ride[]>([])
    const [selectedRide, setSelectedRide] = useState<Ride | null>(null)
    const [reviewedSeats, setReviewedSeats] = useState<number | null>(null)


    return (
        <main>
            <h1> {role} Dashboard</h1>
            <p>Welcome, {firstName}</p>
            {role == 'Rider' && (
                <section hidden={selectedRide !== null}>
                    <h2> Find a ride</h2>

                    <form id="ride-search" onSubmit={async (event) => {
                        event.preventDefault()
                        const button = (event.nativeEvent as SubmitEvent).submitter
                        const form = new FormData(event.currentTarget, button)
                        const params = new URLSearchParams()

                        for (const name of ['keyword', 'min_fare', 'max_fare', 'category_id']) {
                            const value = String(form.get(name) ?? '').trimEnd()
                            if (value !== '') params.set(name, value)
                        }

                        setResults([])
                        setSearchMethod('Searching...')

                        try {
                            const response = await fetch(`/api/rides/search?${params}`)
                            if (!response.ok) {
                                setSearchMethod(`Search failed (${response.status}).`)
                                return
                            }

                            const rides: Ride[] = await response.json()
                            setResults(rides)
                            setSearchMethod(rides.length === 0 ? 'No rides found.' : `Rides found: ${rides.length}`
                            )
                        } catch {
                            setSearchMethod('Could not reach the server. Please try again.')
                        }
                    }}>
                        <p>
                            <label htmlFor="keyword">Vehicle, driver, category or keyword</label><br />
                            <input id="keyword" name="keyword" type="search" />
                        </p>
                        <p>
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
                    <CategoryBrowser />
                    <p role="status">{searchMethod}</p>
                    {results.length > 0 && (
                        <ul>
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
                            <Checkout
                                rideId={selectedRide.id}
                                seats={reviewedSeats}
                                onBooked={() => {
                                    setSelectedRide(null)
                                    setReviewedSeats(null)
                                    setResults([])
                                    setSearchMethod('Booking confirmed! Search again to see current availability.')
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
        </main>
    )
}