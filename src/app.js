(function () {
  const data = window.FORECAST_DATA;
  const meta = data.metadata;
  const state = {
    scenario: meta.bestTest.scenario,
    window: meta.bestTest.window,
    split: "TEST",
    range: "365",
    customStart: null,
    customEnd: null,
    chart: "price",
  };

  const els = {
    sourceMeta: document.getElementById("sourceMeta"),
    footerMeta: document.getElementById("footerMeta"),
    scenarioSelect: document.getElementById("scenarioSelect"),
    splitSelect: document.getElementById("splitSelect"),
    windowButtons: document.getElementById("windowButtons"),
    rangeSelect: document.getElementById("rangeSelect"),
    dateRangeFields: document.getElementById("dateRangeFields"),
    startDateInput: document.getElementById("startDateInput"),
    endDateInput: document.getElementById("endDateInput"),
    chartButtons: document.getElementById("chartButtons"),
    filterToggleBtn: document.getElementById("filterToggleBtn"),
    controlStrip: document.getElementById("controlStrip"),
    mapeValue: document.getElementById("mapeValue"),
    mapeContext: document.getElementById("mapeContext"),
    directionValue: document.getElementById("directionValue"),
    directionContext: document.getElementById("directionContext"),
    biasValue: document.getElementById("biasValue"),
    biasContext: document.getElementById("biasContext"),
    lastPredValue: document.getElementById("lastPredValue"),
    lastPredContext: document.getElementById("lastPredContext"),
    chartTitle: document.getElementById("chartTitle"),
    chartSubtitle: document.getElementById("chartSubtitle"),
    modelBadge: document.getElementById("modelBadge"),
    mainChart: document.getElementById("mainChart"),
    chartTooltip: document.getElementById("chartTooltip"),
    chartLegend: document.getElementById("chartLegend"),
    recentBody: document.getElementById("recentBody"),
  };

  const fmtUsd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  const fmtUsdPrecise = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });

  function modelLabel(scenario) {
    if (scenario === "FULL") return "FULL (Semua Fitur)";
    return scenario.replace("LOO_-", "Tanpa ");
  }

  function keyFor(scenario = state.scenario, windowSize = state.window, split = state.split) {
    return `${scenario}__w${windowSize}__${split}`;
  }

  function metricFor(scenario = state.scenario, windowSize = state.window, split = state.split) {
    return data.metrics.find(
      (m) => m.scenario === scenario && m.window === windowSize && m.split === split,
    );
  }

  function allPointsFor() {
    return data.series[keyFor()] || [];
  }

  function boundsFor(points) {
    if (!points.length) return { start: "", end: "" };
    return { start: points[0].d, end: points[points.length - 1].d };
  }

  function ensureCustomRange(points) {
    const bounds = boundsFor(points);
    if (!bounds.start) return bounds;
    if (!state.customStart || state.customStart < bounds.start || state.customStart > bounds.end) {
      state.customStart = bounds.start;
    }
    if (!state.customEnd || state.customEnd > bounds.end || state.customEnd < bounds.start) {
      state.customEnd = bounds.end;
    }
    if (state.customStart > state.customEnd) {
      state.customStart = state.customEnd;
    }
    return bounds;
  }

  function pointsFor(points = allPointsFor()) {
    if (state.range === "all") return points;
    if (state.range === "custom") {
      ensureCustomRange(points);
      return points.filter((point) => point.d >= state.customStart && point.d <= state.customEnd);
    }
    const count = Number(state.range);
    return points.slice(Math.max(0, points.length - count));
  }

  function initControls() {
    els.sourceMeta.textContent = `${meta.sourceFile} | ${meta.sheetCount} sheet | ${meta.dateStart} - ${meta.dateEnd}`;
    els.footerMeta.textContent = `${meta.rowCount.toLocaleString("en-US")} total baris data`;

    els.scenarioSelect.innerHTML = meta.scenarios
      .map((scenario) => `<option value="${scenario}">${modelLabel(scenario)}</option>`)
      .join("");
    els.splitSelect.innerHTML = meta.splits
      .map((split) => `<option value="${split}">${split}</option>`)
      .join("");
    els.windowButtons.innerHTML = meta.windows
      .map((windowSize) => `<button type="button" data-window="${windowSize}">${windowSize} Hari</button>`)
      .join("");

    els.scenarioSelect.value = state.scenario;
    els.splitSelect.value = state.split;
    els.rangeSelect.value = state.range;

    // Mobile Filter Collapse Toggle
    if (els.filterToggleBtn && els.controlStrip) {
      els.filterToggleBtn.addEventListener("click", () => {
        const isExpanded = els.filterToggleBtn.getAttribute("aria-expanded") === "true";
        els.filterToggleBtn.setAttribute("aria-expanded", !isExpanded);
        els.controlStrip.classList.toggle("is-collapsed", isExpanded);
        const textSpan = els.filterToggleBtn.querySelector(".toggle-text");
        if (textSpan) {
          textSpan.textContent = isExpanded ? "Tampilkan Filter" : "Sembunyikan Filter";
        }
      });
    }

    els.scenarioSelect.addEventListener("change", (event) => {
      state.scenario = event.target.value;
      render();
    });
    els.splitSelect.addEventListener("change", (event) => {
      state.split = event.target.value;
      render();
    });
    els.rangeSelect.addEventListener("change", (event) => {
      const nextRange = event.target.value;
      if (nextRange === "custom" && state.range !== "custom") {
        const visibleBounds = boundsFor(pointsFor());
        state.customStart = visibleBounds.start || state.customStart;
        state.customEnd = visibleBounds.end || state.customEnd;
      }
      state.range = nextRange;
      render();
    });
    els.startDateInput.addEventListener("change", (event) => {
      state.customStart = event.target.value;
      if (state.customEnd && state.customStart > state.customEnd) {
        state.customEnd = state.customStart;
      }
      state.range = "custom";
      render();
    });
    els.endDateInput.addEventListener("change", (event) => {
      state.customEnd = event.target.value;
      if (state.customStart && state.customEnd < state.customStart) {
        state.customStart = state.customEnd;
      }
      state.range = "custom";
      render();
    });
    els.windowButtons.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-window]");
      if (!button) return;
      state.window = Number(button.dataset.window);
      render();
    });
    els.chartButtons.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-chart]");
      if (!button) return;
      state.chart = button.dataset.chart;
      render();
    });
  }

  function renderStats(metric) {
    if (!metric) return;
    els.mapeValue.textContent = `${metric.mape.toFixed(2)}%`;
    els.mapeContext.textContent = `MAE ${fmtUsd.format(metric.mae)} | RMSE ${fmtUsd.format(metric.rmse)}`;
    els.directionValue.textContent = `${metric.directionAccuracy.toFixed(1)}%`;
    els.directionContext.textContent = `${metric.rows.toLocaleString("en-US")} sampel observasi`;
    els.biasValue.textContent = fmtUsdPrecise.format(metric.bias);
    els.biasContext.textContent = metric.bias > 0 ? "Kecenderungan over-predict" : "Kecenderungan under-predict";
    els.lastPredValue.textContent = fmtUsd.format(metric.lastPred);
    els.lastPredContext.textContent = `Aktual ${fmtUsd.format(metric.lastActual)} | err ${metric.lastErrPct >= 0 ? '+' : ''}${metric.lastErrPct.toFixed(2)}%`;
  }

  function renderHeader(metric, points) {
    if (!metric) return;
    const rangeLabel = points.length ? `${points[0].d} s/d ${points[points.length - 1].d}` : "-";
    els.chartTitle.textContent =
      state.chart === "price" ? "Harga Aktual vs Hasil Prediksi" : "Signed Percentage Error (%)";
    els.chartSubtitle.textContent = `${modelLabel(state.scenario)} | Window ${state.window} Hari | Split ${state.split} | ${rangeLabel}`;
    els.modelBadge.textContent = `MAPE: ${metric.mape.toFixed(2)}% | Direction: ${metric.directionAccuracy.toFixed(1)}%`;
    els.chartLegend.innerHTML =
      state.chart === "price"
        ? `<span><i class="swatch" style="background: var(--teal)"></i>Aktual</span><span><i class="swatch" style="background: var(--btc)"></i>Prediksi</span>`
        : `<span><i class="swatch" style="background: var(--green)"></i>Over-predict (+Err)</span><span><i class="swatch" style="background: var(--rose)"></i>Under-predict (-Err)</span>`;
  }

  function niceTicks(min, max, count) {
    if (min === max) return [min];
    const step = (max - min) / Math.max(1, count - 1);
    return Array.from({ length: count }, (_, i) => min + step * i);
  }

  function samplePoints(points, maxCount) {
    if (points.length <= maxCount) return points;
    const step = (points.length - 1) / (maxCount - 1);
    return Array.from({ length: maxCount }, (_, i) => points[Math.round(i * step)]);
  }

  function linePath(points, x, y, field) {
    return points
      .map((point, index) => `${index === 0 ? "M" : "L"}${x(point)},${y(point[field])}`)
      .join(" ");
  }

  function setSvgSize(svg) {
    const rect = svg.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(240, Math.floor(rect.height || 380));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    return { width, height };
  }

  function renderMainChart(points) {
    const svg = els.mainChart;
    const { width, height } = setSvgSize(svg);
    // Adaptive margins for mobile vs desktop
    const margin = {
      top: 20,
      right: width < 480 ? 12 : 20,
      bottom: 36,
      left: width < 480 ? 52 : width < 640 ? 60 : 76,
    };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const maxSample = Math.max(40, Math.floor(innerW / 4));
    const sampled = samplePoints(points, maxSample);

    svg.innerHTML = "";
    if (!sampled.length) return;

    const values =
      state.chart === "price"
        ? sampled.flatMap((point) => [point.actual, point.pred])
        : sampled.map((point) => point.errPct);
    let min = Math.min(...values);
    let max = Math.max(...values);
    const pad = (max - min || 1) * 0.08;
    if (state.chart === "error") {
      min = Math.min(min - pad, 0);
      max = Math.max(max + pad, 0);
    } else {
      min -= pad;
      max += pad;
    }

    const x = (point) => {
      const index = sampled.indexOf(point);
      return margin.left + (index / Math.max(1, sampled.length - 1)) * innerW;
    };
    const y = (value) => margin.top + (1 - (value - min) / (max - min || 1)) * innerH;

    const yTickCount = width < 480 ? 4 : 5;
    const ticks = niceTicks(min, max, yTickCount);

    const grid = ticks
      .map((tick) => {
        const ty = y(tick);
        const label = state.chart === "price" ? fmtUsd.format(tick) : `${tick.toFixed(1)}%`;
        return `<line class="grid-line" x1="${margin.left}" x2="${width - margin.right}" y1="${ty}" y2="${ty}"></line>
          <text class="chart-label" x="${margin.left - 8}" y="${ty + 4}" text-anchor="end">${label}</text>`;
      })
      .join("");
    svg.insertAdjacentHTML("beforeend", `<g>${grid}</g>`);

    // X-axis date ticks (adaptive sample count)
    const xLabelsCount = width < 480 ? 3 : width < 768 ? 4 : 6;
    const xLabels = samplePoints(sampled, xLabelsCount);
    svg.insertAdjacentHTML(
      "beforeend",
      `<g>${xLabels
        .map((point, index) => {
          const anchor = index === 0 ? "start" : index === xLabels.length - 1 ? "end" : "middle";
          return `<text class="chart-label" x="${x(point)}" y="${height - 10}" text-anchor="${anchor}">${point.d}</text>`;
        })
        .join("")}</g>`,
    );

    if (state.chart === "price") {
      svg.insertAdjacentHTML(
        "beforeend",
        `<path class="actual-line" d="${linePath(sampled, x, y, "actual")}"></path>
         <path class="pred-line" d="${linePath(sampled, x, y, "pred")}"></path>`,
      );
    } else {
      const zeroY = y(0);
      svg.insertAdjacentHTML(
        "beforeend",
        `<line class="zero-line" x1="${margin.left}" x2="${width - margin.right}" y1="${zeroY}" y2="${zeroY}"></line>`,
      );
      const barW = Math.max(2, innerW / sampled.length - 1);
      const bars = sampled
        .map((point) => {
          const bx = x(point) - barW / 2;
          const by = Math.min(y(point.errPct), zeroY);
          const bh = Math.max(1, Math.abs(y(point.errPct) - zeroY));
          return `<rect class="error-bar ${point.errPct >= 0 ? "pos" : "neg"}" x="${bx}" y="${by}" width="${barW}" height="${bh}"></rect>`;
        })
        .join("");
      svg.insertAdjacentHTML("beforeend", `<g>${bars}</g>`);
    }

    // Crosshair Indicator Group
    const crosshairG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    crosshairG.setAttribute("class", "crosshair-group");
    crosshairG.style.display = "none";
    crosshairG.innerHTML = `
      <line class="crosshair-line" id="crosshairX1" y1="${margin.top}" y2="${height - margin.bottom}"></line>
      <circle class="crosshair-dot" id="crosshairDotActual"></circle>
      <circle class="crosshair-dot" id="crosshairDotPred"></circle>
    `;
    svg.appendChild(crosshairG);

    // Interactive Touch & Pointer Overlay Layer
    const overlay = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    overlay.setAttribute("x", margin.left);
    overlay.setAttribute("y", margin.top);
    overlay.setAttribute("width", innerW);
    overlay.setAttribute("height", innerH);
    overlay.setAttribute("fill", "transparent");
    overlay.style.cursor = "crosshair";
    svg.appendChild(overlay);

    function updateCrosshairAndTooltip(clientX, clientY) {
      const rect = svg.getBoundingClientRect();
      const localX = clientX - rect.left;
      const pct = Math.min(1, Math.max(0, (localX - margin.left) / innerW));
      const index = Math.round(pct * (sampled.length - 1));
      const point = sampled[index];
      if (!point) return;

      const px = x(point);
      const pyActual = y(point.actual);
      const pyPred = y(point.pred);

      const lineX = svg.querySelector("#crosshairX1");
      const dotActual = svg.querySelector("#crosshairDotActual");
      const dotPred = svg.querySelector("#crosshairDotPred");

      if (lineX) {
        lineX.setAttribute("x1", px);
        lineX.setAttribute("x2", px);
      }

      if (state.chart === "price") {
        if (dotActual) {
          dotActual.setAttribute("cx", px);
          dotActual.setAttribute("cy", pyActual);
          dotActual.style.fill = "var(--teal)";
          dotActual.style.display = "block";
        }
        if (dotPred) {
          dotPred.setAttribute("cx", px);
          dotPred.setAttribute("cy", pyPred);
          dotPred.style.fill = "var(--btc)";
          dotPred.style.display = "block";
        }
      } else {
        if (dotActual) dotActual.style.display = "none";
        if (dotPred) {
          dotPred.setAttribute("cx", px);
          dotPred.setAttribute("cy", y(point.errPct));
          dotPred.style.fill = point.errPct >= 0 ? "var(--green)" : "var(--rose)";
          dotPred.style.display = "block";
        }
      }

      crosshairG.style.display = "block";

      // Render Tooltip HTML
      const errSign = point.errPct >= 0 ? "+" : "";
      const errClass = point.errPct >= 0 ? "badge-pos" : "badge-neg";
      els.chartTooltip.innerHTML = `
        <div class="tooltip-date">${point.d}</div>
        <div class="tooltip-row"><span class="label">Harga Aktual:</span> <span class="val" style="color: var(--teal)">${fmtUsdPrecise.format(point.actual)}</span></div>
        <div class="tooltip-row"><span class="label">Harga Prediksi:</span> <span class="val" style="color: var(--btc)">${fmtUsdPrecise.format(point.pred)}</span></div>
        <div class="tooltip-row"><span class="label">Error (%):</span> <span class="val ${errClass}">${errSign}${point.errPct.toFixed(2)}%</span></div>
      `;
      els.chartTooltip.hidden = false;

      // Smart Position Tooltip inside bounds
      const tipRect = els.chartTooltip.getBoundingClientRect();
      let left = localX + 16;
      if (left + tipRect.width > rect.width - 10) {
        left = localX - tipRect.width - 16;
      }
      left = Math.max(8, left);
      const top = Math.max(10, Math.min(rect.height - tipRect.height - 10, (clientY - rect.top) - tipRect.height / 2));
      els.chartTooltip.style.left = `${left}px`;
      els.chartTooltip.style.top = `${top}px`;
    }

    function hideCrosshair() {
      crosshairG.style.display = "none";
      els.chartTooltip.hidden = true;
    }

    // Mouse Events
    overlay.addEventListener("mousemove", (event) => {
      updateCrosshairAndTooltip(event.clientX, event.clientY);
    });
    overlay.addEventListener("mouseleave", hideCrosshair);

    // Touch Events (Smartphone & Tablet Scrubbing)
    overlay.addEventListener("touchstart", (event) => {
      if (event.touches.length > 0) {
        const touch = event.touches[0];
        updateCrosshairAndTooltip(touch.clientX, touch.clientY);
      }
    }, { passive: true });

    overlay.addEventListener("touchmove", (event) => {
      if (event.touches.length > 0) {
        const touch = event.touches[0];
        updateCrosshairAndTooltip(touch.clientX, touch.clientY);
      }
    }, { passive: true });

    overlay.addEventListener("touchend", hideCrosshair, { passive: true });
    overlay.addEventListener("touchcancel", hideCrosshair, { passive: true });
  }

  function renderRecent(points) {
    els.recentBody.innerHTML = points
      .slice(-8)
      .reverse()
      .map((point) => {
        const sign = point.errPct >= 0 ? "+" : "";
        const badgeClass = point.errPct >= 0 ? "badge-pos" : "badge-neg";
        return `<tr>
          <td>${point.d}</td>
          <td>${fmtUsdPrecise.format(point.actual)}</td>
          <td>${fmtUsdPrecise.format(point.pred)}</td>
          <td class="${badgeClass}">${sign}${point.errPct.toFixed(2)}%</td>
        </tr>`;
      })
      .join("");
  }

  function renderButtons() {
    const allPoints = allPointsFor();
    const bounds = ensureCustomRange(allPoints);
    const activePoints = pointsFor(allPoints);
    const activeBounds = boundsFor(activePoints);
    const showCustom = state.range === "custom";

    els.windowButtons.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.window) === state.window);
    });
    els.chartButtons.querySelectorAll("button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.chart === state.chart);
    });
    els.scenarioSelect.value = state.scenario;
    els.splitSelect.value = state.split;
    els.rangeSelect.value = state.range;
    els.startDateInput.min = bounds.start;
    els.startDateInput.max = bounds.end;
    els.endDateInput.min = bounds.start;
    els.endDateInput.max = bounds.end;
    els.startDateInput.value = showCustom ? state.customStart : activeBounds.start;
    els.endDateInput.value = showCustom ? state.customEnd : activeBounds.end;
    els.startDateInput.disabled = !showCustom;
    els.endDateInput.disabled = !showCustom;
    els.dateRangeFields.classList.toggle("is-disabled", !showCustom);
  }

  function render() {
    const metric = metricFor();
    const points = pointsFor();
    renderButtons();
    renderStats(metric);
    renderHeader(metric, points);
    renderMainChart(points);
    renderRecent(points);
  }

  initControls();
  render();

  // Debounced window resize handler
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => render(), 100);
  });
})();
