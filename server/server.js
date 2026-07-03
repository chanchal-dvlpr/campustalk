const path = require("path");
// Ensure environment variables are loaded relative to the project root
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const express = require("express");
const http = require("http");
const https = require("https");
const fs = require("fs");
const crypto = require("crypto");
const cors = require("cors");
const { Server } = require("socket.io");
const { connectDB, closeDatabase } = require("./config/database");

const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || "0.0.0.0";
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const HTTPS_KEY = process.env.HTTPS_KEY || process.env.SSL_KEY;
const HTTPS_CERT = process.env.HTTPS_CERT || process.env.SSL_CERT;
const ALLOWED_ORIGINS = new Set([
  CLIENT_ORIGIN,
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
]);
const LAN_DEV_ORIGIN =
  /^https?:\/\/(?:(?:10\.\d+\.\d+\.\d+)|(?:172\.(?:1[6-9]|2\d|3[0-1])\.\d+\.\d+)|(?:192\.168\.\d+\.\d+)):300\d$/;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  return ALLOWED_ORIGINS.has(origin) || LAN_DEV_ORIGIN.test(origin);
}

function corsOrigin(origin, callback) {
  if (isAllowedOrigin(origin)) {
    callback(null, true);
    return;
  }

  callback(new Error(`Origin ${origin} is not allowed by CORS`));
}

const CONNECTED = "CONNECTED";
const WAITING = "WAITING";
const MATCHED = "MATCHED";

const app = express();

app.use(
  cors({
    origin: corsOrigin,
    methods: ["GET", "POST"],
  })
);
app.use(express.json());

const locationRoutes = require("./routes/locationRoutes");
app.use("/api", locationRoutes);

const hasHttpsConfig = Boolean(HTTPS_KEY && HTTPS_CERT);
const server = hasHttpsConfig
  ? https.createServer(
      {
        key: fs.readFileSync(HTTPS_KEY),
        cert: fs.readFileSync(HTTPS_CERT),
      },
      app
    )
  : http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ["GET", "POST"],
  },
});

const users = new Map();
const waitingQueue = [];
const rooms = new Map();

function emptyFilters() {
  return {
    state: "",
    district: "",
    college: "",
  };
}

function normalizeFilters(data) {
  return {
    state: typeof data?.state === "string" ? data.state : "",
    district: typeof data?.district === "string" ? data.district : "",
    college: typeof data?.college === "string" ? data.college : "",
  };
}

function getSocket(socketId) {
  return io.sockets.sockets.get(socketId);
}

function getUser(socketId) {
  return users.get(socketId);
}

function hasLiveSocket(socketId) {
  return io.sockets.sockets.has(socketId);
}

function isQueued(socketId) {
  return waitingQueue.includes(socketId);
}

function removeFromQueue(socketId) {
  let index = waitingQueue.indexOf(socketId);

  while (index !== -1) {
    waitingQueue.splice(index, 1);
    index = waitingQueue.indexOf(socketId);
  }
}

function isWaiting(socketId) {
  const user = getUser(socketId);

  return (
    Boolean(user) &&
    user.state === WAITING &&
    user.roomId === null &&
    user.partnerId === null
  );
}

function isMatchable(socketId) {
  return isWaiting(socketId) && hasLiveSocket(socketId);
}

function getRoom(roomId) {
  if (typeof roomId !== "string" || roomId.length === 0) {
    return null;
  }

  return rooms.get(roomId) || null;
}

function getPartnerId(room, socketId) {
  if (!room) return null;
  if (room.userA === socketId) return room.userB;
  if (room.userB === socketId) return room.userA;
  return null;
}

function isUserInRoom(socketId, roomId) {
  const user = getUser(socketId);
  const room = getRoom(roomId);

  if (!user || !room) return false;

  return (
    user.state === MATCHED &&
    user.roomId === roomId &&
    getPartnerId(room, socketId) === user.partnerId
  );
}

function isValidSignal(data) {
  if (!data || typeof data !== "object") return false;

  if (data.type === "offer") {
    return Boolean(data.offer);
  }

  if (data.type === "answer") {
    return Boolean(data.answer);
  }

  if (data.type === "ice-candidate") {
    return Boolean(data.candidate);
  }

  return false;
}

