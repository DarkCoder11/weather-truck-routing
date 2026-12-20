const TRUCK_ICON = `
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M2 6h12v10H2zM15 9h4l3 4v3h-7z" />
    <circle cx="6.5" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </svg>
`;

export function truckElement(): HTMLElement {
  const element = document.createElement("div");
  element.className = "truck-marker";
  element.innerHTML = TRUCK_ICON;

  return element;
}
