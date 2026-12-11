(function () {
  const TIERS = [
    { key: "super", label: "激推", color: "#d83a34", soft: "#fdeceb" },
    { key: "strong", label: "次推", color: "#d28714", soft: "#fff3d8" },
    { key: "normal", label: "好感", color: "#2577b9", soft: "#e7f1fb" },
  ];

  const ASSET_VERSION = "20261211";
  const QR_IMAGE_SRC = `./assets/oshi-qr.png?v=${ASSET_VERSION}`;
  const STATIC_DATA_SRC = `./data/operators.js?v=${ASSET_VERSION}`;
  const STORAGE_KEY = "arknights-oshi-selection-v1";
  const GENERATOR_ID_STORAGE_KEY = "arknights-oshi-generator-id-v1";
  const PROFESSION_ORDER = ["先锋", "近卫", "重装", "狙击", "术师", "医疗", "辅助", "特种"];
  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  const storedSelection = loadStoredSelection();

  const state = {
    operators: [],
    operatorMap: new Map(),
    activeTier: "super",
    filters: {
      rarity: "all",
      profession: "all",
    },
    picks: storedSelection.picks,
    order: storedSelection.order,
    generatorId: loadGeneratorId(),
    generatedUrl: "",
    pointerDrag: null,
    catalogImageBatch: 0,
  };

  const el = {
    totalPicked: document.getElementById("total-picked"),
    visibleCount: document.getElementById("visible-count"),
    tierSwitch: document.getElementById("tier-switch"),
    rarityFilters: document.getElementById("rarity-filters"),
    professionFilters: document.getElementById("profession-filters"),
    catalogSummary: document.getElementById("catalog-summary"),
    operatorGrid: document.getElementById("operator-grid"),
    selectionTable: document.getElementById("selection-table"),
    clearSelection: document.getElementById("clear-selection"),
    generateImage: document.getElementById("generate-image"),
    downloadImage: document.getElementById("download-image"),
    imageOutput: document.getElementById("image-output"),
    generatedPreview: document.getElementById("generated-preview"),
    imageModal: document.getElementById("image-modal"),
    imageModalBackdrop: document.getElementById("image-modal-backdrop"),
    imageModalClose: document.getElementById("image-modal-close"),
    imageModalPreview: document.getElementById("image-modal-preview"),
    generatorIdInput: document.getElementById("generator-id-input"),
    statusText: document.getElementById("status-text"),
  };

  init().catch((error) => {
    console.error(error);
    document.body.innerHTML = `<main class="oshi-fatal">页面启动失败：${escapeHtml(error.message || "未知错误")}</main>`;
  });

  async function init() {
    setStatus("正在加载干员数据...");
    const payload = await loadCatalogPayload();
    state.operators = normalizeOperators(payload.operators || []);
    state.operatorMap = new Map(state.operators.map((operator) => [operator.id, operator]));
    migrateLegacySelection();
    state.order = buildOrderFromPicks(state.picks, state.order);
    prunePicks();
    bindEvents();
    el.generatorIdInput.value = state.generatorId;
    renderFilters();
    renderAll();
    setStatus(`已载入 ${state.operators.length} 名单位。`);
  }

  async function loadCatalogPayload() {
    // The deployable site always loads the bundled catalog, never a server API.
    return loadBundledCatalogPayload();
  }

  async function loadBundledCatalogPayload() {
    if (window.__ARKNIGHTS_DATA__) {
      return window.__ARKNIGHTS_DATA__;
    }

    await loadScript(STATIC_DATA_SRC);
    if (window.__ARKNIGHTS_DATA__) {
      return window.__ARKNIGHTS_DATA__;
    }
    throw new Error("找不到干员数据。");
  }

  function normalizeOperators(operators) {
    return operators
      .map((operator, index) => {
        const rarityValue = Number(operator.rarityValue || String(operator.rarityText || "").replace(/\D/g, "")) || 0;
        return {
          id: String(operator.id || `operator-${index}`),
          name: String(operator.name || "").trim(),
          profession: String(operator.profession || "未知").trim(),
          rarityText: operator.rarityText || (rarityValue ? `${rarityValue}星` : "未知"),
          rarityValue,
          avatar: withAssetVersion(operator.avatarSmall || operator.avatar || operator.defaultImage || ""),
          sourceAvatar: withAssetVersion(operator.avatar || operator.defaultImage || ""),
          order: index,
        };
      })
      .filter((operator) => operator.name && operator.avatar)
      .sort(compareOperators);
  }

  function compareOperators(a, b) {
    if (b.rarityValue !== a.rarityValue) {
      return b.rarityValue - a.rarityValue;
    }
    const professionDelta = professionRank(a.profession) - professionRank(b.profession);
    if (professionDelta !== 0) {
      return professionDelta;
    }
    return collator.compare(a.name, b.name);
  }

  function professionRank(profession) {
    const index = PROFESSION_ORDER.indexOf(profession);
    return index === -1 ? PROFESSION_ORDER.length : index;
  }

  function bindEvents() {
    el.tierSwitch.addEventListener("click", (event) => {
      const button = event.target.closest("[data-tier]");
      if (!button) {
        return;
      }
      state.activeTier = button.dataset.tier;
      renderTierSwitch();
      renderCatalog();
    });

    el.rarityFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter-value]");
      if (!button) {
        return;
      }
      state.filters.rarity = button.dataset.filterValue;
      renderAll();
    });

    el.professionFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-filter-value]");
      if (!button) {
        return;
      }
      state.filters.profession = button.dataset.filterValue;
      renderAll();
    });

    el.operatorGrid.addEventListener("click", (event) => {
      const tile = event.target.closest("[data-operator]");
      if (!tile) {
        return;
      }
      toggleOperator(tile.dataset.operator);
    });

    el.operatorGrid.addEventListener("error", handleImageFallback, true);
    el.selectionTable.addEventListener("error", handleImageFallback, true);

    el.selectionTable.addEventListener("click", (event) => {
      const removeButton = event.target.closest("[data-remove-operator]");
      if (!removeButton) {
        return;
      }
      removePick(removeButton.dataset.removeOperator);
      persistAndRender();
    });

    el.selectionTable.addEventListener("dragstart", (event) => {
      const chip = event.target.closest("[data-drag-operator]");
      if (!chip) {
        return;
      }
      clearDropIndicator();
      chip.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", JSON.stringify({ operatorName: chip.dataset.dragOperator, tierKey: chip.dataset.tier }));
    });

    el.selectionTable.addEventListener("dragend", (event) => {
      const chip = event.target.closest("[data-drag-operator]");
      if (chip) {
        chip.classList.remove("is-dragging");
      }
      clearDropIndicator();
    });

    el.selectionTable.addEventListener("dragover", (event) => {
      const list = event.target.closest("[data-tier-list]");
      if (!list) {
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      const targetChip = event.target.closest("[data-drag-operator]");
      const insertAfter =
        Boolean(targetChip) && event.clientX > targetChip.getBoundingClientRect().left + targetChip.getBoundingClientRect().width / 2;
      showDropIndicator({ list, targetChip, insertAfter });
    });

    el.selectionTable.addEventListener("drop", (event) => {
      const list = event.target.closest("[data-tier-list]");
      if (!list) {
        return;
      }
      event.preventDefault();
      const payload = parseDragPayload(event.dataTransfer.getData("text/plain"));
      if (!payload || payload.tierKey !== list.dataset.tierList) {
        return;
      }
      const targetChip = event.target.closest("[data-drag-operator]");
      const insertAfter =
        Boolean(targetChip) && event.clientX > targetChip.getBoundingClientRect().left + targetChip.getBoundingClientRect().width / 2;
      clearDropIndicator();
      reorderPickWithinTier(payload.tierKey, payload.operatorName, targetChip?.dataset.dragOperator || "", insertAfter);
    });

    el.selectionTable.addEventListener("pointerdown", (event) => {
      const chip = event.target.closest("[data-drag-operator]");
      if (!chip || event.target.closest("[data-remove-operator]")) {
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      state.pointerDrag = {
        chip,
        operatorName: chip.dataset.dragOperator,
        tierKey: chip.dataset.tier,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        dragging: false,
      };
      chip.setPointerCapture?.(event.pointerId);
    });

    el.selectionTable.addEventListener("pointermove", (event) => {
      const drag = state.pointerDrag;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.dragging && Math.hypot(dx, dy) < 8) {
        return;
      }
      drag.dragging = true;
      drag.chip.classList.add("is-dragging");
      drag.chip.style.transform = `translate(${dx}px, ${dy}px)`;
      showDropIndicator(getPointerDropTarget(event.clientX, event.clientY, drag.chip, drag.tierKey));
      event.preventDefault();
    });

    el.selectionTable.addEventListener("pointerup", (event) => {
      finishPointerDrag(event);
    });

    el.selectionTable.addEventListener("pointercancel", (event) => {
      finishPointerDrag(event);
    });

    el.clearSelection.addEventListener("click", () => {
      state.picks = {};
      state.order = buildOrderFromPicks(state.picks);
      clearGeneratedImage();
      persistAndRender();
    });

    el.generateImage.addEventListener("click", () => {
      generateImage();
    });

    el.generatorIdInput.addEventListener("input", () => {
      state.generatorId = el.generatorIdInput.value;
      saveGeneratorId();
    });

    el.generatedPreview.addEventListener("click", () => {
      openImageModal();
    });

    el.generatedPreview.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openImageModal();
      }
    });

    el.imageModalBackdrop.addEventListener("click", () => {
      closeImageModal();
    });

    el.imageModalClose.addEventListener("click", () => {
      closeImageModal();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !el.imageModal.hidden) {
        closeImageModal();
      }
    });

    el.downloadImage.addEventListener("click", (event) => {
      if (!state.generatedUrl) {
        event.preventDefault();
      }
    });
  }

  function toggleOperator(operatorName) {
    if (!operatorName || !state.operatorMap.has(operatorName)) {
      return;
    }
    if (state.picks[operatorName] === state.activeTier) {
      removePick(operatorName);
    } else {
      if (state.picks[operatorName]) {
        removeFromOrder(state.picks[operatorName], operatorName);
      }
      state.picks[operatorName] = state.activeTier;
      ensureOrderForTier(state.activeTier).push(operatorName);
    }
    clearGeneratedImage();
    persistAndRender();
  }

  function persistAndRender() {
    savePicks();
    renderAll();
  }

  function renderFilters() {
    const rarities = Array.from(new Set(state.operators.map((operator) => operator.rarityValue).filter(Boolean))).sort(
      (a, b) => b - a,
    );
    const professions = Array.from(new Set(state.operators.map((operator) => operator.profession).filter(Boolean))).sort(
      (a, b) => professionRank(a) - professionRank(b) || collator.compare(a, b),
    );

    const rarityItems = rarities.map((rarity) => ({ value: String(rarity), label: `${rarity}星` }));
    if (state.operators.some((operator) => operator.rarityText === "敌方单位")) {
      rarityItems.push({ value: "enemy", label: "敌方单位" });
    }
    el.rarityFilters.innerHTML = renderFilterButtons(
      "rarity",
      [{ value: "all", label: "全部" }, ...rarityItems],
    );
    el.professionFilters.innerHTML = renderFilterButtons(
      "profession",
      [{ value: "all", label: "全部" }, ...professions.map((profession) => ({ value: profession, label: profession }))],
    );
  }

  function renderFilterButtons(group, items) {
    const activeValue = state.filters[group];
    return items
      .map(
        (item) =>
          `<button class="oshi-filter-pill${item.value === activeValue ? " is-active" : ""}" type="button" data-filter-value="${escapeHtml(item.value)}">${escapeHtml(item.label)}</button>`,
      )
      .join("");
  }

  function renderAll() {
    renderFilters();
    renderTierSwitch();
    renderCatalog();
    renderSelectionTable();
    renderActions();
  }

  function renderTierSwitch() {
    const counts = tierCounts();
    el.tierSwitch.innerHTML = TIERS.map((tier) => {
      const active = tier.key === state.activeTier ? " is-active" : "";
      return `<button class="oshi-tier-button${active}" style="--tier-color:${tier.color};--tier-soft:${tier.soft}" type="button" data-tier="${tier.key}">
        <span>${tier.label}</span>
        <strong>${counts[tier.key] || 0}</strong>
      </button>`;
    }).join("");
  }

  function renderCatalog() {
    const visible = filteredOperators();
    const pickedCount = Object.keys(state.picks).length;

    el.totalPicked.textContent = pickedCount;
    el.visibleCount.textContent = `${visible.length} 位可见`;
    el.catalogSummary.textContent = `${visible.length} / ${state.operators.length}`;

    if (!visible.length) {
      el.operatorGrid.innerHTML = '<div class="oshi-empty">没有符合条件的干员。</div>';
      return;
    }

    el.operatorGrid.innerHTML = visible
      .map((operator) => {
        const tierKey = state.picks[operator.id] || "";
        const tier = TIERS.find((item) => item.key === tierKey);
        const style = tier ? ` style="--tier-color:${tier.color};--tier-soft:${tier.soft}"` : "";
        return `<button class="oshi-operator-tile${tier ? " is-picked" : ""}"${style} type="button" data-operator="${escapeHtml(operator.id)}" aria-label="${escapeHtml(operator.name)}">
          <span class="oshi-avatar-shell">
            <span class="oshi-avatar-placeholder" aria-hidden="true">${escapeHtml(avatarInitials(operator.name))}</span>
            <img data-lazy-src="${escapeAttribute(operator.avatar)}" data-fallback-src="${escapeAttribute(operator.sourceAvatar)}" alt="${escapeAttribute(operator.name)}" loading="lazy" decoding="async" />
          </span>
          <span class="oshi-operator-name">${escapeHtml(operator.name)}</span>
        </button>`;
      })
      .join("");
    queueCatalogImages();
  }

  function filteredOperators() {
    return state.operators.filter((operator) => {
      const rarityOk =
        state.filters.rarity === "all" ||
        (state.filters.rarity === "enemy" ? operator.rarityText === "敌方单位" : String(operator.rarityValue) === state.filters.rarity);
      const professionOk = state.filters.profession === "all" || operator.profession === state.filters.profession;
      return rarityOk && professionOk;
    });
  }

  function renderSelectionTable() {
    const groups = groupedSelections();
    el.selectionTable.innerHTML = `<table class="oshi-selection-table">
      <tbody>
        ${TIERS.map((tier) => renderSelectionRow(tier, groups[tier.key])).join("")}
      </tbody>
    </table>`;
  }

  function renderSelectionRow(tier, operators) {
    const content = operators.length
      ? `<div class="oshi-selection-list" data-tier-list="${escapeHtml(tier.key)}">${operators.map((operator) => renderSelectionChip(operator, tier.key)).join("")}</div>`
      : '<span class="oshi-muted">未选择</span>';

    return `<tr style="--tier-color:${tier.color};--tier-soft:${tier.soft}">
      <th scope="row"><span>${tier.label}</span><strong>${operators.length}</strong></th>
      <td>${content}</td>
    </tr>`;
  }

  function renderSelectionChip(operator, tierKey) {
    return `<div class="oshi-selection-chip" draggable="true" data-drag-operator="${escapeHtml(operator.id)}" data-tier="${escapeHtml(tierKey)}" aria-label="拖拽排序 ${escapeHtml(operator.name)}">
      <img src="${escapeAttribute(operator.avatar)}" data-fallback-src="${escapeAttribute(operator.sourceAvatar)}" alt="" loading="lazy" decoding="async" />
      <span>${escapeHtml(operator.name)}</span>
      <button class="oshi-selection-remove" type="button" data-remove-operator="${escapeHtml(operator.id)}" aria-label="移除 ${escapeHtml(operator.name)}">×</button>
    </div>`;
  }

  function renderActions() {
    const hasPicks = Object.keys(state.picks).length > 0;
    el.generateImage.disabled = !hasPicks;
    el.clearSelection.disabled = !hasPicks;
    el.downloadImage.classList.toggle("is-disabled", !state.generatedUrl);
    el.downloadImage.href = state.generatedUrl || "#";
  }

  function groupedSelections() {
    const groups = Object.fromEntries(TIERS.map((tier) => [tier.key, []]));
    const seen = new Set();
    TIERS.forEach((tier) => {
      ensureOrderForTier(tier.key).forEach((operatorName) => {
        if (state.picks[operatorName] !== tier.key || seen.has(operatorName)) {
          return;
        }
        const operator = state.operatorMap.get(operatorName);
        if (operator) {
          groups[tier.key].push(operator);
          seen.add(operatorName);
        }
      });
    });
    Object.entries(state.picks).forEach(([operatorName, tierKey]) => {
      if (seen.has(operatorName)) {
        return;
      }
      const operator = state.operatorMap.get(operatorName);
      if (operator && groups[tierKey]) {
        groups[tierKey].push(operator);
        ensureOrderForTier(tierKey).push(operatorName);
        seen.add(operatorName);
      }
    });
    return groups;
  }

  function tierCounts() {
    return Object.values(state.picks).reduce(
      (counts, tierKey) => {
        if (counts[tierKey] !== undefined) {
          counts[tierKey] += 1;
        }
        return counts;
      },
      Object.fromEntries(TIERS.map((tier) => [tier.key, 0])),
    );
  }

  async function generateImage() {
    if (!Object.keys(state.picks).length) {
      return;
    }

    setStatus("正在生成图片...");
    el.generateImage.disabled = true;

    try {
      const groups = groupedSelections();
      const [imageMap, qrImage] = await Promise.all([loadSelectedImages(groups), loadImage(QR_IMAGE_SRC)]);
      const generatorId = normalizeGeneratorId(state.generatorId);
      const canvas = drawOshiCanvas(groups, imageMap, qrImage, generatorId);
      if (state.generatedUrl) {
        URL.revokeObjectURL(state.generatedUrl);
      }
      state.generatedUrl = await canvasToObjectUrl(canvas);
      el.generatedPreview.src = state.generatedUrl;
      el.generatedPreview.tabIndex = 0;
      el.imageOutput.hidden = false;
      setStatus("图片已生成，尺寸比例为 3:4。");
    } catch (error) {
      console.error(error);
      setStatus("图片生成失败，请用项目自带服务器打开页面后再试。");
    } finally {
      renderActions();
    }
  }

  async function loadSelectedImages(groups) {
    const operators = TIERS.flatMap((tier) => groups[tier.key]);
    const entries = await Promise.all(
      operators.map(async (operator) => [operator.id, await loadOperatorImage(operator)]),
    );
    return new Map(entries);
  }

  async function loadOperatorImage(operator) {
    const primary = await loadImage(operator.avatar);
    if (primary || !operator.sourceAvatar || operator.sourceAvatar === operator.avatar) {
      return primary;
    }
    return loadImage(operator.sourceAvatar);
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = src;
    });
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`脚本加载失败：${src}`));
      document.head.appendChild(script);
    });
  }

  function queueCatalogImages() {
    const batch = ++state.catalogImageBatch;
    const images = Array.from(el.operatorGrid.querySelectorAll("img[data-lazy-src]"));
    const loadNextChunk = (startIndex) => {
      if (batch !== state.catalogImageBatch || startIndex >= images.length) {
        return;
      }
      const endIndex = Math.min(images.length, startIndex + 16);
      for (let index = startIndex; index < endIndex; index += 1) {
        const image = images[index];
        const src = image.dataset.lazySrc;
        if (!src) {
          continue;
        }
        image.addEventListener("load", () => image.classList.add("is-loaded"), { once: true });
        image.src = src;
        image.removeAttribute("data-lazy-src");
      }
      window.setTimeout(() => loadNextChunk(endIndex), 70);
    };
    window.setTimeout(() => loadNextChunk(0), 0);
  }

  function handleImageFallback(event) {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) {
      return;
    }
    const fallbackSrc = image.dataset.fallbackSrc;
    if (!fallbackSrc || image.dataset.fallbackTried === "true" || image.src.endsWith(fallbackSrc)) {
      image.classList.add("is-missing");
      return;
    }
    image.dataset.fallbackTried = "true";
    image.src = fallbackSrc;
  }

  function canvasToObjectUrl(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("图片导出失败"));
          return;
        }
        resolve(URL.createObjectURL(blob));
      }, "image/png");
    });
  }

  function openImageModal() {
    if (!state.generatedUrl) {
      return;
    }
    el.imageModalPreview.src = state.generatedUrl;
    el.imageModal.hidden = false;
    document.body.classList.add("oshi-modal-open");
    el.imageModalClose.focus();
  }

  function closeImageModal() {
    el.imageModal.hidden = true;
    document.body.classList.remove("oshi-modal-open");
  }

  function drawOshiCanvas(groups, imageMap, qrImage, generatorId) {
    const width = 1500;
    const height = 2000;
    const margin = 56;
    const headerHeight = 220;
    const footerHeight = 250;
    const sectionGap = 22;
    const sectionAreaHeight = height - headerHeight - footerHeight - sectionGap * (TIERS.length - 1);
    const layout = createExportLayout(groups, width - margin * 2, sectionAreaHeight);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f5f7f8";
    ctx.fillRect(0, 0, width, height);
    drawHeader(ctx, width, margin, groups, generatorId);

    let y = headerHeight;
    TIERS.forEach((tier, index) => {
      const sectionLayout = layout.sections[index];
      drawTierSection(ctx, {
        tier,
        operators: groups[tier.key],
        imageMap,
        x: margin,
        y,
        width: width - margin * 2,
        height: sectionLayout.height,
        tileWidth: layout.tileWidth,
        tileHeight: layout.tileHeight,
        tileGap: layout.tileGap,
        columns: layout.columns,
      });
      y += sectionLayout.height + sectionGap;
    });

    drawFooter(ctx, width, height, margin, qrImage, generatorId);
    return canvas;
  }

  function createExportLayout(groups, sectionWidth, totalHeight) {
    const labelWidth = 168;
    const gridWidth = sectionWidth - labelWidth - 22 - 24;
    const tileRatio = 0.78;
    const contentTopBottom = 52;
    const emptySectionHeight = 128;
    const counts = TIERS.map((tier) => groups[tier.key].length);
    const layout = findBestExportGrid(counts, gridWidth, totalHeight, {
      tileRatio,
      contentTopBottom,
      emptySectionHeight,
    });
    const { columns, tileGap, tileWidth, tileHeight, rowsByTier } = layout;
    const filledRows = rowsByTier.reduce((sum, rows) => sum + rows, 0);
    const emptyCount = counts.filter((count) => !count).length;
    const filledTierCount = counts.filter(Boolean).length;
    const rowGapCount = rowsByTier.reduce((sum, rows) => sum + Math.max(0, rows - 1), 0);
    const sections = counts.map((count, index) => {
      if (!count) {
        return { height: emptySectionHeight, rows: 1 };
      }
      const rows = rowsByTier[index];
      return {
        height: Math.ceil(contentTopBottom + rows * tileHeight + Math.max(0, rows - 1) * tileGap),
        rows,
      };
    });
    const usedHeight = sections.reduce((sum, section) => sum + section.height, 0);
    const extra = totalHeight - usedHeight;
    if (extra > 0) {
      const filledIndexes = counts.map((count, index) => (count ? index : -1)).filter((index) => index >= 0);
      const targets = filledIndexes.length ? filledIndexes : sections.map((_, index) => index);
      targets.forEach((sectionIndex, order) => {
        sections[sectionIndex].height += Math.floor(extra / targets.length) + (order < extra % targets.length ? 1 : 0);
      });
    } else if (extra < 0) {
      sections[sections.length - 1].height += extra;
    }
    return { tileWidth, tileHeight, tileGap, columns, sections };
  }

  function findBestExportGrid(counts, gridWidth, totalHeight, options) {
    const { tileRatio, contentTopBottom, emptySectionHeight } = options;
    const maxCount = Math.max(1, ...counts);
    let best = null;

    for (let columns = 1; columns <= maxCount; columns += 1) {
      const rowsByTier = counts.map((count) => (count ? Math.ceil(count / columns) : 0));
      const filledRows = rowsByTier.reduce((sum, rows) => sum + rows, 0);
      const emptyCount = counts.filter((count) => !count).length;
      const filledTierCount = counts.length - emptyCount;
      const tileGap = filledRows > 24 ? 4 : filledRows > 12 ? 8 : filledRows > 6 ? 12 : columns > 2 ? 18 : 20;
      const rowGapCount = rowsByTier.reduce((sum, rows) => sum + Math.max(0, rows - 1), 0);
      const maxTileWidth = (gridWidth - tileGap * (columns - 1)) / columns;

      if (!Number.isFinite(maxTileWidth) || maxTileWidth <= 0) {
        continue;
      }

      const availableForTiles =
        totalHeight -
        emptyCount * emptySectionHeight -
        filledTierCount * contentTopBottom -
        tileGap * rowGapCount;
      const maxTileHeight = filledRows ? availableForTiles / filledRows : maxTileWidth / tileRatio;
      const tileWidth = Math.max(12, Math.min(maxTileWidth, maxTileHeight * tileRatio));
      const tileHeight = Math.max(16, tileWidth / tileRatio);
      const score = tileWidth;

      if (!best || score > best.score + 0.001 || (Math.abs(score - best.score) <= 0.001 && columns > best.columns)) {
        best = {
          columns,
          tileGap,
          tileWidth,
          tileHeight,
          rowsByTier,
          score,
        };
      }
    }

    if (best) {
      return best;
    }

    return {
      columns: 1,
      tileGap: 20,
      tileWidth: 12,
      tileHeight: 16,
      rowsByTier: counts.map((count) => (count ? 1 : 0)),
      score: 12,
    };
  }

  function drawHeader(ctx, width, margin, groups, generatorId) {
    const counts = TIERS.map((tier) => `${tier.label} ${groups[tier.key].length}`).join("   ");
    const cleanedId = normalizeGeneratorId(generatorId) || "未填写";

    ctx.fillStyle = "#14181d";
    roundRect(ctx, margin, 42, width - margin * 2, 150, 8);
    ctx.fill();

    ctx.fillStyle = "#d83a34";
    ctx.fillRect(margin, 42, 14, 150);
    ctx.fillStyle = "#f0b03a";
    ctx.fillRect(margin + 14, 42, 8, 150);
    ctx.fillStyle = "#43a5a1";
    ctx.fillRect(margin + 22, 42, 8, 150);

    ctx.fillStyle = "#ffffff";
    ctx.font = '700 56px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textBaseline = "top";
    ctx.fillText("我推的明日方舟干员", margin + 54, 62);

    ctx.fillStyle = "#ffffff";
    ctx.font = '700 24px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(fitCanvasText(ctx, `生成人：${cleanedId}`, width - margin * 2 - 116), margin + 58, 126);

    ctx.fillStyle = "#b8c0c8";
    ctx.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(counts, margin + 58, 158);
  }

  function drawTierSection(ctx, options) {
    const { tier, operators, imageMap, x, y, width, height, tileWidth, tileHeight, tileGap, columns } = options;
    const labelWidth = 168;
    const labelInset = 16;
    const gridX = x + labelWidth + 22;
    const gridY = y + 26;
    const gridWidth = x + width - gridX - 24;
    const gridHeight = height - 52;

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, x, y, width, height, 8);
    ctx.fill();
    ctx.strokeStyle = "#d9dee3";
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, width, height, 8);
    ctx.stroke();

    ctx.fillStyle = tier.color;
    roundRect(ctx, x + labelInset, y + labelInset, labelWidth - labelInset * 2, height - labelInset * 2, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x + labelInset, y + labelInset, 10, height - labelInset * 2);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.min(44, Math.max(30, height * 0.11))}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.fillText(tier.label, x + labelWidth / 2, y + height / 2 - 18);
    ctx.font = `600 ${Math.min(22, Math.max(16, height * 0.05))}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.fillText(`${operators.length} 位`, x + labelWidth / 2, y + height / 2 + 38);
    ctx.textAlign = "left";

    if (!operators.length) {
      ctx.fillStyle = "#9199a1";
      ctx.font = '500 30px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.textBaseline = "middle";
      ctx.fillText("未选择", gridX, y + height / 2);
      return;
    }

    const rows = Math.ceil(operators.length / columns);
    const actualHeight = rows * tileHeight + Math.max(0, rows - 1) * tileGap;
    const startX = gridX;
    const startY = gridY + Math.max(0, (gridHeight - actualHeight) / 2);

    operators.forEach((operator, index) => {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const tileX = startX + col * (tileWidth + tileGap);
      const tileY = startY + row * (tileHeight + tileGap);
      drawOperatorTile(ctx, operator, imageMap.get(operator.id), tileX, tileY, tileWidth, tileHeight, tier);
    });
  }

  function drawOperatorTile(ctx, operator, image, x, y, width, height, tier) {
    ctx.fillStyle = tier.soft;
    const radius = Math.min(18, Math.max(5, width * 0.07));
    roundRect(ctx, x, y, width, height, radius);
    ctx.fill();
    ctx.strokeStyle = tier.color;
    ctx.lineWidth = Math.min(5, Math.max(2, width * 0.012));
    roundRect(ctx, x, y, width, height, radius);
    ctx.stroke();

    const avatarRadius = Math.min(16, Math.max(4, width * 0.06));
    const avatarSize = Math.max(22, Math.min(width * 0.82, height * 0.64));
    const avatarX = x + (width - avatarSize) / 2;
    const avatarY = y + Math.max(6, height * 0.08);
    if (image) {
      ctx.save();
      roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, avatarRadius);
      ctx.clip();
      drawImageCover(ctx, image, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      ctx.fillStyle = "#20252b";
      roundRect(ctx, avatarX, avatarY, avatarSize, avatarSize, avatarRadius);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.max(10, avatarSize * 0.28)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      ctx.fillText(operator.name.slice(0, 2), avatarX + avatarSize / 2, avatarY + avatarSize / 2);
      ctx.textAlign = "left";
    }

    const fontSize = Math.min(56, Math.max(9, Math.min(height * 0.11, width * 0.16)));
    const lineHeight = fontSize * 1.18;
    const maxLines = height > 92 ? 2 : 1;
    const nameY = avatarY + avatarSize + Math.max(4, height * 0.045);

    ctx.fillStyle = "#171b20";
    ctx.font = `700 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    drawCenteredText(ctx, operator.name, x + width / 2, nameY, width - 12, lineHeight, maxLines);
    ctx.textAlign = "left";
  }

  function drawFooter(ctx, width, height, margin, qrImage, generatorId) {
    const qrSize = 142;
    const qrX = width - margin - qrSize;
    const qrY = height - margin - qrSize;

    ctx.fillStyle = "#5f6871";
    ctx.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textBaseline = "bottom";
    ctx.fillText("网站制作人：@Boreas天翼", margin, height - 62);
    ctx.fillText(new Date().toLocaleDateString("zh-CN"), margin, height - 28);

    ctx.fillStyle = "#ffffff";
    roundRect(ctx, qrX - 14, qrY - 14, qrSize + 28, qrSize + 58, 8);
    ctx.fill();
    ctx.strokeStyle = "#d4dbe1";
    ctx.lineWidth = 2;
    roundRect(ctx, qrX - 14, qrY - 14, qrSize + 28, qrSize + 58, 8);
    ctx.stroke();

    if (qrImage) {
      ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
    }

    ctx.fillStyle = "#171b20";
    ctx.font = '700 20px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("我推的明日方舟干员", qrX + qrSize / 2, qrY + qrSize + 13);

    ctx.textAlign = "left";
  }

  function drawCenteredText(ctx, text, centerX, y, maxWidth, lineHeight, maxLines) {
    const lines = wrapText(ctx, text, maxWidth, maxLines);
    lines.forEach((line, index) => {
      ctx.fillText(line, centerX, y + index * lineHeight);
    });
  }

  function wrapText(ctx, text, maxWidth, maxLines) {
    const chars = Array.from(text);
    const lines = [];
    let line = "";
    chars.forEach((char) => {
      const test = line + char;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line = test;
      }
    });
    if (line) {
      lines.push(line);
    }
    if (lines.length <= maxLines) {
      return lines;
    }
    const trimmed = lines.slice(0, maxLines);
    let last = trimmed[trimmed.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    trimmed[trimmed.length - 1] = `${last}…`;
    return trimmed;
  }

  function drawImageCover(ctx, image, x, y, width, height) {
    const imageRatio = image.naturalWidth / image.naturalHeight;
    const targetRatio = width / height;
    let sourceWidth = image.naturalWidth;
    let sourceHeight = image.naturalHeight;
    let sourceX = 0;
    let sourceY = 0;

    if (imageRatio > targetRatio) {
      sourceWidth = image.naturalHeight * targetRatio;
      sourceX = (image.naturalWidth - sourceWidth) / 2;
    } else {
      sourceHeight = image.naturalWidth / targetRatio;
      sourceY = (image.naturalHeight - sourceHeight) / 2;
    }

    ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
  }

  function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function clearGeneratedImage() {
    if (state.generatedUrl) {
      URL.revokeObjectURL(state.generatedUrl);
    }
    state.generatedUrl = "";
    el.generatedPreview.removeAttribute("src");
    el.generatedPreview.removeAttribute("tabindex");
    el.imageModalPreview.removeAttribute("src");
    closeImageModal();
    el.imageOutput.hidden = true;
  }

  function removePick(operatorName) {
    const tierKey = state.picks[operatorName];
    if (tierKey) {
      removeFromOrder(tierKey, operatorName);
    }
    delete state.picks[operatorName];
  }

  function ensureOrderForTier(tierKey) {
    if (!Array.isArray(state.order[tierKey])) {
      state.order[tierKey] = [];
    }
    return state.order[tierKey];
  }

  function removeFromOrder(tierKey, operatorName) {
    state.order[tierKey] = ensureOrderForTier(tierKey).filter((name) => name !== operatorName);
  }

  function reorderPickWithinTier(tierKey, draggedName, targetName, insertAfter) {
    if (!draggedName || state.picks[draggedName] !== tierKey) {
      return;
    }
    const order = ensureOrderForTier(tierKey).filter((name) => name !== draggedName && state.picks[name] === tierKey);
    const targetIndex = targetName ? order.indexOf(targetName) : -1;
    if (targetIndex >= 0) {
      order.splice(targetIndex + (insertAfter ? 1 : 0), 0, draggedName);
    } else {
      order.push(draggedName);
    }
    state.order[tierKey] = order;
    clearGeneratedImage();
    persistAndRender();
  }

  function parseDragPayload(value) {
    try {
      const payload = JSON.parse(value);
      if (payload && typeof payload.operatorName === "string" && typeof payload.tierKey === "string") {
        return payload;
      }
    } catch {
      return null;
    }
    return null;
  }

  function finishPointerDrag(event) {
    const drag = state.pointerDrag;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    state.pointerDrag = null;
    drag.chip.releasePointerCapture?.(event.pointerId);
    drag.chip.classList.remove("is-dragging");
    drag.chip.style.transform = "";
    if (!drag.dragging) {
      return;
    }
    event.preventDefault();
    const drop = getPointerDropTarget(event.clientX, event.clientY, drag.chip, drag.tierKey);
    clearDropIndicator();
    if (!drop) {
      return;
    }
    reorderPickWithinTier(drag.tierKey, drag.operatorName, drop.targetName, drop.insertAfter);
  }

  function getPointerDropTarget(x, y, draggedChip, tierKey) {
    draggedChip.style.pointerEvents = "none";
    const target = document.elementFromPoint(x, y);
    draggedChip.style.pointerEvents = "";
    const list = target?.closest?.("[data-tier-list]");
    if (!list || list.dataset.tierList !== tierKey) {
      return null;
    }
    const targetChip = target.closest("[data-drag-operator]");
    if (!targetChip || targetChip === draggedChip) {
      return { list, targetChip: null, targetName: "", insertAfter: false };
    }
    const rect = targetChip.getBoundingClientRect();
    return {
      list,
      targetChip,
      targetName: targetChip.dataset.dragOperator,
      insertAfter: x > rect.left + rect.width / 2,
    };
  }

  function showDropIndicator(drop) {
    clearDropIndicator();
    if (!drop?.list) {
      return;
    }
    const indicator = document.createElement("span");
    indicator.className = "oshi-drop-indicator";
    indicator.setAttribute("aria-hidden", "true");
    if (drop.targetChip) {
      drop.list.insertBefore(indicator, drop.insertAfter ? drop.targetChip.nextSibling : drop.targetChip);
    } else {
      drop.list.append(indicator);
    }
    drop.list.classList.add("is-drop-target");
  }

  function clearDropIndicator() {
    document.querySelector(".oshi-drop-indicator")?.remove();
    document.querySelectorAll(".oshi-selection-list.is-drop-target").forEach((list) => list.classList.remove("is-drop-target"));
  }

  function prunePicks() {
    Object.keys(state.picks).forEach((operatorName) => {
      if (!state.operatorMap.has(operatorName) || !TIERS.some((tier) => tier.key === state.picks[operatorName])) {
        removePick(operatorName);
      }
    });
    state.order = buildOrderFromPicks(state.picks, state.order);
    savePicks();
  }

  function migrateLegacySelection() {
    // Older releases used display names as stored selection keys. Prefer operators for duplicate names.
    const byLegacyName = new Map();
    state.operators
      .filter((operator) => operator.rarityText !== "敌方单位")
      .forEach((operator) => byLegacyName.set(operator.name, operator.id));
    state.operators.forEach((operator) => {
      if (!byLegacyName.has(operator.name)) {
        byLegacyName.set(operator.name, operator.id);
      }
    });
    const toId = (key) => (state.operatorMap.has(key) ? key : byLegacyName.get(key) || key);
    const picks = {};
    Object.entries(state.picks).forEach(([key, tierKey]) => {
      const id = toId(key);
      if (!picks[id]) {
        picks[id] = tierKey;
      }
    });
    const order = {};
    Object.entries(state.order).forEach(([tierKey, keys]) => {
      order[tierKey] = Array.isArray(keys) ? keys.map(toId) : [];
    });
    state.picks = picks;
    state.order = order;
  }

  function loadStoredSelection() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { picks: {}, order: {} };
      }
      if (parsed.picks && typeof parsed.picks === "object" && !Array.isArray(parsed.picks)) {
        return {
          picks: parsed.picks,
          order: parsed.order && typeof parsed.order === "object" && !Array.isArray(parsed.order) ? parsed.order : {},
        };
      }
      return { picks: parsed, order: {} };
    } catch {
      return { picks: {}, order: {} };
    }
  }

  function buildOrderFromPicks(picks, existingOrder) {
    const order = Object.fromEntries(TIERS.map((tier) => [tier.key, []]));
    const used = new Set();
    TIERS.forEach((tier) => {
      const existing = Array.isArray(existingOrder?.[tier.key]) ? existingOrder[tier.key] : [];
      existing.forEach((operatorName) => {
        if (picks[operatorName] === tier.key && !used.has(operatorName)) {
          order[tier.key].push(operatorName);
          used.add(operatorName);
        }
      });
    });
    Object.entries(picks).forEach(([operatorName, tierKey]) => {
      if (order[tierKey] && !used.has(operatorName)) {
        order[tierKey].push(operatorName);
        used.add(operatorName);
      }
    });
    return order;
  }

  function loadGeneratorId() {
    try {
      return String(localStorage.getItem(GENERATOR_ID_STORAGE_KEY) || "");
    } catch {
      return "";
    }
  }

  function savePicks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ picks: state.picks, order: state.order }));
  }

  function saveGeneratorId() {
    localStorage.setItem(GENERATOR_ID_STORAGE_KEY, state.generatorId);
  }

  function setStatus(message) {
    el.statusText.textContent = message;
  }

  function normalizeGeneratorId(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function fitCanvasText(ctx, text, maxWidth) {
    const chars = Array.from(String(text));
    if (!chars.length) {
      return "";
    }
    if (ctx.measureText(chars.join("")).width <= maxWidth) {
      return chars.join("");
    }
    while (chars.length > 1 && ctx.measureText(`${chars.join("")}…`).width > maxWidth) {
      chars.pop();
    }
    return `${chars.join("")}…`;
  }

  function avatarInitials(name) {
    return Array.from(String(name || "?").trim()).slice(0, 2).join("") || "?";
  }

  function withAssetVersion(src) {
    if (!src || src.startsWith("data:") || src.startsWith("blob:")) {
      return src || "";
    }
    return src.includes("?") ? `${src}&v=${ASSET_VERSION}` : `${src}?v=${ASSET_VERSION}`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => {
      const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return escapes[char];
    });
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#96;");
  }
})();
