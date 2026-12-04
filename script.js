"use strict";

const introPage = document.querySelector("#introPage");
const bookingPage = document.querySelector("#bookingPage");
const seatMap = document.querySelector("#seatMap");
const selectedSeatsOutput = document.querySelector("#selectedSeats");
const totalPriceOutput = document.querySelector("#totalPrice");
const seatAvailabilityOutput = document.querySelector("#seatAvailability");
const confirmButton = document.querySelector("#confirmBooking");
const bookingMessage = document.querySelector("#bookingMessage");
const bestSeatsForm = document.querySelector("#bestSeatsForm");
const seatPreference = document.querySelector("#seatPreference");
const seatCountInput = document.querySelector("#seatCount");
const seatCountField = document.querySelector("#seatCountField");
const seatCountLabel = document.querySelector("#seatCountLabel");
const preferenceHint = document.querySelector("#preferenceHint");
const accessibilityNote = document.querySelector("#accessibilityNote");
const cancelBookingOpen = document.querySelector("#cancelBookingOpen");
const cancelBookingDialog = document.querySelector("#cancelBookingDialog");
const bookingToCancel = document.querySelector("#bookingToCancel");
const confirmCancelBooking = document.querySelector("#confirmCancelBooking");

const rows = "ABCDEFGHIJ";
const defaultBookedSeats = ["A3", "A4", "B8", "B9", "C5", "C11", "D2", "D13", "E6", "E7", "F10", "G4", "G12", "H3", "I9", "J6"];
const storageKey = "noirCinemaBookedSeats";
const selectedSeats = new Set();
const centerRows = new Set(["E", "F", "G"]);
const accessibleSeatIds = new Set(["E7", "E8", "F7", "F8", "G7", "G8"]);
const standardPrice = 250;
const vipPrice = 400;
const maxSelection = 8;
const totalSeatCount = rows.length * 14;
const demoSeatSet = new Set(defaultBookedSeats);
const bookedSeats = new Set();
let bookingState;
let messageTimer;
let highlightTimer;

