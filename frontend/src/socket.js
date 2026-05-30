// frontend/src/socket.js
import { io } from "socket.io-client";

// IMPORTANT: create only once here (singleton)
const socket = io("http://localhost:5000", {
  transports: ["websocket"],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  timeout: 20000,
});

export default socket;