function joinSocketRoom(socketId, roomId) {
  const socket = getSocket(socketId);

  if (socket) {
    socket.join(roomId);
  }
}

function leaveSocketRoom(socketId, roomId) {
  const socket = getSocket(socketId);

  if (socket) {
    socket.leave(roomId);
  }
}

function resetUser(socketId) {
  const user = getUser(socketId);

  if (!user) return;

  removeFromQueue(socketId);

  user.state = CONNECTED;
  user.roomId = null;
  user.partnerId = null;
  user.filters = emptyFilters();
  delete user.profile;
  delete user.queuedAt;
}

function createRoom(userA, userB) {
  const roomId = `room-${crypto.randomUUID()}`;
  const userARecord = getUser(userA);
  const userBRecord = getUser(userB);

  if (!userARecord || !userBRecord) {
    return null;
  }

  rooms.set(roomId, {
    userA,
    userB,
  });

  userARecord.state = MATCHED;
  userARecord.roomId = roomId;
  userARecord.partnerId = userB;

  userBRecord.state = MATCHED;
  userBRecord.roomId = roomId;
  userBRecord.partnerId = userA;

  joinSocketRoom(userA, roomId);
  joinSocketRoom(userB, roomId);

  return roomId;
}

function destroyRoom(roomId) {
  const room = getRoom(roomId);

  if (!room) {
    return null;
  }

  rooms.delete(roomId);

  leaveSocketRoom(room.userA, roomId);
  leaveSocketRoom(room.userB, roomId);

  resetUser(room.userA);
  resetUser(room.userB);

  return room;
}

function notifyPeerDisconnected(socketId) {
  if (socketId && hasLiveSocket(socketId)) {
    io.to(socketId).emit("peer-disconnected");
  }
}

function cleanupRoom(roomId, initiatorSocketId) {
  const room = destroyRoom(roomId);

  if (!room) {
    return false;
  }

  const partnerId = getPartnerId(room, initiatorSocketId);

  if (partnerId) {
    notifyPeerDisconnected(partnerId);
  } else {
    notifyPeerDisconnected(room.userA);
    notifyPeerDisconnected(room.userB);
  }

  return true;
}

function dequeueNextMatchableUser() {
  while (waitingQueue.length > 0) {
    const socketId = waitingQueue.shift();

    if (isMatchable(socketId)) {
      return socketId;
    }

    if (getUser(socketId)?.state === WAITING) {
      resetUser(socketId);
    }
  }

  return null;
}

function emitMatchFound(userA, userB, roomId) {
  io.to(userA).emit("match-found", {
    roomId,
    partnerId: userB,
    isOfferCreator: true,
  });

  io.to(userB).emit("match-found", {
    roomId,
    partnerId: userA,
    isOfferCreator: false,
  });
}

function getMatchLevelInfo(user) {
  if (!user.queuedAt) return { level: "global", value: "" };
  const elapsed = Date.now() - user.queuedAt;
  const p = user.profile || emptyFilters();
  const stage = Math.floor(elapsed / 10000);

  const college = p.college && p.college !== "None" ? p.college : null;
  const district = p.district && p.district !== "None" ? p.district : null;
  const state = p.state && p.state !== "None" ? p.state : null;

  if (stage >= 3) {
    return { level: "global", value: "" };
  }

  if (stage === 0) {
    if (college) return { level: "college", value: college };
    if (district) return { level: "district", value: district };
    if (state) return { level: "state", value: state };
    return { level: "global", value: "" };
  }

  if (stage === 1) {
    if (district) return { level: "district", value: district };
    if (state) return { level: "state", value: state };
    return { level: "global", value: "" };
  }

  if (stage === 2) {
    if (state) return { level: "state", value: state };
    return { level: "global", value: "" };
  }

  return { level: "global", value: "" };
}