function showBooking() {
  introPage.classList.add("is-hidden");
  bookingPage.classList.remove("is-hidden");
  document.querySelector("#bookingTitle").focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showIntro(event) {
  if (event) event.preventDefault();
  bookingPage.classList.add("is-hidden");
  introPage.classList.remove("is-hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showMessage(message) {
  window.clearTimeout(messageTimer);
  bookingMessage.textContent = message;
  bookingMessage.classList.add("is-visible");
  messageTimer = window.setTimeout(() => bookingMessage.classList.remove("is-visible"), 3500);
}

function reportStorageError(action, error) {
  console.error(`Could not ${action} cinema bookings in localStorage.`, error);
  showMessage("Bookings could not be saved or loaded. Check this browser’s storage settings and try again.");
}

function isValidSeatId(seatId) {
  return typeof seatId === "string" && /^[A-J](?:[1-9]|1[0-4])$/.test(seatId);
}

function validateSeatList(seats) {
  if (!Array.isArray(seats) || !seats.every(isValidSeatId)) {
    throw new Error("Stored booking data has an invalid seat list.");
  }
  return [...new Set(seats)];
}

function parseBookingState(serializedState) {
  const parsedState = JSON.parse(serializedState);

  if (Array.isArray(parsedState)) {
    const legacySeats = new Set(validateSeatList(parsedState));
    const baseBookedSeats = new Set([...legacySeats].filter(seatId => demoSeatSet.has(seatId)));
    const additionalSeats = [...legacySeats].filter(seatId => !demoSeatSet.has(seatId));
    return {
      baseBookedSeats,
      bookings: additionalSeats.length
        ? [{ id: `legacy-${Date.now().toString(36)}`, seatIds: additionalSeats, createdAt: Date.now() }]
        : []
    };
  }

  if (!parsedState || !Array.isArray(parsedState.baseBookedSeats) || !Array.isArray(parsedState.bookings)) {
    throw new Error("Stored booking data has an invalid format.");
  }

  const baseBookedSeats = new Set(validateSeatList(parsedState.baseBookedSeats));
  const bookings = parsedState.bookings.map(booking => {
    if (!booking || typeof booking.id !== "string" || !booking.id || !Number.isFinite(booking.createdAt)) {
      throw new Error("Stored booking group has invalid details.");
    }
    return {
      id: booking.id,
      seatIds: validateSeatList(booking.seatIds),
      createdAt: booking.createdAt
    };
  });

  return { baseBookedSeats, bookings };
}

function serializeBookingState(state) {
  return JSON.stringify({
    baseBookedSeats: [...state.baseBookedSeats],
    bookings: state.bookings
  });
}

function persistBookingState(state) {
  try {
    localStorage.setItem(storageKey, serializeBookingState(state));
    return true;
  } catch (error) {
    reportStorageError("save", error);
    return false;
  }
}

function loadBookingState() {
  try {
    const storedState = localStorage.getItem(storageKey);
    if (storedState !== null) return parseBookingState(storedState);

    const demoState = { baseBookedSeats: new Set(defaultBookedSeats), bookings: [] };
    persistBookingState(demoState);
    return demoState;
  } catch (error) {
    reportStorageError("load", error);
    return { baseBookedSeats: new Set(defaultBookedSeats), bookings: [] };
  }
}

function readStoredBookingState() {
  try {
    const storedState = localStorage.getItem(storageKey);
    return storedState === null
      ? { baseBookedSeats: new Set(defaultBookedSeats), bookings: [] }
      : parseBookingState(storedState);
  } catch (error) {
    reportStorageError("read", error);
    return null;
  }
}

function getBookedSeats(state) {
  const seats = new Set(state.baseBookedSeats);
  state.bookings.forEach(booking => booking.seatIds.forEach(seatId => seats.add(seatId)));
  return seats;
}

function formatPrice(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function priceForSeat(seatId) {
  return seatId[0] >= "H" ? vipPrice : standardPrice;
}

function isAccessibilityMode() {
  return seatPreference.value === "accessibility";
}

function isAccessibleSeat(seatId) {
  return accessibleSeatIds.has(seatId);
}

function isReservedAccessibleSeat(seatId) {
  return isAccessibleSeat(seatId) && !isAccessibilityMode();
}

function updateSeatButton(seatId, seatElement) {
  const seat = seatElement || seatMap.querySelector(`[data-seat-id="${seatId}"]`);
  if (!seat) return;

  const isBooked = bookedSeats.has(seatId);
  const isReserved = isReservedAccessibleSeat(seatId);
  const isSelected = selectedSeats.has(seatId) && !isBooked && !isReserved;
  const isVip = seatId[0] >= "H";
  const isAccessible = isAccessibleSeat(seatId);
  const seatNumber = Number(seatId.slice(1));
  const status = isBooked ? "Booked" : isReserved ? "Reserved for accessibility" : isSelected ? "Selected" : "Available";
  const seatType = isAccessible ? "Wheelchair space, " : "";

  seat.disabled = isBooked || isReserved;
  seat.classList.toggle("booked", isBooked);
  seat.classList.toggle("reserved-accessible", isReserved);
  seat.classList.toggle("available", !isBooked && !isReserved && !isSelected);
  seat.classList.toggle("selected", isSelected);
  if (isBooked || isReserved) seat.classList.remove("recommended");
  seat.setAttribute("aria-pressed", String(isSelected));
  seat.setAttribute(
    "aria-label",
    `Row ${seatId[0]}, Seat ${seatNumber}${isVip ? ", VIP" : ""}, ${seatType}${status}, ${formatPrice(priceForSeat(seatId))}`
  );
}

function updateSummary() {
  const seats = [...selectedSeats].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const total = seats.reduce((sum, seatId) => sum + priceForSeat(seatId), 0);

  selectedSeatsOutput.textContent = seats.length ? seats.join(", ") : "None selected";
  totalPriceOutput.textContent = formatPrice(total);
  confirmButton.disabled = seats.length === 0;
  seatAvailabilityOutput.textContent = `${totalSeatCount - bookedSeats.size} of ${totalSeatCount} seats left`;
  updateCancelControls();
}

function updateCancelControls() {
  const bookings = bookingState ? [...bookingState.bookings].sort((a, b) => b.createdAt - a.createdAt) : [];
  bookingToCancel.replaceChildren();

  if (!bookings.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No confirmed bookings";
    bookingToCancel.append(option);
  } else {
    for (const booking of bookings) {
      const option = document.createElement("option");
      const bookedAt = new Date(booking.createdAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      });
      option.value = booking.id;
      option.textContent = `${booking.seatIds.join(", ")} · ${bookedAt}`;
      bookingToCancel.append(option);
    }
  }

  const noBookings = bookings.length === 0;
  cancelBookingOpen.disabled = noBookings;
  bookingToCancel.disabled = noBookings;
  confirmCancelBooking.disabled = noBookings;
}

function updateAllSeatButtons() {
  for (const row of rows) {
    for (let number = 1; number <= 14; number += 1) {
      updateSeatButton(`${row}${number}`);
    }
  }
}

function replaceBookingState(nextState) {
  const nextBookedSeats = getBookedSeats(nextState);
  const deselectedSeats = [...selectedSeats].filter(seatId => nextBookedSeats.has(seatId));
  deselectedSeats.forEach(seatId => selectedSeats.delete(seatId));

  bookingState = nextState;
  bookedSeats.clear();
  nextBookedSeats.forEach(seatId => bookedSeats.add(seatId));

  updateAllSeatButtons();
  updateSummary();
  return deselectedSeats;
}

function toggleSeat(seatId) {
  if (bookedSeats.has(seatId) || isReservedAccessibleSeat(seatId)) return;

  if (selectedSeats.has(seatId)) {
    selectedSeats.delete(seatId);
  } else {
    if (selectedSeats.size >= maxSelection) {
      showMessage(`You can select up to ${maxSelection} seats.`);
      return;
    }
    selectedSeats.add(seatId);
  }

  updateSeatButton(seatId);
  updateSummary();
}

function createSeat(row, number) {
  const seatId = `${row}${number}`;
  const button = document.createElement("button");
  const isVip = row >= "H";

  button.type = "button";
  button.className = `seat${isVip ? " vip" : ""}${isAccessibleSeat(seatId) ? " accessible" : ""}`;
  button.dataset.seatId = seatId;
  button.setAttribute("aria-pressed", "false");
  updateSeatButton(seatId, button);
  return button;
}

function renderSeatMap() {
  const fragment = document.createDocumentFragment();

  for (const row of rows) {
    const rowElement = document.createElement("div");
    const label = document.createElement("span");
    const aisle = document.createElement("span");

    rowElement.className = "seat-row";
    rowElement.setAttribute("role", "group");
    rowElement.setAttribute("aria-label", `Row ${row}${row >= "H" ? ", VIP" : ""}`);
    label.className = `row-label${row >= "H" ? " vip-row" : ""}`;
    label.textContent = row;
    aisle.className = "aisle";
    aisle.setAttribute("aria-hidden", "true");
    rowElement.append(label);

    for (let number = 1; number <= 14; number += 1) {
      if (number === 8) rowElement.append(aisle);
      rowElement.append(createSeat(row, number));
    }

    fragment.append(rowElement);
  }

  seatMap.append(fragment);
}

function findBestSeatBlock(count) {
  const candidates = [];

  for (const row of rows) {
    for (let start = 1; start <= 15 - count; start += 1) {
      const seatNumbers = Array.from({ length: count }, (_, index) => start + index);
      const seatIds = seatNumbers.map(number => `${row}${number}`);
      if (seatIds.some(seatId => bookedSeats.has(seatId) || isAccessibleSeat(seatId))) continue;

      const crossesAisle = seatNumbers.includes(7) && seatNumbers.includes(8);
      const rowPriority = centerRows.has(row) ? 0 : 1;
      const rowDistance = Math.abs(row.charCodeAt(0) - "F".charCodeAt(0));
      const seatCenter = seatNumbers.reduce((sum, number) => sum + number + (number >= 8 ? 1 : 0), 0) / count;

      candidates.push({
        seats: seatIds,
        crossesAisle,
        rowPriority,
        rowDistance,
        centerDistance: Math.abs(seatCenter - 8)
      });
    }
  }

  const candidatesWithoutAisle = candidates.filter(candidate => !candidate.crossesAisle);
  const eligibleCandidates = candidatesWithoutAisle.length ? candidatesWithoutAisle : candidates;

  eligibleCandidates.sort((first, second) =>
    first.rowPriority - second.rowPriority
    || first.rowDistance - second.rowDistance
    || first.centerDistance - second.centerDistance
  );

  return eligibleCandidates[0] || null;
}

function findAccessibleSeatBlock(count) {
  const candidates = [];

  for (const row of centerRows) {
    for (const wheelchairSeatNumber of [7, 8]) {
      const wheelchairSeatId = `${row}${wheelchairSeatNumber}`;
      if (bookedSeats.has(wheelchairSeatId)) continue;

      const sideStart = wheelchairSeatNumber === 7 ? 1 : 8;
      const sideEnd = wheelchairSeatNumber === 7 ? 7 : 14;
      for (let start = sideStart; start <= sideEnd - count + 1; start += 1) {
        const seatNumbers = Array.from({ length: count }, (_, index) => start + index);
        if (!seatNumbers.includes(wheelchairSeatNumber)) continue;

        const seatIds = seatNumbers.map(number => `${row}${number}`);
        if (seatIds.some(seatId => bookedSeats.has(seatId))) continue;

        const seatCenter = seatNumbers.reduce((sum, number) => sum + number + (number >= 8 ? 1 : 0), 0) / count;
        candidates.push({
          seats: seatIds,
          rowDistance: Math.abs(row.charCodeAt(0) - "F".charCodeAt(0)),
          centerDistance: Math.abs(seatCenter - 8)
        });
      }
    }
  }

  candidates.sort((first, second) =>
    first.rowDistance - second.rowDistance
    || first.centerDistance - second.centerDistance
  );

  return candidates[0] || null;
}

function updatePreferenceControls() {
  const preference = seatPreference.value;
  const soloMode = preference === "solo";
  const accessMode = preference === "accessibility";

  seatCountField.classList.toggle("is-hidden", soloMode);
  seatCountInput.disabled = soloMode;
  seatCountLabel.textContent = accessMode ? "Party size" : "Group size";
  accessibilityNote.hidden = !accessMode;
  preferenceHint.textContent = accessMode
    ? "Choose an aisle-side wheelchair space with your group."
    : soloMode
      ? "We’ll find one available seat near the center."
      : "We’ll find a contiguous block in one row.";

  for (const seatId of selectedSeats) {
    if (isReservedAccessibleSeat(seatId)) selectedSeats.delete(seatId);
  }
  updateAllSeatButtons();
  updateSummary();
}

function findAndSelectBestSeats(event) {
  event.preventDefault();

  if (!bestSeatsForm.reportValidity()) return;

  const preference = seatPreference.value;
  const count = preference === "solo" ? 1 : Number(seatCountInput.value);
  if (!Number.isInteger(count) || count < 1 || count > 6) {
    showMessage("Choose between 1 and 6 seats to find a group.");
    return;
  }

  const bestBlock = preference === "accessibility"
    ? findAccessibleSeatBlock(count)
    : findBestSeatBlock(count);

  if (!bestBlock) {
    showMessage(preference === "accessibility"
      ? `We couldn’t find an aisle-side accessible space with ${count} seats together. Try a smaller party or choose Group seating.`
      : `We couldn’t find ${count} seats together in one row. Try a smaller group or split your party into separate bookings.`);
    return;
  }

  for (const seatId of selectedSeats) {
    selectedSeats.delete(seatId);
    updateSeatButton(seatId);
  }

  for (const seatId of bestBlock.seats) {
    selectedSeats.add(seatId);
    updateSeatButton(seatId);
  }

  updateSummary();
  window.clearTimeout(highlightTimer);
  seatMap.querySelectorAll(".seat.recommended").forEach(seat => seat.classList.remove("recommended"));
  const selectedButtons = bestBlock.seats.map(seatId => seatMap.querySelector(`[data-seat-id="${seatId}"]`));
  selectedButtons[0].closest(".seat-row").scrollIntoView({ behavior: "smooth", block: "center" });
  selectedButtons.forEach(seat => seat.classList.add("recommended"));
  highlightTimer = window.setTimeout(() => {
    selectedButtons.forEach(seat => seat.classList.remove("recommended"));
  }, 3600);

  showMessage(`Found ${count} ${preference === "solo" ? "seat" : "seats"} together in Row ${bestBlock.seats[0][0]}.`);
}

function createBookingId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function handleStorageChange(event) {
  if (event.key !== storageKey && event.key !== null) return;

  let latestState;
  try {
    latestState = event.newValue === null
      ? { baseBookedSeats: new Set(defaultBookedSeats), bookings: [] }
      : parseBookingState(event.newValue);
  } catch (error) {
    reportStorageError("sync", error);
    return;
  }

  const previousBookedSeats = new Set(bookedSeats);
  const previousBookingIds = new Set(bookingState.bookings.map(booking => booking.id));
  const deselectedSeats = replaceBookingState(latestState);

  if (deselectedSeats.length) {
    showMessage(`${deselectedSeats.join(", ")} ${deselectedSeats.length === 1 ? "was" : "were"} booked in another tab and removed from your selection.`);
    return;
  }

  const newlyBookedSeats = [...bookedSeats].filter(seatId => !previousBookedSeats.has(seatId));
  if (newlyBookedSeats.length) {
    showMessage(`${newlyBookedSeats.join(", ")} ${newlyBookedSeats.length === 1 ? "is" : "are"} now booked in another tab.`);
  } else if (bookingState.bookings.some(booking => !previousBookingIds.has(booking.id)) || previousBookingIds.size > bookingState.bookings.length) {
    showMessage("Booking changes from another tab have been synced.");
  } else {
    showMessage("Bookings were reset in another tab. The seat map is up to date.");
  }
}

function handleSeatMapKeydown(event) {
  const currentSeat = event.target.closest(".seat");
  if (!currentSeat || !event.key.startsWith("Arrow")) return;

  const directions = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1]
  };
  const direction = directions[event.key];
  if (!direction) return;

  event.preventDefault();
  let rowIndex = rows.indexOf(currentSeat.dataset.seatId[0]) + direction[0];
  let seatNumber = Number(currentSeat.dataset.seatId.slice(1)) + direction[1];

  while (rowIndex >= 0 && rowIndex < rows.length && seatNumber >= 1 && seatNumber <= 14) {
    const nextSeat = seatMap.querySelector(`[data-seat-id="${rows[rowIndex]}${seatNumber}"]`);
    if (!nextSeat.disabled) {
      nextSeat.focus();
      return;
    }
    rowIndex += direction[0];
    seatNumber += direction[1];
  }
}

