"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { socket } from "@/lib/socket";
import {
  getLocalMediaStream,
  replaceLocalVideoTrack,
  stopLocalMediaStream,
} from "@/lib/localMedia";
import { getOrCreateClientId } from "@/lib/clientId";

// Dynamically build ICE Configuration from Environment Variables
const getIceServers = (): RTCIceServer[] => {
  if (typeof window === "undefined") return [];

  const stunUrls = process.env.NEXT_PUBLIC_STUN_SERVERS
    ? process.env.NEXT_PUBLIC_STUN_SERVERS.split(",")
    : [
        "stun:stun.l.google.com:19302",
        "stun:stun1.l.google.com:19302",
        "stun:stun2.l.google.com:19302",
        "stun:stun3.l.google.com:19302",
        "stun:stun4.l.google.com:19302",
        "stun:global.stun.twilio.com:3478",
      ];

  const servers: RTCIceServer[] = stunUrls.map((url) => ({ urls: url.trim() }));

  if (process.env.NEXT_PUBLIC_TURN_SERVERS) {
    try {
      const turnServers = JSON.parse(process.env.NEXT_PUBLIC_TURN_SERVERS);
      if (Array.isArray(turnServers)) {
        servers.push(...turnServers);
      }
    } catch (e) {
      console.error("[WebRTC] Error parsing NEXT_PUBLIC_TURN_SERVERS:", e);
    }
  }

  return servers;
};

const getPeerConnectionConfig = (): RTCConfiguration => ({
  iceServers: getIceServers(),
  iceCandidatePoolSize: 4,
});

const getPartnerProfile = (partnerId: string | null) => {
  if (!partnerId) return { name: "Campus Buddy", initials: "CB", gradient: "from-blue-600 to-indigo-600" };

  let hash = 0;
  for (let i = 0; i < partnerId.length; i++) {
    hash = partnerId.charCodeAt(i) + ((hash << 5) - hash);
  }

  const colors = [
    "from-pink-500 to-rose-500",
    "from-purple-600 to-indigo-600",
    "from-blue-500 to-cyan-500",
    "from-emerald-500 to-teal-500",
    "from-orange-500 to-amber-500",
  ];

  const colorIndex = Math.abs(hash) % colors.length;
  const buddyNumber = Math.abs(hash) % 1000;
  const name = `Campus Buddy #${buddyNumber}`;
  const initials = `CB${buddyNumber}`;

  return { name, initials, gradient: colors[colorIndex] };
};