function isCriteriaSatisfied(seeker, target) {
  const info = getMatchLevelInfo(seeker);
  const tProfile = target.profile || emptyFilters();

  const tCollege = tProfile.college && tProfile.college !== "None" ? tProfile.college : null;
  const tDistrict = tProfile.district && tProfile.district !== "None" ? tProfile.district : null;
  const tState = tProfile.state && tProfile.state !== "None" ? tProfile.state : null;

  if (info.level === "college") {
    return tCollege === info.value;
  }
  if (info.level === "district") {
    return tDistrict === info.value;
  }
  if (info.level === "state") {
    return tState === info.value;
  }
  return true;
}

function areUsersCompatible(socketIdA, socketIdB) {
  const userA = getUser(socketIdA);
  const userB = getUser(socketIdB);

  if (!userA || !userB) return false;

  const aSatisfiesB = isCriteriaSatisfied(userA, userB);
  const bSatisfiesA = isCriteriaSatisfied(userB, userA);

  return aSatisfiesB && bSatisfiesA;
}

function matchUsers() {
  let i = 0;
  while (i < waitingQueue.length) {
    const userA = waitingQueue[i];

    if (!isMatchable(userA)) {
      waitingQueue.splice(i, 1);
      continue;
    }

    let foundMatch = false;
    for (let j = i + 1; j < waitingQueue.length; j++) {
      const userB = waitingQueue[j];

      if (!isMatchable(userB)) {
        waitingQueue.splice(j, 1);
        j--;
        continue;
      }

      if (areUsersCompatible(userA, userB)) {
        waitingQueue.splice(j, 1);
        waitingQueue.splice(i, 1);

        const roomId = createRoom(userA, userB);

        if (!roomId) {
          resetUser(userA);
          resetUser(userB);
        } else {
          emitMatchFound(userA, userB, roomId);
        }

        foundMatch = true;
        break;
      }
    }

    if (!foundMatch) {
      i++;
    }
  }
}

function getCurrentRoomId(socketId) {
  const user = getUser(socketId);

  return user?.roomId || null;
}

function handleJoinQueue(socket, data) {
  const user = getUser(socket.id);

  if (!user) return;
  if (user.state !== CONNECTED) return;

  removeFromQueue(socket.id);

  const filters = normalizeFilters(data);

  user.state = WAITING;
  user.roomId = null;
  user.partnerId = null;
  user.filters = filters;
  user.profile = {
    state: filters.state,
    district: filters.district,
    college: filters.college,
  };
  user.queuedAt = Date.now();

  waitingQueue.push(socket.id);

  matchUsers();
}

function handleSignal(socket, data) {
  const roomId = data?.roomId;
  const room = getRoom(roomId);

  if (!isValidSignal(data)) return;
  if (!room) return;
  if (!isUserInRoom(socket.id, roomId)) return;

  const partnerId = getPartnerId(room, socket.id);

  if (!partnerId) return;
  if (!isUserInRoom(partnerId, roomId)) return;

  io.to(partnerId).emit("signal", data);
}

function handleNextUser(socket) {
  const user = getUser(socket.id);

  if (!user) return;

  if (user.state === WAITING) {
    resetUser(socket.id);
    matchUsers();
    return;
  }

  const roomId = getCurrentRoomId(socket.id);

  if (roomId) {
    cleanupRoom(roomId, socket.id);
    matchUsers();
  }
}

function handleLeave(socket) {
  const user = getUser(socket.id);

  if (!user) return;

  if (user.state === WAITING) {
    resetUser(socket.id);
    matchUsers();
    return;
  }

  const roomId = getCurrentRoomId(socket.id);

  if (roomId) {
    cleanupRoom(roomId, socket.id);
    matchUsers();
    return;
  }

  resetUser(socket.id);
}

function handleDisconnect(socket) {
  const user = getUser(socket.id);

  if (!user) return;

  const roomId = user.roomId;

  removeFromQueue(socket.id);

  if (roomId) {
    cleanupRoom(roomId, socket.id);
  }

  users.delete(socket.id);

  matchUsers();
}

function handleCheckRoom(socket, roomId, callback) {
  if (typeof callback !== "function") return;

  callback(isUserInRoom(socket.id, roomId));
}

function handleSendMessage(socket, data) {
  const roomId = data?.roomId;

  if (!isUserInRoom(socket.id, roomId)) return;

  io.to(roomId).emit("receive-message", {
    text: typeof data?.text === "string" ? data.text : "",
  });
}

