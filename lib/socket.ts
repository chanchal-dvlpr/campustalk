import { io, Socket } from "socket.io-client";

declare global {
    var campusTalkSocket: Socket | undefined;
    var campusTalkSocketListenersRegistered: boolean | undefined;
}

const getSocketUrl = () => {
    if (process.env.NEXT_PUBLIC_SOCKET_URL) {
        return process.env.NEXT_PUBLIC_SOCKET_URL;
    }

    if (typeof window === "undefined") {
        return "http://localhost:5001";
    }

    return `${window.location.protocol}//${window.location.hostname}:5001`;
};

export const socket =
    globalThis.campusTalkSocket ??
    io(getSocketUrl(), {
        autoConnect: false,
    });

globalThis.campusTalkSocket = socket;

if (!globalThis.campusTalkSocketListenersRegistered) {
    globalThis.campusTalkSocketListenersRegistered = true;

    socket.on("connect", () => {
        console.log("SOCKET CONNECTED:", socket.id);
    });

    socket.on("disconnect", (reason) => {
        console.log("SOCKET DISCONNECTED:", reason);
    });

    socket.on("connect_error", (err) => {
        console.error("SOCKET CONNECT ERROR:", {
            message: err.message,
            description: (err as any).description,
            context: (err as any).context?.status,
            url: getSocketUrl(),
        });
    });
}
