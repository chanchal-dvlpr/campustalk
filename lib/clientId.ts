"use client";

const createFallbackId = () => {
  const bytes = new Uint8Array(16);

  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const getOrCreateClientId = () => {
  let clientId = localStorage.getItem("clientId");

  if (!clientId) {
    clientId =
      typeof globalThis.crypto?.randomUUID === "function"
        ? globalThis.crypto.randomUUID()
        : `client-${Date.now()}-${createFallbackId()}`;

    localStorage.setItem("clientId", clientId);
  }

  return clientId;
};
