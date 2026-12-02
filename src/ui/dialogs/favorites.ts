import { cycleDisplayName } from "../../entities/cycles";
import { cycleForDay } from "../../services/cycle-schedule";
import { appliedFavorite, favoriteUnavailableReason, favoritesForDay } from "../../services/favorites";
import { gateways } from "../../gateways/registry";
import { escapeHtml } from "../html";
import { ui } from "../ui-state";
import { dialogById } from "../dom";


function lastCompletedLabel(favorite) {
  if (!favorite.lastCompletedAt) return "Not completed yet";
  const date = new Date(favorite.lastCompletedAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `Last completed ${date}`;
}


export function renderFavoriteResults() {
  const target = ui.favoriteTarget;
  if (!target) return;
  const favorites = favoritesForDay(target.dayId);
  const applied = appliedFavorite(
    target.dayId,
    gateways.week.current().days[target.dayId]?.circuits?.[target.circuitIndex],
  );
  document.getElementById("favorite-results").innerHTML = favorites.length
    ? favorites
        .map((favorite) => {
          const reason = favoriteUnavailableReason(favorite, target);
          const isApplied = favorite.id === applied?.id;
          return `<article class="favorite-option${isApplied ? " is-applied" : ""}">
            <div><strong>${escapeHtml(favorite.name)}${isApplied ? ` <span class="favorite-applied-badge">Applied</span>` : ""}</strong><small>${favorite.exerciseNames.map(escapeHtml).join(" · ")}</small><small class="favorite-last-done">${escapeHtml(lastCompletedLabel(favorite))}</small>${reason ? `<span class="favorite-warning">${escapeHtml(reason)}</span>` : ""}</div>
            <button class="library-action" type="button" data-action="apply-favorite-circuit" data-favorite-id="${favorite.id}" ${reason || isApplied ? "disabled" : ""}>${isApplied ? "In use" : "Use circuit"}</button>
            <button class="library-action delete" type="button" data-action="delete-favorite-circuit" data-favorite-id="${favorite.id}">Remove</button>
          </article>`;
        })
        .join("")
    : `<div class="empty-state">No favorites are saved for this day's cycle yet.</div>`;
}


export function openFavoriteCircuits(dayId, circuitIndex) {
  ui.favoriteTarget = { dayId, circuitIndex };
  const day = cycleForDay(dayId);
  document.getElementById("favorite-title").textContent =
    `${cycleDisplayName(day)} favorites for Circuit ${circuitIndex + 1}`;
  renderFavoriteResults();
  dialogById("favorite-dialog").showModal();
}
