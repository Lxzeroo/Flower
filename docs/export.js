"use strict";

const EXPORT_WIDTH = 1080;
const EXPORT_HEIGHT = 1920;
const EXPORT_FPS = 60;
const download = byId("download");
const cancelExport = byId("cancel-export");
const exportStatus = byId("export-status");
const exportFile = byId("export-file");
let exportJob;

async function exportLoop(settings, signal, onProgress) {
  const {BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeVideo} =
    await import("./vendor/mediabunny-1.66.8.min.mjs");
  signal.throwIfAborted();
  const quality = new Quality({bitrate: 16_000_000});
  const supported = await canEncodeVideo("avc", {
    width: EXPORT_WIDTH, height: EXPORT_HEIGHT, frameRate: EXPORT_FPS, quality,
  });
  signal.throwIfAborted();
  if (!supported) throw new Error("This browser cannot encode H.264 at 1080 × 1920 and 60 fps. Try desktop Chrome or Edge.");

  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_WIDTH;
  canvas.height = EXPORT_HEIGHT;
  const context = canvas.getContext("2d", {alpha: false});
  const composition = makeBouquet(settings.seed, settings.species);
  const textures = {};
  const source = new CanvasSource(canvas, {codec: "avc", quality, keyFrameInterval: 2});
  const target = new BufferTarget();
  const output = new Output({format: new Mp4OutputFormat({fastStart: "in-memory"}), target});
  output.addVideoTrack(source, {frameRate: EXPORT_FPS});

  try {
    await output.start();
    const total = DURATION * EXPORT_FPS;
    for (let frame = 0; frame < total; frame += 1) {
      signal.throwIfAborted();
      const timestamp = frame / EXPORT_FPS;
      renderFrame(context, timestamp, composition, settings, textures);
      await source.add(timestamp, 1 / EXPORT_FPS);
      if (frame % 8 === 7) {
        onProgress((frame + 1) / total);
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    signal.throwIfAborted();
    await output.finalize();
    signal.throwIfAborted();
    return new Blob([target.buffer], {type: "video/mp4"});
  } catch (error) {
    if (output.state !== "finalized") await output.cancel();
    throw error;
  }
}

download.addEventListener("click", async () => {
  if (exportJob) return;
  const settings = previewSettings();
  exportJob = new AbortController();
  if (exportFile.hasAttribute("href")) {
    URL.revokeObjectURL(exportFile.href);
    exportFile.removeAttribute("href");
  }
  exportFile.hidden = true;
  exportStatus.hidden = false;
  exportStatus.textContent = "Preparing MP4 export…";
  download.disabled = true;
  cancelExport.hidden = false;
  try {
    const file = await exportLoop(settings, exportJob.signal, progress => {
      const message = progress < 1 ? `Rendering MP4… ${Math.floor(progress * 100)}%` : "Finishing MP4…";
      if (exportStatus.textContent !== message) exportStatus.textContent = message;
    });
    exportFile.href = URL.createObjectURL(file);
    exportFile.download = `flower-${settings.species}-seed-${settings.seed}.mp4`;
    exportFile.hidden = false;
    exportStatus.textContent = "Your MP4 is ready.";
    exportFile.click();
  } catch (error) {
    exportStatus.textContent = exportJob.signal.aborted ? "Export cancelled." : (error.message || "MP4 export failed.");
  } finally {
    exportJob = undefined;
    download.disabled = false;
    cancelExport.hidden = true;
  }
});

cancelExport.addEventListener("click", () => exportJob?.abort());
