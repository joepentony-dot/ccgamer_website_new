(function () {
    "use strict";

    function initArchiveFilters() {
        var cards = Array.prototype.slice.call(document.querySelectorAll("[data-archive-game]"));
        if (!cards.length) return;

        // Archive card metadata is static for the lifetime of this document.
        // Avoid repeated DOM attribute lookups during search and filter events.
        var entries = cards.map(function (card) {
            return {
                card: card,
                title: card.getAttribute("data-game-title") || "",
                system: card.getAttribute("data-game-system"),
                year: card.getAttribute("data-game-year")
            };
        });

        var search = document.querySelector("[data-archive-search]");
        var yearSelect = document.querySelector("[data-archive-year]");
        var systemButtons = Array.prototype.slice.call(document.querySelectorAll("[data-archive-system]"));
        var count = document.querySelector("[data-archive-visible-count]");
        var empty = document.querySelector("[data-archive-empty]");
        var activeSystem = "all";

        function applyFilters() {
            var query = search ? search.value.trim().toLowerCase() : "";
            var activeYear = yearSelect ? yearSelect.value : "all";
            var visible = 0;

            entries.forEach(function (entry) {
                var matchesSearch = !query || entry.title.indexOf(query) !== -1;
                var matchesSystem = activeSystem === "all" || entry.system === activeSystem;
                var matchesYear = activeYear === "all" || entry.year === activeYear;
                var show = matchesSearch && matchesSystem && matchesYear;
                // Do not invalidate style or accessibility state for an unchanged card.
                if (entry.card.hidden !== !show) entry.card.hidden = !show;
                if (show) visible += 1;
            });

            if (count && count.textContent !== String(visible)) count.textContent = String(visible);
            if (empty && empty.hidden !== (visible !== 0)) empty.hidden = visible !== 0;
        }

        if (search) search.addEventListener("input", applyFilters);
        if (yearSelect) yearSelect.addEventListener("change", applyFilters);

        systemButtons.forEach(function (button) {
            button.addEventListener("click", function () {
                activeSystem = button.getAttribute("data-archive-system") || "all";
                systemButtons.forEach(function (candidate) {
                    var selected = candidate === button;
                    candidate.classList.toggle("is-active", selected);
                    candidate.setAttribute("aria-pressed", selected ? "true" : "false");
                });
                applyFilters();
            });
        });

        applyFilters();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initArchiveFilters);
    } else {
        initArchiveFilters();
    }
}());
