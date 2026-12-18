const UNIT_CONFIG = {
    g:  { base: "g",  rate: 1,    options: ["g", "kg"] },
    kg: { base: "g",  rate: 1000, options: ["g", "kg"] },
    ml: { base: "ml", rate: 1,    options: ["ml", "L"] },
    L:  { base: "ml", rate: 1000, options: ["ml", "L"] },
    個: { base: "個", rate: 1,    options: ["個"] }
};

let items = [];
let heroId = null;
let targetId = null;
let prevRank1Id = null;
let nextId = 1;

// パーティクル演出
const canvas = document.getElementById("fxCanvas");
const ctx = canvas.getContext("2d");
let particles = [];

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

function spawnBurst(x, y, mode = "pop") {
    const colors = mode === "crown"
        ? ["#f59e0b", "#fbbf24", "#f97316", "#fb7185", "#34d399"]
        : ["#fb923c", "#f43f5e", "#facc15", "#fdba74"];
    const count = mode === "crown" ? 32 : 14;

    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = (mode === "crown" ? 4 : 2.5) + Math.random() * 4.5;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - (mode === "crown" ? 3 : 1.5),
            size: 5 + Math.random() * 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            alpha: 1,
            rotation: Math.random() * 360,
            vRot: (Math.random() - 0.5) * 12,
            shape: Math.random() > 0.4 ? "circle" : "rect"
        });
    }
}

function animateParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        p.alpha -= 0.025;
        p.rotation += p.vRot;

        if (p.alpha <= 0) {
            particles.splice(i, 1);
            continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
            ctx.beginPath();
            ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        }
        ctx.restore();
    }
    requestAnimationFrame(animateParticles);
}
animateParticles();

function init() {
    items = [
        createItemData("商品A", "g"),
        createItemData("商品B", "g")
    ];
    render();
}

function createItemData(defaultName, unit) {
    return {
        id: nextId++,
        name: "",
        defaultName,
        taxRate: 1.0,
        price: "",
        quantity: "",
        unit
    };
}

function clamp7Digits(val) {
    const str = String(val).replace(/[^\d.]/g, "");
    const digitsOnly = str.replace(/\./g, "");
    if (digitsOnly.length <= 7) return str;
    return str.slice(0, 7);
}

function calculateMetrics(item) {
    const rawPrice = parseFloat(item.price);
    const qty = parseFloat(item.quantity);
    if (isNaN(rawPrice) || isNaN(qty) || rawPrice <= 0 || qty <= 0) {
        return null;
    }
    const taxIncludedPrice = rawPrice * item.taxRate;
    const conf = UNIT_CONFIG[item.unit];
    const baseQty = qty * conf.rate;
    const unitPrice = taxIncludedPrice / baseQty;

    return {
        baseUnit: conf.base,
        baseQty,
        taxIncludedPrice,
        unitPrice
    };
}

function computeRankings() {
    const validItems = items
        .map(item => ({ item, metrics: calculateMetrics(item) }))
        .filter(entry => entry.metrics !== null);

    validItems.sort((a, b) => a.metrics.unitPrice - b.metrics.unitPrice);

    const rankMap = new Map();
    validItems.forEach((entry, index) => {
        rankMap.set(entry.item.id, {
            rank: index + 1,
            metrics: entry.metrics
        });
    });

    if (validItems.length >= 2) {
        const currentRank1Id = validItems[0].item.id;
        if (currentRank1Id !== prevRank1Id) {
            prevRank1Id = currentRank1Id;
            const cardEl = document.querySelector(`.item-card[data-id="${currentRank1Id}"]`);
            if (cardEl) {
                const rect = cardEl.getBoundingClientRect();
                spawnBurst(rect.left + rect.width / 2, rect.top + 24, "crown");
            }
        }
    } else {
        prevRank1Id = null;
    }

    if (validItems.length >= 2) {
        const validIds = validItems.map(v => v.item.id);
        if (!validIds.includes(heroId)) {
            heroId = validItems[0].item.id;
        }
        if (!validIds.includes(targetId) || targetId === heroId) {
            const fallback = validItems.find(v => v.item.id !== heroId);
            targetId = fallback ? fallback.item.id : null;
        }
    } else {
        heroId = validItems.length === 1 ? validItems[0].item.id : null;
        targetId = null;
    }

    return { validItems, rankMap };
}

function triggerCardJelly(cardEl, clientX, clientY) {
    cardEl.classList.remove("jelly-pop");
    void cardEl.offsetWidth;
    cardEl.classList.add("jelly-pop");
    if (clientX && clientY) spawnBurst(clientX, clientY, "pop");
}

function setAsHero(clickedId, event, rankMap) {
    const cardEl = document.querySelector(`.item-card[data-id="${clickedId}"]`);
    if (cardEl) triggerCardJelly(cardEl, event.clientX, event.clientY);

    if (!rankMap.has(clickedId) || clickedId === heroId) return;

    if (heroId !== null && rankMap.has(heroId)) {
        targetId = heroId;
    }
    heroId = clickedId;
    updateCardsUI(rankMap);
}

