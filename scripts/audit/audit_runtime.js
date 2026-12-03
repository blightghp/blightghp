import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import puppeteer from "puppeteer";
import { PNG } from "pngjs";
import { contrastRatio, parseCssColor } from "../lib/audit_utils.js";
import { auditWorkerLifecycle } from "../lib/worker_lifecycle_audit.js";
import packageManifest from "../../package.json" with { type: "json" };

const EXPECTED_R09F_MATERIALS = 25;
const EXPECTED_R10B_VASCULAR_MATERIALS = 12;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const outputDirectory = process.env.BRAIN_AUDIT_DIR
  ? path.resolve(process.env.BRAIN_AUDIT_DIR)
  : path.join(os.tmpdir(), "brain-pro-visual-audit");
await mkdir(outputDirectory, { recursive: true });
const requestedGraphicsBackend = process.env.BRAIN_GRAPHICS_BACKEND === "hardware"
  ? "hardware"
  : "swiftshader";

async function saturatedPixelRatio(filename) {
  const png = PNG.sync.read(await readFile(path.join(outputDirectory, filename)));
  let saturated = 0;
  for (let index = 0; index < png.data.length; index += 4) {
    if (
      png.data[index] >= 250 &&
      png.data[index + 1] >= 250 &&
      png.data[index + 2] >= 250
    ) {
      saturated += 1;
    }
  }
  return saturated / (png.width * png.height);
}

const server = await createServer({
  root,
  logLevel: "warn",
  server: { host: "127.0.0.1", port: 4181 },
});

