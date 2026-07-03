/**
 * Dynamically resolves the API URL based on environment or window location.
 * @param path The API endpoint path (e.g., "/api/states")
 * @returns The fully qualified API URL string
 */
export const getApiUrl = (path: string): string => {
    if (process.env.NEXT_PUBLIC_API_URL) {
        return `${process.env.NEXT_PUBLIC_API_URL}${path}`;
    }

    if (typeof window === "undefined") {
        return `http://localhost:5001${path}`;
    }

    return `${window.location.protocol}//${window.location.hostname}:5001${path}`;
};
