(function () {
  const $ = (id) => document.getElementById(id);
  const video = $("video"), status = $("status"), scanView = $("scan-view"),
        resultView = $("result-view"), card = $("barcode-card"), torchBtn = $("torch");
  const HKEY = "ean-history";
  let stream = null, scanning = false, busy = false, lastTick = 0, wake = null, torchOn = false;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  // WASM lokal laden (kein CDN) -> funktioniert offline
  ZXingWASM.setZXingModuleOverrides({
    locateFile: (path, prefix) => path.endsWith(".wasm") ? "vendor/" + path : prefix + path,
  });

  const history = () => { try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch { return []; } };
  function pushHistory(code) {
    const h = history().filter((c) => c !== code); h.unshift(code);
    localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 20)));
    renderHistory();
  }
  function renderHistory() {
    const ul = $("history"); ul.innerHTML = "";
    history().forEach((c) => {
      const li = document.createElement("li"); li.textContent = c;
      li.onclick = () => show(c, false); ul.appendChild(li);
    });
  }
  $("clear").onclick = () => { localStorage.removeItem(HKEY); renderHistory(); };

  async function startCamera() {
    status.textContent = "Kamera wird gestartet …";
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
    } catch (e) {
      status.textContent = "Kein Kamerazugriff. In iOS: Einstellungen › Safari › Kamera erlauben.";
      return;
    }
    video.srcObject = stream;
    await video.play().catch(() => {});
    const track = stream.getVideoTracks()[0];
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    try { // Dauerhafter Autofokus, falls verfügbar
      if (caps.focusMode && caps.focusMode.includes("continuous"))
        await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] });
    } catch {}
    torchBtn.hidden = !caps.torch;
    status.textContent = "EAN-13-Code in den Rahmen halten";
    scanning = true;
    requestAnimationFrame(tick);
  }
  function stopCamera() {
    scanning = false;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null; torchOn = false;
  }
  torchBtn.onclick = async () => {
    torchOn = !torchOn;
    try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: torchOn }] }); } catch {}
  };

  async function tick(ts) {
    if (!scanning) return;
    requestAnimationFrame(tick);
    if (busy || ts - lastTick < 90 || video.readyState < 2 || !video.videoWidth) return;
    lastTick = ts; busy = true;
    try {
      // Mittlerer Streifen des Bildes (entspricht dem Rahmen), max. 1280 px breit
      const vw = video.videoWidth, vh = video.videoHeight;
      const sh = Math.round(vh * 0.5), sy = Math.round((vh - sh) / 2);
      const scale = Math.min(1, 1280 / vw);
      canvas.width = Math.round(vw * scale); canvas.height = Math.round(sh * scale);
      ctx.drawImage(video, 0, sy, vw, sh, 0, 0, canvas.width, canvas.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const res = await ZXingWASM.readBarcodes(img, {
        formats: ["EAN-13"], tryHarder: true, tryRotate: true, tryInvert: true,
        tryDownscale: true, maxNumberOfSymbols: 1,
      });
      const hit = res.find((r) => r.isValid !== false && /^\d{13}$/.test(r.text) && EAN13.isValid(r.text));
      if (hit && scanning) show(hit.text, true);
    } catch (e) {
      status.textContent = "Fehler beim Erkennen: " + e.message;
    } finally { busy = false; }
  }

  async function show(code, fresh) {
    stopCamera();
    if (fresh) { pushHistory(code); if (navigator.vibrate) navigator.vibrate(40); }
    card.innerHTML = EAN13.svg(code);
    scanView.hidden = true; resultView.hidden = false;
    try { wake = await navigator.wakeLock.request("screen"); } catch {}
  }
  $("again").onclick = () => {
    if (wake) { wake.release().catch(() => {}); wake = null; }
    resultView.hidden = true; scanView.hidden = false; startCamera();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (scanning) stopCamera(); }
    else if (!scanView.hidden && !stream) startCamera();
  });

  renderHistory();
  startCamera();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
