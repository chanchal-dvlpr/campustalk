"use client";

const localMediaConstraints: MediaStreamConstraints = {
  video: true,
  audio: true,
};

let localMediaStream: MediaStream | null = null;
let localMediaPromise: Promise<MediaStream> | null = null;

export const isLocalMediaSupported = () =>
  typeof navigator !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia);

const hasLiveTracks = (stream: MediaStream | null) =>
  Boolean(stream?.getTracks().some((track) => track.readyState === "live"));

const rememberStream = (stream: MediaStream) => {
  localMediaStream = stream;

  stream.getTracks().forEach((track) => {
    track.onended = () => {
      if (!hasLiveTracks(localMediaStream)) {
        localMediaStream = null;
        localMediaPromise = null;
      }
    };
  });

  return stream;
};

export const getLocalMediaStream = async () => {
  if (hasLiveTracks(localMediaStream)) {
    return localMediaStream as MediaStream;
  }

  if (localMediaPromise) {
    return localMediaPromise;
  }

  if (!isLocalMediaSupported()) {
    throw new Error(
      "Camera and microphone require a secure browser context. Use HTTPS for LAN/mobile testing."
    );
  }

  localMediaPromise = navigator.mediaDevices
    .getUserMedia(localMediaConstraints)
    .then(rememberStream)
    .catch((err) => {
      localMediaPromise = null;
      throw err;
    });

  return localMediaPromise;
};

export const warmLocalMediaStream = () => {
  if (!isLocalMediaSupported()) {
    return;
  }

  void getLocalMediaStream().catch((err) => {
    console.warn("[WebRTC] local media warm-up failed", err);
  });
};

export const stopLocalMediaStream = () => {
  localMediaStream?.getTracks().forEach((track) => {
    track.onended = null;
    track.stop();
  });

  localMediaStream = null;
  localMediaPromise = null;
};

export const replaceLocalVideoTrack = (
  oldTrack: MediaStreamTrack | null,
  newTrack: MediaStreamTrack
) => {
  if (!localMediaStream) return;

  if (oldTrack && localMediaStream.getTracks().includes(oldTrack)) {
    oldTrack.onended = null;
    localMediaStream.removeTrack(oldTrack);
  }

  if (!localMediaStream.getTracks().includes(newTrack)) {
    localMediaStream.addTrack(newTrack);
  }

  newTrack.onended = () => {
    if (!hasLiveTracks(localMediaStream)) {
      localMediaStream = null;
      localMediaPromise = null;
    }
  };
};