function openCancelDialog() {
  updateCancelControls();
  if (bookingState.bookings.length === 0) return;
  cancelBookingDialog.showModal();
}

function cancelSelectedBooking() {
  const latestState = readStoredBookingState();
  if (!latestState) return;

  const booking = latestState.bookings.find(item => item.id === bookingToCancel.value);
  if (!booking) {
    replaceBookingState(latestState);
    showMessage("That booking was already changed in another tab. Choose an updated booking group.");
    return;
  }

  const nextState = {
    baseBookedSeats: new Set(latestState.baseBookedSeats),
    bookings: latestState.bookings.filter(item => item.id !== booking.id)
  };
  if (!persistBookingState(nextState)) return;

  replaceBookingState(nextState);
  cancelBookingDialog.close();
  showMessage(`Booking cancelled. Seats ${booking.seatIds.join(", ")} are available again.`);
}

function confirmBooking() {
  if (selectedSeats.size === 0) return;

  const latestState = readStoredBookingState();
  if (!latestState) return;

  const latestBookedSeats = getBookedSeats(latestState);
  const conflictingSeats = [...selectedSeats].filter(seatId => latestBookedSeats.has(seatId));
  if (conflictingSeats.length) {
    replaceBookingState(latestState);
    showMessage(`${conflictingSeats.join(", ")} ${conflictingSeats.length === 1 ? "was" : "were"} just booked in another tab. Please review your seats.`);
    return;
  }

  const confirmedSeats = [...selectedSeats].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const nextState = {
    baseBookedSeats: new Set(latestState.baseBookedSeats),
    bookings: [...latestState.bookings, {
      id: createBookingId(),
      seatIds: confirmedSeats,
      createdAt: Date.now()
    }]
  };
  if (!persistBookingState(nextState)) return;

  replaceBookingState(nextState);
  showMessage(`Booking confirmed for ${confirmedSeats.join(", ")}. Enjoy the show!`);
}

