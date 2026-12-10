import { AddVehicle, DriverTrips } from './TripTools'
import type { UserPageProps } from "../types";
import { useState, useEffect } from 'react'

type Vehicle = {
    id: string
    make: string
    model: string
}
type Category = {
    id: string
    name: string
}
type OfferingDraft = {
    description: string
    fare: number
    seats: number
    vehicle: Vehicle
    category: Category
}
type MyOffering = {
    id: string
    description: string
    fare: number
    seats: number
    availability: string
}
// Drivers can post rides, edit their offerings and manage bookings.
export default function DriverPage({ firstName }: UserPageProps) {
    const [draft, setDraft] = useState<OfferingDraft | null>(null)
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [vehicleMessage, setVehicleMessage] = useState('Loading Vehicles')
    const [categories, setCategories] = useState<Category[]>([])
    const [categoryMessage, setCategoryMessage] = useState('Loading Categories...')
    const [publishing, setPublishing] = useState(false)
    const [publishingMessage, setPublishingMessage] = useState('')
    const [offerings, setOfferings] = useState<MyOffering[]>([])
    const [offeringsMessage, setOfferingsMessage] = useState('Loading your offerings...')
    const [refreshCount, setRefreshCount] = useState(0)
    const [editingRide, setEditingRide] = useState<MyOffering | null>(null)
    const [savingEdit, setSavingEdit] = useState(false)


    useEffect(() => {
        async function loadVehicles() {
            try {
                const response = await fetch('/api/driver/vehicles')
                if (!response.ok) {
                    setVehicleMessage(`Could not load vehicles (${response.status}).`)
                    return
                }

                const data: Vehicle[] = await response.json()
                setVehicles(data)
                setVehicleMessage(data.length === 0 ? 'No vehicles resgisters.' : '')
            } catch {
                setVehicleMessage('Could not reach the server')
            }
        }
        loadVehicles()
    }, [])

    useEffect(() => {
        async function loadCategories() {
            try {
                const response = await fetch("/api/driver/categories")
                if (!response.ok) {
                    setCategoryMessage(`Could not load categories (${response.status}).`)
                    return
                }

                const data: Category[] = await response.json()
                setCategories(data)
                setCategoryMessage(data.length === 0 ? 'No ride categories available' : '')
            } catch {
                setCategoryMessage("Could not reach the server")
            }
        }

        loadCategories()
    }, [])
    useEffect(() => {
        let active = true

        async function loadOfferings() {
            try {
                const response = await fetch('/api/driver/offerings')
                if (!response.ok) {
                    throw new Error(`Could not load your offerings (${response.status}).`)
                }

                const rides: MyOffering[] = await response.json()
                if (active) {
                    setOfferings(rides)
                    setOfferingsMessage(rides.length === 0 ? 'You have no offerings yet.' : '')
                }
            } catch (error) {
                if (active) {
                    setOfferingsMessage(error instanceof Error ? error.message : 'Could not load your offerings')
                }
            }
        }

        loadOfferings()
        return () => {
            active = false
        }
    }, [refreshCount])

    async function deactivateOffering(rideId: string) {
        if (!window.confirm(`Deactivate ride ${rideId}`)) return

        try {
            const response = await fetch(`/api/driver/offerings/${rideId}/deactivate`, {
                method: 'PATCH'
            })

            if (!response.ok) {
                setOfferingsMessage(`Could not deactivate the ride (${response.status}).`)
                return
            }

            setRefreshCount(count => count + 1)
        } catch {
            setOfferingsMessage('Could not reach the server')
        }
    }
    async function publishOffering() {
        if (!draft || publishing) return

        setPublishing(true)
        setPublishingMessage('')

        try {
            const response = await fetch('/api/driver/offerings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    vehicle_id: draft.vehicle.id,
                    category_id: draft.category.id,
                    description: draft.description,
                    fare: draft.fare,
                    seats: draft.seats
                }),
            })
            if (!response.ok) {
                setPublishingMessage(`Could not publish the rdie (${response.status}).`)
                return
            }

            const ride = await response.json()
            setPublishingMessage(`Ride ${ride.id} published!`)
            setDraft(null)
            setRefreshCount(count => count + 1)
        } catch {
            setPublishingMessage('Could not confirm publication. Check rider search before trying again.')
        } finally {
            setPublishing(false)
        }
    }


    return (
        <main>
            <h1>Driver Dashboard</h1>
            <p>Welcome, {firstName}</p>
            <DriverTrips />
            <AddVehicle onSave={vehicle => { setVehicles(current => [...current, vehicle]); setVehicleMessage('') }} />
            <form className="dashboard-card" onSubmit={(event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)
                const vehicle = vehicles.find(item => item.id === form.get('vehicleId'))
                const category = categories.find(item => item.id === form.get('categoryId'))
                if (!category || !vehicle) return

                setDraft({
                    category,
                    vehicle,
                    description: String(form.get('description')).trim(),
                    fare: Number(form.get('fare')),
                    seats: Number(form.get('seats')),
                }
                )
            }}>
                <h2>Publish a ride</h2>
                <p>
                    <label htmlFor="categoryId">Ride category</label><br />
                    <select id="categoryId" name="categoryId" defaultValue="" required>
                        <option value="" disabled>Choose a category</option>
                        {categories.map(category => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </select>
                </p>
                {categoryMessage && <p role="status">{categoryMessage}</p>}
                <p>
                    <label htmlFor="vehicleId">Vehicles</label> <br />
                    <select id="vehicleId" name="vehicleId" defaultValue="" required>
                        <option value="" disabled>Choose a vehicle</option>
                        {vehicles.map(vehicle => (
                            <option key={vehicle.id} value={vehicle.id}>
                                {vehicle.make} {vehicle.model}
                            </option>
                        ))}
                    </select>
                </p>
                {vehicleMessage && <p role="status">{vehicleMessage}</p>}
                <p>
                    <label htmlFor="description">Ride description (include vehicle type and pickup zone)</label><br />
                    <textarea id="description" name="description" placeholder="e.g. Sedan picking up at the HUB" maxLength={250} required />
                </p>
                <p>
                    <label htmlFor="fare">Fare per seat ($)</label><br />
                    <input id="fare" name="fare" type="number" min="0.01" step="0.01" required />
                </p>
                <p>
                    <label htmlFor="seats">Available seats</label><br />
                    <input id="seats" name="seats" type="number" min="1" step="1" required />
                </p>
                <button type="submit">Review offering</button>
            </form>

            {draft && (
                <section>
                    <h2>Offering preview</h2>
                    <p>Category: {draft.category.name}</p>
                    <p>Vehicle: {draft.vehicle.make} {draft.vehicle.model}</p>
                    <p>{draft.description}</p>
                    <p>{draft.fare.toFixed(2)} per seats | {draft.seats} seats available</p>
                    <button type="button" onClick={publishOffering} disabled={publishing}>
                        {publishing ? 'Publishing...' : 'Publish offering'}
                    </button>
                </section>
            )}
            <p role="status">{publishingMessage}</p>
            <section className='dashboard-card'>
                <h2>My offerings</h2>
                <p role="status">{offeringsMessage}</p>
                <ul className='driver-offerings'>
                    {offerings.map(ride => (
                        <li key={ride.id}>
                            <strong>{ride.id}</strong> - {ride.description}
                            <div>${ride.fare.toFixed(2)} per seat | Seats: {ride.seats} | {ride.availability}</div>
                            {ride.availability === 'Available' && (
                                <>
                                    <button type="button" onClick={() => setEditingRide(ride)}>
                                        Edit
                                    </button>
                                    <button type="button" onClick={() => deactivateOffering(ride.id)}>
                                        Deactivate
                                    </button>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
                {editingRide && (
                    <form onSubmit={async (event) => {
                        event.preventDefault()
                        const form = new FormData(event.currentTarget)
                        setSavingEdit(true)
                        setOfferingsMessage('')

                        try {
                            const response = await fetch(`/api/driver/offerings/${editingRide.id}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    description: form.get('description'),
                                    fare: Number(form.get('fare')),
                                    seats: Number(form.get('seats')),
                                    original_seats: editingRide.seats,  /* Sends the old seat count so you can tell if someone
                                                                        booked a seat while the driver was editing */
                                }),
                            })

                            if (!response.ok) {
                                setOfferingsMessage(response.status === 409 ? 'This ride changed. Refresh the page and repoen the editor.' : `Could not save changes (${response.status}).`)
                                return
                            }

                            setEditingRide(null)
                            setRefreshCount(count => count + 1)
                        } catch {
                            setOfferingsMessage('Could not reach the server')
                        } finally {
                            setSavingEdit(false)
                        }
                    }}>
                        <fieldset key={editingRide.id} disabled={savingEdit}>
                            <legend>Edit offering {editingRide.id}</legend>

                            <p>
                                <label>
                                    Description
                                    <textarea name="description" defaultValue={editingRide.description} />
                                </label>
                            </p>
                            <p>
                                <label>
                                    Fare per seat ($)
                                    <input name="fare" type="number" min="0.01" step="0.01" defaultValue={editingRide.fare} />
                                </label>
                            </p>
                            <p>
                                <label>
                                    Available seats
                                    <input name="seats" type="number" min="0" step="1" defaultValue={editingRide.seats} />
                                </label>
                            </p>
                            <button>
                                {savingEdit ? 'Saving...' : 'Save changes'}
                            </button>
                            <button type="button" onClick={() => setEditingRide(null)}>
                                Cancel
                            </button>
                        </fieldset>
                    </form>
                )}
            </section>
        </main>
    )
}