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

export default function DriverPage({ firstName }: UserPageProps) {
    const [draft, setDraft] = useState<OfferingDraft | null>(null)
    const [vehicles, setVehicles] = useState<Vehicle[]>([])
    const [vehicleMessage, setVehicleMessage] = useState('Loading Vehicles')
    const [categories, setCategories] = useState<Category[]>([])
    const [categoryMessage, setCategoryMessage] = useState('Loading Categories...')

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
    return (
        <main>
            <h1>Driver Dashboard</h1>
            <p>Welcome, {firstName}</p>
            <form onSubmit={(event) => {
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
                    <label htmlFor="description">Ride Description</label><br />
                    <textarea id="description" name="description" required />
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
                </section>
            )}
        </main>
    )
}