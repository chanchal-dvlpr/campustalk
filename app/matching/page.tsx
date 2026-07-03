"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { socket } from "@/lib/socket";
import {
    isLocalMediaSupported,
    warmLocalMediaStream,
} from "@/lib/localMedia";
import { getOrCreateClientId } from "@/lib/clientId";

export default function MatchingPage() {
    const router = useRouter();

    const [state, setState] = useState("");
    const [district, setDistrict] = useState("");
    const [college, setCollege] = useState("");
    const [matchFound, setMatchFound] = useState(false);
    const [searchDuration, setSearchDuration] = useState(0);

    useEffect(() => {
        if (matchFound) return;
        setSearchDuration(0);
        const interval = setInterval(() => {
            setSearchDuration((prev) => prev + 1);
        }, 1000);
        return () => clearInterval(interval);
    }, [matchFound]);

    const getMatchStatusLabel = () => {
        if (matchFound) {
            return "🎉 Match Found! Redirecting...";
        }

        if (college) {
            if (searchDuration < 10) {
                return `Searching for students in ${college}...`;
            } else if (searchDuration < 20) {
                return `Expanding search to ${district} district...`;
            } else {
                return `Expanding search to ${state} state...`;
            }
        }

        if (district) {
            if (searchDuration < 10) {
                return `Searching for students in ${district} district...`;
            } else {
                return `Expanding search to ${state} state...`;
            }
        }

        if (state) {
            return `Searching for students in ${state} state...`;
        }

        return "Searching for any online campus buddy...";
    };
    const navigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pendingConnectJoinRef = useRef<(() => void) | null>(null);

    const getQueuePayload = () => ({
        clientId: localStorage.getItem("clientId"),
        state: localStorage.getItem("state") || "",
        district: localStorage.getItem("district") || "",
        college: localStorage.getItem("college") || "",
    });

    useEffect(() => {
        const clientId = getOrCreateClientId();

        socket.auth = {
            clientId,
        };

        localStorage.removeItem("roomId");
        localStorage.removeItem("partnerId");
        localStorage.removeItem("isOfferCreator");

        if (!isLocalMediaSupported()) {
            socket.emit("leave");
            alert(
                "Camera and microphone are not available here. On Android, open CampusTalk with HTTPS or use USB adb reverse with localhost."
            );
            router.replace("/");
            return () => {};
        }

        warmLocalMediaStream();

        const joinQueue = () => {
            socket.emit("join-queue", getQueuePayload());
        };

        const handleMatchFound = ({
            roomId,
            partnerId,
            isOfferCreator,
        }: {
            roomId: string;
            partnerId: string;
            isOfferCreator: boolean;
        }) => {
            localStorage.setItem("roomId", roomId);
            localStorage.setItem("partnerId", partnerId);
            localStorage.setItem(
                "isOfferCreator",
                String(isOfferCreator)
            );

            setMatchFound(true);

            if (navigationTimerRef.current) {
                clearTimeout(navigationTimerRef.current);
            }

            navigationTimerRef.current = setTimeout(() => {
                navigationTimerRef.current = null;
                router.push("/chat");
            }, 1000);
        };

        const handlePeerDisconnected = () => {
            if (navigationTimerRef.current) {
                clearTimeout(navigationTimerRef.current);
                navigationTimerRef.current = null;
            }

            localStorage.removeItem("roomId");
            localStorage.removeItem("partnerId");
            localStorage.removeItem("isOfferCreator");
            setMatchFound(false);
            joinQueue();
        };

        socket.on("match-found", handleMatchFound);
        socket.on("peer-disconnected", handlePeerDisconnected);

        if (socket.connected) {
            joinQueue();
        } else {
            socket.once("connect", joinQueue);
            socket.connect();
        }

        setState(localStorage.getItem("state") || "");
        setDistrict(localStorage.getItem("district") || "");
        setCollege(localStorage.getItem("college") || "");


        return () => {
            if (navigationTimerRef.current) {
                clearTimeout(navigationTimerRef.current);
                navigationTimerRef.current = null;
            }

            socket.off("connect", joinQueue);
            socket.off("match-found", handleMatchFound);
            socket.off("peer-disconnected", handlePeerDisconnected);

            if (pendingConnectJoinRef.current) {
                socket.off("connect", pendingConnectJoinRef.current);
                pendingConnectJoinRef.current = null;
            }
        };
    }, [router]);

    const handleNextUser = () => {
        if (navigationTimerRef.current) {
            clearTimeout(navigationTimerRef.current);
            navigationTimerRef.current = null;
        }

        localStorage.removeItem("roomId");
        localStorage.removeItem("partnerId");
        localStorage.removeItem("isOfferCreator");
        setMatchFound(false);
        setSearchDuration(0);

        socket.emit("next-user");

        if (socket.connected) {
            socket.emit("join-queue", getQueuePayload());
        } else {
            if (pendingConnectJoinRef.current) {
                socket.off("connect", pendingConnectJoinRef.current);
            }

            pendingConnectJoinRef.current = () => {
                pendingConnectJoinRef.current = null;
                socket.emit("join-queue", getQueuePayload());
            };

            socket.once("connect", pendingConnectJoinRef.current);
            socket.connect();
        }
    };

    const handleQuit = () => {
        socket.emit("leave");

        if (navigationTimerRef.current) {
            clearTimeout(navigationTimerRef.current);
            navigationTimerRef.current = null;
        }

        localStorage.removeItem("roomId");
        localStorage.removeItem("partnerId");
        localStorage.removeItem("isOfferCreator");
        setMatchFound(false);
        setSearchDuration(0);

        router.push("/");
    };

    return (
        <main className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
            <div className="text-center max-w-md w-full">
                
                {/* Radar Container */}
                <div className="relative w-48 h-48 mx-auto flex items-center justify-center mb-8">
                    {/* Concentric rings */}
                    {!matchFound && (
                        <>
                            <div className="absolute inset-0 rounded-full bg-blue-500/10 border border-blue-500/20 animate-ping [animation-duration:3s]" />
                            <div className="absolute inset-4 rounded-full bg-blue-500/10 border border-blue-500/25 animate-ping [animation-duration:3s] [animation-delay:1s]" />
                            <div className="absolute inset-8 rounded-full bg-indigo-500/10 border border-indigo-500/20 animate-ping [animation-duration:3s] [animation-delay:2s]" />
                        </>
                    )}
                    
                    {/* Core radar center */}
                    <div className={`relative w-28 h-28 rounded-full bg-gradient-to-tr ${matchFound ? "from-emerald-500 to-teal-400 shadow-emerald-500/50" : "from-blue-600 to-indigo-600 shadow-blue-500/50"} shadow-xl flex items-center justify-center transition-all duration-500`}>
                        {matchFound ? (
                            <svg className="w-12 h-12 text-white animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                        ) : (
                            <svg className="w-12 h-12 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 009 11a13.916 13.916 0 00-1.5-6.326m6.02 11.75c1.898-2.842 2.98-6.193 2.98-9.774a13.91 13.91 0 00-1.5-6.326M18.5 12a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
                            </svg>
                        )}
                    </div>
                </div>

                <h1 className="text-white text-3xl font-extrabold tracking-tight mt-6">
                    {matchFound ? "Match Found!" : "Finding Match..."}
                </h1>

                <p className="text-blue-400 font-medium text-sm mt-3 animate-pulse">
                    {getMatchStatusLabel()}
                </p>

                {/* Filter info card */}
                <div className="mt-8 bg-slate-900/60 backdrop-blur-md border border-slate-800/80 p-5 rounded-2xl text-left text-slate-300 shadow-lg space-y-2">
                    <div className="flex justify-between items-center text-xs text-slate-500 font-semibold border-b border-slate-800 pb-2">
                        <span>SEARCH FILTERS</span>
                        <span className="text-emerald-500 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            ACTIVE
                        </span>
                    </div>
                    <div className="flex justify-between text-sm py-1">
                        <span className="text-slate-400">State:</span>
                        <span className="font-medium text-white">{state || "Any"}</span>
                    </div>
                    <div className="flex justify-between text-sm py-1">
                        <span className="text-slate-400">District:</span>
                        <span className="font-medium text-white">{district || "Any"}</span>
                    </div>
                    <div className="flex justify-between text-sm py-1">
                        <span className="text-slate-400">College:</span>
                        <span className="font-medium text-blue-400 truncate max-w-[200px]" title={college}>{college || "Any"}</span>
                    </div>
                </div>

                <div className="mt-8 space-y-3">
                    <button
                        onClick={handleNextUser}
                        className="w-full py-4 bg-slate-900 border border-slate-800 text-slate-350 rounded-2xl font-semibold hover:bg-slate-800 hover:text-white transition duration-200"
                    >
                        Cancel & Try Again
                    </button>
                    <button
                        onClick={handleQuit}
                        className="w-full py-4 bg-transparent border border-slate-800 text-slate-400 rounded-2xl font-semibold hover:border-rose-600/50 hover:text-rose-500 transition duration-200"
                    >
                        Quit
                    </button>
                </div>
            </div>
        </main>
    );
}
