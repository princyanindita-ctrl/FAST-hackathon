"use strict";

const introPage = document.querySelector("#introPage");
const bookingPage = document.querySelector("#bookingPage");
const seatMap = document.querySelector("#seatMap");
const selectedSeatsOutput = document.querySelector("#selectedSeats");
const totalPriceOutput = document.querySelector("#totalPrice");
const confirmButton = document.querySelector("#confirmBooking");
const bookingMessage = document.querySelector("#bookingMessage");
const bestSeatsForm = document.querySelector("#bestSeatsForm");
const seatCountInput = document.querySelector("#seatCount");

const rows = "ABCDEFGHIJ";
const defaultBookedSeats = ["A3", "A4", "B8", "B9", "C5", "C11", "D2", "D13", "E6", "E7", "F10", "G4", "G12", "H3", "I9", "J6"];
const storageKey = "noirCinemaBookedSeats";
const selectedSeats = new Set();
const centerRows = new Set(["E", "F", "G"]);
const standardPrice = 250;
const vipPrice = 400;
const maxSelection = 8;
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

function parseBookedSeats(serializedSeats) {
  const parsedSeats = JSON.parse(serializedSeats);
  if (!Array.isArray(parsedSeats) || !parsedSeats.every(isValidSeatId)) {
    throw new Error("Stored booking data has an invalid format.");
  }
  return new Set(parsedSeats);
}

function loadBookedSeats() {
  try {
    const storedSeats = localStorage.getItem(storageKey);
    if (storedSeats !== null) return parseBookedSeats(storedSeats);

    const demoSeats = new Set(defaultBookedSeats);
    persistBookedSeats(demoSeats);
    return demoSeats;
  } catch (error) {
    reportStorageError("load", error);
    return new Set(defaultBookedSeats);
  }
}

function readStoredBookedSeats() {
  try {
    const storedSeats = localStorage.getItem(storageKey);
    return storedSeats === null ? new Set(defaultBookedSeats) : parseBookedSeats(storedSeats);
  } catch (error) {
    reportStorageError("read", error);
    return null;
  }
}

function persistBookedSeats(seats) {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...seats]));
    return true;
  } catch (error) {
    reportStorageError("save", error);
    return false;
  }
}

const bookedSeats = loadBookedSeats();

