
// ===================================
// RSTV — MAIN JAVASCRIPT
// ===================================

document.addEventListener("DOMContentLoaded", () => {

    // ===================================
    // SECRET ADMIN ENTRY — 10 LOGO CLICKS
    // Обработчик размещён в начале, чтобы он
    // работал даже если на странице нет карусели новостей.
    // Первые 9 нажатий не переходят по ссылке.
    // ===================================

    const secretAdminTrigger = document.getElementById("rstv-secret-admin-trigger");

    if (secretAdminTrigger) {
        let logoClickCount = 0;
        let logoClickTimer = null;

        secretAdminTrigger.addEventListener("click", event => {
            event.preventDefault();
            logoClickCount += 1;

            if (logoClickTimer) {
                clearTimeout(logoClickTimer);
            }

            logoClickTimer = setTimeout(() => {
                logoClickCount = 0;
                logoClickTimer = null;
            }, 3000);

            if (logoClickCount >= 10) {
                logoClickCount = 0;
                clearTimeout(logoClickTimer);
                logoClickTimer = null;
                window.location.href = "admin.html";
            }
        });
    }

    // ===================================
    // MOBILE MENU
    // ===================================

    const menuButton = document.getElementById("menuButton");
    const navigation = document.querySelector(".navigation");

    if (menuButton && navigation) {
        menuButton.addEventListener("click", () => {
            const isOpen = navigation.classList.toggle("open");
            menuButton.setAttribute("aria-expanded", String(isOpen));
        });

        navigation.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                navigation.classList.remove("open");
                menuButton.setAttribute("aria-expanded", "false");
            });
        });

        document.addEventListener("click", event => {
            if (
                !navigation.contains(event.target) &&
                !menuButton.contains(event.target)
            ) {
                navigation.classList.remove("open");
                menuButton.setAttribute("aria-expanded", "false");
            }
        });
    }


    // ===================================
    // NEWS CAROUSEL
    // ===================================

    const newsSlider = document.querySelector("#newsSlider");
    const newsTrack = document.querySelector("#newsTrack");
    const newsControls = document.querySelector("#newsControls");
    const newsPrev = document.querySelector("#newsPrev");
    const newsNext = document.querySelector("#newsNext");

    if (!newsSlider || !newsTrack || !newsPrev || !newsNext) {
        return;
    }

    const cards = Array.from(
        newsTrack.querySelectorAll(".news-card")
    );

    if (cards.length === 0) return;

    let currentIndex = 0;
    let visibleCards = 2;
    let maxIndex = 0;
    let autoPlay = null;

    let touchStartX = 0;
    let touchStartY = 0;
    let mouseStartX = 0;
    let isMouseDragging = false;

    const AUTOPLAY_DELAY = 5000;
    const SWIPE_THRESHOLD = 50;

    // ===================================
    // DOTS
    // ===================================

    let dotsContainer = newsControls
        ? newsControls.querySelector(".news-dots")
        : null;

    if (newsControls && !dotsContainer) {
        dotsContainer = document.createElement("div");
        dotsContainer.className = "news-dots";
        newsControls.appendChild(dotsContainer);
    }

    function updateVisibleCards() {
        visibleCards = window.innerWidth <= 650 ? 1 : 2;

        maxIndex = Math.max(
            0,
            cards.length - visibleCards
        );

        currentIndex = Math.min(currentIndex, maxIndex);

        createDots();
        updateCarousel();
    }

    function createDots() {
        if (!dotsContainer) return;

        dotsContainer.innerHTML = "";

        for (let i = 0; i <= maxIndex; i++) {
            const dot = document.createElement("button");

            dot.className = "news-dot";
            dot.type = "button";

            dot.setAttribute(
                "aria-label",
                `Перейти к позиции ${i + 1}`
            );

            dot.addEventListener("click", () => {
                goToSlide(i);
                restartAutoPlay();
            });

            dotsContainer.appendChild(dot);
        }
    }


    // ===================================
    // UPDATE CAROUSEL
    // ===================================

    function updateCarousel() {
        const cardWidth = cards[0].getBoundingClientRect().width;
        const styles = getComputedStyle(newsTrack);
        const gap = parseFloat(styles.columnGap || styles.gap) || 0;

        const step = cardWidth + gap;
        const offset = currentIndex * step;

        newsTrack.style.transform =
            `translateX(-${offset}px)`;

        if (dotsContainer) {
            const dots = dotsContainer.querySelectorAll(".news-dot");

            dots.forEach((dot, index) => {
                const active = index === currentIndex;

                dot.classList.toggle("active", active);

                if (active) {
                    dot.setAttribute("aria-current", "true");
                } else {
                    dot.removeAttribute("aria-current");
                }
            });
        }
    }


    // ===================================
    // NAVIGATION
    // ===================================

    function goToSlide(index) {
        currentIndex = Math.max(
            0,
            Math.min(index, maxIndex)
        );

        updateCarousel();
    }

    function nextSlide() {
        if (maxIndex === 0) return;

        currentIndex = currentIndex >= maxIndex
            ? 0
            : currentIndex + 1;

        updateCarousel();
    }

    function prevSlide() {
        if (maxIndex === 0) return;

        currentIndex = currentIndex <= 0
            ? maxIndex
            : currentIndex - 1;

        updateCarousel();
    }


    // ===================================
    // AUTOPLAY
    // ===================================

    function startAutoPlay() {
        stopAutoPlay();

        if (maxIndex === 0 || document.hidden) {
            return;
        }

        autoPlay = setInterval(() => {
            nextSlide();
        }, AUTOPLAY_DELAY);
    }

    function stopAutoPlay() {
        if (autoPlay !== null) {
            clearInterval(autoPlay);
            autoPlay = null;
        }
    }

    function restartAutoPlay() {
        startAutoPlay();
    }


    // ===================================
    // ARROWS
    // ===================================

    newsNext.addEventListener("click", () => {
        nextSlide();
        restartAutoPlay();
    });

    newsPrev.addEventListener("click", () => {
        prevSlide();
        restartAutoPlay();
    });


    // ===================================
    // MOBILE SWIPE
    // ===================================

    newsSlider.addEventListener("touchstart", event => {
        touchStartX = event.changedTouches[0].clientX;
        touchStartY = event.changedTouches[0].clientY;
    }, { passive: true });

    newsSlider.addEventListener("touchend", event => {
        const touchEndX = event.changedTouches[0].clientX;
        const touchEndY = event.changedTouches[0].clientY;

        const differenceX = touchStartX - touchEndX;
        const differenceY = touchStartY - touchEndY;

        if (
            Math.abs(differenceX) < SWIPE_THRESHOLD ||
            Math.abs(differenceX) < Math.abs(differenceY)
        ) {
            return;
        }

        if (differenceX > 0) {
            nextSlide();
        } else {
            prevSlide();
        }

        restartAutoPlay();
    }, { passive: true });


    // ===================================
    // MOUSE DRAG
    // ===================================

    newsSlider.addEventListener("mousedown", event => {
        if (event.button !== 0) return;

        mouseStartX = event.clientX;
        isMouseDragging = true;
    });

    window.addEventListener("mouseup", event => {
        if (!isMouseDragging) return;

        isMouseDragging = false;

        const difference = mouseStartX - event.clientX;

        if (Math.abs(difference) < SWIPE_THRESHOLD) return;

        if (difference > 0) {
            nextSlide();
        } else {
            prevSlide();
        }

        restartAutoPlay();
    });


    // ===================================
    // VISIBILITY CHANGE
    // ===================================

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            stopAutoPlay();
        } else {
            startAutoPlay();
        }
    });


    // ===================================
    // RESIZE
    // ===================================

    let resizeTimeout;

    window.addEventListener("resize", () => {
        clearTimeout(resizeTimeout);

        resizeTimeout = setTimeout(() => {
            updateVisibleCards();
            startAutoPlay();
        }, 150);
    });


    // ===================================
    // INITIALIZATION
    // ===================================

    updateVisibleCards();
    startAutoPlay();

    window.addEventListener("pageshow", () => {
        startAutoPlay();
    });



});
