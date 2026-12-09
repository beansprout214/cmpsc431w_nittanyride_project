export async function requestJson<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch(url, {
        method,
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) {
        if (typeof data?.detail === 'string') throw new Error(data.detail)
        const issue = Array.isArray(data?.detail) ? data.detail[0] : null
        if (issue?.msg) throw new Error([issue.loc?.at(-1), issue.msg].filter(Boolean).join(': '))
        throw new Error('Request failed (' + response.status + ').')
    }
    return data as T
}

export function errorText(error: unknown) {
    return error instanceof Error ? error.message : 'Could not reach the server.'
}