function resetBookings() {
  const demoState = { baseBookedSeats: new Set(defaultBookedSeats), bookings: [] };
  if (!persistBookingState(demoState)) return;

  selectedSeats.clear();
  replaceBookingState(demoState);
  showMessage("Demo reset. Your confirmed bookings have been cleared.");
}

document.querySelector("#startBooking").addEventListener("click", showBooking);
document.querySelector("#backToIntro").addEventListener("click", showIntro);
document.querySelector("#backHome").addEventListener("click", showIntro);
document.querySelector("#resetBookings").addEventListener("click", resetBookings);
cancelBookingOpen.addEventListener("click", openCancelDialog);
document.querySelector("#closeCancelDialog").addEventListener("click", () => cancelBookingDialog.close());
confirmCancelBooking.addEventListener("click", cancelSelectedBooking);
confirmButton.addEventListener("click", confirmBooking);
bestSeatsForm.addEventListener("submit", findAndSelectBestSeats);
seatPreference.addEventListener("change", updatePreferenceControls);
seatMap.addEventListener("click", event => {
  const seat = event.target.closest(".seat");
  if (seat && !seat.disabled) toggleSeat(seat.dataset.seatId);
});
seatMap.addEventListener("keydown", handleSeatMapKeydown);
window.addEventListener("storage", handleStorageChange);

bookingState = loadBookingState();
getBookedSeats(bookingState).forEach(seatId => bookedSeats.add(seatId));
renderSeatMap();
updatePreferenceControls();