let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.BRAIN_BROWSER_EXECUTABLE || undefined,
    args: requestedGraphicsBackend === "hardware"
      ? [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--enable-gpu",
          "--use-angle=d3d11",
          "--disable-software-rasterizer",
        ]
      : ["--no-sandbox", "--disable-setuid-sandbox", "--use-angle=swiftshader"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
  await page.goto("http://127.0.0.1:4181/?snapshotCadence=2&rotation=0", {
    waitUntil: "networkidle0",
  });
  await page.waitForFunction(
    () => window.__BRAIN_ENGINE__?.diagnostics().runtime === "rust-wasm",
    { timeout: 30_000 },
  );
  await new Promise((resolve) => setTimeout(resolve, 1_500));

  await page.screenshot({ path: path.join(outputDirectory, "overview-desktop.png") });
  await page.focus("#tab-overview");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.activeElement?.id === "tab-laminar" &&
      document.querySelector("#tab-laminar")?.getAttribute("aria-selected") === "true",
  );
  await page.screenshot({ path: path.join(outputDirectory, "laminar-desktop.png") });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.activeElement?.id === "tab-cell" &&
      document.querySelector("#tab-cell")?.getAttribute("aria-selected") === "true",
  );
  await page.screenshot({ path: path.join(outputDirectory, "cell-desktop.png") });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.activeElement?.id === "tab-neuron" &&
      document.querySelector("#tab-neuron")?.getAttribute("aria-selected") === "true",
  );
  await page.screenshot({ path: path.join(outputDirectory, "neuron-desktop.png") });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.activeElement?.id === "tab-electricity" &&
      document.querySelector("#tab-electricity")?.getAttribute("aria-selected") === "true",
  );
  await page.screenshot({ path: path.join(outputDirectory, "electricity-desktop.png") });
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.activeElement?.id === "tab-synapse" &&
      document.querySelector("#tab-synapse")?.getAttribute("aria-selected") === "true",
  );
  await page.screenshot({ path: path.join(outputDirectory, "synapse-desktop.png") });
  await page.keyboard.press("Home");
  const keyboard = await page.evaluate(() => ({
    focused: document.activeElement?.id,
    selected: document.querySelector("#tab-overview")?.getAttribute("aria-selected"),
    laminarHidden: document.querySelector("#laminar-panel")?.hidden,
  }));
  if (keyboard.focused !== "tab-overview" || keyboard.selected !== "true" || !keyboard.laminarHidden) {
    throw new Error(`navegação por teclado inválida: ${JSON.stringify(keyboard)}`);
  }

  const visualGate = await page.evaluate(() => window.__BRAIN_ENGINE__.visualAudit());
  const renderedStateGate = await page.evaluate(() => window.__BRAIN_ENGINE__.renderedStateAudit());
  const electricalBoardGate = await page.evaluate(() => window.__BRAIN_ENGINE__.electricalBoardAudit());
  const neuronGate = await page.evaluate(() => window.__BRAIN_ENGINE__.neuronAudit());
  if (
    visualGate.provenance.total <= 0 ||
    visualGate.provenance.undeclared !== 0 ||
    visualGate.bindings.totalStateObjects !== visualGate.bindings.declaredBindings ||
    visualGate.bindings.missingBindings.length !== 0 ||
    visualGate.bindings.missingRedundancy.length !== 0 ||
    visualGate.invertibility.samples < 20 ||
    visualGate.invertibility.maximumError > visualGate.invertibility.tolerance ||
    Object.values(visualGate.redundancy).some((encoding) => !encoding)
  ) {
    throw new Error(`gates de apresentação incompletos: ${JSON.stringify(visualGate)}`);
  }
  if (renderedStateGate.maximumError > renderedStateGate.tolerance) {
    throw new Error(`pixel→estado excedeu a tolerância: ${JSON.stringify(renderedStateGate)}`);
  }
  if (
    electricalBoardGate.detail !== "cellular" ||
    electricalBoardGate.cost.totalDrawCalls !== 10 ||
    electricalBoardGate.cost.stateValuesPerSnapshot !== 108 ||
    electricalBoardGate.topology.synapseCount <= 0 ||
    electricalBoardGate.topology.meanDelaySeconds <= 0 ||
    electricalBoardGate.topology.meanAbsoluteGain <= 0
  ) {
    throw new Error(`orçamento/origem da Prancha Elétrica inválidos: ${JSON.stringify(electricalBoardGate)}`);
  }
  if (
    neuronGate.selectedCellId !== 0 ||
    !/^[0-9a-f]{16}$/.test(neuronGate.geometryHash) ||
    neuronGate.cost.totalDrawCalls !== 10 ||
    neuronGate.cost.stateValuesPerSnapshot !== 9 ||
    neuronGate.gradientVertexCount <= 0 ||
    neuronGate.compartmentLabels.join("/") !== "soma/proximal/distal" ||
    neuronGate.cost.geometryRebuildsPerFrame !== 0
  ) {
    throw new Error(`orçamento/geometria da vista Neurônio inválidos: ${JSON.stringify(neuronGate)}`);
  }

  const colorCaptures = [
    "overview-desktop.png",
    "laminar-desktop.png",
    "cell-desktop.png",
    "neuron-desktop.png",
    "electricity-desktop.png",
    "synapse-desktop.png",
  ];
  const saturation = Object.fromEntries(
    await Promise.all(
      colorCaptures.map(async (filename) => [filename, await saturatedPixelRatio(filename)]),
    ),
  );
  const saturatedCaptures = Object.entries(saturation).filter(([, ratio]) => ratio > 0.025);
  if (saturatedCaptures.length > 0) {
    throw new Error(`teto de bloom excedido: ${JSON.stringify(saturatedCaptures)}`);
  }

  const r09fGate = await page.evaluate(() => {
    const before = window.__BRAIN_ENGINE__.diagnostics();
    window.__BRAIN_ENGINE__.setView("overview");
    window.__BRAIN_ENGINE__.setMaterialProfile("realistic-illustrative");
    window.__BRAIN_ENGINE__.setClipping({
      enabled: true,
      orientation: "coronal",
      slab: false,
      position: 0.06,
    });
    window.__BRAIN_ENGINE__.setPresentationEffects({
      opacity: 0.78,
      xray: false,
      isolateMatter: false,
    });
    const active = window.__BRAIN_ENGINE__.presentationAudit();
    const after = window.__BRAIN_ENGINE__.diagnostics();
    return {
      before,
      after,
      active,
      text: {
        field: document.querySelector("#cut-probe-field")?.textContent,
        value: document.querySelector("#cut-probe-value")?.textContent,
        unit: document.querySelector("#cut-probe-unit")?.textContent,
        sampling: document.querySelector("#cut-probe-sampling")?.textContent,
      },
    };
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  await page.screenshot({ path: path.join(outputDirectory, "r09-f-realistic-coronal.png") });
  const r09fHashFields = [
    "stateHash",
    "corticothalamicHash",
    "cellPatchHash",
    "chemicalHash",
    "cellSpikeEventHash",
  ];
  if (
    r09fGate.active.material.activeProfile !== "realistic-illustrative" ||
    r09fGate.active.material.physicalMaterialObjects !==
      EXPECTED_R09F_MATERIALS + EXPECTED_R10B_VASCULAR_MATERIALS ||
    r09fGate.active.material.transmissionObjects !== 0 ||
    r09fGate.active.material.estimatedTransmissionPasses !== 0 ||
    r09fGate.active.material.bakedSurfaceShaderObjects !== 4 ||
    r09fGate.active.material.regionalBaseColorObjects !== 4 ||
    r09fGate.active.material.vascularMaterialObjects !== EXPECTED_R10B_VASCULAR_MATERIALS ||
    r09fGate.active.material.semanticGeometryChanges !== 0 ||
    r09fGate.active.clipping.planeCount !== 1 ||
    r09fGate.active.clipping.capSources !== 4 ||
    r09fGate.active.clipping.cutFaceShaderCaps !== 1 ||
    r09fGate.active.clipping.estimatedAdditionalDrawCalls >
      r09fGate.active.clipping.maximumAdditionalDrawCalls ||
    !r09fGate.active.probe.available ||
    r09fGate.text.field !== "field.waveActivity" ||
    r09fGate.text.unit !== "normalized field activity" ||
    !r09fGate.text.value?.includes("n=") ||
    !r09fGate.text.sampling?.includes("published cortical vertices") ||
    r09fHashFields.some((field) => r09fGate.before[field] !== r09fGate.after[field])
  ) {
    throw new Error(`gate de materialidade/corte inválido: ${JSON.stringify(r09fGate)}`);
  }
  const r09fFallback = await page.evaluate(() => {
    const before = window.__BRAIN_ENGINE__.toneMappingAudit();
    const active = window.__BRAIN_ENGINE__.setHighContrast(true);
    const report = window.__BRAIN_ENGINE__.presentationAudit();
    window.__BRAIN_ENGINE__.setHighContrast(false);
    const restored = window.__BRAIN_ENGINE__.toneMappingAudit();
    window.__BRAIN_ENGINE__.setMaterialProfile("schematic");
    window.__BRAIN_ENGINE__.setClipping({ enabled: false, slab: false });
    window.__BRAIN_ENGINE__.setPresentationEffects({ opacity: 1, xray: false });
    return { active, before, report, restored };
  });
  if (
    r09fFallback.active !== "schematic" ||
    r09fFallback.report.material.fallbackReason !== "high-contrast-requires-schematic" ||
    r09fFallback.before.effectiveMode !== "agx" ||
    r09fFallback.report.toneMapping.requestedMode !== "agx" ||
    r09fFallback.report.toneMapping.effectiveMode !== "aces" ||
    r09fFallback.report.toneMapping.fallbackReason !== "high-contrast" ||
    r09fFallback.restored.effectiveMode !== "agx"
  ) {
    throw new Error(`fallback R09-F inválido: ${JSON.stringify(r09fFallback)}`);
  }

  await page.evaluate(() => window.__BRAIN_ENGINE__.setColorMode("monochrome"));
  const monochrome = {};
  for (const view of ["overview", "laminar", "cell", "neuron", "electricity", "synapse"]) {
    await page.evaluate((nextView) => window.__BRAIN_ENGINE__.setView(nextView), view);
    await new Promise((resolve) => setTimeout(resolve, 80));
    const filename = `${view}-monochrome.png`;
    await page.screenshot({ path: path.join(outputDirectory, filename) });
    monochrome[view] = filename;
  }
  await page.evaluate(() => window.__BRAIN_ENGINE__.setView("overview"));
  const monochromeGate = await page.evaluate(() => ({
    report: window.__BRAIN_ENGINE__.visualAudit(),
    canvasFilter: getComputedStyle(document.querySelector("#canvas-container canvas")).filter,
  }));
  if (
    monochromeGate.report.colorMode !== "monochrome" ||
    !monochromeGate.canvasFilter.includes("grayscale")
  ) {
    throw new Error(`modo sem cor inoperante: ${JSON.stringify(monochromeGate)}`);
  }

  await page.evaluate(() => window.__BRAIN_ENGINE__.setView("synapse"));
  const views = await page.evaluate(() => ({
    tabCount: document.querySelectorAll(".view-tabs button[role='tab']").length,
    synapse: {
      selected: document.querySelector("#tab-synapse")?.getAttribute("aria-selected") === "true",
      glutamate: document.querySelector("#synapse-glutamate")?.textContent,
      gaba: document.querySelector("#synapse-gaba")?.textContent,
      occupancy: document.querySelector("#synapse-ampa-occupancy")?.textContent,
    },
    neuron: {
      soma: document.querySelector("#neuron-soma")?.textContent,
      proximal: document.querySelector("#neuron-proximal")?.textContent,
      distal: document.querySelector("#neuron-distal")?.textContent,
      adaptation: document.querySelector("#neuron-adaptation")?.textContent,
      tableRows: document.querySelectorAll(".neuron-table tbody tr").length,
      selectorCount: document.querySelectorAll("#cell-selector [data-cell-id]").length,
    },
  }));
  if (
    views.tabCount !== 6 ||
    !views.synapse.selected ||
    !views.synapse.glutamate?.endsWith("mol/m³") ||
    !views.synapse.gaba?.endsWith("mol/m³") ||
    !views.synapse.occupancy?.endsWith("%") ||
    !views.neuron.soma?.endsWith("mV") ||
    !views.neuron.proximal?.endsWith("mV") ||
    !views.neuron.distal?.endsWith("mV") ||
    !views.neuron.adaptation?.endsWith("pA") ||
    views.neuron.tableRows !== 13 ||
    views.neuron.selectorCount !== 12
  ) {
    throw new Error(`evidência das vistas Sinapse/Neurônio incompleta: ${JSON.stringify(views)}`);
  }
  await page.evaluate(() => window.__BRAIN_ENGINE__.setView("electricity"));
  await page.evaluate(() => window.__BRAIN_ENGINE__.setCaptureMode(true));
  const hashesBeforeElectricalControls = await page.evaluate(
    () => window.__BRAIN_ENGINE__.diagnostics(),
  );
  await page.evaluate(() => window.__BRAIN_ENGINE__.setCameraRotation(1.23));
  await page.select("#electrical-detail", "events");
  await page.select("#electrical-detail", "summary");
  await page.select("#electrical-detail", "cellular");
  const hashesAfterElectricalControls = await page.evaluate(
    () => window.__BRAIN_ENGINE__.diagnostics(),
  );
  const hashFields = [
    "stateHash",
    "corticothalamicHash",
    "cellPatchHash",
    "chemicalHash",
    "cellSpikeEventHash",
  ];
  if (hashFields.some((field) => hashesBeforeElectricalControls[field] !== hashesAfterElectricalControls[field])) {
    throw new Error(
      `controles de apresentação alteraram hashes: ${JSON.stringify({ hashesBeforeElectricalControls, hashesAfterElectricalControls })}`,
    );
  }
  const electricalView = await page.evaluate(() => ({
    selected: document.querySelector("#tab-electricity")?.getAttribute("aria-selected") === "true",
    voltage: document.querySelector("#board-voltage")?.textContent,
    current: document.querySelector("#board-net-current")?.textContent,
    conductance: document.querySelector("#board-conductance")?.textContent,
    delay: document.querySelector("#board-delay")?.textContent,
    tableRows: document.querySelectorAll(".electrical-table tbody tr").length,
  }));
  if (
    !electricalView.selected ||
    !electricalView.voltage?.endsWith("mV") ||
    !electricalView.current?.endsWith("pA") ||
    !electricalView.conductance?.endsWith("nS") ||
    !electricalView.delay?.endsWith("ms") ||
    electricalView.tableRows < 8
  ) {
    throw new Error(`equivalente textual da Prancha Elétrica incompleto: ${JSON.stringify(electricalView)}`);
  }
  const neuronSelection = await page.evaluate(() => {
    window.__BRAIN_ENGINE__.setSelectedCell(1);
    const selected = window.__BRAIN_ENGINE__.neuronAudit();
    window.__BRAIN_ENGINE__.setSelectedCell(4);
    const other = window.__BRAIN_ENGINE__.neuronAudit();
    window.__BRAIN_ENGINE__.setSelectedCell(1);
    const replay = window.__BRAIN_ENGINE__.neuronAudit();
    return {
      selected,
      other,
      replay,
      soma: document.querySelector("#neuron-soma")?.textContent,
      proximal: document.querySelector("#neuron-proximal")?.textContent,
      distal: document.querySelector("#neuron-distal")?.textContent,
      geometry: document.querySelector("#neuron-geometry-hash")?.textContent,
    };
  });
  if (
    neuronSelection.selected.selectedCellId !== 1 ||
    neuronSelection.other.selectedCellId !== 4 ||
    neuronSelection.replay.selectedCellId !== 1 ||
    neuronSelection.selected.geometryHash !== neuronSelection.replay.geometryHash ||
    neuronSelection.selected.geometryHash === neuronSelection.other.geometryHash ||
    neuronSelection.geometry !== neuronSelection.replay.geometryHash ||
    !neuronSelection.soma?.endsWith("mV") ||
    !neuronSelection.proximal?.endsWith("mV") ||
    !neuronSelection.distal?.endsWith("mV")
  ) {
    throw new Error(`seleção/geometria Neurônio inválida: ${JSON.stringify(neuronSelection)}`);
  }
  const hashesAfterNeuronSelection = await page.evaluate(
    () => window.__BRAIN_ENGINE__.diagnostics(),
  );
  if (hashFields.some((field) => hashesBeforeElectricalControls[field] !== hashesAfterNeuronSelection[field])) {
    throw new Error(
      `seleção celular alterou hashes: ${JSON.stringify({ hashesBeforeElectricalControls, hashesAfterNeuronSelection })}`,
    );
  }
  await page.evaluate(() => window.__BRAIN_ENGINE__.setCaptureMode(false));
  await page.evaluate(() => window.__BRAIN_ENGINE__.setView("cell"));
  await page.focus("#cell-select-0");
  await page.keyboard.press("Tab");
  const tabSelection = await page.evaluate(() => ({
    focused: document.activeElement?.id,
    selected: document.querySelector("#cell-select-1")?.getAttribute("aria-pressed"),
  }));
  if (tabSelection.focused !== "cell-select-1" || tabSelection.selected !== "true") {
    throw new Error(`Tab não percorreu células: ${JSON.stringify(tabSelection)}`);
  }
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document.querySelector("#tab-neuron")?.getAttribute("aria-selected") === "true" &&
    document.activeElement?.id === "neuron-back"
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() =>
    document.querySelector("#tab-cell")?.getAttribute("aria-selected") === "true" &&
    document.activeElement?.id === "cell-select-1"
  );
  await page.evaluate(() => window.__BRAIN_ENGINE__.setView("overview"));

  const colors = await page.evaluate(() => {
    const selectors = [
      ".brand",
      ".lede",
      ".control-group label",
      ".view-tabs button[aria-selected='true']",
      ".bayesian-stats strong",
    ];
    return selectors.map((selector) => ({
      selector,
      color: getComputedStyle(document.querySelector(selector)).color,
    }));
  });
  // The lightest glass-panel stop is a conservative background for text.
  const background = parseCssColor("rgb(9, 20, 37)");
  const contrast = colors.map(({ selector, color }) => ({
    selector,
    ratio: contrastRatio(parseCssColor(color), background),
  }));
  const failures = contrast.filter(({ ratio }) => ratio < 4.5);
  if (failures.length > 0) {
    throw new Error(`contraste abaixo de 4.5:1: ${JSON.stringify(failures)}`);
  }

  const runtimeEvidence = await page.evaluate(() => ({
    profile: window.__BRAIN_ENGINE__.profile(),
    abi: window.__BRAIN_ENGINE__.abiEvidence(),
  }));
  const { profile, abi } = runtimeEvidence;
  const lifecycle = await auditWorkerLifecycle(page);
  if (
    profile.snapshotCadenceTicks !== 2 ||
    profile.sampleCount < 5 ||
    profile.workerLatencyMs.p95 <= 0 ||
    profile.frameCpuMs.p95 <= 0 ||
    profile.gpu.drawCalls <= 0 ||
    profile.memory.snapshotBytes <= 0 ||
    profile.memory.geometries <= 0 ||
    profile.environment.browser.userAgent === "unknown" ||
    profile.environment.hardware.logicalCores <= 0 ||
    !profile.environment.hardware.webglRenderer ||
    profile.environment.simulation.runtime !== "rust-wasm" ||
    profile.environment.simulation.preset !== "interactive-default" ||
    profile.environment.simulation.units <= 0 ||
    profile.environment.simulation.synapses <= 0 ||
    profile.environment.simulation.fieldVertices <= 0 ||
    profile.environment.simulation.stepSeconds <= 0
  ) {
    throw new Error(`perfil incompleto: ${JSON.stringify(profile)}`);
  }
  const softwareRenderer = /swiftshader|llvmpipe|software/i.test(
    profile.environment.hardware.webglRenderer,
  );
  if (requestedGraphicsBackend === "hardware" && softwareRenderer) {
    throw new Error(
      `GPU física solicitada, mas renderer de software foi selecionado: ` +
      profile.environment.hardware.webglRenderer,
    );
  }

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.screenshot({ path: path.join(outputDirectory, "overview-mobile.png") });
  const layout = await page.evaluate(() => ({
    horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    panelRight: document.querySelector("#overview-panel")?.getBoundingClientRect().right,
    panelTop: document.querySelector("#overview-panel")?.getBoundingClientRect().top,
    tabsBottom: document.querySelector(".view-tabs")?.getBoundingClientRect().bottom,
    viewportWidth: document.documentElement.clientWidth,
  }));
  if (
    layout.horizontalOverflow ||
    layout.panelRight > layout.viewportWidth ||
    layout.panelTop < layout.tabsBottom + 8
  ) {
    throw new Error(`layout móvel fora da viewport: ${JSON.stringify(layout)}`);
  }

  const report = {
    schemaVersion: 2,
    capturedAt: new Date().toISOString(),
    source: {
      commit: execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim(),
      productVersion: packageManifest.version,
      command: "npm run audit:runtime",
      requestedGraphicsBackend,
    },
    viewports: ["1440x960", "390x844"],
    captures: [
      "overview-desktop.png",
      "laminar-desktop.png",
      "cell-desktop.png",
      "neuron-desktop.png",
      "electricity-desktop.png",
      "synapse-desktop.png",
      "r09-f-realistic-coronal.png",
      "overview-mobile.png",
      ...Object.values(monochrome),
    ],
    keyboard,
    tabSelection,
    views,
    contrast,
    saturation,
    visualGate,
    electricalBoardGate,
    neuronGate,
    neuronSelection,
    r09f: {
      materialityAndClipping: r09fGate.active,
      textualProbe: r09fGate.text,
      fallback: r09fFallback,
      hashInvariance: {
        fields: r09fHashFields,
        before: r09fGate.before,
        after: r09fGate.after,
      },
    },
    neuronHashInvariance: {
      fields: hashFields,
      before: hashesBeforeElectricalControls,
      after: hashesAfterNeuronSelection,
    },
    electricalView,
    electricalHashInvariance: {
      fields: hashFields,
      before: hashesBeforeElectricalControls,
      after: hashesAfterElectricalControls,
    },
    renderedStateGate,
    monochromeGate,
    abi: {
      ...abi,
      bufferCount: abi.buffers.length,
      snapshotBytes: abi.buffers.reduce((total, buffer) => total + buffer.byteLength, 0),
      lifecycle,
    },
    auditHost: {
      cpu: os.cpus()[0]?.model ?? "unknown",
      logicalCores: os.cpus().length,
      memoryBytes: os.totalmem(),
      platform: os.platform(),
      release: os.release(),
      architecture: os.arch(),
    },
    profile,
  };
  await writeFile(
    path.join(outputDirectory, "runtime-audit.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  console.log(
    `auditoria visual concluída: ${profile.sampleCount} amostras, ` +
      `latência p95 ${profile.workerLatencyMs.p95.toFixed(2)} ms, ${outputDirectory}`,
  );
} finally {
  await browser?.close();
  await server.close();
}