function setAsTarget(clickedId, event, rankMap) {
    const cardEl = document.querySelector(`.item-card[data-id="${clickedId}"]`);
    if (cardEl) triggerCardJelly(cardEl, event.clientX, event.clientY);

    if (!rankMap.has(clickedId) || clickedId === heroId) return;

    targetId = clickedId;
    updateCardsUI(rankMap);
}

function render() {
    const listEl = document.getElementById("itemsList");
    const globalUnit = document.getElementById("globalUnit").value;
    const unitOptions = UNIT_CONFIG[globalUnit].options;

    listEl.className = items.length <= 2 ? "items-grid count-2" : "items-grid count-multi";
    listEl.innerHTML = "";

    items.forEach(item => {
        if (!unitOptions.includes(item.unit)) {
            item.unit = unitOptions[0];
        }

        const card = document.createElement("div");
        card.className = "item-card";
        card.dataset.id = item.id;

        card.innerHTML = `
            <div>
                <div class="card-top">
                    <div class="badges-wrap">
                        <span class="rank-badge" id="rank-badge-${item.id}">未入力</span>
                        <span id="role-tag-${item.id}"></span>
                    </div>
                    ${items.length > 2 ? `<button type="button" class="btn-delete" title="削除">✕</button>` : ""}
                </div>

                <input type="text" class="input-name" placeholder="${item.defaultName}" value="${item.name}">

                <div class="tax-toggle">
                    <button type="button" class="tax-btn ${item.taxRate === 1.0 ? "active" : ""}" data-tax="1.0">税込</button>
                    <button type="button" class="tax-btn ${item.taxRate === 1.08 ? "active" : ""}" data-tax="1.08">税抜8%</button>
                    <button type="button" class="tax-btn ${item.taxRate === 1.1 ? "active" : ""}" data-tax="1.1">税抜10%</button>
                </div>

                <div class="calc-inputs-row">
                    <div class="input-group">
                        <label>価格</label>
                        <div class="input-box">
                            <input type="number" inputmode="decimal" class="input-price" placeholder="298" value="${item.price}">
                            <span>円</span>
                        </div>
                    </div>
                    <div class="input-group">
                        <label>内容量・個数</label>
                        <div class="input-box">
                            <input type="number" inputmode="decimal" class="input-qty" placeholder="500" value="${item.quantity}">
                            <select class="select-unit">
                                ${unitOptions.map(u => `<option value="${u}" ${item.unit === u ? "selected" : ""}>${u}</option>`).join("")}
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card-footer">
                <div class="unit-price-row" id="unit-price-${item.id}">
                    <span>1gあたり</span>
                    <strong>---</strong>
                </div>
                <div class="hero-compare-slot is-standby" id="compare-slot-${item.id}"></div>
            </div>
        `;

        const stopProp = e => e.stopPropagation();

        const nameInput = card.querySelector(".input-name");
        nameInput.addEventListener("click", stopProp);
        nameInput.addEventListener("input", e => {
            item.name = e.target.value;
            refreshState();
        });

        card.querySelectorAll(".tax-btn").forEach(btn => {
            btn.addEventListener("click", e => {
                e.stopPropagation();
                item.taxRate = parseFloat(btn.dataset.tax);
                card.querySelectorAll(".tax-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                triggerCardJelly(card, e.clientX, e.clientY);
                refreshState();
            });
        });

        const priceInput = card.querySelector(".input-price");
        priceInput.addEventListener("click", stopProp);
        priceInput.addEventListener("input", e => {
            const clamped = clamp7Digits(e.target.value);
            if (clamped !== e.target.value) e.target.value = clamped;
            item.price = clamped;
            refreshState();
        });

        const qtyInput = card.querySelector(".input-qty");
        qtyInput.addEventListener("click", stopProp);
        qtyInput.addEventListener("input", e => {
            const clamped = clamp7Digits(e.target.value);
            if (clamped !== e.target.value) e.target.value = clamped;
            item.quantity = clamped;
            refreshState();
        });

        const unitSelect = card.querySelector(".select-unit");
        unitSelect.addEventListener("click", stopProp);
        unitSelect.addEventListener("change", e => {
            item.unit = e.target.value;
            render();
        });

        const delBtn = card.querySelector(".btn-delete");
        if (delBtn) {
            delBtn.addEventListener("click", e => {
                e.stopPropagation();
                items = items.filter(i => i.id !== item.id);
                render();
            });
        }

        card.addEventListener("click", e => {
            const { rankMap } = computeRankings();
            setAsHero(item.id, e, rankMap);
        });

        listEl.appendChild(card);
    });

    refreshState();
}

function refreshState() {
    const { rankMap } = computeRankings();
    updateCardsUI(rankMap);
}

function updateCardsUI(rankMap) {
    const canCompare = heroId && targetId && rankMap.has(heroId) && rankMap.has(targetId);
    let heroSlotHTML = "";
    let heroSlotClass = "hero-compare-slot is-standby";

    if (canCompare) {
        const targetItem = items.find(i => i.id === targetId);
        const heroMetrics = rankMap.get(heroId).metrics;
        const targetMetrics = rankMap.get(targetId).metrics;
        const targetName = targetItem.name.trim() || targetItem.defaultName;

        const diffPerUnit = targetMetrics.unitPrice - heroMetrics.unitPrice;
        const totalSaving = diffPerUnit * targetMetrics.baseQty;

        const absDiff = Math.abs(diffPerUnit);
        const formattedDiff = absDiff < 1 ? absDiff.toFixed(2) : absDiff.toFixed(1);
        const formattedTotal = Math.round(Math.abs(totalSaving)).toLocaleString();

        if (absDiff < 0.0001) {
            heroSlotClass = "hero-compare-slot is-even";
            heroSlotHTML = `<div class="slot-main-line">✨ ${targetName}と同単価</div>`;
        } else if (diffPerUnit > 0) {
            heroSlotClass = "hero-compare-slot is-cheaper";
            heroSlotHTML = `
                <div class="slot-main-line">🎉 1${heroMetrics.baseUnit}あたり ${formattedDiff}円 安い</div>
                <div class="slot-sub-line">${targetName}と同量で<strong>約${formattedTotal}円お得</strong></div>
            `;
        } else {
            heroSlotClass = "hero-compare-slot is-pricier";
            heroSlotHTML = `
                <div class="slot-main-line">1${heroMetrics.baseUnit}あたり ${formattedDiff}円 割高</div>
                <div class="slot-sub-line">${targetName}と同量で<strong>約${formattedTotal}円高め</strong></div>
            `;
        }
    }

    items.forEach(item => {
        const card = document.querySelector(`.item-card[data-id="${item.id}"]`);
        if (!card) return;

        const badge = document.getElementById(`rank-badge-${item.id}`);
        const roleTag = document.getElementById(`role-tag-${item.id}`);
        const unitDisplay = document.getElementById(`unit-price-${item.id}`);
        const compareSlot = document.getElementById(`compare-slot-${item.id}`);

        card.classList.remove("rank-1", "is-hero", "is-target");
        roleTag.innerHTML = "";

        if (rankMap.has(item.id)) {
            const { rank, metrics } = rankMap.get(item.id);
            badge.textContent = rank === 1 ? "👑 1位" : `${rank}位`;
            if (rank === 1) card.classList.add("rank-1");

            const formattedUnit = metrics.unitPrice < 10
                ? metrics.unitPrice.toFixed(2)
                : metrics.unitPrice.toFixed(1);
            const taxNote = item.taxRate > 1 ? " (税込)" : "";
            unitDisplay.innerHTML = `<span>1${metrics.baseUnit}あたり${taxNote}</span><strong>${formattedUnit}円</strong>`;

            if (item.id === heroId && canCompare) {
                card.classList.add("is-hero");
                roleTag.innerHTML = `<span class="tag-hero">主役</span>`;
                compareSlot.className = heroSlotClass;
                compareSlot.innerHTML = heroSlotHTML;
            } else {
                if (item.id === targetId && canCompare) {
                    card.classList.add("is-target");
                    roleTag.innerHTML = `<span class="tag-target">比較相手</span>`;
                }
                compareSlot.className = "hero-compare-slot is-standby";
                compareSlot.innerHTML = `
                    <div class="switch-actions">
                        <button type="button" class="switch-btn btn-set-hero">タップで主役に切り替え</button>
                        <button type="button" class="switch-btn btn-set-target ${item.id === targetId ? "active-target" : ""}">タップで比較相手に切り替え</button>
                    </div>
                `;

                compareSlot.querySelector(".btn-set-hero").addEventListener("click", e => {
                    e.stopPropagation();
                    setAsHero(item.id, e, rankMap);
                });
                compareSlot.querySelector(".btn-set-target").addEventListener("click", e => {
                    e.stopPropagation();
                    setAsTarget(item.id, e, rankMap);
                });
            }
        } else {
            const baseUnit = UNIT_CONFIG[item.unit].base;
            badge.textContent = "未入力";
            unitDisplay.innerHTML = `<span>1${baseUnit}あたり</span><strong>---</strong>`;
            compareSlot.className = "hero-compare-slot is-standby";
            compareSlot.textContent = "価格と量を入力";
        }
    });
}

document.getElementById("addItemBtn").addEventListener("click", e => {
    const label = String.fromCharCode(65 + (items.length % 26));
    const globalUnit = document.getElementById("globalUnit").value;
    const defaultUnit = UNIT_CONFIG[globalUnit].options[0];
    items.push(createItemData(`商品${label}`, defaultUnit));
    spawnBurst(e.clientX, e.clientY, "pop");
    render();
});

document.getElementById("globalUnit").addEventListener("change", () => {
    render();
});

document.getElementById("resetBtn").addEventListener("click", e => {
    nextId = 1;
    heroId = null;
    targetId = null;
    prevRank1Id = null;
    spawnBurst(e.clientX, e.clientY, "pop");
    init();
});

init();
