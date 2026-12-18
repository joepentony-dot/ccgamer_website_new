/* Homepage-only discovery rotation. The first visit is an actual selection,
   not a preparation for the next tab. No new catalogue or remote libraries. */
(function () {
    "use strict";
    if (window.CCG_ARCHIVE_PULSE_RANDOMIZER_READY) return;
    window.CCG_ARCHIVE_PULSE_RANDOMIZER_READY = true;
    const pulse = document.querySelector('[data-ccg-static-pulse="true"]');
    if (!pulse || document.documentElement.getAttribute("data-ccg-page") !== "home") return;
    const key = "ccgArchivePulseHistoryV3";
    const types = ["game-of-the-day", "archive-pick"];
    const cards = types.map(type => pulse.querySelector('[data-ccg-archive-pulse="' + type + '"]'));
    const feature = pulse.querySelector('[data-ccg-archive-pulse="zzap-feature"]');
    const featureImage = feature?.querySelector(".home-discovery-feature-thumb");
    const button = pulse.querySelector("[data-ccg-pulse-shuffle]");
    const status = pulse.querySelector("[data-ccg-pulse-status]");
    if (cards.some(card => !card) || !feature || !button) return;
    const slug = value => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
    const current = () => cards.map(card => new URL(card.href, location.href).pathname.split("/")[2]).filter(slug);
    const currentFeature = () => new URL(feature.href, location.href).pathname.split("/")[2];
    let memory = {games:[],zzap:""};
    let dataPromise, busy = false;
    const previous = () => {
        try {
            const value = JSON.parse(localStorage.getItem(key) || "null");
            if (value && Array.isArray(value.games)) return {games:value.games.filter(slug).slice(0,2),zzap:slug(value.zzap)?value.zzap:""};
        } catch (_) {}
        return memory;
    };
    const remember = (games, zzap) => {
        memory = {games:games.slice(0,2),zzap};
        try {localStorage.setItem(key,JSON.stringify(memory));} catch (_) {}
    };
    const index = length => {
        if (length <= 1) return 0;
        try {const v=new Uint32Array(1);crypto.getRandomValues(v);return v[0]%length;}catch(_){return Math.floor(Math.random()*length);}
    };
    const imagePath = value => {
        if (typeof value !== "string") return "";
        const candidate = "/" + value.replace(/^\/+/,"");
        return /^\/resources\/images\/thumbnails\/all\/[a-zA-Z0-9_.% -]+\.(?:jpg|jpeg|png|webp)$/i.test(candidate) && !candidate.includes("..") ? candidate : "";
    };
    const list = value => Array.isArray(value)?value:typeof value==="string"?[value]:[];
    // Both homepage consumers need the same authoritative catalogue. Share the
    // in-flight request and parsed result; a failed request can be retried.
    const get = async (url) => {
        const r=await fetch(url,{cache:"force-cache",credentials:"same-origin",priority:"low"});
        if(!r.ok)throw Error(url+" "+r.status);
        return r.json();
    };
    let cataloguePromise;
    const loadCatalogue = () => {
        if (!cataloguePromise) cataloguePromise = get("/games/games.json").then(games=>{
            if(!Array.isArray(games))throw Error("Invalid catalogue");
            return games;
        }).catch(error=>{cataloguePromise=null;throw error;});
        return cataloguePromise;
    };
    window.ccgLoadHomeCatalogue = loadCatalogue;
    const load = async () => {
        if (!dataPromise) dataPromise = (async () => {
            const [games,specials] = await Promise.all([loadCatalogue(),get("/data/retro-specials.json").catch(()=>[])]);
            const seen=new Set();
            const entries=(Array.isArray(games)?games:[]).filter(g=>{
                if(!slug(g?.slug)||typeof g.title!=="string"||!imagePath(g.thumbnail)||seen.has(g.slug))return false;
                seen.add(g.slug);return true;
            });
            const zzap=(Array.isArray(specials)?specials:[]).filter(g=>slug(g?.slug)&&typeof g.title==="string"&&/zzap/i.test(g.title));
            if(entries.length<2)throw Error("Insufficient discovery entries");
            return {games:entries,zzap};
        })().catch(error=>{dataPromise=null;throw error;});
        return dataPromise;
    };
    function choose(games, exclude) {
        let pool=games.filter(game=>!exclude.has(game.slug));
        if(pool.length<2) pool=games.filter(game=>!current().includes(game.slug));
        if(pool.length<2) pool=games.slice();
        const first=pool.splice(index(pool.length),1)[0];
        return [first,pool[index(pool.length)]];
    }
    function render(card,game) {
        const name=card.querySelector(".ccg-archive-pulse__name");
        const meta=card.querySelector(".ccg-archive-pulse__meta");
        const image=card.querySelector(".ccg-archive-pulse__thumb");
        card.href="/games/"+game.slug+"/";
        name.textContent=game.title;
        meta.textContent=[game.system,game.year,list(game.credits?.publisher || game.publisher)[0],list(game.genres||game.genre)[0]].filter(Boolean).join(" · ");
        // Preserve the reserved image box even on a broken thumbnail.
        image.classList.remove("is-missing");
        image.onerror=()=>image.classList.add("is-missing");
        image.fetchPriority="low";
        image.src=imagePath(game.thumbnail);
        image.alt="";
    }
    if(featureImage){
        featureImage.addEventListener("error",()=>featureImage.classList.add("is-missing"));
        if(featureImage.complete&&!featureImage.naturalWidth)featureImage.classList.add("is-missing");
    }
    for(const card of cards){
        const image=card.querySelector(".ccg-archive-pulse__thumb");
        image.addEventListener("error",()=>image.classList.add("is-missing"));
        if(image.complete&&!image.naturalWidth) image.classList.add("is-missing");
    }
    async function rotate(announce=false) {
        if(busy)return;
        busy=true;button.disabled=true;
        try {
            const data=await load();
            const old=previous();
            const picks=choose(data.games,new Set([...old.games,...current()]));
            cards.forEach((card,i)=>render(card,picks[i]));
            const features=data.zzap.filter(g=>g.slug!==old.zzap&&g.slug!==currentFeature());
            const zzap=features.length?features[index(features.length)]:data.zzap[index(data.zzap.length)];
            if(zzap){
                feature.href="/retro-specials/"+zzap.slug+"/";
                feature.querySelector(".ccg-archive-pulse__name").textContent=zzap.title;
                feature.querySelector(".ccg-archive-pulse__meta").textContent=zzap.summary||"Explore Zzap!64 magazine history.";
                if(featureImage){
                    const thumbnail=typeof zzap.thumbnail==="string"&&/^https:\/\/img\.youtube\.com\/vi\/[A-Za-z0-9_-]{11}\/hqdefault\.jpg$/.test(zzap.thumbnail)?zzap.thumbnail:"";
                    if(thumbnail){featureImage.classList.remove("is-missing");featureImage.fetchPriority="low";featureImage.src=thumbnail;}
                    else {featureImage.classList.add("is-missing");featureImage.removeAttribute("src");}
                }
            }
            remember(picks.map(g=>g.slug),currentFeature());
            pulse.dataset.ccgEveryVisitRandomized="true";
            window.dispatchEvent(new Event("ccg:home-discovery-rotated"));
            if(status)status.textContent=announce?"Two new games selected.":"";
        } catch(error) {
            if(status)status.textContent=announce?"Unable to load more games. Try again online.":"";
            console.warn("[ccg-archive-pulse-randomizer] Keeping available archive picks",error);
        } finally {busy=false;button.disabled=false;}
    }
    button.addEventListener("click",()=>void rotate(true));
    window.addEventListener("pageshow",event=>{if(event.persisted)void rotate();});
    void rotate();
})();