export default function ChatPage() {
  const router = useRouter();
  const [cameraFacingMode, setCameraFacingMode] =
    useState<"user" | "environment">("user");
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState<"connecting" | "connected" | "reconnecting" | "left">("connecting");
  const [partnerDetails, setPartnerDetails] = useState<{
    name: string;
    initials: string;
    gradient: string;
    state: string;
    district: string;
    college: string;
  } | null>(null);
  const [canSwitchCamera, setCanSwitchCamera] = useState(false);
  const [countdown, setCountdown] = useState(3);

  // Chat States & Refs
  const [messages, setMessages] = useState<Array<{ id: string; text: string; sender: "me" | "partner"; timestamp: string }>>([]);
  const [messageText, setMessageText] = useState("");
  const [isChatRevealed, setIsChatRevealed] = useState(false);
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);
  const [showScrollDownIndicator, setShowScrollDownIndicator] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  // WebRTC Networking Stats & States
  const [reconnectTimeout, setReconnectTimeout] = useState(false);
  const [showRecoveredToast, setShowRecoveredToast] = useState(false);
  const prevConnectionStatusRef = useRef<string>("connecting");

  const isLeavingRef = useRef(false);
  const cameraFacingModeRef = useRef<"user" | "environment">("user");
  const isSwitchingCameraRef = useRef(false);
  const iceRestartInProgressRef = useRef(false);
  const iceRestartTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigationTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const unloadCleanupRanRef = useRef(false);
  const peerConnectionRef =
    useRef<RTCPeerConnection | null>(null);

  const localVideoRef =
    useRef<HTMLVideoElement | null>(null);

  const remoteVideoRef =
    useRef<HTMLVideoElement | null>(null);

  const localStreamRef =
    useRef<MediaStream | null>(null);

  const remoteStreamRef =
    useRef<MediaStream | null>(null);

  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const iceCandidateKeysRef = useRef<Set<string>>(new Set());
  const iceOperationChainRef = useRef<Promise<void>>(Promise.resolve());

  const logPeerState = (label: string, pc?: RTCPeerConnection | null) => {
    const peer = pc || peerConnectionRef.current;

    if (!peer) {
      console.log(`[WebRTC] ${label}: no peer connection`);
      return;
    }

    console.log(`[WebRTC] ${label}`, {
      signalingState: peer.signalingState,
      iceConnectionState: peer.iceConnectionState,
      connectionState: peer.connectionState,
      iceGatheringState: peer.iceGatheringState,
      localDescription: peer.localDescription?.type || null,
      remoteDescription: peer.remoteDescription?.type || null,
    });
  };

  const playVideo = async (
    video: HTMLVideoElement | null,
    label: string
  ) => {
    if (!video || !video.srcObject) return;

    try {
      await video.play();
      console.log(`[WebRTC] ${label} play() resolved`, {
        paused: video.paused,
        readyState: video.readyState,
      });
    } catch (err) {
      console.warn(`[WebRTC] ${label} play() blocked/deferred`, err);
    }
  };

  const attachStreamToVideo = (
    video: HTMLVideoElement | null,
    stream: MediaStream | null,
    label: string
  ) => {
    if (!video || !stream) return;

    video.autoplay = true;
    video.playsInline = true;

    if (video.srcObject !== stream) {
      video.srcObject = stream;
      console.log(`[WebRTC] ${label} srcObject attached`, {
        audioTracks: stream.getAudioTracks().length,
        videoTracks: stream.getVideoTracks().length,
      });
    }

    void playVideo(video, label);
  };

  const serializeSessionDescription = (
    description: RTCSessionDescription | RTCSessionDescriptionInit | null
  ): RTCSessionDescriptionInit | null => {
    if (!description) return null;

    return {
      type: description.type,
      sdp: description.sdp,
    };
  };

  const clearRoomSession = () => {
    localStorage.removeItem("roomId");
    localStorage.removeItem("partnerId");
    localStorage.removeItem("isOfferCreator");
  };

  const applyLocalTrackState = (stream: MediaStream | null) => {
    if (!stream) return;

    stream.getAudioTracks().forEach((track) => {
      track.enabled = true;
    });

    stream.getVideoTracks().forEach((track) => {
      track.enabled = true;
    });
  };

  const getVideoSender = () =>
    peerConnectionRef.current
      ?.getSenders()
      .find((sender) => sender.track?.kind === "video") || null;

  const switchCamera = async () => {
    if (isSwitchingCameraRef.current) return;

    const localStream = localStreamRef.current;
    if (!localStream) {
      console.warn("[WebRTC] switch camera unavailable: no local stream");
      return;
    }

    const currentVideoTrack = localStream.getVideoTracks()[0] || null;
    if (!currentVideoTrack) {
      console.warn("[WebRTC] switch camera unavailable: no active local video track");
      return;
    }

    const currentSettings = currentVideoTrack.getSettings();
    const currentFacingMode = (currentSettings.facingMode || cameraFacingModeRef.current || "user") as "user" | "environment";
    let nextFacingMode: "user" | "environment" = currentFacingMode === "user" ? "environment" : "user";

    isSwitchingCameraRef.current = true;
    setIsSwitchingCamera(true);

    let newStream: MediaStream | null = null;
    let newVideoTrack: MediaStreamTrack | null = null;

    try {
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacingMode },
          },
          audio: false,
        });
        newVideoTrack = newStream.getVideoTracks()[0] || null;
      } catch (firstErr) {
        console.warn("[WebRTC] switch camera first attempt failed, trying after stopping old track:", firstErr);
        currentVideoTrack.onended = null;
        currentVideoTrack.stop();

        try {
          newStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: nextFacingMode },
            },
            audio: false,
          });
          newVideoTrack = newStream.getVideoTracks()[0] || null;
        } catch (secondErr) {
          console.error("[WebRTC] switch camera second attempt failed, trying to recover original camera:", secondErr);
          try {
            newStream = await navigator.mediaDevices.getUserMedia({
              video: {
                facingMode: { ideal: currentFacingMode },
              },
              audio: false,
            });
            newVideoTrack = newStream.getVideoTracks()[0] || null;
            nextFacingMode = currentFacingMode;
          } catch (recoveryErr) {
            console.error("[WebRTC] failed to recover original camera:", recoveryErr);
            throw new Error("Unable to acquire any video track");
          }
        }
      }

      if (!newVideoTrack) {
        throw new Error("No video track returned for camera switch.");
      }

      newVideoTrack.enabled = true;

      const videoSender = getVideoSender();
      if (videoSender && peerConnectionRef.current?.signalingState !== "closed") {
        await videoSender.replaceTrack(newVideoTrack);
        console.log("[WebRTC] replaceTrack completed on RTCRtpSender");
      }

      localStream.removeTrack(currentVideoTrack);
      localStream.addTrack(newVideoTrack);
      replaceLocalVideoTrack(currentVideoTrack, newVideoTrack);

      if (currentVideoTrack.readyState !== "ended") {
        currentVideoTrack.onended = null;
        currentVideoTrack.stop();
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }
      attachStreamToVideo(localVideoRef.current, localStream, "local camera switch");

      const actualFacingMode = newVideoTrack.getSettings().facingMode || nextFacingMode;
      cameraFacingModeRef.current = actualFacingMode as "user" | "environment";
      setCameraFacingMode(actualFacingMode as "user" | "environment");

      console.log(`[WebRTC] Camera switched successfully to: ${actualFacingMode}`);
    } catch (err) {
      newVideoTrack?.stop();
      console.error("[WebRTC] switch camera failed completely:", err);
    } finally {
      newStream
        ?.getTracks()
        .filter((track) => track !== newVideoTrack)
        .forEach((track) => track.stop());

      isSwitchingCameraRef.current = false;
      setIsSwitchingCamera(false);
    }
  };

  const recoverToMatching = () => {
    cleanupCall();
    clearRoomSession();
    router.replace("/matching");
  };

  // Chat Helpers
  const sendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageText.trim()) return;

    const roomId = localStorage.getItem("roomId");
    if (!roomId) return;

    const myClientId = localStorage.getItem("clientId") || "";
    const taggedText = `${myClientId}:${messageText.trim()}`;

    socket.emit("send-message", {
      roomId,
      text: taggedText,
    });

    setMessageText("");
  };

  const scrollToBottom = (behavior: "smooth" | "auto" = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior });
    setShowScrollDownIndicator(false);
  };

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight <= 15;
    if (isAtBottom && showScrollDownIndicator) {
      setShowScrollDownIndicator(false);
    }
  };

  useEffect(() => {
    if (messages.length === 0) return;

    if (messagesContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 120;
      if (isNearBottom) {
        scrollToBottom("smooth");
      }
    } else {
      scrollToBottom("smooth");
    }
  }, [messages]);

  const clearNavigationTimer = () => {
    if (navigationTimerRef.current) {
      clearTimeout(navigationTimerRef.current);
      navigationTimerRef.current = null;
    }
  };

  const detachPeerConnectionHandlers = (pc: RTCPeerConnection) => {
    pc.onconnectionstatechange = null;
    pc.oniceconnectionstatechange = null;
    pc.onicegatheringstatechange = null;
    pc.onsignalingstatechange = null;
    pc.onnegotiationneeded = null;
    pc.ontrack = null;
    pc.onicecandidate = null;
    pc.onicecandidateerror = null;
  };



  const leaveCall = () => {
    if (isLeavingRef.current) return;

    isLeavingRef.current = true;

    cleanupCall();

    socket.emit("leave");

    clearNavigationTimer();
    navigationTimerRef.current = setTimeout(() => {
      navigationTimerRef.current = null;
      clearRoomSession();

      router.push("/");
    }, 100);
  };
  const cleanupCall = () => {
    clearNavigationTimer();

    if (iceRestartTimerRef.current) {
      clearTimeout(iceRestartTimerRef.current);
      iceRestartTimerRef.current = null;
    }

    const peerConnection = peerConnectionRef.current;

    if (peerConnection) {
      detachPeerConnectionHandlers(peerConnection);
      peerConnection.close();
      peerConnectionRef.current = null;
    }

    stopLocalMediaStream();
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    localStreamRef.current = null;

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    remoteStreamRef.current = null;
    iceRestartInProgressRef.current = false;
    pendingIceCandidatesRef.current = [];
    iceCandidateKeysRef.current.clear();
    iceOperationChainRef.current = Promise.resolve();
  };

  const isPeerConnectionClosed = (pc: RTCPeerConnection) =>
    pc.connectionState === "closed" ||
    pc.signalingState === "closed";

  const getIceCandidateKey = (candidate: RTCIceCandidateInit) =>
    [
      candidate.candidate || "",
      candidate.sdpMid || "",
      candidate.sdpMLineIndex ?? "",
      (candidate as any).usernameFragment || "",
    ].join("|");

  const addIceCandidateToPeer = async (
    pc: RTCPeerConnection,
    candidate: RTCIceCandidateInit,
    roomId: string
  ) => {
    if (roomId !== localStorage.getItem("roomId")) return;
    if (isPeerConnectionClosed(pc)) return;
    if (!pc.remoteDescription) return;

    try {
      console.log("[WebRTC] addIceCandidate", {
        sdpMid: candidate.sdpMid,
        sdpMLineIndex: candidate.sdpMLineIndex,
        hasRemoteDescription: Boolean(pc.remoteDescription),
      });
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
      logPeerState("ICE candidate added", pc);
    } catch (err) {
      console.error("ICE Error:", err);
    }
  };

  const scheduleIceCandidateAdd = (
    pc: RTCPeerConnection,
    candidate: RTCIceCandidateInit,
    roomId: string
  ) => {
    iceOperationChainRef.current = iceOperationChainRef.current.then(
      () => addIceCandidateToPeer(pc, candidate, roomId)
    );

    return iceOperationChainRef.current;
  };

  const addOrQueueIceCandidate = async (
    pc: RTCPeerConnection,
    candidate: RTCIceCandidateInit,
    roomId: string
  ) => {
    if (roomId !== localStorage.getItem("roomId")) return;
    if (isPeerConnectionClosed(pc)) return;

    const candidateKey = getIceCandidateKey(candidate);

    if (iceCandidateKeysRef.current.has(candidateKey)) {
      return;
    }

    iceCandidateKeysRef.current.add(candidateKey);

    if (!pc.remoteDescription) {
      pendingIceCandidatesRef.current.push(candidate);
      return;
    }

    await scheduleIceCandidateAdd(pc, candidate, roomId);
  };

  const flushPendingIceCandidates = async (
    pc: RTCPeerConnection,
    roomId: string
  ) => {
    if (roomId !== localStorage.getItem("roomId")) return;
    if (isPeerConnectionClosed(pc)) return;
    if (!pc.remoteDescription) return;

    const pendingCandidates = pendingIceCandidatesRef.current;
    pendingIceCandidatesRef.current = [];

    for (const candidate of pendingCandidates) {
      scheduleIceCandidateAdd(pc, candidate, roomId);
    }

    await iceOperationChainRef.current;
  };

  const handlePeerStateChange = (pc: RTCPeerConnection) => {
    const connState = pc.connectionState;
    const iceState = pc.iceConnectionState;

    console.log(`[WebRTC] handlePeerStateChange: connState=${connState}, iceState=${iceState}`);

    if (connState === "connected" || iceState === "connected" || iceState === "completed") {
      setConnectionStatus("connected");
    } else if (
      connState === "disconnected" ||
      iceState === "disconnected" ||
      connState === "failed" ||
      iceState === "failed"
    ) {
      setConnectionStatus("reconnecting");
    }
  };

  const createPeerConnection = (
    stream: MediaStream
  ): RTCPeerConnection => {
    const pc = new RTCPeerConnection(getPeerConnectionConfig());

    peerConnectionRef.current = pc;

    stream.getTracks().forEach((track) => {
      console.log("[WebRTC] addTrack", {
        kind: track.kind,
        id: track.id,
        enabled: track.enabled,
        readyState: track.readyState,
      });
      pc.addTrack(track, stream);
    });

    pc.onconnectionstatechange = () => {
      logPeerState("connectionstatechange", pc);
      handlePeerStateChange(pc);
    };

    pc.oniceconnectionstatechange = () => {
      logPeerState("iceconnectionstatechange", pc);
      handlePeerStateChange(pc);

      if (pc.iceConnectionState === "failed" || pc.iceConnectionState === "disconnected") {
        if (localStorage.getItem("isOfferCreator") !== "true") {
          console.warn("[WebRTC] ICE degraded and we are the answerer. Signaling ice-restart-request.");
          socket.emit("signal", {
            roomId: localStorage.getItem("roomId"),
            type: "ice-restart-request",
          });
        } else {
          if (pc.iceConnectionState === "failed") {
            maybeRestartIce(pc, "ice failed");
          } else {
            if (iceRestartTimerRef.current) {
              clearTimeout(iceRestartTimerRef.current);
            }

            iceRestartTimerRef.current = setTimeout(() => {
              if (
                peerConnectionRef.current === pc &&
                pc.iceConnectionState === "disconnected"
              ) {
                maybeRestartIce(pc, "ice disconnected timeout");
              }
            }, 4000);
          }
        }
      } else if (pc.iceConnectionState === "connected" || pc.iceConnectionState === "completed") {
        if (iceRestartTimerRef.current) {
          clearTimeout(iceRestartTimerRef.current);
          iceRestartTimerRef.current = null;
        }
      }
    };

    pc.onicegatheringstatechange = () => {
      logPeerState("icegatheringstatechange", pc);
    };

    pc.onsignalingstatechange = () => {
      logPeerState("signalingstatechange", pc);
    };

    pc.onnegotiationneeded = () => {
      logPeerState("negotiationneeded", pc);
    };

    pc.ontrack = (event) => {
      console.log("[WebRTC] ontrack", {
        kind: event.track.kind,
        id: event.track.id,
        muted: event.track.muted,
        readyState: event.track.readyState,
        streamCount: event.streams.length,
      });

      const incomingStream = event.streams[0];
      const remoteStream =
        incomingStream ||
        remoteStreamRef.current ||
        new MediaStream();

      if (!incomingStream) {
        const alreadyAdded = remoteStream
          .getTracks()
          .some((track) => track.id === event.track.id);

        if (!alreadyAdded) {
          remoteStream.addTrack(event.track);
        }
      }

      remoteStreamRef.current = remoteStream;
      attachStreamToVideo(
        remoteVideoRef.current,
        remoteStream,
        "remote ontrack"
      );
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate) {
        console.log("[WebRTC] onicecandidate complete");
        return;
      }

      console.log("[WebRTC] onicecandidate", {
        candidateType: event.candidate.type,
        protocol: event.candidate.protocol,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
      });

      const roomId = localStorage.getItem("roomId");

      if (!roomId) return;

      socket.emit("signal", {
        roomId,
        type: "ice-candidate",
        candidate: event.candidate.toJSON(),
      });
    };

    pc.onicecandidateerror = (event) => {
      console.warn("[WebRTC] onicecandidateerror", {
        url: event.url,
        errorCode: event.errorCode,
        errorText: event.errorText,
      });
    };

    return pc;
  };
  const handleSignal = async (
    data: any,
    pc: RTCPeerConnection
  ) => {
    try {
      const currentRoomId = localStorage.getItem("roomId");

      if (data?.roomId !== currentRoomId) {
        return;
      }

      console.log("[WebRTC] signal received:", data.type);
      logPeerState("before signal handling", pc);

      if (data.type === "ice-restart-request") {
        console.warn("[WebRTC] Received ice-restart-request from peer");
        maybeRestartIce(pc, "peer requested ICE restart");
        return;
      }

      if (data.type === "offer") {
        console.log("[WebRTC] offer received");

        if (pc.signalingState !== "stable") {
          console.log("[WebRTC] ignoring duplicate offer");
          return;
        }

        console.log("[WebRTC] setRemoteDescription offer start");
        await pc.setRemoteDescription(
          new RTCSessionDescription(data.offer)
        );
        logPeerState("setRemoteDescription offer complete", pc);

        await flushPendingIceCandidates(pc, data.roomId);

        const answer = await pc.createAnswer();

        console.log("[WebRTC] setLocalDescription answer start");
        await pc.setLocalDescription(answer);
        logPeerState("setLocalDescription answer complete", pc);

        if (data.roomId !== localStorage.getItem("roomId")) {
          return;
        }

        const localAnswer =
          serializeSessionDescription(pc.localDescription);

        if (!localAnswer) return;

        socket.emit("signal", {
          roomId: data.roomId,
          type: "answer",
          answer: localAnswer,
        });

        console.log("[WebRTC] answer sent");
      }

      if (data.type === "answer") {
        console.log("[WebRTC] answer received");

        if (pc.signalingState !== "have-local-offer") {
          console.log("[WebRTC] ignoring unexpected answer");
          return;
        }

        console.log("[WebRTC] setRemoteDescription answer start");
        await pc.setRemoteDescription(
          new RTCSessionDescription(data.answer)
        );
        logPeerState("setRemoteDescription answer complete", pc);

        await flushPendingIceCandidates(pc, data.roomId);

        console.log("[WebRTC] remote answer applied");
      }

      if (data.type === "ice-candidate") {
        console.log("[WebRTC] ICE candidate received");

        if (!data.candidate) return;

        if (isPeerConnectionClosed(pc)) {
          console.log("[WebRTC] ignoring ICE candidate because peer is closed");
          return;
        }

        await addOrQueueIceCandidate(
          pc,
          data.candidate,
          data.roomId
        );
      }
    } catch (err) {
      console.error("Signal handler error:", err);
    }
  };
  const startOffer = async (
    pc: RTCPeerConnection,
    options?: RTCOfferOptions
  ) => {
    const roomId = localStorage.getItem("roomId");

    if (!roomId) return;

    if (
      pc.connectionState === "closed" ||
      pc.signalingState === "closed"
    ) {
      console.log("[WebRTC] offer cancelled: peer already closed");
      return;
    }

    console.log("[WebRTC] createOffer start", options || {});

    const offer = await pc.createOffer(options);

    console.log("[WebRTC] setLocalDescription offer start");
    await pc.setLocalDescription(offer);
    logPeerState("setLocalDescription offer complete", pc);

    if (roomId !== localStorage.getItem("roomId")) {
      return;
    }

    const localOffer =
      serializeSessionDescription(pc.localDescription);

    if (!localOffer) return;

    console.log("[WebRTC] offer created");

    socket.emit("signal", {
      roomId,
      type: "offer",
      offer: localOffer,
    });
  };
  const maybeRestartIce = async (
    pc: RTCPeerConnection,
    reason: string
  ) => {
    if (peerConnectionRef.current !== pc) return;
    if (iceRestartInProgressRef.current) return;
    if (localStorage.getItem("isOfferCreator") !== "true") return;
    if (pc.signalingState !== "stable") return;
    if (isPeerConnectionClosed(pc)) return;

    iceRestartInProgressRef.current = true;

    try {
      console.warn("[WebRTC] ICE restart requested:", reason);
      await startOffer(pc, { iceRestart: true });
    } catch (err) {
      console.error("[WebRTC] ICE restart failed:", err);
    } finally {
      iceRestartInProgressRef.current = false;
    }
  };
  const nextUser = () => {
    if (isLeavingRef.current) return;

    isLeavingRef.current = true;
    setIsMobileChatOpen(false);
    cleanupCall();

    socket.emit("next-user");

    clearNavigationTimer();
    navigationTimerRef.current = setTimeout(() => {
      navigationTimerRef.current = null;
      clearRoomSession();

      router.push("/matching");
    }, 100);
  };
  const handlePeerDisconnected = () => {
    if (isLeavingRef.current) {
      return;
    }

    setConnectionStatus("left");
    cleanupCall();
  };

  useEffect(() => {
    if (connectionStatus !== "left") return;

    setCountdown(3);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          nextUser();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [connectionStatus]);

  // useEffect: Reconnect Timeout and Fading Toast
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let toastId: ReturnType<typeof setTimeout> | null = null;

    if (connectionStatus === "reconnecting") {
      timeoutId = setTimeout(() => {
        setReconnectTimeout(true);
      }, 10000);
    } else {
      setReconnectTimeout(false);
    }

    if (connectionStatus === "connected") {
      if (prevConnectionStatusRef.current === "reconnecting") {
        setShowRecoveredToast(true);
        toastId = setTimeout(() => {
          setShowRecoveredToast(false);
        }, 3000);
      }
    }

    prevConnectionStatusRef.current = connectionStatus;

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (toastId) clearTimeout(toastId);
    };
  }, [connectionStatus]);

  // useEffect: Online state change listener
  useEffect(() => {
    const handleOnline = () => {
      console.warn("[WebRTC] Browser online event. Assessing ICE connection.");
      const pc = peerConnectionRef.current;
      if (pc && (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed")) {
        if (localStorage.getItem("isOfferCreator") === "true") {
          maybeRestartIce(pc, "network interfaces recovered");
        } else {
          console.warn("[WebRTC] Answerer online event. Re-signaling ice-restart-request.");
          socket.emit("signal", {
            roomId: localStorage.getItem("roomId"),
            type: "ice-restart-request",
          });
        }
      }
    };

    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);


  useEffect(() => {
    let isActive = true;
    let queuedSignals: any[] = [];
    let offerTimer: ReturnType<typeof setTimeout> | null = null;

    const handleBeforeUnload = () => {
      if (unloadCleanupRanRef.current) return;
      unloadCleanupRanRef.current = true;
      socket.emit("leave");
      cleanupCall();
      clearRoomSession();
    };

    const partnerId = localStorage.getItem("partnerId");
    const profile = getPartnerProfile(partnerId);
    const matchedState = localStorage.getItem("state") || "";
    const matchedDistrict = localStorage.getItem("district") || "";
    const matchedCollege = localStorage.getItem("college") || "";

    setPartnerDetails({
      name: profile.name,
      initials: profile.initials,
      gradient: profile.gradient,
      state: matchedState,
      district: matchedDistrict,
      college: matchedCollege,
    });

    const clientId = localStorage.getItem("clientId");

    const checkCameraSupport = async () => {
      const isMobile =
        navigator.maxTouchPoints > 0 ||
        window.matchMedia("(pointer: coarse)").matches ||
        /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      if (isMobile) {
        setCanSwitchCamera(true);
        return;
      }

      try {
        if (navigator.mediaDevices?.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = devices.filter((d) => d.kind === "videoinput");
          setCanSwitchCamera(videoDevices.length > 1);
        }
      } catch (e) {
        console.warn("Failed to enumerate devices:", e);
      }
    };
    void checkCameraSupport();

    socket.auth = {
      clientId,
    };

    if (!socket.connected) {
      socket.connect();
    }

    const roomId = localStorage.getItem("roomId");
    const isOfferCreator = localStorage.getItem("isOfferCreator");

    if (!roomId || !partnerId || !isOfferCreator) {
      router.replace("/");
      return () => {
        isActive = false;
      };
    }

    const signalHandler = (data: any) => {
      const pc = peerConnectionRef.current;
      if (!pc) {
        queuedSignals.push(data);
        return;
      }
      void handleSignal(data, pc);
    };

    const onReceiveMessage = (data: { text: string }) => {
      if (typeof data?.text !== "string") return;

      const delimiterIndex = data.text.indexOf(":");
      if (delimiterIndex === -1) return;

      const senderId = data.text.substring(0, delimiterIndex);
      const cleanText = data.text.substring(delimiterIndex + 1);

      const myClientId = localStorage.getItem("clientId") || "";
      const isMe = senderId === myClientId;

      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          text: cleanText,
          sender: isMe ? "me" : "partner",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);

      if (messagesContainerRef.current) {
        const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
        const isScrolledUp = scrollHeight - scrollTop - clientHeight > 80;
        if (isScrolledUp) {
          setShowScrollDownIndicator(true);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handleBeforeUnload);
    socket.on("peer-disconnected", handlePeerDisconnected);
    socket.on("signal", signalHandler);
    socket.on("receive-message", onReceiveMessage);
    setIsChatRevealed(true);

    getLocalMediaStream()
      .then(async (stream) => {
        if (!isActive) {
          stopLocalMediaStream();
          return;
        }

        socket.emit("check-room", roomId, async (exists: boolean) => {
          if (!isActive) {
            stopLocalMediaStream();
            return;
          }

          if (!exists) {
            stopLocalMediaStream();
            recoverToMatching();
            return;
          }

          localStreamRef.current = stream;
          applyLocalTrackState(stream);
          attachStreamToVideo(localVideoRef.current, stream, "local media");

          const pc = createPeerConnection(stream);
          const queuedSignalsToProcess = queuedSignals;
          queuedSignals = [];

          for (const queuedSignal of queuedSignalsToProcess) {
            void handleSignal(queuedSignal, pc);
          }

          if (isOfferCreator === "true") {
            offerTimer = setTimeout(async () => {
              await startOffer(pc);
            }, 300);
          }
        });
      })
      .catch((err) => {
        console.error("Media Error:", err);
        if (!isActive) return;
        socket.emit("leave");
        cleanupCall();
        clearRoomSession();
        router.replace("/");
      });

    return () => {
      isActive = false;

      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handleBeforeUnload);

      if (offerTimer) {
        clearTimeout(offerTimer);
      }

      socket.off("signal", signalHandler);
      socket.off("peer-disconnected", handlePeerDisconnected);
      socket.off("receive-message", onReceiveMessage);

      cleanupCall();
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#eef1f6] flex flex-col overflow-hidden w-full select-none">
      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes fade-in {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>

      {/* Video Content Grid (Top 75% of viewport) */}
      <div className="w-full flex-1 bg-black grid grid-cols-1 md:grid-cols-2 gap-[2px] relative overflow-hidden min-h-[350px]">
        
        {/* 1. Partner Video (Remote) Panel */}
        <div className="relative bg-[#1d1e22] w-full h-full flex items-center justify-center overflow-hidden">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            onLoadedMetadata={() =>
              playVideo(remoteVideoRef.current, "remote loadedmetadata")
            }
            onCanPlay={() =>
              playVideo(remoteVideoRef.current, "remote canplay")
            }
            className="w-full h-full object-cover"
          />

          {/* Searching/Connecting Textured Overlay (Exact Screenshot design) */}
          {connectionStatus === "connecting" && (
            <div 
              style={{
                backgroundColor: "#1d1e22",
                backgroundImage: `
                  radial-gradient(circle at center, #2e2f34 0%, #151619 100%),
                  url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")
                `,
                backgroundBlendMode: "overlay",
              }}
              className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-40 animate-fade-in"
            >
              {/* Overlapping speech bubbles logo */}
              <svg className="w-24 h-24 mb-4 select-none" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* White speech bubble behind */}
                <path d="M45 55 C45 61, 51 66, 58 66 C60 66, 62 65, 63 65 L69 68 L68 63 C71 60, 73 56, 73 52 C73 45, 66 39, 58 39 C50 39, 43 45, 43 52 Z" fill="#ffffff" opacity="0.9" />
                {/* Purple speech bubble in front */}
                <path d="M22 41 C22 50, 31 57, 42 57 C45 57, 47 56, 49 55 L57 60 L55 52 C60 49, 63 43, 63 37 C63 27, 54 19, 42 19 C31 19, 22 27, 22 37 Z" fill="#9d92e8" />
                {/* Three dots */}
                <circle cx="36" cy="37" r="2.5" fill="#ffffff" />
                <circle cx="42" cy="37" r="2.5" fill="#ffffff" />
                <circle cx="48" cy="37" r="2.5" fill="#ffffff" />
              </svg>

              {/* CampusTalk Text */}
              <h1 className="text-white text-[42px] font-black tracking-tight select-none">
                Campus<span className="text-[#9d92e8]">Talk</span>
              </h1>

              {/* Live counter indicator */}
              <div className="mt-8 flex items-center justify-center gap-2 text-xs font-semibold text-slate-300 select-none">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4ade80]" />
                <span>257,856 users online</span>
              </div>
            </div>
          )}

          {/* Reconnect Timeout Card ("Connection Lost") */}
          {reconnectTimeout && (
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-45 animate-fade-in">
              <div className="max-w-xs w-full bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-2xl relative">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/30 rounded-full flex items-center justify-center mx-auto mb-3 text-rose-500 animate-pulse">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-3.536 4.978 4.978 0 011.414-3.536m0 0L8.464 8.464M5.636 18.364a9 9 0 010-12.728m0 0l2.829 2.829M21 21l-6-6" />
                  </svg>
                </div>
                <h2 className="text-white text-base font-bold">Connection Lost</h2>
                <p className="text-slate-400 text-[11px] mt-1.5 leading-relaxed">
                  Check your network or restart connection.
                </p>
                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const pc = peerConnectionRef.current;
                      if (pc) {
                        await maybeRestartIce(pc, "force reconnect UI click");
                      }
                    }}
                    className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-md transition duration-200"
                  >
                    🔄 Retry Connection
                  </button>
                  <button
                    type="button"
                    onClick={nextUser}
                    className="w-full py-2 bg-slate-800 hover:bg-slate-750 text-slate-350 rounded-xl text-xs font-semibold transition duration-200"
                  >
                    ⏭ Find Next Partner
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Partner Left Overlay */}
          {connectionStatus === "left" && (
            <div className="absolute inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-45 animate-fade-in">
              <div className="max-w-xs w-full">
                <div className="relative w-24 h-24 mx-auto mb-4 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-red-500/10 border border-red-500/20 animate-pulse" />
                  <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-500 text-2xl font-black">
                    👋
                  </div>
                </div>
                <h2 className="text-white text-lg font-bold tracking-tight">Partner Left</h2>
                <p className="text-slate-400 text-xs mt-1 font-medium leading-relaxed">
                  Looking for next partner in {countdown}s...
                </p>
                <div className="mt-6 space-y-2">
                  <button
                    onClick={nextUser}
                    className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-blue-500/20 hover:from-blue-500 hover:to-indigo-500 transition duration-200 text-xs"
                  >
                    ⏭ Find Next Partner
                  </button>
                  <button
                    onClick={leaveCall}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-350 rounded-xl font-semibold transition duration-200 text-xs"
                  >
                    🏠 Go Home
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Local Video Panel (Equal size, right side) */}
        <div className="relative bg-black w-full h-full flex items-center justify-center overflow-hidden">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={() =>
              playVideo(localVideoRef.current, "local loadedmetadata")
            }
            className="w-full h-full object-cover"
          />
        </div>

        {/* Reconnecting Overlay Toast */}
        {connectionStatus === "reconnecting" && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-yellow-500/90 backdrop-blur-sm border border-yellow-400/30 px-6 py-2.5 rounded-full flex items-center gap-2.5 text-slate-950 shadow-2xl z-50 animate-bounce">
            <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span className="font-bold text-xs tracking-wide">Connection unstable. Reconnecting...</span>
          </div>
        )}

        {/* Recovered Toast */}
        {showRecoveredToast && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-emerald-500/90 backdrop-blur-sm border border-emerald-400/30 px-6 py-2.5 rounded-full flex items-center gap-2 text-slate-950 shadow-2xl z-50 animate-fade-in">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-bold text-xs tracking-wide">Connection Recovered!</span>
          </div>
        )}
      </div>

      {/* Controls & Chat Section (Bottom 25% of viewport) */}
      <div className="flex-shrink-0 bg-[#eef1f6] p-4 flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch w-full min-h-[140px] sm:h-[25vh] sm:max-h-[185px]">
        <div className="flex gap-3 w-full sm:w-auto flex-shrink-0">
          {/* Next Button (Solid Lavender) */}
          <button
            onClick={nextUser}
            className="flex-1 sm:w-[150px] lg:w-[180px] h-[55px] sm:h-auto bg-[#9d92e8] hover:bg-[#8d82d8] active:scale-[0.98] text-white font-extrabold text-2xl rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-md shadow-[#9d92e8]/10 transition-all duration-150 cursor-pointer"
          >
            Next
          </button>

          {/* Leave Button (Peach/Red) */}
          <button
            onClick={leaveCall}
            className="flex-1 sm:w-[150px] lg:w-[180px] h-[55px] sm:h-auto bg-[#f4b4aa] hover:bg-[#e4a49a] active:scale-[0.98] text-white font-extrabold text-2xl rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-md shadow-[#f4b4aa]/10 transition-all duration-150 cursor-pointer"
          >
            Leave
          </button>
        </div>

        {/* Chat / Instruction Container Box */}
        <div className="flex-1 rounded-2xl sm:rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between overflow-hidden min-h-[120px] sm:min-h-0 relative">
          
          {/* Scrollable messages panel */}
          <div 
            ref={messagesContainerRef}
            onScroll={handleScroll}
            className="flex-1 overflow-y-auto p-4 space-y-4 relative bg-white"
          >

            {/* Render dynamic chat messages */}
            {messages.map((msg) => (
              <div 
                key={msg.id}
                className={`flex flex-col animate-[fade-in_0.25s_ease-out] ${msg.sender === "me" ? "items-end" : "items-start"}`}
              >
                <div className="text-[10px] text-slate-400 font-semibold mb-1 px-1 select-none">
                  {msg.sender === "me" ? "Me" : partnerDetails?.name || "Partner"}
                </div>
                <div 
                  className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                    msg.sender === "me" 
                      ? "bg-[#9d92e8] text-white rounded-tr-none shadow-sm shadow-[#9d92e8]/10" 
                      : "bg-[#e8ecf2] text-slate-800 rounded-tl-none border border-slate-200/20"
                  }`}
                >
                  {msg.text}
                </div>
                <div className="text-[9px] text-slate-450 mt-1 px-1 select-none">
                  {msg.timestamp}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* Unread scroll down indicator pill */}
          {showScrollDownIndicator && (
            <button 
              type="button"
              onClick={() => scrollToBottom("smooth")}
              className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#9d92e8] text-white text-xs font-bold px-4 py-2 rounded-full flex items-center gap-1.5 shadow-lg hover:bg-[#8d82d8] transition-all z-20 animate-bounce"
            >
              <span>↓ New messages</span>
            </button>
          )}

          {/* Message Input Area */}
          <form 
            onSubmit={sendMessage}
            className="p-3 border-t border-slate-100 bg-white flex gap-2 items-center flex-shrink-0"
          >
            <input
              type="text"
              value={messageText}
              disabled={connectionStatus !== "connected"}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Write a message"
              className="flex-1 px-3 py-2 bg-transparent text-slate-800 placeholder-slate-400 text-sm focus:outline-none disabled:opacity-50"
            />
            
            {/* Smile Emoji Icon */}
            <div className="text-slate-400 hover:text-slate-650 cursor-pointer text-xl select-none px-2 transition">
              😊
            </div>

            <button
              type="submit"
              disabled={!messageText.trim() || connectionStatus !== "connected"}
              className="bg-[#9d92e8] hover:bg-[#8d82d8] text-white p-2.5 rounded-xl disabled:opacity-40 transition shadow-md shadow-[#9d92e8]/5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>
        </div>
      </div>
      
      {/* Mobile Chat Backdrop Closer */}
      {isChatRevealed && isMobileChatOpen && (
        <div 
          onClick={() => setIsMobileChatOpen(false)}
          className="lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-40"
        />
      )}
    </main>
  );
}