app.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
    users: users.size,
    waiting: waitingQueue.length,
    rooms: rooms.size,
  });
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] [ERROR] Centralized Error Handler:`, err);
  
  const status = err.status || 500;
  return res.status(status).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

io.on("connection", (socket) => {
  console.log("Socket connected:", {
    socketId: socket.id,
    clientId: socket.handshake.auth?.clientId || null,
    origin: socket.handshake.headers.origin || null,
    transport: socket.conn.transport.name,
  });

  socket.conn.on("upgrade", (transport) => {
    console.log("Socket transport upgraded:", {
      socketId: socket.id,
      transport: transport.name,
    });
  });

  users.set(socket.id, {
    state: CONNECTED,
    roomId: null,
    partnerId: null,
    filters: emptyFilters(),
  });

  socket.on("join-queue", (data) => {
    handleJoinQueue(socket, data);
  });

  socket.on("signal", (data) => {
    handleSignal(socket, data);
  });

  socket.on("next-user", () => {
    handleNextUser(socket);
  });

  socket.on("leave", () => {
    handleLeave(socket);
  });

  socket.on("check-room", (roomId, callback) => {
    handleCheckRoom(socket, roomId, callback);
  });

  socket.on("send-message", (data) => {
    handleSendMessage(socket, data);
  });

  socket.on("disconnect", (reason) => {
    console.log("Socket disconnected:", {
      socketId: socket.id,
      reason,
    });

    handleDisconnect(socket);
  });
});

io.engine.on("connection_error", (err) => {
  console.error("Socket.IO connection error:", {
    code: err.code,
    message: err.message,
    origin: err.req?.headers?.origin || null,
    url: err.req?.url || null,
  });
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. CampusTalk Socket.IO server is probably already running.`
    );
    console.error(
      `Stop the existing server first, or run this server with a different PORT.`
    );
    process.exit(1);
  }

  throw err;
});

// Graceful shutdown handling
let isShuttingDown = false;
async function gracefulShutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`\n[${new Date().toISOString()}] [INFO] Server: Received ${signal}. Starting graceful shutdown...`);

  // Force exit after 10 seconds if graceful shutdown hangs
  const forceExitTimeout = setTimeout(() => {
    console.error(`[${new Date().toISOString()}] [CRITICAL] Server: Forceful shutdown triggered. Exiting.`);
    process.exit(1);
  }, 10000);
  forceExitTimeout.unref();

  try {
    // 1. Close Socket.IO server
    console.log(`[${new Date().toISOString()}] [INFO] Server: Closing Socket.IO server...`);
    io.close();
    console.log(`[${new Date().toISOString()}] [INFO] Server: Socket.IO server closed.`);

    // 2. Close HTTP/HTTPS server
    console.log(`[${new Date().toISOString()}] [INFO] Server: Closing HTTP server...`);
    server.close(async () => {
      console.log(`[${new Date().toISOString()}] [INFO] Server: HTTP server closed.`);

      // 3. Close database connection
      try {
        await closeDatabase();
        clearTimeout(forceExitTimeout);
        console.log(`[${new Date().toISOString()}] [INFO] Server: Graceful shutdown complete. Exiting.`);
        process.exit(0);
      } catch (dbErr) {
        console.error(`[${new Date().toISOString()}] [ERROR] Server: Error closing database during shutdown:`, dbErr);
        process.exit(1);
      }
    });
  } catch (err) {
    console.error(`[${new Date().toISOString()}] [ERROR] Server: Error during graceful shutdown:`, err);
    process.exit(1);
  }
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

async function startServer() {
  try {
    // 1. Connect to MongoDB
    await connectDB();

    // 2. Start Express & Socket.IO server
    server.listen(PORT, HOST, () => {
      const protocol = hasHttpsConfig ? "https" : "http";
      console.log(`CampusTalk Socket.IO server running on ${protocol}://${HOST}:${PORT}`);

      // Periodically match users in queue to trigger matches when timeouts/filters expand
      setInterval(matchUsers, 2000);
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] [CRITICAL] Server: Failed to start server:`, error.message);
    process.exit(1);
  }
}

startServer();
