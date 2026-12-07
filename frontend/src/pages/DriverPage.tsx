import type { UserPageProps } from "../types";
import { useState } from 'react'

type OfferingDraft = {
    description: string
    fare: number
    seats: number
}

export default function DriverPage({ firstName }: UserPageProps) {
    const [draft, setDraft] = useState<OfferingDraft | null>(null)
    return (
        <main>
            <h1>Driver Dashboard</h1>
            <p>Welcome, {firstName}</p>
            <form onSubmit={(event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)

                setDraft({
                    description: String(form.get('description')).trim(),
                    fare: Number(form.get('fare')),
                    seats: Number(form.get('seats')),
                }
                )
            }}>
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
                    <p>{draft.description}</p>
                    <p>{draft.fare.toFixed(2)} per seats | {draft.seats} seats available</p>
                </section>
            )}
        </main>
    )
}