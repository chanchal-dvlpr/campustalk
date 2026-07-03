"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import PrimaryButton from "./PrimaryButton";
import { getLocalMediaStream } from "@/lib/localMedia";
import { socket } from "@/lib/socket";
import { getOrCreateClientId } from "@/lib/clientId";
import { getApiUrl } from "@/lib/api";

interface StateItem {
    _id: string;
    name: string;
}

interface DistrictItem {
    _id: string;
    name: string;
    state: string;
}

interface CollegeItem {
    _id: string;
    name: string;
    district: string;
    state: string;
}

export default function MatchCard() {
    const router = useRouter();
    
    const [states, setStates] = useState<StateItem[]>([]);
    const [districts, setDistricts] = useState<DistrictItem[]>([]);
    const [colleges, setColleges] = useState<CollegeItem[]>([]);

    const [selectedState, setSelectedState] = useState<string>("");
    const [selectedDistrict, setSelectedDistrict] = useState<string>("");
    const [selectedCollege, setSelectedCollege] = useState<string>("None");

    const [loadingStates, setLoadingStates] = useState<boolean>(true);
    const [loadingDistricts, setLoadingDistricts] = useState<boolean>(false);
    const [loadingColleges, setLoadingColleges] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    // 1. Fetch States on Mount
    useEffect(() => {
        const fetchStates = async () => {
            try {
                setLoadingStates(true);
                const res = await fetch(getApiUrl("/api/states"));
                if (!res.ok) {
                    throw new Error("Failed to load states from database");
                }
                const data = await res.json();
                setStates(data);
                if (data.length > 0) {
                    setSelectedState(data[0]._id);
                }
            } catch (err: any) {
                console.error("Error fetching states:", err);
                setError(err.message || "Failed to load states");
            } finally {
                setLoadingStates(false);
            }
        };

        fetchStates();

        const clientId = getOrCreateClientId();
        socket.auth = {
            clientId,
        };

        if (!socket.connected) {
            socket.connect();
        }
    }, []);

    // 2. Fetch Districts when selectedState changes
    useEffect(() => {
        if (!selectedState) {
            setDistricts([]);
            setSelectedDistrict("");
            return;
        }

        const fetchDistricts = async () => {
            try {
                setLoadingDistricts(true);
                const res = await fetch(getApiUrl(`/api/states/${selectedState}/districts`));
                if (!res.ok) {
                    throw new Error("Failed to load districts for selected state");
                }
                const data = await res.json();
                setDistricts(data);
                if (data.length > 0) {
                    setSelectedDistrict(data[0]._id);
                } else {
                    setSelectedDistrict("");
                }
            } catch (err: any) {
                console.error("Error fetching districts:", err);
                setError(err.message || "Failed to load districts");
            } finally {
                setLoadingDistricts(false);
            }
        };

        fetchDistricts();
    }, [selectedState]);

    // 3. Fetch Colleges when selectedDistrict changes
    useEffect(() => {
        if (!selectedDistrict) {
            setColleges([]);
            setSelectedCollege("None");
            return;
        }

        const fetchColleges = async () => {
            try {
                setLoadingColleges(true);
                const res = await fetch(getApiUrl(`/api/districts/${selectedDistrict}/colleges`));
                if (!res.ok) {
                    throw new Error("Failed to load colleges for selected district");
                }
                const data = await res.json();
                setColleges(data);
                setSelectedCollege("None"); // Default to "None"
            } catch (err: any) {
                console.error("Error fetching colleges:", err);
                setError(err.message || "Failed to load colleges");
            } finally {
                setLoadingColleges(false);
            }
        };

        fetchColleges();
    }, [selectedDistrict]);

    const startVideoChat = async () => {
        const stateObj = states.find(s => s._id === selectedState);
        const districtObj = districts.find(d => d._id === selectedDistrict);
        const collegeObj = colleges.find(c => c._id === selectedCollege);

        const stateName = stateObj ? stateObj.name : "";
        const districtName = districtObj ? districtObj.name : "";
        const collegeName = selectedCollege === "None" ? "None" : (collegeObj ? collegeObj.name : "None");

        localStorage.setItem("state", stateName);
        localStorage.setItem("district", districtName);
        localStorage.setItem("college", collegeName);

        try {
            await getLocalMediaStream();
        } catch (err) {
            console.warn("[WebRTC] local media warm-up failed before matching", err);
            alert(
                "Camera and microphone are not available here. On Android, open CampusTalk with HTTPS on your LAN IP."
            );
            return;
        }

        router.push("/matching");
    };

    const currentStateName = states.find(s => s._id === selectedState)?.name || "None";
    const currentDistrictName = districts.find(d => d._id === selectedDistrict)?.name || "None";
    const currentCollegeName = selectedCollege === "None" ? "None" : (colleges.find(c => c._id === selectedCollege)?.name || "None");


    return (
        <div className="w-full max-w-md bg-slate-900 rounded-3xl p-8 shadow-2xl">
            <h2 className="text-3xl font-bold text-center text-white mb-8">
                Start Chatting
            </h2>

            {error && (
                <div className="bg-red-900/50 border border-red-500 text-red-200 text-sm p-3 rounded-xl mb-4 text-center">
                    {error}
                </div>
            )}

            <div className="space-y-4">
                {/* State Selection */}
                <select
                    value={selectedState}
                    onChange={(e) => setSelectedState(e.target.value)}
                    disabled={loadingStates || states.length === 0}
                    className="w-full p-4 rounded-xl bg-slate-800 text-white disabled:opacity-50"
                >
                    {loadingStates ? (
                        <option>Loading States...</option>
                    ) : states.length === 0 ? (
                        <option>No States Available</option>
                    ) : (
                        states.map((state) => (
                            <option key={state._id} value={state._id}>
                                {state.name}
                            </option>
                        ))
                    )}
                </select>

                {/* District Selection */}
                <select
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    disabled={loadingDistricts || districts.length === 0}
                    className="w-full p-4 rounded-xl bg-slate-800 text-white disabled:opacity-50"
                >
                    {loadingDistricts ? (
                        <option>Loading Districts...</option>
                    ) : districts.length === 0 ? (
                        <option>No Districts Available</option>
                    ) : (
                        districts.map((district) => (
                            <option key={district._id} value={district._id}>
                                {district.name}
                            </option>
                        ))
                    )}
                </select>

                {/* College Selection */}
                <select
                    value={selectedCollege}
                    onChange={(e) => setSelectedCollege(e.target.value)}
                    disabled={loadingColleges}
                    className="w-full p-4 rounded-xl bg-slate-800 text-white disabled:opacity-50"
                >
                    {loadingColleges ? (
                        <option>Loading Colleges...</option>
                    ) : (
                        <>
                            <option value="None">None</option>
                            {colleges.map((college) => (
                                <option key={college._id} value={college._id}>
                                    {college.name}
                                </option>
                            ))}
                        </>
                    )}
                </select>

                <div className="text-slate-400 text-sm bg-slate-800 p-3 rounded-xl">
                    <p>State: {currentStateName}</p>
                    <p>District: {currentDistrictName}</p>
                    <p>College: {currentCollegeName}</p>
                </div>

                <div onClick={startVideoChat}>
                    <PrimaryButton text="Start Video Chat" />
                </div>
            </div>
        </div>
    );
}
