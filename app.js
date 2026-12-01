(() => {
  "use strict";

  const STORAGE_KEYS = {
    contacts: "safepulse_contacts_v1",
    responder: "safepulse_responder_v1",
    feed: "safepulse_feed_v1",
  };

  const USER_PROFILE = {
    name: "Navaneeth K Shaji",
    regNo: "12412799",
    batch: "BCA Batch B",
    bloodGroup: "O+",
  };

  const TARGET_META = {
    contacts: {
      label: "Saved Contacts",
      badge: "Saved Contacts",
      icon: "users",
    },
    nearby: {
      label: "Nearby Users (3 km)",
      badge: "Nearby App Users (3 km)",
      icon: "radar",
    },
    authorities: {
      label: "Police / 112 Control",
      badge: "Emergency Authorities (112)",
      icon: "siren",
    },
    district: {
      label: "District Broadcast",
      badge: "All App Users (District)",
      icon: "megaphone",
    },
  };

  const DEFAULT_CONTACTS = [
    {
      id: "c1",
      name: "Sujatha Shaji",
      phone: "+91 98470 21450",
      relation: "Mother",
    },
    {
      id: "c2",
      name: "Shaji K",
      phone: "+91 94471 88320",
      relation: "Father",
    },
    {
      id: "c3",
      name: "Arjun Menon",
      phone: "+91 97450 66109",
      relation: "Friend",
    },
  ];

  // Offsets relative to user's initial center so responders always appear within ~3 km
  const NEARBY_HELPERS_TEMPLATE = [
    {
      id: "h1",
      name: "PCR Unit KL-07-B2",
      role: "Police Highway Patrol",
      type: "police",
      dLat: 0.0042,
      dLng: 0.0036,
      dist: "0.6 km",
    },
    {
      id: "h2",
      name: "Meera Nair",
      role: "Verified First Responder",
      type: "helper",
      dLat: -0.0031,
      dLng: 0.0054,
      dist: "0.9 km",
    },
    {
      id: "h3",
      name: "Rohan Varghese",
      role: "Campus Safety Volunteer",
      type: "helper",
      dLat: 0.0068,
      dLng: -0.0048,
      dist: "1.2 km",
    },
    {
      id: "h4",
      name: "108 Rapid Ambulance #14",
      role: "Emergency Medical Unit",
      type: "police",
      dLat: -0.0085,
      dLng: -0.0061,
      dist: "1.7 km",
    },
    {
      id: "h5",
      name: "Ananya Krishnan",
      role: "Nearby SafePulse User",
      type: "helper",
      dLat: 0.0112,
      dLng: 0.0089,
      dist: "2.3 km",
    },
  ];

  const DEFAULT_FEED = [
    {
      id: "f-init-1",
      type: "info",
      source: "112 Control Room",
      message: "District safety network online. 5 verified responders active within 3 km of your sector.",
      time: "Just now",
      tags: ["Sector Active", "Latency < 1s"],
    },
    {
      id: "f-init-2",
      type: "resolved",
      source: "Community Dispatch",
      message: "Alert SP-3104 near MG Road Junction marked RESOLVED by responder team.",
      time: "14 mins ago",
      tags: ["RESOLVED", "PCR-04"],
    },
    {
      id: "f-init-3",
      type: "info",
      source: "Campus Safety Desk",
      message: "Night-watch volunteers active across BCA & Main Block perimeter.",
      time: "42 mins ago",
      tags: ["Verified", "3 km Mesh"],
    },
  ];

  // App State
  const state = {
    activeTab: "home",
    targets: {
      contacts: true,
      nearby: true,
      authorities: false,
      district: false,
    },
    location: {
      lat: 9.9312,
      lng: 76.2673,
      mode: "fallback", // "live" | "fallback" | "simulated"
      heading: 0.65,
    },
    responderAnchor: {
      lat: 9.9312,
      lng: 76.2673,
    },
    simulatingMovement: false,
    simIntervalId: null,
    sos: {
      status: "standby", // "standby" | "active" | "resolved"
      alertId: null,
      startTime: null,
      elapsedSeconds: 0,
      timerIntervalId: null,
      ackTimeoutId: null,
      selectedTargets: [],
    },
    contacts: [],
    feed: [],
    isResponderAvailable: true,
    hasUnreadFeed: false,
    map: null,
    userMarker: null,
    accuracyCircle: null,
    responderMarkers: {},
  };

  // DOM Elements
  const els = {};

  function cacheDom() {
    els.gpsPill = document.getElementById("gps-status-pill");
    els.gpsText = document.getElementById("gps-status-text");
    els.globalStatusBadge = document.getElementById("global-status-badge");
    els.appMain = document.getElementById("app-main");

    els.homeStandby = document.getElementById("home-standby");
    els.homeActive = document.getElementById("home-active");
    els.homeResolved = document.getElementById("home-resolved");

    els.targetGrid = document.getElementById("target-grid");
    els.targetCards = Array.from(document.querySelectorAll(".target-card"));
    els.targetContactsSub = document.getElementById("target-contacts-sub");
    els.selectedCountHint = document.getElementById("selected-count-hint");
    els.sosTargetSummary = document.getElementById("sos-target-summary");
    els.sosTriggerBtn = document.getElementById("sos-trigger-btn");

    els.standbyMapSlot = document.getElementById("standby-map-slot");
    els.activeMapSlot = document.getElementById("active-map-slot");
    els.sharedMapCard = document.getElementById("shared-map-card");
    els.coordsReadout = document.getElementById("coords-readout");
    els.simMoveBtn = document.getElementById("sim-move-btn");

    els.activeAlertId = document.getElementById("active-alert-id");
    els.emergencyTimer = document.getElementById("emergency-timer");
    els.activeRecipientBadges = document.getElementById("active-recipient-badges");
    els.trackingUrlText = document.getElementById("tracking-url-text");
    els.copyLinkBtn = document.getElementById("copy-link-btn");
    els.whatsappBtn = document.getElementById("whatsapp-btn");
    els.smsBtn = document.getElementById("sms-btn");
    els.resolveSosBtn = document.getElementById("resolve-sos-btn");

    els.resolvedSummaryText = document.getElementById("resolved-summary-text");
    els.resolvedAlertId = document.getElementById("resolved-alert-id");
    els.resolvedDuration = document.getElementById("resolved-duration");
    els.returnStandbyBtn = document.getElementById("return-standby-btn");

    els.toggleAddContactBtn = document.getElementById("toggle-add-contact-btn");
    els.cancelAddContactBtn = document.getElementById("cancel-add-contact-btn");
    els.addContactForm = document.getElementById("add-contact-form");
    els.contactNameInput = document.getElementById("contact-name-input");
    els.contactPhoneInput = document.getElementById("contact-phone-input");
    els.contactRelationInput = document.getElementById("contact-relation-input");
    els.contactsList = document.getElementById("contacts-list");

    els.feedList = document.getElementById("feed-list");
    els.helpersList = document.getElementById("helpers-list");
    els.helpersOnlineCount = document.getElementById("helpers-online-count");
    els.feedUnreadDot = document.getElementById("feed-unread-dot");

    els.responderToggle = document.getElementById("responder-toggle");
    els.profileResponderText = document.getElementById("profile-responder-text");
    els.resetDemoBtn = document.getElementById("reset-demo-btn");

    els.navItems = Array.from(document.querySelectorAll(".nav-item"));
    els.tabPanels = {
      home: document.getElementById("tab-home"),
      contacts: document.getElementById("tab-contacts"),
      feed: document.getElementById("tab-feed"),
      profile: document.getElementById("tab-profile"),
    };
    els.toastContainer = document.getElementById("toast-container");
  }

  function refreshIcons() {
    if (typeof window.lucide !== "undefined" && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  }

  function showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2600);
  }

  function formatDuration(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function formatCoords(lat, lng) {
    const latDir = lat >= 0 ? "N" : "S";
    const lngDir = lng >= 0 ? "E" : "W";
    return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
  }

  function formatTimeNow() {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Storage Helpers
  function loadPersistedData() {
    try {
      const savedContacts = localStorage.getItem(STORAGE_KEYS.contacts);
      state.contacts = savedContacts ? JSON.parse(savedContacts) : [...DEFAULT_CONTACTS];
      if (!savedContacts) {
        localStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(state.contacts));
      }

      const savedResponder = localStorage.getItem(STORAGE_KEYS.responder);
      state.isResponderAvailable = savedResponder !== null ? JSON.parse(savedResponder) : true;

      const savedFeed = localStorage.getItem(STORAGE_KEYS.feed);
      state.feed = savedFeed ? JSON.parse(savedFeed) : [...DEFAULT_FEED];
    } catch {
      state.contacts = [...DEFAULT_CONTACTS];
      state.feed = [...DEFAULT_FEED];
      state.isResponderAvailable = true;
    }
  }

  function saveContacts() {
    try {
      localStorage.setItem(STORAGE_KEYS.contacts, JSON.stringify(state.contacts));
    } catch {
      // ignore storage quota errors in private browsing
    }
  }

  function saveFeed() {
    try {
      localStorage.setItem(STORAGE_KEYS.feed, JSON.stringify(state.feed.slice(0, 25)));
    } catch {
      // ignore
    }
  }

  function saveResponderSetting() {
    try {
      localStorage.setItem(STORAGE_KEYS.responder, JSON.stringify(state.isResponderAvailable));
    } catch {
      // ignore
    }
  }

  // Navigation
  function switchTab(tabName) {
    state.activeTab = tabName;
    els.navItems.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    Object.entries(els.tabPanels).forEach(([key, panel]) => {
      panel.classList.toggle("active", key === tabName);
    });

    if (tabName === "feed") {
      state.hasUnreadFeed = false;
      els.feedUnreadDot.classList.add("hidden");
    }

    if (tabName === "home" && state.map) {
      setTimeout(() => state.map.invalidateSize(), 120);
    }

    els.appMain.scrollTop = 0;
  }

  // Multi-Target Selection
  function updateTargetUI() {
    const selectedKeys = Object.entries(state.targets)
      .filter(([, on]) => on)
      .map(([k]) => k);

    els.targetCards.forEach((card) => {
      const key = card.dataset.target;
      const isOn = Boolean(state.targets[key]);
      card.classList.toggle("active", isOn);
      card.setAttribute("aria-pressed", String(isOn));
      const pill = card.querySelector(".target-toggle-pill");
      if (pill) pill.textContent = isOn ? "ON" : "OFF";
    });

    els.selectedCountHint.textContent = `${selectedKeys.length} selected`;
    els.targetContactsSub.textContent = `${state.contacts.length} trusted contact${state.contacts.length === 1 ? "" : "s"}`;

    if (selectedKeys.length === 0) {
      els.sosTargetSummary.textContent = "Select at least one recipient group above";
    } else {
      const names = selectedKeys.map((k) => TARGET_META[k].label);
      els.sosTargetSummary.textContent = `Ready to alert: ${names.join(", ")}`;
    }
  }

  function handleTargetToggle(key) {
    const currentlyOn = state.targets[key];
    const activeCount = Object.values(state.targets).filter(Boolean).length;
    if (currentlyOn && activeCount <= 1) {
      showToast("Keep at least 1 alert target enabled");
      return;
    }
    state.targets[key] = !currentlyOn;
    updateTargetUI();
  }

  // Geolocation & Map
  function mountMapInSlot(slotEl) {
    if (slotEl && els.sharedMapCard && els.sharedMapCard.parentElement !== slotEl) {
      slotEl.appendChild(els.sharedMapCard);
    }
    if (state.map) {
      setTimeout(() => state.map.invalidateSize(), 100);
    }
  }

  function initMap() {
    mountMapInSlot(els.standbyMapSlot);
    updateLocationUI();

    if (typeof window.L === "undefined") {
      const container = document.getElementById("map-container");
      container.innerHTML =
        '<div style="height:100%;display:flex;align-items:center;justify-content:center;padding:16px;text-align:center;color:#94a3b8;font-size:0.8rem;">OpenStreetMap tiles require internet access. Live GPS coordinates &amp; movement simulation remain active above.</div>';
      return;
    }

    const { lat, lng } = state.location;
    state.map = L.map("map-container", {
      zoomControl: false,
      attributionControl: true,
    }).setView([lat, lng], 14);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap",
    }).addTo(state.map);

    const userIcon = L.divIcon({
      className: "",
      html: '<div class="user-gps-marker"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    state.userMarker = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 500 })
      .addTo(state.map)
      .bindPopup(`<strong>${USER_PROFILE.name}</strong><br/>Live GPS Pin`);

    state.accuracyCircle = L.circle([lat, lng], {
      radius: 260,
      color: "#ef4444",
      weight: 1,
      fillColor: "#ef4444",
      fillOpacity: 0.1,
    }).addTo(state.map);

    renderResponderMarkers();
  }

  function renderResponderMarkers() {
    if (!state.map || typeof window.L === "undefined") return;

    Object.values(state.responderMarkers).forEach((m) => m.remove());
    state.responderMarkers = {};

    NEARBY_HELPERS_TEMPLATE.forEach((h) => {
      const rLat = state.responderAnchor.lat + h.dLat;
      const rLng = state.responderAnchor.lng + h.dLng;
      const pinClass = h.type === "police" ? "responder-pin police" : "responder-pin";
      const icon = L.divIcon({
        className: "",
        html: `<div class="${pinClass}"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const marker = L.marker([rLat, rLng], { icon })
        .addTo(state.map)
        .bindPopup(`<strong>${escapeHtml(h.name)}</strong><br/>${escapeHtml(h.role)} (${h.dist})`);

      state.responderMarkers[h.id] = marker;
    });
  }

  function updateLocationUI(panMap = false) {
    const { lat, lng, mode } = state.location;
    els.coordsReadout.textContent = formatCoords(lat, lng);

    els.gpsPill.classList.remove("simulated", "fallback");
    if (mode === "simulated") {
      els.gpsPill.classList.add("simulated");
      els.gpsText.textContent = "Simulated GPS";
    } else if (mode === "fallback") {
      els.gpsPill.classList.add("fallback");
      els.gpsText.textContent = "Demo GPS (Kochi)";
    } else {
      els.gpsText.textContent = "GPS Live";
    }

    if (state.userMarker && state.accuracyCircle) {
      state.userMarker.setLatLng([lat, lng]);
      state.accuracyCircle.setLatLng([lat, lng]);
      if (panMap && state.map) {
        state.map.panTo([lat, lng], { animate: true });
      }
    }

    if (state.sos.status === "active") {
      updateDispatchLinks();
    }
  }

  function startGeolocation() {
    if (!("geolocation" in navigator)) {
      state.location.mode = "fallback";
      updateLocationUI();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (state.simulatingMovement) return;
        state.location.lat = pos.coords.latitude;
        state.location.lng = pos.coords.longitude;
        state.location.mode = "live";
        state.responderAnchor = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        renderResponderMarkers();
        if (state.map) {
          state.map.setView([state.location.lat, state.location.lng], 15);
        }
        updateLocationUI();
      },
      () => {
        if (!state.simulatingMovement) {
          state.location.mode = "fallback";
          updateLocationUI();
        }
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 15000 }
    );
  }

  function toggleSimulateMovement() {
    state.simulatingMovement = !state.simulatingMovement;
    els.simMoveBtn.classList.toggle("active", state.simulatingMovement);

    if (state.simulatingMovement) {
      els.simMoveBtn.innerHTML = '<i data-lucide="pause"></i><span>Stop Simulation</span>';
      refreshIcons();
      state.location.mode = "simulated";
      showToast("Simulating live GPS movement");

      state.simIntervalId = setInterval(() => {
        state.location.heading += (Math.random() - 0.5) * 0.45;
        const step = 0.00045;
        state.location.lat += Math.cos(state.location.heading) * step;
        state.location.lng += Math.sin(state.location.heading) * step;
        updateLocationUI(true);
      }, 1500);
    } else {
      clearInterval(state.simIntervalId);
      state.simIntervalId = null;
      els.simMoveBtn.innerHTML = '<i data-lucide="navigation"></i><span>Simulate Movement</span>';
      refreshIcons();
      state.location.mode = "fallback";
      updateLocationUI();
      showToast("Movement simulation paused");
    }
  }

  // SOS & Active Dispatch
  function generateAlertId() {
    const code = Math.floor(1000 + Math.random() * 9000);
    return `SP-${code}`;
  }

  function updateDispatchLinks() {
    const { lat, lng } = state.location;
    const latStr = lat.toFixed(5);
    const lngStr = lng.toFixed(5);
    const alertId = state.sos.alertId || "SP-DEMO";
    const trackingUrl = `https://safepulse.app/track/${alertId}`;
    const mapsUrl = `https://maps.google.com/?q=${latStr},${lngStr}`;

    const messageText =
      `SOS EMERGENCY ALERT (${alertId})!\n` +
      `From: ${USER_PROFILE.name} (Reg: ${USER_PROFILE.regNo}, Blood: ${USER_PROFILE.bloodGroup})\n` +
      `Live GPS: ${latStr}, ${lngStr}\n` +
      `Map: ${mapsUrl}\n` +
      `Live Track: ${trackingUrl}`;

    const encoded = encodeURIComponent(messageText);
    els.whatsappBtn.href = `https://wa.me/?text=${encoded}`;
    els.smsBtn.href = `sms:?body=${encoded}`;
  }

  function triggerSOS() {
    const selectedKeys = Object.entries(state.targets)
      .filter(([, on]) => on)
      .map(([k]) => k);

    if (selectedKeys.length === 0) {
      showToast("Select at least 1 recipient group first");
      return;
    }

    if (navigator.vibrate) {
      navigator.vibrate([220, 100, 220]);
    }

    const alertId = generateAlertId();
    state.sos.status = "active";
    state.sos.alertId = alertId;
    state.sos.startTime = Date.now();
    state.sos.elapsedSeconds = 0;
    state.sos.selectedTargets = selectedKeys;

    // Switch Home Views
    els.homeStandby.classList.add("hidden");
    els.homeResolved.classList.add("hidden");
    els.homeActive.classList.remove("hidden");
    mountMapInSlot(els.activeMapSlot);

    // Header badge
    els.globalStatusBadge.className = "status-badge status-emergency";
    els.globalStatusBadge.textContent = "SOS ACTIVE";

    // Populate Dashboard
    els.activeAlertId.textContent = alertId;
    els.emergencyTimer.textContent = "00:00";
    els.trackingUrlText.textContent = `https://safepulse.app/track/${alertId}`;

    els.activeRecipientBadges.innerHTML = selectedKeys
      .map((k) => {
        const meta = TARGET_META[k];
        return `<span class="recipient-chip"><i data-lucide="check-circle-2"></i>${escapeHtml(meta.badge)}</span>`;
      })
      .join("");
    refreshIcons();

    updateDispatchLinks();

    // Start Elapsed Timer
    clearInterval(state.sos.timerIntervalId);
    state.sos.timerIntervalId = setInterval(() => {
      state.sos.elapsedSeconds = Math.floor((Date.now() - state.sos.startTime) / 1000);
      els.emergencyTimer.textContent = formatDuration(state.sos.elapsedSeconds);
    }, 1000);

    // Log to Live Feed
    const targetNames = selectedKeys.map((k) => TARGET_META[k].label);
    addFeedEntry({
      type: "sos",
      source: `SOS Triggered • ${alertId}`,
      message: `${USER_PROFILE.name} (${USER_PROFILE.batch}) triggered 1-Tap SOS at ${formatCoords(
        state.location.lat,
        state.location.lng
      )}.`,
      tags: targetNames,
    });

    // Simulated Control Room Ack after 3.5 seconds if still active
    clearTimeout(state.sos.ackTimeoutId);
    state.sos.ackTimeoutId = setTimeout(() => {
      if (state.sos.status === "active" && state.sos.alertId === alertId) {
        addFeedEntry({
          type: "info",
          source: "Control Room Dispatch",
          message: `Alert ${alertId} acknowledged. Nearby responders & PCR Unit KL-07-B2 tracking live GPS.`,
          tags: ["Acknowledged", "ETA ~3 min"],
        });
        showToast("Nearby responders notified of your location");
      }
    }, 3500);

    els.appMain.scrollTop = 0;
  }

  function resolveSOS() {
    if (state.sos.status !== "active") return;

    clearInterval(state.sos.timerIntervalId);
    clearTimeout(state.sos.ackTimeoutId);
    state.sos.timerIntervalId = null;

    const finalDuration = formatDuration(state.sos.elapsedSeconds);
    const alertId = state.sos.alertId;
    state.sos.status = "resolved";

    // Switch Home Views
    els.homeActive.classList.add("hidden");
    els.homeStandby.classList.add("hidden");
    els.homeResolved.classList.remove("hidden");

    // Header badge
    els.globalStatusBadge.className = "status-badge status-resolved";
    els.globalStatusBadge.textContent = "RESOLVED";

    els.resolvedAlertId.textContent = alertId;
    els.resolvedDuration.textContent = finalDuration;
    els.resolvedSummaryText.textContent = `Alert ${alertId} marked RESOLVED after ${finalDuration}. All selected recipients and Control Room Feed have been updated.`;

    addFeedEntry({
      type: "resolved",
      source: `Alert Resolved • ${alertId}`,
      message: `${USER_PROFILE.name} confirmed "I AM SAFE". Emergency status updated to RESOLVED (Duration: ${finalDuration}).`,
      tags: ["RESOLVED", "Safe Confirmation"],
    });

    showToast("Alert marked RESOLVED");
    els.appMain.scrollTop = 0;
  }

  function returnToStandby() {
    state.sos.status = "standby";
    state.sos.alertId = null;
    els.homeResolved.classList.add("hidden");
    els.homeActive.classList.add("hidden");
    els.homeStandby.classList.remove("hidden");
    mountMapInSlot(els.standbyMapSlot);

    els.globalStatusBadge.className = "status-badge status-standby";
    els.globalStatusBadge.textContent = "STANDBY";
    els.appMain.scrollTop = 0;
  }

  async function copyTrackingLink() {
    const url = els.trackingUrlText.textContent;
    let copied = false;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = false;
      }
    }

    if (!copied) {
      const temp = document.createElement("textarea");
      temp.value = url;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      temp.remove();
    }

    if (copied) {
      els.copyLinkBtn.classList.add("copied");
      els.copyLinkBtn.innerHTML = '<i data-lucide="check"></i><span>Copied</span>';
      refreshIcons();
      showToast("Tracking link copied to clipboard");
      setTimeout(() => {
        els.copyLinkBtn.classList.remove("copied");
        els.copyLinkBtn.innerHTML = '<i data-lucide="copy"></i><span>Copy</span>';
        refreshIcons();
      }, 2000);
    } else {
      showToast("Copy failed — long press URL to copy");
    }
  }

  // Contacts CRUD
  function getInitials(name) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
  }

  function renderContacts() {
    if (state.contacts.length === 0) {
      els.contactsList.innerHTML =
        '<div class="empty-state">No emergency contacts saved yet. Tap <strong>Add</strong> above to add one.</div>';
    } else {
      els.contactsList.innerHTML = state.contacts
        .map(
          (c) => `
          <div class="contact-card">
            <div class="contact-left">
              <div class="contact-avatar">${escapeHtml(getInitials(c.name) || "?")}</div>
              <div class="contact-info">
                <div class="contact-name-row">
                  <span class="contact-name">${escapeHtml(c.name)}</span>
                  <span class="relation-pill">${escapeHtml(c.relation)}</span>
                </div>
                <div class="contact-phone">${escapeHtml(c.phone)}</div>
              </div>
            </div>
            <div class="contact-actions">
              <a href="tel:${escapeHtml(c.phone.replace(/[^+\d]/g, ""))}" class="icon-action-btn call-btn" aria-label="Call ${escapeHtml(c.name)}">
                <i data-lucide="phone"></i>
              </a>
              <button type="button" class="icon-action-btn delete-btn" data-delete-id="${escapeHtml(c.id)}" aria-label="Delete ${escapeHtml(c.name)}">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
          </div>
        `
        )
        .join("");
    }
    updateTargetUI();
    refreshIcons();
  }

  function handleAddContact(e) {
    e.preventDefault();
    const name = els.contactNameInput.value.trim();
    const phone = els.contactPhoneInput.value.trim();
    const relation = els.contactRelationInput.value;

    if (!name || !phone) {
      showToast("Please enter both name and phone number");
      return;
    }

    state.contacts.unshift({
      id: `c-${Date.now()}`,
      name,
      phone,
      relation,
    });
    saveContacts();
    renderContacts();

    els.addContactForm.reset();
    els.addContactForm.classList.add("hidden");
    showToast(`Added ${name} to emergency contacts`);
  }

  function handleDeleteContact(id) {
    const target = state.contacts.find((c) => c.id === id);
    state.contacts = state.contacts.filter((c) => c.id !== id);
    saveContacts();
    renderContacts();
    if (target) {
      showToast(`Removed ${target.name}`);
    }
  }

  // Live Feed & Nearby Helpers
  function addFeedEntry({ type, source, message, tags = [] }) {
    const entry = {
      id: `f-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      type,
      source,
      message,
      time: formatTimeNow(),
      tags,
    };
    state.feed.unshift(entry);
    saveFeed();
    renderFeed();

    if (state.activeTab !== "feed") {
      state.hasUnreadFeed = true;
      els.feedUnreadDot.classList.remove("hidden");
    }
  }

  function renderFeed() {
    els.feedList.innerHTML = state.feed
      .map((item) => {
        const typeClass =
          item.type === "sos" ? "type-sos" : item.type === "resolved" ? "type-resolved" : "";
        const tagsHtml = (item.tags || [])
          .map((t) => `<span class="feed-tag">${escapeHtml(t)}</span>`)
          .join("");
        return `
          <article class="feed-item ${typeClass}">
            <div class="feed-top">
              <span class="feed-source">${escapeHtml(item.source)}</span>
              <span class="feed-time">${escapeHtml(item.time)}</span>
            </div>
            <p class="feed-message">${escapeHtml(item.message)}</p>
            ${tagsHtml ? `<div class="feed-meta-tags">${tagsHtml}</div>` : ""}
          </article>
        `;
      })
      .join("");
  }

  function renderHelpers() {
    const helpers = [...NEARBY_HELPERS_TEMPLATE];
    if (state.isResponderAvailable) {
      helpers.unshift({
        id: "self",
        name: `${USER_PROFILE.name} (You)`,
        role: "Student Responder • Active",
        type: "helper",
        dist: "0.0 km",
      });
    }

    els.helpersOnlineCount.textContent = `${helpers.length} active`;
    els.helpersList.innerHTML = helpers
      .map((h) => {
        const iconName = h.type === "police" ? "shield" : "user-check";
        const wrapClass = h.type === "police" ? "helper-dot-wrap police" : "helper-dot-wrap";
        const locateBtn =
          h.id === "self"
            ? '<span class="helper-locate-btn">Online</span>'
            : `<button type="button" class="helper-locate-btn" data-helper-id="${escapeHtml(h.id)}">Show on map</button>`;

        return `
          <div class="helper-card">
            <div class="helper-left">
              <div class="${wrapClass}">
                <i data-lucide="${iconName}"></i>
              </div>
              <div>
                <div class="helper-name">${escapeHtml(h.name)}</div>
                <div class="helper-role">${escapeHtml(h.role)}</div>
              </div>
            </div>
            <div class="helper-right">
              <span class="helper-dist">${escapeHtml(h.dist)}</span>
              ${locateBtn}
            </div>
          </div>
        `;
      })
      .join("");

    refreshIcons();
  }

  function focusHelperOnMap(helperId) {
    switchTab("home");
    const marker = state.responderMarkers[helperId];
    if (marker && state.map) {
      setTimeout(() => {
        state.map.setView(marker.getLatLng(), 15, { animate: true });
        marker.openPopup();
      }, 150);
    }
  }

  // Profile & Responder Toggle
  function syncResponderUI() {
    els.responderToggle.checked = state.isResponderAvailable;
    if (state.isResponderAvailable) {
      els.profileResponderText.textContent = "Active (3 km radius)";
      els.profileResponderText.className = "text-emerald";
    } else {
      els.profileResponderText.textContent = "Offline";
      els.profileResponderText.className = "";
    }
    renderHelpers();
  }

  function handleResponderToggle() {
    state.isResponderAvailable = els.responderToggle.checked;
    saveResponderSetting();
    syncResponderUI();

    addFeedEntry({
      type: "info",
      source: "Responder Network",
      message: `${USER_PROFILE.name} is now ${
        state.isResponderAvailable ? "AVAILABLE as a Nearby Responder (3 km)" : "OFFLINE from responder dispatch"
      }.`,
      tags: [state.isResponderAvailable ? "Responder ON" : "Responder OFF"],
    });
    showToast(state.isResponderAvailable ? "Nearby Responder mode ON" : "Nearby Responder mode OFF");
  }

  function resetDemo() {
    if (state.sos.status === "active") {
      clearInterval(state.sos.timerIntervalId);
      clearTimeout(state.sos.ackTimeoutId);
    }
    if (state.simulatingMovement) {
      toggleSimulateMovement();
    }

    state.contacts = [...DEFAULT_CONTACTS];
    state.feed = [...DEFAULT_FEED];
    state.isResponderAvailable = true;

    saveContacts();
    saveFeed();
    saveResponderSetting();

    state.targets = {
      contacts: true,
      nearby: true,
      authorities: false,
      district: false,
    };

    returnToStandby();
    updateTargetUI();
    renderContacts();
    renderFeed();
    syncResponderUI();
    showToast("Demo data restored to defaults");
  }

  // Event Binding
  function bindEvents() {
    els.navItems.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    els.targetCards.forEach((card) => {
      card.addEventListener("click", () => handleTargetToggle(card.dataset.target));
    });

    els.sosTriggerBtn.addEventListener("click", triggerSOS);
    els.resolveSosBtn.addEventListener("click", resolveSOS);
    els.returnStandbyBtn.addEventListener("click", returnToStandby);
    els.copyLinkBtn.addEventListener("click", copyTrackingLink);
    els.simMoveBtn.addEventListener("click", toggleSimulateMovement);

    els.toggleAddContactBtn.addEventListener("click", () => {
      els.addContactForm.classList.toggle("hidden");
      if (!els.addContactForm.classList.contains("hidden")) {
        els.contactNameInput.focus();
      }
    });

    els.cancelAddContactBtn.addEventListener("click", () => {
      els.addContactForm.classList.add("hidden");
    });

    els.addContactForm.addEventListener("submit", handleAddContact);

    els.contactsList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-delete-id]");
      if (btn) {
        handleDeleteContact(btn.dataset.deleteId);
      }
    });

    els.helpersList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-helper-id]");
      if (btn) {
        focusHelperOnMap(btn.dataset.helperId);
      }
    });

    els.responderToggle.addEventListener("change", handleResponderToggle);
    els.resetDemoBtn.addEventListener("click", resetDemo);
  }

  // Init
  function init() {
    cacheDom();
    loadPersistedData();
    bindEvents();
    updateTargetUI();
    renderContacts();
    renderFeed();
    syncResponderUI();
    initMap();
    startGeolocation();
    refreshIcons();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
