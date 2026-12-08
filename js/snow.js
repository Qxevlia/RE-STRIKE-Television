/* ==============================
   RSTV — SNOWFALL
   Глобальное управление снегопадом
================================ */

(() => {
    "use strict";

    const STORAGE_KEY = "rstv-snow-enabled";
    const snowButton = document.getElementById("snowToggleButton");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function isSnowEnabled() {
        try {
            return localStorage.getItem(STORAGE_KEY) !== "false";
        } catch (error) {
            return true;
        }
    }

    function createSnow() {
        if (reducedMotion.matches || !isSnowEnabled()) {
            return;
        }

        let snowContainer = document.querySelector(".snowfall");

        if (snowContainer) {
            return;
        }

        snowContainer = document.createElement("div");
        snowContainer.className = "snowfall";
        snowContainer.setAttribute("aria-hidden", "true");
        document.body.appendChild(snowContainer);

        const isMobile = window.matchMedia("(max-width: 650px)").matches;
        const snowCount = isMobile ? 28 : 65;

        for (let i = 0; i < snowCount; i++) {
            const snowflake = document.createElement("span");
            snowflake.className = "snowflake";

            const size = Math.random() * 3 + 1;
            const duration = Math.random() * 12 + 9;
            const delay = Math.random() * -20;
            const drift = Math.random() * 140 - 70;
            const opacity = Math.random() * 0.55 + 0.25;

            snowflake.style.setProperty("--snow-left", `${Math.random() * 100}vw`);
            snowflake.style.setProperty("--snow-size", `${size}px`);
            snowflake.style.setProperty("--snow-duration", `${duration}s`);
            snowflake.style.setProperty("--snow-delay", `${delay}s`);
            snowflake.style.setProperty("--snow-drift", `${drift}px`);
            snowflake.style.setProperty("--snow-opacity", opacity);

            snowContainer.appendChild(snowflake);
        }
    }

    function removeSnow() {
        const snowContainer = document.querySelector(".snowfall");
        if (snowContainer) {
            snowContainer.remove();
        }
    }

    function saveSnowPreference(enabled) {
        try {
            localStorage.setItem(STORAGE_KEY, enabled ? "true" : "false");
        } catch (error) {
            // Если хранилище недоступно, переключение всё равно сработает на этой странице.
        }
    }

    function updateButton() {
        if (!snowButton) {
            return;
        }

        const enabled = isSnowEnabled();
        snowButton.setAttribute("aria-checked", enabled ? "true" : "false");
        snowButton.setAttribute("title", enabled ? "Отключить снег" : "Включить снег");
    }

    function setSnowEnabled(enabled) {
        saveSnowPreference(enabled);

        if (enabled) {
            createSnow();
        } else {
            removeSnow();
        }

        updateButton();
    }

    // Переключатель доступен только на главной странице.
    if (snowButton) {
        snowButton.addEventListener("click", () => {
            setSnowEnabled(!isSnowEnabled());
        });
    }

    // Синхронизируем состояние, если настройка изменена в другой вкладке.
    window.addEventListener("storage", (event) => {
        if (event.key !== STORAGE_KEY) {
            return;
        }

        if (isSnowEnabled() && !reducedMotion.matches) {
            createSnow();
        } else {
            removeSnow();
        }

        updateButton();
    });

    updateButton();
    createSnow();
})();
