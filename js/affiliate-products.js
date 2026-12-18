(function () {
    "use strict";

    const CONFIG_PATH = "resources/data/affiliate-products.json?v=20261215-thea1200-released";
    const STYLE_PATH = "resources/css/ccg-affiliate-showcase.css?v=20261119-thea1200-dec15";
    const GAME_SECTION_ID = "affiliate-products-section";
    const HOME_SPOTLIGHT_SELECTOR = "[data-ccg-home-affiliate-spotlight]";

    let configPromise = null;
    let renderTimer = null;
    let lastRenderedContextKey = "";
    let lastHomeConfig = null;
    let homeSwitchTimer = null;

    function toSafeString(value) {
        return typeof value === "string" ? value.trim() : "";
    }

    function normaliseKey(value) {
        return toSafeString(value)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function resolveSiteRoot() {
        const root = typeof window.ccgGetSiteRoot === "function" ? window.ccgGetSiteRoot() : "/";
        const safeRoot = toSafeString(root) || "/";
        return safeRoot.endsWith("/") ? safeRoot : `${safeRoot}/`;
    }

    function resolveSiteUrl(path) {
        const source = toSafeString(path);
        if (!source) return "";
        if (/^https?:\/\//i.test(source)) return source;
        return `${resolveSiteRoot()}${source.replace(/^\/+/, "")}`;
    }

    function ensureStylesheet() {
        if (document.querySelector('link[data-ccg-affiliate-showcase-style="true"]')) return;

        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = resolveSiteUrl(STYLE_PATH);
        link.setAttribute("data-ccg-affiliate-showcase-style", "true");
        document.head.appendChild(link);
    }

    async function loadConfig() {
        if (!configPromise) {
            configPromise = fetch(resolveSiteUrl(CONFIG_PATH), { credentials: "same-origin" })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(`Affiliate catalogue request failed: ${response.status}`);
                    }
                    return response.json();
                })
                .catch((error) => {
                    configPromise = null;
                    throw error;
                });
        }
        return configPromise;
    }

    function isAmazonUkHost(hostname) {
        const host = toSafeString(hostname).toLowerCase();
        return host === "amazon.co.uk" || host.endsWith(".amazon.co.uk");
    }

    function validateAffiliateUrl(rawUrl, account) {
        const source = toSafeString(rawUrl);
        const activeTag = toSafeString(account?.activeTag).toLowerCase();
        const retiredTags = Array.isArray(account?.retiredTags)
            ? account.retiredTags.map((tag) => toSafeString(tag).toLowerCase()).filter(Boolean)
            : [];

        if (!source || !activeTag) return null;

        try {
            const url = new URL(source, window.location.href);
            if (url.protocol !== "https:" || !isAmazonUkHost(url.hostname)) return null;

            const tag = toSafeString(url.searchParams.get("tag")).toLowerCase();
            if (!tag || tag !== activeTag || retiredTags.includes(tag)) return null;

            return url.toString();
        } catch (_error) {
            return null;
        }
    }

    function getProduct(config, productId) {
        const key = toSafeString(productId);
        if (!key || !config?.products || typeof config.products !== "object") return null;
        return config.products[key] || null;
    }

    function getGroup(config, groupId) {
        const key = normaliseKey(groupId);
        if (!key || !config?.groups || typeof config.groups !== "object") return null;
        return config.groups[key] || null;
    }

    function resolveGameSlug(section) {
        return normaliseKey(
            section?.dataset?.gameSlug ||
            document.body?.dataset?.gameSlug ||
            section?.dataset?.gameId ||
            document.body?.dataset?.gameId
        );
    }

    function resolveGameSystem(section) {
        return toSafeString(section?.dataset?.gameSystem || document.body?.dataset?.gameSystem);
    }

    function resolveMappedGroup(map, rawValue) {
        if (!map || typeof map !== "object" || !rawValue) return "";

        if (map[rawValue]) return normaliseKey(map[rawValue]);

        const target = normaliseKey(rawValue);
        const match = Object.keys(map).find((key) => normaliseKey(key) === target);
        return match ? normaliseKey(map[match]) : "";
    }

    function resolveGameGroup(config, section) {
        const directGroup = normaliseKey(
            section?.dataset?.affiliateGroup ||
            section?.getAttribute("data-affiliate-group") ||
            document.body?.dataset?.affiliateGroup
        );
        if (directGroup && getGroup(config, directGroup)) return directGroup;

        const slug = resolveGameSlug(section);
        const override = slug && config?.gameOverrides && typeof config.gameOverrides === "object"
            ? config.gameOverrides[slug] || config.gameOverrides[slug.replace(/-/g, "_")]
            : null;
        if (override?.enabled === false) return "";
        if (override?.group && getGroup(config, override.group)) return normaliseKey(override.group);

        const system = resolveGameSystem(section);
        const systemGroup = resolveMappedGroup(config?.systemGroups, system);
        if (systemGroup && getGroup(config, systemGroup)) return systemGroup;

        return "";
    }

    function resolveGroupProducts(config, group) {
        const ids = Array.isArray(group?.products) ? group.products : [];
        const maxProducts = Number(config?.defaults?.maxProducts) || 3;

        return ids
            .map((id) => ({ id: toSafeString(id), product: getProduct(config, id) }))
            .filter(({ id, product }) => id && product)
            .filter(({ product }) => validateAffiliateUrl(product.url, config.account))
            .slice(0, Math.max(1, Math.min(maxProducts, 4)));
    }

    function getProductButtonText(product) {
        const releaseDate = Date.parse(toSafeString(product?.releaseDate));
        if (Number.isFinite(releaseDate) && Date.now() < releaseDate) {
            return toSafeString(product?.preReleaseButtonText) || "Pre-order on Amazon";
        }
        return toSafeString(product?.buttonText) || "View on Amazon";
    }

    function createAffiliateLink(product, config, className) {
        const href = validateAffiliateUrl(product?.url, config?.account);
        if (!href) return null;

        const link = document.createElement("a");
        link.className = className;
        link.href = href;
        link.target = "_blank";
        link.rel = "nofollow sponsored noopener";
        link.setAttribute("data-ccg-affiliate-link", "amazon-associates-2026");
        link.setAttribute("data-ccg-revenue-link", "amazon-associates-2026");
        link.setAttribute("aria-label", `${getProductButtonText(product)} - ${toSafeString(product?.title)} (affiliate link)`);
        link.textContent = getProductButtonText(product);
        return link;
    }

    function createProductCard(entry, config) {
        const product = entry.product;
        const article = document.createElement("article");
        article.className = "affiliate-product-card affiliate-product-card--ccg-pick";
        article.setAttribute("data-ccg-affiliate-product", entry.id);

        const topLine = document.createElement("div");
        topLine.className = "affiliate-product-card__topline";

        const badge = document.createElement("span");
        badge.className = "affiliate-product-card__badge";
        badge.textContent = toSafeString(product.badge) || "CCG PICK";

        const category = document.createElement("span");
        category.className = "affiliate-product-card__category";
        category.textContent = toSafeString(product.category) || "Retro gear";

        topLine.append(badge, category);

        const heading = document.createElement("h3");
        heading.className = "affiliate-product-card__title";
        heading.textContent = toSafeString(product.title);

        const description = document.createElement("p");
        description.className = "affiliate-product-card__description";
        description.textContent = toSafeString(product.description);

        const cta = createAffiliateLink(
            product,
            config,
            "affiliate-product-card__cta ccg-btn ccg-btn--neon"
        );
        if (!cta) return null;

        const photos = {
            "thea1200": "https://retrogames.biz/images/thea1200/showcase-05-1.jpg",
            "thec64-mini-black": "https://retrogames.biz/images/thec64-mini-black/showcase/1.png",
            "thec64-handheld": "https://www.hypermegatech.com/wp-content/uploads/2026/04/C64-Handheld-Console-Open.png",
            "c64-micro-switch-joystick": "https://retrogames.biz/images/thejoystick/showcase/1.jpg",
            "quickshot-ii": "https://retrogames.biz/images/thequickshot-ii/showcase/2.png",
            "8bitdo-m30": "https://www.8bitdo.com/images/2023/m30-bluetooth/m30-bluetooth-black.png?00=",
            "8bitdo-ultimate-2": "https://www.8bitdo.com/images/2025/ultimate-2-wireless/ultimate-2-wireless-black.png?00=",
            "c64-visual-compendium": "https://www.bitmapbooks.com/cdn/shop/products/DSCF5434_2000x1334.jpg?v=1652878121",
            "amiga-visual-compendium": "https://www.bitmapbooks.com/cdn/shop/products/DSCF8643_1800x1200.jpg?v=1652876481",
            "the-spectrum": "https://retrogames.biz/images/thespectrum/showcase/1.jpg"
        };
        const photoUrl = photos[entry.id];
        if (photoUrl) {
            const photo = createAffiliateLink(product, config, "affiliate-product-card__photo");
            if (photo) {
                photo.textContent = "";
                photo.setAttribute("aria-label", "View " + toSafeString(product.title) + " on Amazon UK (affiliate link)");
                const img = document.createElement("img");
                img.src = photoUrl;
                img.alt = toSafeString(product.title);
                img.width = 640;
                img.height = 360;
                img.loading = "lazy";
                img.decoding = "async";
                img.referrerPolicy = "no-referrer";
                img.addEventListener("error", () => photo.remove(), { once: true });
                photo.appendChild(img);
                article.appendChild(photo);
            }
        }
        cta.setAttribute("data-ccg-product-id", entry.id);
        cta.setAttribute("data-ccg-placement", "game-picks-button");
        cta.setAttribute("data-ccg-marketplace", "UK");
        article.append(topLine, heading);
        if (description.textContent) article.appendChild(description);
        article.appendChild(cta);
        return article;
    }

    function createDisclosure(config, className) {
        const wrapper = document.createElement("p");
        wrapper.className = className;
        wrapper.append(document.createTextNode(toSafeString(config?.account?.disclosure) || "As an Amazon Associate I earn from qualifying purchases."));

        const disclosureUrl = toSafeString(config?.account?.disclosureUrl);
        if (disclosureUrl) {
            wrapper.append(document.createTextNode(" "));
            const link = document.createElement("a");
            link.href = resolveSiteUrl(disclosureUrl);
            link.textContent = "Affiliate disclosure";
            wrapper.appendChild(link);
        }

        return wrapper;
    }

    function hideGameSection(section) {
        if (!section) return;
        section.hidden = true;
        section.setAttribute("aria-hidden", "true");
        section.classList.remove("affiliate-products-section--showcase", "is-hardware-open");

        const panel = section.querySelector("[data-hardware-panel]");
        if (panel) panel.hidden = true;
    }

    function positionGameSection(section) {
        if (!section || !section.parentElement) return;

        const communitySection = document.querySelector(".ccg-community-game-section");
        const discoverySection = document.getElementById("game-discovery-links");
        const relatedSection = document.querySelector(".game-section--related");
        const anchor = communitySection || discoverySection || relatedSection;

        if (!anchor || anchor.parentElement !== section.parentElement) return;
        if (anchor.nextElementSibling !== section) {
            anchor.insertAdjacentElement("afterend", section);
        }
    }

    function renderGameShowcase(config) {
        const section = document.getElementById(GAME_SECTION_ID);
        if (!section) return;

        if (config?.defaults?.enabled === false) {
            hideGameSection(section);
            return;
        }

        const system = resolveGameSystem(section);
        if (!system) {
            hideGameSection(section);
            return;
        }

        const groupId = resolveGameGroup(config, section);
        const group = getGroup(config, groupId);
        const entries = resolveGroupProducts(config, group);
        if (!group || !entries.length) {
            hideGameSection(section);
            return;
        }

        const grid = section.querySelector("#affiliate-products-grid");
        const title = section.querySelector(".affiliate-products-title");
        const intro = section.querySelector(".affiliate-products-disclosure");
        const toggle = section.querySelector("[data-hardware-toggle]");
        const panel = section.querySelector("[data-hardware-panel]");

        if (!grid || !panel) {
            hideGameSection(section);
            return;
        }

        grid.textContent = "";
        entries
            .map((entry) => createProductCard(entry, config))
            .filter(Boolean)
            .forEach((card) => grid.appendChild(card));

        if (!grid.children.length) {
            hideGameSection(section);
            return;
        }

        if (title) {
            title.textContent = "CCG Picks";
            title.title = toSafeString(group.heading) || "Compatible retro hardware";
        }
        if (intro) intro.textContent = toSafeString(group.intro) || "Optional Amazon affiliate recommendations matched to this system.";

        // Link to the curated shop rather than injecting extra product offers into every game.
        // Idempotent across repeated ccg:game-loaded events; existing accordion ownership stays unchanged.
        const header = section.querySelector(".ccg-hardware-accordion__header");
        if (header && !header.querySelector("[data-ccg-retro-shop-link]")) {
            const shop = document.createElement("a");
            shop.href = resolveSiteUrl("retro-shop.html");
            shop.className = "ccg-retro-shop-game-link";
            shop.setAttribute("data-ccg-retro-shop-link", "true");
            shop.textContent = "Browse more retro books, hardware & Evercade games";
            header.appendChild(shop);
        }

        section.querySelectorAll(".affiliate-products-legal").forEach((node) => node.remove());
        panel.appendChild(createDisclosure(config, "affiliate-products-legal"));

        section.classList.add("affiliate-products-section--showcase");
        section.classList.remove("is-hardware-open");
        section.hidden = false;
        section.removeAttribute("aria-hidden");
        section.setAttribute("aria-label", "CCG Picks - Amazon affiliate recommendations");

        panel.hidden = true;
        if (toggle) {
            toggle.hidden = false;
            toggle.disabled = false;
            toggle.setAttribute("aria-expanded", "false");
            const label = toggle.querySelector("span:first-child");
            if (label) label.textContent = "Amazon Picks";

            if (toggle.dataset.ccgAffiliateToggleBound !== "true") {
                toggle.dataset.ccgAffiliateToggleBound = "true";
                toggle.addEventListener("click", () => {
                    const expanded = toggle.getAttribute("aria-expanded") === "true";
                    const next = !expanded;
                    toggle.setAttribute("aria-expanded", String(next));
                    panel.hidden = !next;
                    section.classList.toggle("is-hardware-open", next);
                    if (label) label.textContent = next ? "Hide Amazon Picks" : "Amazon Picks";
                });
            }
        }

        positionGameSection(section);
        requestAnimationFrame(() => requestAnimationFrame(() => positionGameSection(section)));
        window.setTimeout(() => positionGameSection(section), 180);
    }

    function isWithinWindow(startValue, endValue) {
        const now = Date.now();
        const start = Date.parse(toSafeString(startValue));
        const end = Date.parse(toSafeString(endValue));
        if (Number.isFinite(start) && now < start) return false;
        if (Number.isFinite(end) && now > end) return false;
        return true;
    }

    function createHomeSpotlight(config, spotlight, product) {
        const section = document.createElement("section");
        section.className = "ccg-home-affiliate-spotlight ccg-chapter";
        section.setAttribute("data-ccg-home-affiliate-spotlight", "true");
        section.setAttribute("aria-labelledby", "ccg-home-a1200-title");

        const inner = document.createElement("div");
        inner.className = "ccg-home-affiliate-spotlight__inner";

        const copy = document.createElement("div");
        copy.className = "ccg-home-affiliate-spotlight__copy";

        const eyebrow = document.createElement("p");
        eyebrow.className = "ccg-home-affiliate-spotlight__eyebrow";
        eyebrow.textContent = toSafeString(spotlight.eyebrow) || "CCG HARDWARE SPOTLIGHT";

        const heading = document.createElement("h2");
        heading.className = "ccg-home-affiliate-spotlight__title";
        heading.id = "ccg-home-a1200-title";
        heading.textContent = toSafeString(spotlight.headline) || toSafeString(product.title);

        const body = document.createElement("p");
        body.className = "ccg-home-affiliate-spotlight__text";
        body.textContent = toSafeString(spotlight.copy) || toSafeString(product.description);

        const actions = document.createElement("div");
        actions.className = "ccg-home-affiliate-spotlight__actions";
        const cta = createAffiliateLink(product, config, "ccg-btn ccg-btn--neon ccg-home-affiliate-spotlight__cta");
        if (!cta) return null;
        actions.appendChild(cta);

        // First-party destination for all CCG Amazon collections and game-page picks.
        const shopLink = document.createElement("a");
        shopLink.className = "ccg-home-affiliate-spotlight__shop-link";
        shopLink.href = resolveSiteUrl("retro-shop.html");
        shopLink.setAttribute("aria-label", "Browse the Cheeky Commodore Gamer Retro Shop");
        shopLink.textContent = "MORE FROM AMAZON";
        actions.appendChild(shopLink);

        // Small first-party guide link alongside the existing Amazon actions.
        const detailsLink = document.createElement("a");
        detailsLink.className = "ccg-home-affiliate-spotlight__details-link";
        detailsLink.href = resolveSiteUrl("thea1200/");
        detailsLink.textContent = "MORE INFO";
        detailsLink.setAttribute("aria-label", "Read the CCG THEA1200 guide, features and included games");
        actions.appendChild(detailsLink);

        const legal = createDisclosure(config, "ccg-home-affiliate-spotlight__legal");
        copy.append(eyebrow, heading, body, actions, legal);

        // The product image/date panel is also a keyboard-accessible link.
        const releaseDateValue = Date.parse(toSafeString(product.releaseDate));
        if (!Number.isFinite(releaseDateValue)) return null;
        const releaseISO = new Date(releaseDateValue).toISOString().slice(0, 10);
        const release = document.createElement("a");
        release.className = "ccg-home-affiliate-spotlight__release";
        release.href = resolveSiteUrl("thea1200/");
        release.setAttribute("aria-label", "More information about THEA1200, its expected release and included games");

        const releaseMark = document.createElement("span");
        releaseMark.className = "ccg-home-affiliate-spotlight__machine";
        releaseMark.textContent = "A1200";
        releaseMark.setAttribute("aria-hidden", "true");

        const releaseKicker = document.createElement("span");
        releaseKicker.className = "ccg-home-affiliate-spotlight__release-kicker";
        releaseKicker.textContent = Date.now() < releaseDateValue ? "COMING" : "RELEASED";

        const releaseDate = document.createElement("time");
        releaseDate.className = "ccg-home-affiliate-spotlight__release-date";
        releaseDate.dateTime = releaseISO;
        releaseDate.textContent = releaseISO.split("-").reverse().join(" · ");

        const releaseName = document.createElement("span");
        releaseName.className = "ccg-home-affiliate-spotlight__release-name";
        releaseName.textContent = "THEA1200";

        release.append(releaseMark, releaseKicker, releaseDate, releaseName);
        inner.append(copy, release);
        section.appendChild(inner);
        return section;
    }

    function getShopCollectionUrl(entry, config) {
        const source = toSafeString(entry?.url);
        const approvedTag = toSafeString(config?.homepageRetroShop?.activeTag);
        if (!source || !approvedTag) return "";

        try {
            const url = new URL(source);
            if (url.protocol !== "https:" || url.hostname !== "www.amazon.co.uk") return "";
            if (!/^\/shop\/cheekycommodoregamer\/list\/[A-Z0-9]+$/.test(url.pathname)) return "";
            if (url.searchParams.get("tag") !== approvedTag) return "";
            return url.toString();
        } catch (_error) {
            return "";
        }
    }

    function createHomeRetroShop(config) {
        const promo = config?.homepageRetroShop;
        if (!Array.isArray(promo?.collections) || promo.collections.length !== 3) return null;

        const links = promo.collections.map((entry) => ({
            label: toSafeString(entry?.label),
            url: getShopCollectionUrl(entry, config)
        }));
        if (links.some((entry) => !entry.label || !entry.url)) return null;
        if (new Set(links.map((entry) => entry.url)).size !== links.length) return null;

        const section = document.createElement("section");
        section.className = "ccg-home-affiliate-spotlight ccg-home-affiliate-spotlight--retro-shop ccg-chapter";
        section.setAttribute("data-ccg-home-affiliate-spotlight", "true");
        section.setAttribute("data-ccg-home-spotlight-kind", "retro-shop");
        section.setAttribute("aria-labelledby", "ccg-home-retro-shop-title");

        const inner = document.createElement("div");
        inner.className = "ccg-home-affiliate-spotlight__inner";

        const copy = document.createElement("div");
        copy.className = "ccg-home-affiliate-spotlight__copy";

        const eyebrow = document.createElement("p");
        eyebrow.className = "ccg-home-affiliate-spotlight__eyebrow";
        eyebrow.textContent = "CCG AMAZON RETRO SHOP";

        const heading = document.createElement("h2");
        heading.id = "ccg-home-retro-shop-title";
        heading.className = "ccg-home-affiliate-spotlight__title";
        heading.textContent = "Explore the CCG Retro Shop";

        const description = document.createElement("p");
        description.className = "ccg-home-affiliate-spotlight__text";
        description.textContent = "Browse my selected Evercade games, retro hardware and Bitmap Books on Amazon UK, or explore all my recommended picks in the CCG Retro Shop.";

        const collections = document.createElement("div");
        collections.className = "ccg-home-retro-shop__links";
        links.forEach((entry) => {
            const link = document.createElement("a");
            link.className = "ccg-home-retro-shop__collection";
            link.href = entry.url;
            link.target = "_blank";
            link.rel = "sponsored nofollow noopener noreferrer";
            link.setAttribute("data-ccg-revenue-link", "amazon-influencer");
            link.setAttribute("aria-label", entry.label + " on Amazon UK (affiliate link, opens in a new tab)");
            link.textContent = entry.label;
            collections.appendChild(link);
        });

        const shopLink = document.createElement("a");
        shopLink.className = "ccg-home-affiliate-spotlight__shop-link ccg-home-retro-shop__browse";
        shopLink.href = resolveSiteUrl("retro-shop.html");
        shopLink.textContent = "BROWSE ALL CCG PICKS";

        copy.append(eyebrow, heading, description, collections, shopLink, createDisclosure(config, "ccg-home-affiliate-spotlight__legal"));
        inner.appendChild(copy);
        section.appendChild(inner);
        return section;
    }

    function renderHomeSpotlight(config) {
        if (document.documentElement.getAttribute("data-ccg-page") !== "home") return;
        lastHomeConfig = config;

        const existing = document.querySelector(HOME_SPOTLIGHT_SELECTOR);
        // The canonical homepage already owns its permanent shop route.
        // Never replace retired hardware space with a second advertisement.
        if (document.querySelector("section.ccg-thea1200-home") || document.querySelector("section.ccg-amazon-home-promo") || document.querySelector("section.home-discovery-shops")) {
            existing?.remove();
            return;
        }
        const hero = document.querySelector(".home-hero");
        const promo = config?.homepageRetroShop;
        const switchAt = Date.parse(toSafeString(promo?.start));

        // Explicit UTC boundary: read from the retailer-estimate switch date in the catalogue.
        // Never reinstate the A1200 promotion after the shop switch.
        if (Number.isFinite(switchAt) && Date.now() >= switchAt) {
            if (existing?.getAttribute("data-ccg-home-spotlight-kind") === "retro-shop") return;
            const replacement = promo?.enabled ? createHomeRetroShop(config) : null;
            existing?.remove();
            if (replacement && hero?.parentElement) hero.insertAdjacentElement("afterend", replacement);
            return;
        }

        const spotlight = config?.homepageSpotlight;
        if (!spotlight?.enabled || !isWithinWindow(spotlight.start, spotlight.end)) {
            existing?.remove();
            return;
        }

        const product = getProduct(config, spotlight.product);
        if (!product || !validateAffiliateUrl(product.url, config.account)) {
            existing?.remove();
            return;
        }
        if (existing) return;

        const section = createHomeSpotlight(config, spotlight, product);
        if (!section || !hero?.parentElement) return;
        hero.insertAdjacentElement("afterend", section);
    }

    function armHomeShopSwitch(config) {
        if (document.documentElement.getAttribute("data-ccg-page") !== "home") return;
        if (homeSwitchTimer !== null) window.clearTimeout(homeSwitchTimer);
        homeSwitchTimer = null;
        if (document.querySelector("section.ccg-thea1200-home") || document.querySelector("section.ccg-amazon-home-promo") || document.querySelector("section.home-discovery-shops")) return;

        const switchAt = Date.parse(toSafeString(config?.homepageRetroShop?.start));
        const remaining = switchAt - Date.now();
        if (!Number.isFinite(switchAt) || remaining <= 0) return;

        // Check daily rather than relying on a multi-week browser timer.
        homeSwitchTimer = window.setTimeout(() => {
            homeSwitchTimer = null;
            renderHomeSpotlight(config);
            armHomeShopSwitch(config);
        }, Math.min(remaining + 25, 24 * 60 * 60 * 1000));
    }

    function getRenderContextKey() {
        if (document.documentElement.getAttribute("data-ccg-page") === "home") {
            return "home";
        }

        const section = document.getElementById(GAME_SECTION_ID);
        if (!section) return "";

        const system = resolveGameSystem(section);
        if (!system) return "";

        const slug = resolveGameSlug(section) || "unknown";
        return `game:${slug}:${normaliseKey(system)}`;
    }

    async function renderAll() {
        const renderContextKey = getRenderContextKey();
        if (!renderContextKey || renderContextKey === lastRenderedContextKey) return;

        // Do not fetch the affiliate catalogue or inject its stylesheet until
        // the page has a real home/game rendering target. Single-game metadata
        // is populated before ccg:game-loaded, so this keeps affiliate work off
        // the initial critical path without removing the feature.
        ensureStylesheet();
        try {
            const config = await loadConfig();
            renderGameShowcase(config);
            renderHomeSpotlight(config);
            armHomeShopSwitch(config);
            lastRenderedContextKey = renderContextKey;
        } catch (_error) {
            hideGameSection(document.getElementById(GAME_SECTION_ID));
        }
    }

    function scheduleRender() {
        if (renderTimer !== null) return;
        renderTimer = window.setTimeout(() => {
            renderTimer = null;
            void renderAll();
        }, 0);
    }

    if (document.readyState === "complete") {
        scheduleRender();
    } else {
        document.addEventListener("DOMContentLoaded", scheduleRender, { once: true });
    }

    window.addEventListener("load", scheduleRender, { once: true });
    window.addEventListener("ccg:game-loaded", scheduleRender);
    // Resynchronise a tab returning from sleep or the back/forward cache.
    function refreshHomeShopAfterResume() {
        if (!lastHomeConfig) return;
        renderHomeSpotlight(lastHomeConfig);
        armHomeShopSwitch(lastHomeConfig);
    }
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) refreshHomeShopAfterResume();
    });
    window.addEventListener("pageshow", refreshHomeShopAfterResume);
})();
