export type UserPageProps = {
    firstName: string
    role: 'Rider' | 'Driver' | 'Support Staff'
}

export function formatRole(role: string): UserPageProps['role'] | null {
    if (role === 'rider') {
        return 'Rider'
    }
    if (role === 'driver') {
        return 'Driver'
    }
    if (role === 'support_staff') {
        return 'Support Staff'
    }
    return null
}