function formatPrice(amount) {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function priceForSeat(seatId) {
  return seatId[0] >= "H" ? vipPrice : standardPrice;
}

function updateSeatButton(seatId, seatElement) {
  const seat = seatElement || seatMap.querySelector(`[data-seat-id="${seatId}"]`);
  if (!seat) return;

  const isBooked = bookedSeats.has(seatId);
  const isSelected = selectedSeats.has(seatId) && !isBooked;
  const isVip = seatId[0] >= "H";
  const seatNumber = Number(seatId.slice(1));
  const status = isBooked ? "Booked" : isSelected ? "Selected" : "Available";

  seat.disabled = isBooked;
  seat.classList.toggle("booked", isBooked);
  seat.classList.toggle("available", !isBooked && !isSelected);
  seat.classList.toggle("selected", isSelected);
  if (isBooked) seat.classList.remove("recommended");
  seat.setAttribute("aria-pressed", String(isSelected));
  seat.setAttribute(
    "aria-label",
    `Row ${seatId[0]}, Seat ${seatNumber}${isVip ? ", VIP" : ""}, ${status}, ${formatPrice(priceForSeat(seatId))}`
  );
}

function updateSummary() {
  const seats = [...selectedSeats].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const total = seats.reduce((sum, seatId) => sum + priceForSeat(seatId), 0);

  selectedSeatsOutput.textContent = seats.length ? seats.join(", ") : "None selected";
  totalPriceOutput.textContent = formatPrice(total);
  confirmButton.disabled = seats.length === 0;
}

function toggleSeat(seatId) {
  if (bookedSeats.has(seatId)) return;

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
  button.className = `seat${isVip ? " vip" : ""}`;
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
      if (seatNumbers.some(number => bookedSeats.has(`${row}${number}`))) continue;

      const crossesAisle = seatNumbers.includes(7) && seatNumbers.includes(8);
      const rowPriority = centerRows.has(row) ? 0 : 1;
      const rowDistance = Math.abs(row.charCodeAt(0) - "F".charCodeAt(0));
      const seatCenter = seatNumbers.reduce((sum, number) => sum + number + (number >= 8 ? 1 : 0), 0) / count;

      candidates.push({
        seats: seatNumbers.map(number => `${row}${number}`),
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

function findAndSelectBestSeats(event) {
  event.preventDefault();

  if (!bestSeatsForm.reportValidity()) return;

  const count = Number(seatCountInput.value);
  if (!Number.isInteger(count) || count < 1 || count > 6) {
    showMessage("Choose between 1 and 6 seats to find a group.");
    return;
  }

  const bestBlock = findBestSeatBlock(count);
  if (!bestBlock) {
    showMessage(`We couldn’t find ${count} seats together in one row. Try a smaller group or split your party into separate bookings.`);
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
  const row = selectedButtons[0].closest(".seat-row");
  row.scrollIntoView({ behavior: "smooth", block: "center" });
  selectedButtons.forEach(seat => seat.classList.add("recommended"));
  highlightTimer = window.setTimeout(() => {
    selectedButtons.forEach(seat => seat.classList.remove("recommended"));
  }, 3600);

  showMessage(`Found ${count} seats together in Row ${bestBlock.seats[0][0]}.`);
}

function replaceBookedSeats(nextBookedSeats) {
  const newlyUnavailableSelections = [...selectedSeats].filter(seatId => nextBookedSeats.has(seatId));
  newlyUnavailableSelections.forEach(seatId => selectedSeats.delete(seatId));

  bookedSeats.clear();
  nextBookedSeats.forEach(seatId => bookedSeats.add(seatId));

  for (const row of rows) {
    for (let number = 1; number <= 14; number += 1) {
      updateSeatButton(`${row}${number}`);
    }
  }

  updateSummary();
  return newlyUnavailableSelections;
}

function handleStorageChange(event) {
  if (event.key !== storageKey && event.key !== null) return;

  let latestBookedSeats;
  try {
    latestBookedSeats = event.newValue === null
      ? new Set(defaultBookedSeats)
      : parseBookedSeats(event.newValue);
  } catch (error) {
    reportStorageError("sync", error);
    return;
  }

  const previouslyBookedSeats = new Set(bookedSeats);
  const deselectedSeats = replaceBookedSeats(latestBookedSeats);

  if (deselectedSeats.length) {
    showMessage(`${deselectedSeats.join(", ")} ${deselectedSeats.length === 1 ? "was" : "were"} booked in another tab and removed from your selection.`);
    return;
  }

  const newBookings = [...latestBookedSeats].filter(seatId => !previouslyBookedSeats.has(seatId));
  if (newBookings.length) {
    showMessage(`${newBookings.join(", ")} ${newBookings.length === 1 ? "is" : "are"} now booked in another tab.`);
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

function confirmBooking() {
  if (selectedSeats.size === 0) return;

  const latestBookedSeats = readStoredBookedSeats();
  if (!latestBookedSeats) return;

  const conflictingSeats = [...selectedSeats].filter(seatId => latestBookedSeats.has(seatId));
  const combinedBookedSeats = new Set([...bookedSeats, ...latestBookedSeats]);
  if (conflictingSeats.length) {
    replaceBookedSeats(combinedBookedSeats);
    showMessage(`${conflictingSeats.join(", ")} ${conflictingSeats.length === 1 ? "was" : "were"} just booked in another tab. Please review your seats.`);
    return;
  }

  const confirmedSeats = [...selectedSeats].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  confirmedSeats.forEach(seatId => combinedBookedSeats.add(seatId));
  if (!persistBookedSeats(combinedBookedSeats)) return;

  replaceBookedSeats(combinedBookedSeats);
  showMessage(`Booking confirmed for ${confirmedSeats.join(", ")}. Enjoy the show!`);
}

function resetBookings() {
  const demoSeats = new Set(defaultBookedSeats);
  if (!persistBookedSeats(demoSeats)) return;

  selectedSeats.clear();
  replaceBookedSeats(demoSeats);
  showMessage("Demo reset. Your confirmed bookings have been cleared.");
}

document.querySelector("#startBooking").addEventListener("click", showBooking);
document.querySelector("#backToIntro").addEventListener("click", showIntro);
document.querySelector("#backHome").addEventListener("click", showIntro);
document.querySelector("#resetBookings").addEventListener("click", resetBookings);
confirmButton.addEventListener("click", confirmBooking);
bestSeatsForm.addEventListener("submit", findAndSelectBestSeats);
seatMap.addEventListener("click", event => {
  const seat = event.target.closest(".seat");
  if (seat && !seat.disabled) toggleSeat(seat.dataset.seatId);
});
seatMap.addEventListener("keydown", handleSeatMapKeydown);
window.addEventListener("storage", handleStorageChange);

renderSeatMap();
updateSummary();
