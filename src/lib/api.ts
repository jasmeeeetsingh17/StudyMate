export class ApiError extends Error {
    constructor(message: string, public status: number) {
        super(message);
    }
}

export const api = async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
    let response: Response;
    try {
        response = await fetch(`/api/${path}`, method === 'GET' ? undefined : {
            method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
        });
    } catch {
        throw new ApiError('You seem to be offline. Your last change was not saved.', 0);
    }
    const data = await response.json().catch(() => null) as (T & { error?: string }) | null;
    if (!response.ok || data === null) throw new ApiError(data?.error ?? 'StudyMate is not responding. Please try again.', response.status);
    return data;
};
