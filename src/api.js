export class ApiError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
    }
}

export const api = async (method, path, body) => {
    let response;
    try {
        response = await fetch(`/api${path}`, method === 'GET' ? undefined : {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body ?? {}),
        });
    } catch {
        throw new ApiError('Could not reach StudyMate. Check your connection and try again.', 0);
    }
    if (response.status === 204) return null;
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(data?.error || 'StudyMate is not responding. Please try again.', response.status);
    return data;
};
