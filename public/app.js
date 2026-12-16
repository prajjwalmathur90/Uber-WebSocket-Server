const { API_URL, SOCKET_URL } = window.ENV;

let socket = null;
let currentDriverId = null;
let currentDriverName = null;
let currentDriverRole = null;
let currentRideNotifications = new Map();
const acceptedRideIds = new Set();
let token = null;

function connectToWebSocket() {
  if (!socket) {
    socket = io(SOCKET_URL);
    console.log(socket);
    setSocketUpEvents();
  }
}

function setSocketUpEvents() {
  socket.on("login-success", (data) => {
    const loginBtn = document.getElementById("loginBtn");
    loginBtn.disabled = true;
    loginBtn.textContent = "Online";
    document.getElementById("email").disabled = true;
    document.getElementById("password").disabled = true;
    showLoginFeedback(`Connected to dispatch (${data.driverId}).`, false);
  });

  socket.on("login-error", (data) => {
    showLoginFeedback(data?.message || "WebSocket login failed", true);
  });

  socket.on("new-ride-notification", (data) => {
    const rideId = String(data.rideId);
    currentRideNotifications.set(rideId, { ...data, rideId });
    updateRideNotificationsDisplay();
  });

  socket.on("ride-accepted", (data) => {
    markRideAccepted(data?.rideId);
  });

  socket.on("connect", () => {
    updateConnectionStatus(true);
    if (currentDriverId) {
      socket.emit("driver-login", {
        driverId: currentDriverId,
        name: currentDriverName,
        role: currentDriverRole,
      });
    }
  });

  socket.on("disconnect", () => {
    updateConnectionStatus(false);
  });

  socket.on("remove-ride-notification", (data) => {
    removeRideNotification(data.rideId);
  });
}

function updateRideNotificationsDisplay() {
  const container = document.getElementById("rideNotifications");
  const countEl = document.getElementById("notificationCount");

  if (countEl) {
    countEl.textContent = `${currentRideNotifications.size} active`;
  }

  if (currentRideNotifications.size === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p class="empty-title">No active requests</p>
        <p class="empty-copy">New ride notifications will appear here once you are online.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = "";
  currentRideNotifications.forEach((notification, rideId) => {
    const info = notification.rideInfo || {};
    const source = info.source || {};
    const destination = info.destination || {};
    const fare = info.estimatedFare || info.fare || "N/A";
    const isAccepted = acceptedRideIds.has(rideId);

    const rideRequest = document.createElement("div");
    rideRequest.className = isAccepted
      ? "ride-notification accepted"
      : "ride-notification";
    rideRequest.id = `ride-${rideId}`;
    rideRequest.innerHTML = `
      <div class="ride-header">
        <span class="ride-id">ID: ${rideId}</span>
        ${isAccepted ? '<span class="ride-status">Ride Accepted</span>' : ""}
        <span class="ride-fare">${fare}</span>
      </div>
      <div class="ride-route">
        <div class="route-point">
          <span class="point-marker pickup"></span>
          <div>
            <span class="point-label">Pickup</span>
            <span class="point-coords">${source.latitude ?? "N/A"}, ${source.longitude ?? "N/A"}</span>
          </div>
        </div>
        <div class="route-point">
          <span class="point-marker dropoff"></span>
          <div>
            <span class="point-label">Dropoff</span>
            <span class="point-coords">${destination.latitude ?? "N/A"}, ${destination.longitude ?? "N/A"}</span>
          </div>
        </div>
      </div>
      <button class="confirm-btn" type="button" ${isAccepted ? "disabled" : ""}>
        ${isAccepted ? "Ride Accepted" : "Confirm Booking"}
      </button>
    `;

    if (!isAccepted) {
      rideRequest
        .querySelector(".confirm-btn")
        .addEventListener("click", () => confirmRide(rideId));
    }

    container.appendChild(rideRequest);
  });
}

function updateConnectionStatus(connected) {
  const statusEl = document.getElementById("connectionStatus");
  const textEl = statusEl.querySelector(".status-text");

  if (!connected) {
    statusEl.className = "status-pill disconnected";
    textEl.textContent = "Disconnected";
    return;
  }

  if (acceptedRideIds.size > 0) {
    statusEl.className = "status-pill on-ride";
    textEl.textContent = "Ride Accepted";
  } else {
    statusEl.className = "status-pill connected";
    textEl.textContent = "Connected";
  }
}

function markRideAccepted(rideId) {
  if (!rideId) return;
  const id = String(rideId);
  acceptedRideIds.add(id);
  updateConnectionStatus(true);
  updateRideNotificationsDisplay();
}

function removeRideNotification(rideId) {
  if (!rideId) return;
  const id = String(rideId);
  if (acceptedRideIds.has(id)) return;
  if (currentRideNotifications.delete(id)) {
    updateRideNotificationsDisplay();
  }
}

async function confirmRide(rideId) {
  const id = String(rideId);
  const card = document.getElementById(`ride-${id}`);
  const btn = card?.querySelector(".confirm-btn");

  if (btn) {
    btn.disabled = true;
    btn.textContent = "Confirming...";
  }

  try {
    await axios.post(
      `${API_URL}/api/drivers/confirm`,
      { rideId: id },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    markRideAccepted(id);
    showLoginFeedback(`Ride ${id} accepted.`, false);
  } catch (error) {
    console.error("Confirm booking error:", error);
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Confirm Booking";
    }
    showLoginFeedback(
      error.response?.data?.message ||
        error.message ||
        "Failed to confirm booking",
      true
    );
  }
}

function showLoginFeedback(message, isError) {
  const feedbackEl = document.getElementById("loginFeedback");
  feedbackEl.hidden = false;
  feedbackEl.textContent = message;
  feedbackEl.className = isError ? "feedback error" : "feedback success";
}

async function login() {
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  try {
    const { data } = await axios.post(`${API_URL}/api/auth/login`, {
      email,
      password,
    });

    const user = data?.data?.user || data?.user || {};
    const driverId = user._id || user.id;
    if (!driverId) {
      throw new Error("Driver ID missing in login response");
    }

    const role = String(
      user.role ?? user.userType ?? user.type ?? data?.data?.role ?? data?.role ?? ""
    )
      .trim()
      .toLowerCase();

    if (role !== "driver") {
      showLoginFeedback(
        "Access denied: only drivers can connect and wait for a ride.",
        true
      );
      return;
    }

    token = data?.data?.token || data?.token || null;
    currentDriverId = String(driverId);
    currentDriverName = user.name || email.split("@")[0];
    currentDriverRole = role;
    showLoginFeedback("Authenticated. Connecting socket...", false);

    connectToWebSocket();

    if (socket.connected) {
      socket.emit("driver-login", {
        driverId: currentDriverId,
        name: currentDriverName,
        role: currentDriverRole,
      });
    }
  } catch (error) {
    console.error("Login error:", error);
    showLoginFeedback(
      error.response?.data?.message || error.message || "Login failed",
      true
    );
  }
}
