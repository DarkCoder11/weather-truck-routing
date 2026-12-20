import { RISK } from "@/entities/risk";
import { type Checkpoint, describeWeather } from "@/entities/route";
import { localTime } from "@/shared/lib";

/** One line of text per fact. Built from text nodes, so nothing is read as HTML. */
export function checkpointPopup(routeId: string, checkpoint: Checkpoint): HTMLElement {
  const { mile, eta, weather, risk, causes } = checkpoint;
  const cause = causes.length > 0 ? ` from ${causes.join(" and ")}` : "";

  const lines = [
    `Route ${routeId}, mile ${Math.round(mile)}`,
    `Arrives ${localTime(eta, checkpoint)}`,
    describeWeather(weather),
    `Gusts to ${weather.gust_mph} mph`,
    `${RISK[risk].label} risk${cause}`,
  ];

  const content = document.createElement("div");

  for (const line of lines) {
    const element = document.createElement("div");
    element.textContent = line;
    content.append(element);
  }

  return content;
}
