(() => {
  const state = {
    photoDataUrl: null,
    steps: [],
    current: 0,
    showGrid: false,
    traceOn: false,
    locked: false,
    torch: false,
    opacity: 0.5,
    stream: null,
    track: null
  };

  const stepImg = document.getElementById("stepImg");
  const gridCanvas = document.getElementById("gridCanvas");
  const loadingOverlay = document.getElementById("loadingOverlay");
  const loadingText = document.getElementById("loadingText");
  const statusBadge = document.getElementById("statusBadge");

  function drawGrid() {
    const ctx = gridCanvas.getContext("2d");
    const w = gridCanvas.width, h = gridCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if (!state.showGrid) return;
    const size = 4;
    ctx.strokeStyle = "rgba(37, 99, 235, 0.55)";
    ctx.lineWidth = 2;
    for (let i = 1; i < size; i++) {
      ctx.beginPath(); ctx.moveTo((w / size) * i, 0); ctx.lineTo((w / size) * i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (h / size) * i); ctx.lineTo(w, (h / size) * i); ctx.stroke();
    }
    ctx.fillStyle = "#1d4ed8";
    ctx.font = "700 18px system-ui,sans-serif";
    for (let i = 0; i < size; i++) {
      ctx.fillText(String.fromCharCode(65 + i), (w / size) * i + 8, 22);
      ctx.fillText(String(i + 1), 8, (h / size) * i + 22);
    }
  }

  function renderStep() {
    if (!state.steps.length) return;
    const s = state.steps[state.current];
    const total = state.steps.length;
    stepImg.src = s.image;
    stepImg.style.opacity = state.traceOn ? String(state.opacity) : "1";
    document.getElementById("stepLabel").textContent = `Step ${state.current + 1} of ${total} — ${s.title}`;
    document.getElementById("stepTip").textContent = s.tip;
    document.getElementById("progressFill").style.width = `${((state.current + 1) / total) * 100}%`;

    const dots = document.getElementById("stepDots");
    dots.innerHTML = "";
    state.steps.forEach((_, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "step-dot" + (idx === state.current ? " active" : "");
      b.textContent = `S${idx + 1}`;
      b.addEventListener("click", () => { state.current = idx; renderStep(); });
      dots.appendChild(b);
    });
    drawGrid();
  }

  function estimateStepsFromImage(dataUrl) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas");
        c.width = 96; c.height = 128;
        const ctx = c.getContext("2d");
        ctx.drawImage(im, 0, 0, c.width, c.height);
        const { data } = ctx.getImageData(0, 0, c.width, c.height);
        let edges = 0;
        for (let i = 0; i < data.length - 16; i += 16) {
          const diff = Math.abs(data[i] - data[i + 4]) + Math.abs(data[i + 1] - data[i + 5]);
          if (diff > 48) edges++;
        }
        const ratio = edges / ((c.width * c.height) / 4);
        if (ratio < 0.14) resolve(5);
        else if (ratio < 0.3) resolve(6);
        else resolve(9);
      };
      im.onerror = () => resolve(6);
      im.src = dataUrl;
    });
  }

  function makeOfflinePreview(dataUrl, total) {
    const labels = [
      ["Base Sphere & Axes", "Draw a light circle and vertical/horizontal tilt axes."],
      ["Outer Shape & Guides", "Add jaw/body block lines and light feature placement marks."],
      ["Clean Line Art", "Outline clean contours for the main subject and features."],
      ["Light Shading", "Lay down soft first-layer shadows on the dark side."],
      ["Mid-Tone Build-Up", "Deepen key shadow shapes and hair/surface flow."],
      ["Final Portrait", "Add final dark accents, pupils, and crisp highlights."]
    ];
    return Array.from({ length: total }, (_, i) => {
      const info = labels[Math.min(labels.length - 1, Math.round((i / Math.max(1, total - 1)) * (labels.length - 1)))];
      return { title: info[0], tip: info[1], image: dataUrl };
    });
  }

  async function generateSteps() {
    if (!state.photoDataUrl) {
      alert("Please upload or take a photo first.");
      return;
    }
    const rawCount = document.getElementById("stepCountSelect").value;
    const subject = document.getElementById("subjectSelect").value;
    const stepCount = rawCount === "auto" ? String(await estimateStepsFromImage(state.photoDataUrl)) : rawCount;

    loadingOverlay.classList.remove("hidden");
    loadingText.textContent = `Preparing ${stepCount} drawing steps...`;
    statusBadge.textContent = "Generating...";

    try {
      const res = await fetch("/api/generate-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: state.photoDataUrl, stepCount, subject })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data.steps) || !data.steps.length) throw new Error("Empty steps");
      state.steps = data.steps;
      state.current = 0;
      statusBadge.textContent = "AI Steps Ready";
    } catch {
      state.steps = makeOfflinePreview(state.photoDataUrl, Number(stepCount));
      state.current = 0;
      statusBadge.textContent = "Offline Preview";
    } finally {
      loadingOverlay.classList.add("hidden");
      renderStep();
    }
  }

  document.getElementById("photoInput").addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      state.photoDataUrl = r.result;
      stepImg.src = state.photoDataUrl;
      statusBadge.textContent = "Photo Loaded";
    };
    r.readAsDataURL(f);
  });

  document.getElementById("generateBtn").addEventListener("click", generateSteps);
  document.getElementById("prevBtn").addEventListener("click", () => {
    if (state.current > 0) { state.current--; renderStep(); }
  });
  document.getElementById("nextBtn").addEventListener("click", () => {
    if (state.current < state.steps.length - 1) { state.current++; renderStep(); }
  });

  document.getElementById("gridToggleBtn").addEventListener("click", (e) => {
    state.showGrid = !state.showGrid;
    e.currentTarget.textContent = `Grid: ${state.showGrid ? "ON" : "OFF"}`;
    e.currentTarget.classList.toggle("active-on", state.showGrid);
    drawGrid();
  });

  // Camera capture for photo input
  let snapStream = null;
  document.getElementById("captureBtn").addEventListener("click", async () => {
    try {
      document.getElementById("snapBox").classList.remove("hidden");
      snapStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      document.getElementById("snapVideo").srcObject = snapStream;
    } catch {
      alert("Camera permission required over HTTPS.");
    }
  });
  document.getElementById("takeSnapBtn").addEventListener("click", () => {
    const v = document.getElementById("snapVideo");
    const c = document.createElement("canvas");
    c.width = v.videoWidth || 600; c.height = v.videoHeight || 800;
    c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    state.photoDataUrl = c.toDataURL("image/jpeg", 0.9);
    stepImg.src = state.photoDataUrl;
    snapStream?.getTracks().forEach((t) => t.stop());
    document.getElementById("snapBox").classList.add("hidden");
    statusBadge.textContent = "Photo Captured";
  });
  document.getElementById("cancelSnapBtn").addEventListener("click", () => {
    snapStream?.getTracks().forEach((t) => t.stop());
    document.getElementById("snapBox").classList.add("hidden");
  });

  // Trace camera overlay
  const traceVideo = document.getElementById("traceVideo");
  document.getElementById("traceToggleBtn").addEventListener("click", async (e) => {
    if (state.traceOn) {
      state.stream?.getTracks().forEach((t) => t.stop());
      state.stream = null; state.track = null; state.traceOn = false;
      traceVideo.classList.add("hidden");
      document.getElementById("opacityWrap").classList.add("hidden");
      document.getElementById("torchBtn").classList.add("hidden");
      document.getElementById("lockBtn").classList.add("hidden");
      e.currentTarget.textContent = "Trace Camera: OFF";
      renderStep();
      return;
    }
    try {
      state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      state.track = state.stream.getVideoTracks()[0] || null;
      traceVideo.srcObject = state.stream;
      traceVideo.classList.remove("hidden");
      state.traceOn = true;
      document.getElementById("opacityWrap").classList.remove("hidden");
      document.getElementById("torchBtn").classList.remove("hidden");
      document.getElementById("lockBtn").classList.remove("hidden");
      e.currentTarget.textContent = "Trace Camera: ON";
      renderStep();
    } catch {
      alert("Open over HTTPS on mobile to use Trace Camera.");
    }
  });

  document.getElementById("torchBtn").addEventListener("click", async (e) => {
    if (!state.track) return;
    try {
      state.torch = !state.torch;
      await state.track.applyConstraints({ advanced: [{ torch: state.torch }] });
      e.currentTarget.textContent = `Torch: ${state.torch ? "ON" : "OFF"}`;
    } catch {
      e.currentTarget.textContent = "Torch N/A";
    }
  });

  document.getElementById("lockBtn").addEventListener("click", (e) => {
    state.locked = !state.locked;
    e.currentTarget.textContent = `Lock: ${state.locked ? "ON" : "OFF"}`;
  });

  document.getElementById("opacitySlider").addEventListener("input", (e) => {
    if (state.locked) return;
    state.opacity = Number(e.target.value);
    document.getElementById("opacityVal").textContent = `${Math.round(state.opacity * 100)}%`;
    renderStep();
  });

  document.getElementById("downloadBtn").addEventListener("click", () => {
    if (!stepImg.src) return;
    const a = document.createElement("a");
    a.href = stepImg.src;
    a.download = `chitra-nama-step-${state.current + 1}.png`;
    a.click();
  });
})();
