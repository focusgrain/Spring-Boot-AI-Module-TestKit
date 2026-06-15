
(() => {
  const state = {
    projectRootName: "",
    directoryHandle: null,
    usingHandleSave: false,
    caseFiles: [],
    caseEntries: [],
    baselineFiles: [],
    reportRuns: [],
    reportCases: [],
    selectedEntryId: null,
    selectedListTreeNode: null,
    selectedReportCaseId: null,
    selectedReportPath: null,
    selectedReportRunId: null,
    selectedCaseFlowNode: null,
    selectedReportFlowNode: null,
    reportDetailBackView: null,
    caseReportsBackContext: null,
    reportDetailBackContext: null,
    reportMode: "runs",
    reportCaseFilter: "",
    reportStatusFilter: "",
    caseView: "directory",
    metadataFilter: "",
    rawReportTab: "case",
    detailMode: "visual",
    view: "list",
    collapsed: {},
    runtimeIssues: [],
    filters: { search: "", type: "", priority: "", tag: "" },
    metadata: { manifest: null, operations: [], fixtures: [], assertions: [], enums: [], dtoSchemas: {}, caseCatalog: [] },
    mode: "basic"
  };

  const DEBUG_FLOW_SCROLL = false;

  const $ = (id) => document.getElementById(id);
  const els = {
    openFolderBtn: $("open-folder-btn"), rescanBtn: $("rescan-btn"), fallbackInput: $("fallback-input"), reportInput: $("report-input"),
    searchInput: $("search-input"), typeFilter: $("type-filter"), priorityFilter: $("priority-filter"), tagFilter: $("tag-filter"),
    validateCurrentBtn: $("validate-current-btn"), validateAllBtn: $("validate-all-btn"), saveCurrentBtn: $("save-current-btn"), saveAllBtn: $("save-all-btn"),
    filterGroup: document.querySelector(".filter-group"),
    modeBadge: $("mode-badge"), projectBadge: $("project-badge"), detailHeaderDot: $("detail-header-dot"), detailHeaderTitle: $("detail-header-title"), detailHeaderScope: $("detail-header-scope"),
    viewCasesBtn: $("view-cases-btn"), viewReportsBtn: $("view-reports-btn"),
    caseViewDirectoryBtn: $("case-view-directory-btn"), caseViewApiBtn: $("case-view-api-btn"), caseViewScenarioBtn: $("case-view-scenario-btn"),
    detailVisualBtn: $("detail-visual-btn"), detailStructuredBtn: $("detail-structured-btn"), detailRawBtn: $("detail-raw-btn"), detailContentGrid: $("detail-content-grid"),
    editorPanelTitle: $("editor-panel-title"), editorValidationBadge: $("editor-validation-badge"),
    editorPanel: $("editor-panel"), metadataPanel: $("metadata-panel"), metadataCount: $("metadata-count"),
    currentFileBadge: $("current-file-badge"), rawEditor: $("raw-editor"), rawHint: $("raw-hint"), applyRawBtn: $("apply-raw-btn"),
    listPage: $("list-page"), detailLayout: $("detail-layout"), rawArea: $("raw-area"), listCountBadge: $("list-count-badge"),
    runtimeSummary: $("runtime-summary"), caseTable: $("case-table"), backListBtn: $("back-list-btn"),
    caseTree: $("case-tree"), treeCountBadge: $("tree-count-badge"), caseListTitle: $("case-list-title"), caseListSubtitle: $("case-list-subtitle"), caseListCountBadge: $("case-list-count-badge"),
    reportLayout: $("report-layout"), reportBackBtn: $("report-back-btn"), reportPageTitle: $("report-page-title"), reportCountBadge: $("report-count-badge"), reportPanel: $("report-panel")
  };

  const uid = (prefix) => prefix + "_" + Math.random().toString(36).slice(2, 10);
  const clone = (value) => value == null ? value : JSON.parse(JSON.stringify(value));
  const text = (value) => value == null ? "" : String(value);
  const ensureObject = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const ensureArray = (value) => Array.isArray(value) ? value : [];
  const DEFAULT_WORKBENCH_MANIFEST = "./workbench-manifest.json";
  const DEFAULT_REPORT_INDEX = "../../../../doc/temp/test-reports/workbench-index.js";
  const isCaseCandidate = (path) => /\.(yaml|yml|json)$/i.test(path);
  const isGeneratedCaseCopy = (path) => /(^|[\\/])target[\\/]+test-classes[\\/]+moduletest[\\/]+cases[\\/]+/i.test(path);
  const isMetadataPath = (path) => /(^|[\\/])metadata[\\/]+/i.test(path);
  const isBaselinePath = (path) => /(^|[\\/])moduletest[\\/]+((sql[\\/]+)?baseline)[\\/]+.*\.sql$/i.test(path);
  const isReportPath = (path) => /(^|[\\/])(?:test-reports[\\/]+)?runs[\\/]+.+\.(json|js)$/i.test(path);
  const isWorkbenchReadablePath = (path) => isCaseCandidate(path) || isBaselinePath(path) || isReportPath(path);
  const detectFormat = (path) => /\.json$/i.test(path) ? "json" : "yaml";
  const firstDefined = (...values) => values.find((value) => value !== undefined && value !== null && value !== "");

  function escapeHtml(value) {
    return text(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function reorderKnownKeys(target, preferredKeys) {
    const result = {};
    preferredKeys.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(target, key) && target[key] !== undefined) result[key] = target[key];
    });
    Object.keys(target).forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(result, key) && target[key] !== undefined) result[key] = target[key];
    });
    return result;
  }

  const normalizeCaptureList = (list) => ensureArray(list).map((item) => reorderKnownKeys(ensureObject(item), ["from", "as"]));

  function normalizeAssertionBlock(block) {
    const normalized = ensureObject(block);
    normalized.response = ensureArray(normalized.response).map((item) => reorderKnownKeys(ensureObject(item), ["path", "equals"]));
    normalized.db = ensureArray(normalized.db).map((item) => {
      const value = reorderKnownKeys(ensureObject(item), ["table", "where", "count", "checks"]);
      value.checks = ensureArray(value.checks).map((check) => reorderKnownKeys(ensureObject(check), ["column", "equals"]));
      return value;
    });
    return reorderKnownKeys(normalized, ["response", "db"]);
  }

  const normalizeRequest = (request) => reorderKnownKeys({ dtoType: ensureObject(request).dtoType, body: ensureObject(request).body == null ? {} : ensureObject(request).body }, ["dtoType", "body"]);

  function normalizePrepare(prepare) {
    const normalized = ensureObject(prepare);
    normalized.actions = ensureArray(normalized.actions).map((action) => reorderKnownKeys({ action: ensureObject(action).action, saveAs: ensureObject(action).saveAs, args: ensureObject(action).args == null ? {} : ensureObject(action).args }, ["action", "saveAs", "args"]));
    return reorderKnownKeys(normalized, ["actions"]);
  }

  function normalizeStep(step) {
    const normalized = ensureObject(step);
    return reorderKnownKeys({ stepId: normalized.stepId, operation: normalized.operation, args: normalized.args == null ? {} : normalized.args, request: normalized.request ? normalizeRequest(normalized.request) : undefined, capture: normalizeCaptureList(normalized.capture), assertions: normalizeAssertionBlock(normalized.assertions) }, ["stepId", "operation", "args", "request", "capture", "assertions"]);
  }

  function normalizeCaseDefinition(item) {
    const normalized = ensureObject(item);
    return reorderKnownKeys({
      caseId: normalized.caseId,
      title: normalized.title,
      type: normalized.type,
      operation: normalized.operation,
      priority: normalized.priority,
      caseNature: normalized.caseNature,
      entryClass: normalized.entryClass,
      entryMethod: normalized.entryMethod,
      businessDomain: normalized.businessDomain,
      businessFlow: normalized.businessFlow,
      scenarioVariant: normalized.scenarioVariant,
      primaryOperation: normalized.primaryOperation,
      coveredOperations: ensureArray(normalized.coveredOperations),
      tags: ensureArray(normalized.tags),
      prepare: normalizePrepare(normalized.prepare),
      request: normalized.request ? normalizeRequest(normalized.request) : undefined,
      capture: normalizeCaptureList(normalized.capture),
      assertions: normalizeAssertionBlock(normalized.assertions),
      steps: ensureArray(normalized.steps).map(normalizeStep),
      finalAssert: normalizeAssertionBlock(normalized.finalAssert)
    }, ["caseId", "title", "type", "operation", "priority", "caseNature", "entryClass", "entryMethod", "businessDomain", "businessFlow", "scenarioVariant", "primaryOperation", "coveredOperations", "tags", "prepare", "request", "capture", "assertions", "steps", "finalAssert"]);
  }

  function normalizeCaseFileData(data) {
    const root = ensureObject(data);
    root.suite = text(root.suite);
    root.cases = ensureArray(root.cases).map(normalizeCaseDefinition);
    return reorderKnownKeys(root, ["suite", "cases"]);
  }

  function parseByFormat(raw, format) {
    const value = text(raw).replace(/^\uFEFF/, "");
    if (format === "json") return JSON.parse(value);
    if (!window.jsyaml) throw new Error("未加载 YAML 解析库。");
    return window.jsyaml.load(protectLargeIntegerLiterals(value));
  }

  function protectLargeIntegerLiterals(rawYaml) {
    return text(rawYaml)
      .replace(/^(\s*[\w.-]+\s*:\s*)(-?\d{16,})(\s*)$/gm, (_, prefix, value, suffix) => `${prefix}'${value}'${suffix}`)
      .replace(/^(\s*-\s*)(-?\d{16,})(\s*)$/gm, (_, prefix, value, suffix) => `${prefix}'${value}'${suffix}`);
  }

  function parseReportScript(raw) {
    const value = text(raw).replace(/^\uFEFF/, "");
    const pushMarker = "MODULE_TEST_WORKBENCH_REPORTS.push(";
    const assignMarker = "MODULE_TEST_WORKBENCH_REPORT_INDEX =";
    const pushIndex = value.indexOf(pushMarker);
    if (pushIndex >= 0) {
      const start = value.indexOf("(", pushIndex) + 1;
      const end = value.lastIndexOf(");");
      if (start <= 0 || end < start) throw new Error("报告 JS wrapper 格式不正确。");
      return JSON.parse(value.slice(start, end));
    }
    const assignIndex = value.indexOf(assignMarker);
    if (assignIndex >= 0) {
      const start = value.indexOf("{", assignIndex);
      const end = value.lastIndexOf("}");
      if (start < 0 || end < start) throw new Error("报告索引 JS wrapper 格式不正确。");
      return JSON.parse(value.slice(start, end + 1));
    }
    throw new Error("未识别的报告 JS wrapper。");
  }

  function parseReportFile(item) {
    if (/\.js$/i.test(item.path)) {
      const payload = item.data ? item : parseReportScript(item.text);
      return payload.data || payload;
    }
    return item.data || JSON.parse(item.text);
  }

  function stringifyByFormat(data, format) {
    const normalized = normalizeCaseFileData(clone(data));
    if (format === "json") return JSON.stringify(normalized, null, 2);
    return window.jsyaml.dump(normalized, { lineWidth: -1, noRefs: true, sortKeys: false });
  }

  function parseJsonArea(raw, fallback) {
    const trimmed = text(raw).trim();
    if (!trimmed) return clone(fallback);
    return JSON.parse(trimmed);
  }

  const prettyJson = (value) => JSON.stringify(value == null ? {} : value, null, 2);

  function normalizeManifest(data) {
    const manifest = ensureObject(data);
    return reorderKnownKeys({
      projectName: firstDefined(manifest.projectName, manifest.name),
      metadataVersion: firstDefined(manifest.metadataVersion, manifest.version),
      caseRoot: manifest.caseRoot,
      metadataRoot: manifest.metadataRoot,
      baselineRoot: firstDefined(manifest.baselineRoot, manifest.baselineSqlRoot),
      defaultCaseFormat: manifest.defaultCaseFormat,
      uiMode: manifest.uiMode,
      generatedAt: manifest.generatedAt
    }, ["projectName", "metadataVersion", "caseRoot", "metadataRoot", "baselineRoot", "defaultCaseFormat", "uiMode", "generatedAt"]);
  }

  function normalizeOperationMeta(item) {
    const value = ensureObject(item);
    return reorderKnownKeys({
      operationId: firstDefined(value.operationId, value.id),
      title: firstDefined(value.title, value.displayName, value.name),
      entryType: value.entryType,
      entryName: firstDefined(value.entryName, value.entry, value.client),
      dtoType: value.dtoType,
      description: firstDefined(value.description, value.summary),
      source: value.source,
      status: value.status,
      confidence: value.confidence,
      editableHints: ensureArray(value.editableHints),
      purpose: value.purpose,
      implementationSummary: value.implementationSummary,
      behavior: ensureArray(value.behavior),
      sideEffects: ensureArray(value.sideEffects),
      runtimeEffects: ensureArray(value.runtimeEffects),
      businessMeaning: value.businessMeaning,
      commonUsage: ensureArray(value.commonUsage),
      caution: value.caution
    }, ["operationId", "title", "entryType", "entryName", "dtoType", "description", "purpose", "implementationSummary", "behavior", "sideEffects", "runtimeEffects", "businessMeaning", "commonUsage", "caution", "source", "status", "confidence", "editableHints"]);
  }

  function normalizeFixtureMeta(item) {
    const value = ensureObject(item);
    return reorderKnownKeys({
      actionId: firstDefined(value.actionId, value.id),
      title: firstDefined(value.title, value.displayName, value.name),
      description: firstDefined(value.description, value.summary),
      source: value.source,
      status: value.status,
      confidence: value.confidence,
      args: ensureArray(value.args),
      returns: ensureArray(value.returns),
      purpose: value.purpose,
      implementationSummary: value.implementationSummary,
      behavior: ensureArray(value.behavior),
      sideEffects: ensureArray(value.sideEffects),
      runtimeEffects: ensureArray(value.runtimeEffects),
      businessMeaning: value.businessMeaning,
      commonUsage: ensureArray(value.commonUsage),
      caution: value.caution
    }, ["actionId", "title", "description", "purpose", "implementationSummary", "behavior", "sideEffects", "runtimeEffects", "businessMeaning", "commonUsage", "caution", "source", "status", "confidence", "args", "returns"]);
  }

  function normalizeAssertionMeta(item) {
    const value = ensureObject(item);
    return reorderKnownKeys({
      type: firstDefined(value.type, value.id),
      title: firstDefined(value.title, value.displayName, value.name),
      description: firstDefined(value.description, value.summary),
      supported: value.supported !== false,
      fields: ensureArray(value.fields),
      operators: ensureArray(value.operators),
      purpose: value.purpose,
      executionLogic: ensureArray(value.executionLogic),
      businessUsage: ensureArray(value.businessUsage),
      caution: value.caution,
      notes: value.notes
    }, ["type", "title", "description", "purpose", "executionLogic", "businessUsage", "caution", "notes", "supported", "fields", "operators"]);
  }

  function normalizeEnumMeta(item) {
    const value = ensureObject(item);
    return reorderKnownKeys({
      enumName: firstDefined(value.enumName, value.group, value.type),
      code: firstDefined(value.code, value.value, value.id),
      label: firstDefined(value.label, value.displayName, value.name),
      source: value.source
    }, ["enumName", "code", "label", "source"]);
  }

  function metadataCount() {
    return (state.metadata.manifest ? 1 : 0) + state.metadata.operations.length + state.metadata.fixtures.length + state.metadata.assertions.length + state.metadata.enums.length + Object.keys(state.metadata.dtoSchemas).length + state.metadata.caseCatalog.length;
  }

  function determineMode() {
    const hasAny = metadataCount() > 0;
    const isFull = Boolean(state.metadata.manifest && state.metadata.operations.length && state.metadata.fixtures.length && state.metadata.assertions.length && Object.keys(state.metadata.dtoSchemas).length);
    state.mode = isFull ? "full" : hasAny ? "enhanced" : "basic";
  }

  const modeText = () => state.mode === "full" ? "完整模式" : state.mode === "enhanced" ? "增强模式" : "基础模式";
  const modeDescription = () => state.mode === "full" ? "metadata 完整，已启用更强的说明和辅助校验。" : state.mode === "enhanced" ? "检测到部分 metadata，已启用部分 operation / action / DTO 说明。" : "未检测到完整 metadata，当前按基础模式工作，仍可浏览、编辑、保存 case。";

  function resetState() {
    state.caseFiles = [];
    state.caseEntries = [];
    state.selectedListTreeNode = null;
    state.baselineFiles = [];
    state.reportRuns = [];
    state.reportCases = [];
    state.selectedEntryId = null;
    state.selectedReportCaseId = null;
    state.selectedReportPath = null;
    state.selectedReportRunId = null;
    state.selectedCaseFlowNode = null;
    state.selectedReportFlowNode = null;
    state.reportMode = "runs";
    state.rawReportTab = "case";
    state.detailMode = "visual";
    state.view = "list";
    state.collapsed = {};
    state.runtimeIssues = [];
    state.metadata = { manifest: null, operations: [], fixtures: [], assertions: [], enums: [], dtoSchemas: {}, caseCatalog: [] };
  }

  function addRuntimeIssue(kind, message, detail) {
    const key = [kind, message, detail || ""].join("|");
    if (!state.runtimeIssues.some((item) => item.key === key)) state.runtimeIssues.push({ key, kind, message, detail });
  }

  function urlDir(url) {
    const value = text(url);
    const index = value.lastIndexOf("/");
    return index < 0 ? "." : value.slice(0, index + 1);
  }

  function joinUrl(base, relativePath) {
    try {
      return new URL(relativePath, new URL(base, window.location.href)).href;
    } catch (error) {
      return relativePath;
    }
  }

  async function fetchText(relativeUrl) {
    const response = await fetch(relativeUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("HTTP " + response.status + " " + response.statusText);
    }
    return response.text();
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.async = false;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load script"));
      document.head.appendChild(script);
    });
  }

  function normalizeManifestFileEntry(entry) {
    if (typeof entry === "string") return { path: entry, displayPath: entry };
    const value = ensureObject(entry);
    return { path: value.path || value.url || "", displayPath: value.displayPath || value.path || value.url || "" };
  }

  async function readWorkbenchListedFiles(fileEntries, baseUrl) {
    const files = [];
    for (const entry of ensureArray(fileEntries).map(normalizeManifestFileEntry).filter((item) => item.path)) {
      try {
        files.push({
          path: entry.displayPath,
          text: await fetchText(joinUrl(baseUrl, entry.path)),
          handle: null
        });
      } catch (error) {
        addRuntimeIssue("autoload", "默认工作台文件读取失败", entry.path + " | " + error.message);
      }
    }
    return files;
  }

  async function readWorkbenchReportFiles(reportIndexPath) {
    const files = [];
    const indexPath = reportIndexPath || DEFAULT_REPORT_INDEX;
    try {
      const indexUrl = joinUrl(window.location.href, indexPath);
      let indexData;
      if (/\.js$/i.test(indexPath)) {
        window.MODULE_TEST_WORKBENCH_REPORT_INDEX = null;
        window.MODULE_TEST_WORKBENCH_REPORTS = [];
        await loadScript(indexUrl);
        indexData = ensureObject(window.MODULE_TEST_WORKBENCH_REPORT_INDEX);
      } else {
        if (window.location.protocol === "file:") {
          console.info("[case-workbench] skip json report index on file://", indexPath);
          return files;
        }
        indexData = JSON.parse(await fetchText(indexUrl));
      }
      const indexBase = urlDir(indexUrl);
      for (const reportPath of ensureArray(indexData.files || indexData.reportFiles).filter(Boolean)) {
        try {
          if (/\.js$/i.test(reportPath)) {
            const before = ensureArray(window.MODULE_TEST_WORKBENCH_REPORTS).length;
            await loadScript(joinUrl(indexBase, reportPath));
            const loaded = ensureArray(window.MODULE_TEST_WORKBENCH_REPORTS).slice(before);
            loaded.forEach((item) => files.push({
              path: item.path || reportPath,
              text: JSON.stringify(item.data || item),
              data: item.data || item,
              handle: null
            }));
          } else {
            files.push({
              path: reportPath,
              text: await fetchText(joinUrl(indexBase, reportPath)),
              handle: null
            });
          }
        } catch (error) {
          addRuntimeIssue("autoload", "默认报告文件读取失败", reportPath + " | " + error.message);
        }
      }
    } catch (error) {
      if (window.location.protocol === "file:" && indexPath === DEFAULT_REPORT_INDEX) {
        console.info("[case-workbench] default report index not loaded on file://", indexPath, error.message);
        return files;
      }
      addRuntimeIssue("autoload", "默认报告索引未加载", indexPath + " | " + error.message);
    }
    return files;
  }

  function readEmbeddedWorkbenchFiles() {
    const data = ensureObject(window.MODULE_TEST_WORKBENCH_DATA);
    const files = ensureArray(data.files).concat(ensureArray(data.reportFiles)).map((item) => {
      const value = ensureObject(item);
      return {
        path: value.displayPath || value.path || "",
        text: text(value.text),
        handle: null
      };
    }).filter((item) => item.path && item.text);
    if (!files.length) return false;
    state.directoryHandle = null;
    state.projectRootName = data.projectName || data.moduleName || "moduletest";
    state.usingHandleSave = false;
    loadProjectFiles(files);
    return true;
  }

  async function autoLoadDefaultWorkbench() {
    if (readEmbeddedWorkbenchFiles()) {
      const embeddedData = ensureObject(window.MODULE_TEST_WORKBENCH_DATA);
      if (!ensureArray(embeddedData.reportFiles).length) {
        const reportFiles = await readWorkbenchReportFiles();
        if (reportFiles.length) {
          reportFiles.forEach((item) => {
            try { ingestReportFile(item); }
            catch (error) {
              console.warn("report parse failed:", item.path, error);
              addRuntimeIssue("report", "测试报告解析失败", item.path + " | " + error.message);
            }
          });
          renderAll();
        }
      }
      return true;
    }
    try {
      const manifestUrl = joinUrl(window.location.href, DEFAULT_WORKBENCH_MANIFEST);
      const manifest = JSON.parse(await fetchText(manifestUrl));
      const files = await readWorkbenchListedFiles(manifest.files, urlDir(manifestUrl));
      files.push(...await readWorkbenchReportFiles(manifest.reportIndex));
      state.directoryHandle = null;
      state.projectRootName = manifest.projectName || manifest.moduleName || "moduletest";
      state.usingHandleSave = false;
      loadProjectFiles(files);
      if (!files.length) {
        addRuntimeIssue("autoload", "默认索引存在但未加载到文件", "请检查 workbench-manifest.json 中的 files/reportIndex 路径。");
        renderAll();
      }
      return true;
    } catch (error) {
      return false;
    }
  }

  function ingestMetadataFile(item) {
    const data = parseByFormat(item.text, detectFormat(item.path));
    const path = item.path.toLowerCase();
    if (/project-manifest\.(json|yaml|yml)$/.test(path)) state.metadata.manifest = normalizeManifest(data);
    else if (/case-catalog\.(json|yaml|yml)$/.test(path)) state.metadata.caseCatalog = ensureArray(data.cases || data).map((item) => ensureObject(item));
    else if (/operation-catalog\.(json|yaml|yml)$/.test(path)) state.metadata.operations = ensureArray(data.operations || data).map(normalizeOperationMeta);
    else if (/fixture-action-catalog\.(json|yaml|yml)$/.test(path)) state.metadata.fixtures = ensureArray(data.actions || data.fixtureActions || data).map(normalizeFixtureMeta);
    else if (/assertion-catalog\.(json|yaml|yml)$/.test(path)) state.metadata.assertions = ensureArray(data.assertionTypes || data.assertions || data).map(normalizeAssertionMeta);
    else if (/enum-catalog\.(json|yaml|yml)$/.test(path)) state.metadata.enums = ensureArray(data.enums || data).map(normalizeEnumMeta);
    else if (/(^|[\\/])dto-schema[\\/]+/.test(path)) {
      const dtoType = firstDefined(data.dtoType, data.typeName, path.split(/[\\/]/).pop().replace(/\.(json|yaml|yml)$/i, ""));
      state.metadata.dtoSchemas[dtoType] = reorderKnownKeys({
        dtoType,
        javaClass: firstDefined(data.javaClass, data.typeName, dtoType),
        source: data.source,
        status: data.status,
        fields: ensureArray(data.fields)
      }, ["dtoType", "javaClass", "source", "status", "fields"]);
    }
  }

  function loadProjectFiles(files) {
    resetState();
    if (files.some((item) => /\.ya?ml$/i.test(item.path)) && !window.jsyaml) {
      addRuntimeIssue("dependency", "YAML 解析库未加载，当前无法读取 .yaml/.yml 用例文件。", "请确认工作台目录下存在 ./vendor/js-yaml.min.js，并与 index.html 一起移动。");
    }
    files.forEach((item) => {
      if (isBaselinePath(item.path)) {
        state.baselineFiles.push(normalizeBaselineFile(item));
        return;
      }
      if (isReportPath(item.path)) {
        try { ingestReportFile(item); } catch (error) { console.warn("report parse failed:", item.path, error); addRuntimeIssue("report", "测试报告解析失败", item.path + " | " + error.message); }
        return;
      }
      if (isMetadataPath(item.path)) {
        try { ingestMetadataFile(item); } catch (error) { console.warn("metadata parse failed:", item.path, error); addRuntimeIssue("metadata", "metadata 解析失败", item.path + " | " + error.message); }
        return;
      }
      if (isGeneratedCaseCopy(item.path)) {
        return;
      }
      try {
        const format = detectFormat(item.path);
        const data = normalizeCaseFileData(parseByFormat(item.text, format));
        if (!data.cases.length) return;
        state.caseFiles.push({ fileId: uid("file"), path: item.path, format, handle: item.handle || null, data, currentText: stringifyByFormat(data, format), originalText: item.text, dirty: false, validation: { errors: [], warnings: [] } });
      } catch (error) {
        console.warn("case parse failed:", item.path, error);
        addRuntimeIssue("case", "用例文件解析失败", item.path + " | " + error.message);
      }
    });
    rebuildEntries();
    validateAllCases();
    determineMode();
    state.projectRootName = state.metadata.manifest && state.metadata.manifest.projectName ? state.metadata.manifest.projectName : state.projectRootName;
    if (state.caseEntries.length) state.selectedEntryId = state.caseEntries[0].entryId;
    renderAll();
  }

  function appendReportFiles(files) {
    const reportFiles = files.filter((item) => isReportPath(item.path));
    if (!reportFiles.length) {
      addRuntimeIssue("report", "未扫描到结构化报告", "请选择模块根目录，或选择 target/doc/temp/test-reports 目录。报告文件应位于 runs/<runId>/... 下。");
      renderAll();
      return;
    }
    reportFiles.forEach((item) => {
      try { ingestReportFile(item); }
      catch (error) {
        console.warn("report parse failed:", item.path, error);
        addRuntimeIssue("report", "测试报告解析失败", item.path + " | " + error.message);
      }
    });
    renderAll();
  }

  function normalizeBaselineFile(item) {
    const fileName = item.path.split(/[\\/]/).pop();
    const statements = text(item.text).split(";").map((line) => line.trim()).filter((line) => line && !line.startsWith("--")).length;
    return { path: item.path, fileName, statements };
  }

  function ingestReportFile(item) {
    const data = parseReportFile(item);
    if (/run-summary\.(json|js)$/i.test(item.path)) {
      if (state.reportRuns.some((run) => run.path === item.path || run.data.runId === data.runId)) return;
      state.reportRuns.push({ path: item.path, data });
      return;
    }
    if (/environment\.(json|js)$/i.test(item.path)) {
      return;
    }
    if (data && data.caseId && data.runId) {
      if (state.reportCases.some((report) => report.path === item.path)) return;
      state.reportCases.push({
        path: item.path,
        runId: text(data.runId),
        caseId: text(data.caseId),
        title: text(data.title),
        status: text(data.status),
        stage: text(data.stage),
        durationMs: data.durationMs || 0,
        startedAt: text(data.startedAt),
        finishedAt: text(data.finishedAt),
        suite: text(data.suiteDisplayName || data.suiteName || data.suiteClass),
        data
      });
    }
  }

  function catalogForCase(file, caseDefinition) {
    const caseId = text(caseDefinition.caseId);
    const normalizedPath = normalizePath(file.path);
    return state.metadata.caseCatalog.find((item) => text(item.caseId) === caseId && (!item.filePath || normalizePath(item.filePath).endsWith(normalizedPath) || normalizedPath.endsWith(normalizePath(item.filePath))))
      || state.metadata.caseCatalog.find((item) => text(item.caseId) === caseId)
      || null;
  }

  function normalizePath(value) {
    return text(value).replace(/\\/g, "/").toLowerCase();
  }

  function pathParts(path) {
    return normalizePath(path).split("/").filter(Boolean);
  }

  function inferCaseNature(caseDefinition, path) {
    const explicit = text(caseDefinition.caseNature).trim();
    if (explicit) return explicit;
    const parts = pathParts(path);
    const known = parts.find((item) => ["success", "failure", "edge"].includes(item));
    if (known) return known;
    const tags = ensureArray(caseDefinition.tags).map((item) => text(item).toLowerCase());
    if (tags.some((item) => ["success", "normal"].includes(item))) return "success";
    if (tags.some((item) => ["failure", "invalid-param", "exception"].includes(item))) return "failure";
    if (tags.some((item) => ["edge", "boundary", "empty"].includes(item))) return "edge";
    return "unknown";
  }

  function inferPathSegment(path, marker, offset, fallback) {
    const parts = pathParts(path);
    const index = parts.lastIndexOf(marker);
    const value = index >= 0 && parts[index + offset] ? parts[index + offset] : "";
    return value && !value.includes(".") ? value : fallback;
  }

  function inferLegacyScenarioGrouping(path) {
    const fileName = text(path).split(/[\\/]/).pop().replace(/\.(yaml|yml|json)$/i, "");
    const parts = fileName.split("-").filter(Boolean);
    const scenarioIndex = parts.indexOf("scenario");
    const casesIndex = parts.lastIndexOf("cases");
    if (scenarioIndex < 0) return { domain: "", flow: "" };
    const tail = parts.slice(scenarioIndex + 1, casesIndex > scenarioIndex ? casesIndex : parts.length);
    if (!tail.length) return { domain: "", flow: "" };
    const nature = ["success", "failure", "edge"].includes(tail[tail.length - 1]) ? tail[tail.length - 1] : "";
    const core = nature ? tail.slice(0, -1) : tail;
    return {
      domain: core[0] || "",
      flow: core.slice(1).join("-")
    };
  }

  function inferEntryFromOperationRefs(operationRefs) {
    const refs = ensureArray(operationRefs);
    for (let index = 0; index < refs.length; index += 1) {
      const ref = refs[index] || {};
      const inferred = inferEntryFromOperationMeta(ref.meta);
      if (inferred.entryClass || inferred.entryMethod) return inferred;
      const fallback = parseEntryFromOperationId(ref.operationId);
      if (fallback.entryClass || fallback.entryMethod) return fallback;
    }
    return { entryClass: "", entryMethod: "" };
  }

  function inferEntryFromOperationMeta(meta) {
    const value = ensureObject(meta);
    const direct = parseEntryDescriptor(firstDefined(value.entryName, value.entry));
    if (direct.entryClass || direct.entryMethod) return direct;
    const fromSource = parseOperationSource(value.source);
    if (fromSource.entryClass || fromSource.entryMethod) return fromSource;
    return parseEntryFromOperationId(value.operationId);
  }

  function parseEntryFromOperationId(operationId) {
    const raw = text(operationId).trim();
    const parts = raw.split(".").filter(Boolean);
    if (parts.length < 2) return { entryClass: "", entryMethod: "" };
    const method = parts[parts.length - 1] || "";
    const resourceParts = parts.slice(1, -1);
    if (!resourceParts.length) return { entryClass: "", entryMethod: method };
    return {
      entryClass: resourceParts.map(operationTokenToClassPart).join("") + "Client",
      entryMethod: method
    };
  }

  function operationTokenToClassPart(token) {
    const source = text(token).trim();
    if (!source) return "";
    const normalized = source.replace(/[-_]+/g, " ");
    const chunks = normalized.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) || [normalized];
    return chunks.map((item) => item ? item.charAt(0).toUpperCase() + item.slice(1) : "").join("");
  }

  function parseEntryDescriptor(raw) {
    const source = text(raw).trim();
    if (!source) return { entryClass: "", entryMethod: "" };
    const match = source.match(/([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)$/);
    if (!match) return { entryClass: source, entryMethod: "" };
    return { entryClass: match[1], entryMethod: match[2] };
  }

  function parseOperationSource(raw) {
    const source = text(raw).trim();
    if (!source) return { entryClass: "", entryMethod: "" };
    const match = source.match(/(?:->|→)\s*([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)/);
    if (!match) return { entryClass: "", entryMethod: "" };
    return { entryClass: match[1], entryMethod: match[2] };
  }

  function enrichCaseEntry(file, caseDefinition) {
    const catalog = catalogForCase(file, caseDefinition) || {};
    const operationRefs = collectOperationRefs(caseDefinition);
    const operations = operationRefs.map((item) => item.operationId).filter(Boolean);
    const inferredEntry = inferEntryFromOperationRefs(operationRefs);
    const type = text(firstDefined(caseDefinition.type, catalog.type));
    const entryClass = text(firstDefined(caseDefinition.entryClass, catalog.entryClass, inferredEntry.entryClass, inferPathSegment(file.path, "api", 1, "")));
    const entryMethod = text(firstDefined(caseDefinition.entryMethod, catalog.entryMethod, inferredEntry.entryMethod, inferPathSegment(file.path, "api", 2, "")));
    const legacyScenario = inferLegacyScenarioGrouping(file.path);
    const businessDomain = text(firstDefined(caseDefinition.businessDomain, catalog.businessDomain, inferPathSegment(file.path, "scenario", 1, ""), legacyScenario.domain));
    const businessFlow = text(firstDefined(caseDefinition.businessFlow, catalog.businessFlow, inferPathSegment(file.path, "scenario", 2, ""), legacyScenario.flow));
    const scenarioVariant = text(firstDefined(caseDefinition.scenarioVariant, catalog.scenarioVariant));
    const caseNature = text(firstDefined(caseDefinition.caseNature, catalog.caseNature, inferCaseNature(caseDefinition, file.path)));
    const caseCoveredOperations = ensureArray(caseDefinition.coveredOperations).map(text).filter(Boolean);
    const catalogCoveredOperations = ensureArray(catalog.coveredOperations).map(text).filter(Boolean);
    const coveredOperations = caseCoveredOperations.length
      ? caseCoveredOperations
      : catalogCoveredOperations.length
        ? catalogCoveredOperations
        : operations.map(text).filter(Boolean);
    return {
      caseNature,
      entryClass,
      entryMethod,
      entryOperation: text(firstDefined(catalog.entryOperation, caseDefinition.operation, coveredOperations[0])),
      primaryOperation: text(firstDefined(caseDefinition.primaryOperation, catalog.primaryOperation, caseDefinition.operation, coveredOperations[0])),
      coveredOperations,
      businessDomain: businessDomain || (type === "api" ? entryClass : ""),
      businessFlow: businessFlow || (type === "api" ? entryMethod : ""),
      scenarioVariant
    };
  }

  function rebuildEntries() {
    const selectedEntry = getSelectedEntry();
    const selectedFileId = selectedEntry ? selectedEntry.fileId : null;
    const selectedCaseIndex = selectedEntry ? selectedEntry.caseIndex : null;
    state.caseEntries = [];
    state.caseFiles.forEach((file) => {
      file.data.cases.forEach((caseDefinition, index) => {
        const organization = enrichCaseEntry(file, caseDefinition);
        const caseAssertions = normalizeAssertionBlock(caseDefinition.assertions);
        const finalAssertions = normalizeAssertionBlock(caseDefinition.finalAssert);
        const stepAssertions = caseExecutionSteps(caseDefinition).reduce((sum, step) => {
          const assertions = normalizeAssertionBlock(step.assertions);
          return sum + ensureArray(assertions.response).length + ensureArray(assertions.db).length;
        }, 0);
        state.caseEntries.push({
          entryId: uid("entry"),
          fileId: file.fileId,
          caseIndex: index,
          path: file.path,
          suite: file.data.suite,
          caseId: text(caseDefinition.caseId),
          title: text(caseDefinition.title),
          type: text(caseDefinition.type),
          priority: text(caseDefinition.priority),
          caseNature: organization.caseNature,
          entryClass: organization.entryClass,
          entryMethod: organization.entryMethod,
          entryOperation: organization.entryOperation,
          primaryOperation: organization.primaryOperation,
          coveredOperations: organization.coveredOperations,
          businessDomain: organization.businessDomain,
          businessFlow: organization.businessFlow,
          scenarioVariant: organization.scenarioVariant,
          tags: ensureArray(caseDefinition.tags).map(text),
          operation: text(caseDefinition.operation),
          scope: deriveCaseScope(caseDefinition),
          prepareCount: ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions).length,
          prepareSummary: derivePrepareSummary(caseDefinition),
          stepCount: caseExecutionSteps(caseDefinition).length,
          assertionCount: stepAssertions + ensureArray(finalAssertions.response).length + ensureArray(finalAssertions.db).length,
          finalAssertCount: ensureArray(finalAssertions.response).length + ensureArray(finalAssertions.db).length,
          caseAssertCount: ensureArray(caseAssertions.response).length + ensureArray(caseAssertions.db).length
        });
      });
    });
    if (selectedFileId != null && selectedCaseIndex != null) {
      const nextEntry = state.caseEntries.find((item) => item.fileId === selectedFileId && item.caseIndex === selectedCaseIndex);
      state.selectedEntryId = nextEntry ? nextEntry.entryId : null;
    }
  }

  const getFileRecord = (fileId) => state.caseFiles.find((item) => item.fileId === fileId) || null;
  const getSelectedEntry = () => state.caseEntries.find((item) => item.entryId === state.selectedEntryId) || null;
  const getSelectedFile = () => { const entry = getSelectedEntry(); return entry ? getFileRecord(entry.fileId) : null; };
  const getSelectedCase = () => { const entry = getSelectedEntry(); const file = getSelectedFile(); return entry && file ? file.data.cases[entry.caseIndex] : null; };
  const findOperationMeta = (operationId) => state.metadata.operations.find((item) => item.operationId === operationId) || null;
  const findFixtureMeta = (actionId) => state.metadata.fixtures.find((item) => item.actionId === actionId) || null;
  const findDtoMeta = (dtoType) => state.metadata.dtoSchemas[dtoType] || null;

  function collectOperationRefs(caseDefinition) {
    const refs = [];
    if (text(caseDefinition.operation).trim()) {
      refs.push({ label: "case", operationId: text(caseDefinition.operation), meta: findOperationMeta(text(caseDefinition.operation)) });
    }
    caseExecutionSteps(caseDefinition).forEach((step, index) => {
      const operationId = text(step.operation).trim();
      if (operationId) refs.push({ label: step.stepId || ("step[" + index + "]"), operationId, meta: findOperationMeta(operationId) });
    });
    return refs;
  }

  function collectDtoRefs(caseDefinition) {
    const refs = [];
    const caseRequest = ensureObject(caseDefinition.request);
    if (text(caseRequest.dtoType).trim()) {
      refs.push({ label: "case", dtoType: text(caseRequest.dtoType), meta: findDtoMeta(text(caseRequest.dtoType)) });
    }
    caseExecutionSteps(caseDefinition).forEach((step, index) => {
      const request = ensureObject(step.request);
      const dtoType = text(request.dtoType).trim();
      if (dtoType) refs.push({ label: step.stepId || ("step[" + index + "]"), dtoType, meta: findDtoMeta(dtoType) });
    });
    return refs;
  }

  function caseLevelExecutionStep(caseDefinition) {
    const assertions = normalizeAssertionBlock(caseDefinition.assertions);
    const hasAssertions = ensureArray(assertions.response).length || ensureArray(assertions.db).length;
    const request = ensureObject(caseDefinition.request);
    if (!text(caseDefinition.operation).trim() && !hasContent(request) && !ensureArray(caseDefinition.capture).length && !hasAssertions) return null;
    return {
      stepId: "api_call",
      operation: caseDefinition.operation,
      args: {},
      request: caseDefinition.request,
      capture: ensureArray(caseDefinition.capture),
      assertions,
      virtualCaseLevelStep: true
    };
  }

  function caseExecutionSteps(caseDefinition) {
    const steps = ensureArray(caseDefinition.steps);
    if (steps.length) return steps;
    const caseLevelStep = caseLevelExecutionStep(caseDefinition);
    return caseLevelStep ? [caseLevelStep] : [];
  }

  function deriveCaseScope(caseDefinition) {
    const operations = collectOperationRefs(caseDefinition)
      .map((ref) => ref.meta && (ref.meta.title || ref.meta.description) ? (ref.meta.title || ref.meta.description) : ref.operationId)
      .filter(Boolean);
    if (operations.length) return [...new Set(operations)].join(" -> ");
    const tags = ensureArray(caseDefinition.tags).map(text).filter(Boolean);
    if (tags.length) return tags.join(" / ");
    return text(caseDefinition.title) || "未提取测试范围";
  }

  function baselineStatusText() {
    return state.baselineFiles.length ? "baseline " + state.baselineFiles.length + " sql" : "baseline 未发现";
  }

  function baselineDisplayText() {
    return state.baselineFiles.length ? "Baseline：" + state.baselineFiles.length + " 个 SQL" : "Baseline：未配置";
  }

  function derivePrepareSummary(caseDefinition) {
    const actions = ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions);
    if (!actions.length) return "Case 前置：无";
    const actionIds = actions.map((action) => text(action.action)).filter(Boolean);
    const uniqueActions = [...new Set(actionIds)];
    const readableActions = uniqueActions.slice(0, 3).map((actionId) => {
      const meta = findFixtureMeta(actionId);
      return meta && (meta.title || meta.description) ? (meta.title || meta.description) : actionId;
    });
    const suffix = uniqueActions.length > 3 ? "等" : "";
    return `Case 前置：${actions.length} 项${readableActions.length ? "（" + readableActions.join("、") + suffix + "）" : ""}`;
  }

  function validateAllCases() {
    state.caseFiles.forEach((file) => { file.validation = validateCaseFile(file); });
  }

  function validateAssertionBlock(label, block, errors) {
    ensureArray(block && block.response).forEach((item, respIndex) => {
      if (!text(item.path).trim()) errors.push(label + " response[" + respIndex + "] 缺少 path。");
    });
    ensureArray(block && block.db).forEach((item, dbIndex) => {
      if (!text(item.table).trim()) errors.push(label + " db[" + dbIndex + "] 缺少 table。");
    });
  }

  function validateCaseFile(file) {
    const errors = [];
    const warnings = [];
    const perCase = [];
    const seenCaseIds = new Set();
    if (!text(file.data.suite).trim()) warnings.push("文件缺少 suite。");
    file.data.cases.forEach((caseDefinition, index) => {
      const caseErrors = [];
      const caseWarnings = [];
      const label = "[" + (caseDefinition.caseId || ("index:" + index)) + "]";
      if (!text(caseDefinition.caseId).trim()) caseErrors.push(label + " 缺少 caseId。");
      else if (seenCaseIds.has(caseDefinition.caseId)) caseErrors.push(label + " caseId 重复。");
      else seenCaseIds.add(caseDefinition.caseId);
      if (!text(caseDefinition.title).trim()) caseWarnings.push(label + " 缺少 title。");
      if (!["api", "scenario"].includes(text(caseDefinition.type))) caseErrors.push(label + " type 必须是 api 或 scenario。");
      if (text(caseDefinition.caseNature).trim() && !["success", "failure", "edge"].includes(text(caseDefinition.caseNature))) caseErrors.push(label + " caseNature 必须是 success、failure 或 edge。");
      if (text(caseDefinition.type) === "api" && !text(caseDefinition.operation).trim()) caseErrors.push(label + " api case 缺少 operation。");
      if (text(caseDefinition.type) === "api" && (!text(caseDefinition.entryClass).trim() || !text(caseDefinition.entryMethod).trim())) caseWarnings.push(label + " api case 建议补充 entryClass/entryMethod。");
      if (text(caseDefinition.type) === "scenario" && !ensureArray(caseDefinition.steps).length) caseErrors.push(label + " scenario case 至少要有一个 step。");
      if (text(caseDefinition.type) === "scenario" && (!text(caseDefinition.businessDomain).trim() || !text(caseDefinition.businessFlow).trim())) caseWarnings.push(label + " scenario case 建议补充 businessDomain/businessFlow。");
      ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions).forEach((action, actionIndex) => {
        if (!text(action.action).trim()) caseErrors.push(label + " prepare[" + actionIndex + "] 缺少 action。");
      });
      ensureArray(caseDefinition.steps).forEach((step, stepIndex) => {
        if (!text(step.operation).trim()) caseErrors.push(label + " step[" + stepIndex + "] 缺少 operation。");
        else if (state.metadata.operations.length && !findOperationMeta(step.operation)) caseWarnings.push(label + " step[" + stepIndex + "] operation 未在 metadata 中登记。");
        const stepRequest = ensureObject(step.request);
        if (stepRequest.dtoType && state.metadata.dtoSchemas && !findDtoMeta(stepRequest.dtoType)) caseWarnings.push(label + " step[" + stepIndex + "] dtoType 未在 metadata 中登记。");
        validateAssertionBlock(label + " step[" + stepIndex + "]", step.assertions, caseErrors);
      });
      validateAssertionBlock(label, caseDefinition.assertions, caseErrors);
      validateAssertionBlock(label + " finalAssert", caseDefinition.finalAssert, caseErrors);
      if (state.metadata.operations.length && text(caseDefinition.operation).trim() && !findOperationMeta(caseDefinition.operation)) caseWarnings.push(label + " operation 未在 metadata 中登记。");
      const request = ensureObject(caseDefinition.request);
      if (request.dtoType && state.metadata.dtoSchemas && !findDtoMeta(request.dtoType)) caseWarnings.push(label + " dtoType 未在 metadata 中登记。");
      caseErrors.forEach((item) => errors.push(item));
      caseWarnings.forEach((item) => warnings.push(item));
      perCase[index] = { errors: caseErrors, warnings: caseWarnings };
    });
    return { errors, warnings, perCase };
  }

  function caseValidation(entry) {
    const file = getFileRecord(entry.fileId);
    if (!file) return { errors: [], warnings: [] };
    return file.validation.perCase && file.validation.perCase[entry.caseIndex] ? file.validation.perCase[entry.caseIndex] : { errors: [], warnings: [] };
  }

  function filteredEntries() {
    const search = state.filters.search.toLowerCase();
    const tag = state.filters.tag.toLowerCase();
    return state.caseEntries.filter((entry) => {
      if (state.filters.type && entry.type !== state.filters.type) return false;
      if (state.filters.priority && entry.priority !== state.filters.priority) return false;
      if (tag && !entry.tags.some((item) => item.toLowerCase().includes(tag))) return false;
      if (!search) return true;
      const haystack = [entry.caseId, entry.title, entry.operation, entry.primaryOperation, entry.coveredOperations.join(" "), entry.entryClass, entry.entryMethod, entry.businessDomain, entry.businessFlow, entry.scenarioVariant, entry.caseNature, entry.suite, entry.tags.join(" ")].join(" ").toLowerCase();
      return haystack.includes(search);
    });
  }

  function renderAll() {
    renderHeader();
    renderViewShell();
    renderListPage();
    renderDetailSummary();
    renderEditor();
    renderMetadata();
    renderReportPage();
    syncRawEditor();
    refreshButtons();
    scheduleFlowLayoutResize();
  }

  function renderAllPreservingScroll(scope) {
    const scrollRoot = document.scrollingElement || document.documentElement;
    const windowScroll = { left: window.scrollX || scrollRoot.scrollLeft || 0, top: window.scrollY || scrollRoot.scrollTop || 0 };
    const root = scope || document;
    const snapshots = [".flow-tree-panel", ".flow-detail-panel", ".panel-body", ".editor-body"]
      .flatMap((selector) => Array.from(root.querySelectorAll(selector)).map((node, index) => ({
        selector,
        index,
        top: node.scrollTop,
        left: node.scrollLeft
      })));
    renderAll();
    snapshots.forEach((item) => {
      const next = (scope || document).querySelectorAll(item.selector)[item.index];
      if (next) {
        next.scrollTop = item.top;
        next.scrollLeft = item.left;
      }
    });
    window.scrollTo(windowScroll.left, windowScroll.top);
  }

  function captureViewContext(viewName) {
    if (viewName === "list") {
      return {
        view: "list",
        caseView: state.caseView,
        selectedListTreeNode: state.selectedListTreeNode,
        selectedEntryId: state.selectedEntryId,
        treeScrollTop: els.caseTree ? els.caseTree.scrollTop : 0,
        treeScrollLeft: els.caseTree ? els.caseTree.scrollLeft : 0,
        tableScrollTop: els.caseTable ? els.caseTable.scrollTop : 0,
        tableScrollLeft: els.caseTable ? els.caseTable.scrollLeft : 0
      };
    }
    if (viewName === "caseReports" || viewName === "runReports" || viewName === "reports") {
      return {
        view: viewName,
        selectedReportCaseId: state.selectedReportCaseId,
        selectedReportRunId: state.selectedReportRunId,
        selectedReportPath: state.selectedReportPath,
        reportCaseFilter: state.reportCaseFilter,
        reportStatusFilter: state.reportStatusFilter,
        reportScrollTop: els.reportPanel ? els.reportPanel.scrollTop : 0,
        reportScrollLeft: els.reportPanel ? els.reportPanel.scrollLeft : 0
      };
    }
    return { view: viewName || state.view };
  }

  function restoreViewContext(context) {
    if (!context) {
      renderAll();
      return;
    }
    if (context.view === "list") {
      state.view = "list";
      state.caseView = context.caseView || state.caseView;
      state.selectedListTreeNode = context.selectedListTreeNode || state.selectedListTreeNode;
      state.selectedEntryId = context.selectedEntryId || state.selectedEntryId;
      renderAll();
      window.requestAnimationFrame(() => {
        if (els.caseTree) {
          els.caseTree.scrollTop = context.treeScrollTop || 0;
          els.caseTree.scrollLeft = context.treeScrollLeft || 0;
        }
        if (els.caseTable) {
          els.caseTable.scrollTop = context.tableScrollTop || 0;
          els.caseTable.scrollLeft = context.tableScrollLeft || 0;
        }
      });
      return;
    }
    state.view = context.view || "reports";
    state.selectedReportCaseId = context.selectedReportCaseId || null;
    state.selectedReportRunId = context.selectedReportRunId || null;
    state.selectedReportPath = context.selectedReportPath || null;
    state.reportCaseFilter = context.reportCaseFilter || "";
    state.reportStatusFilter = context.reportStatusFilter || "";
    renderAll();
    window.requestAnimationFrame(() => {
      if (els.reportPanel) {
        els.reportPanel.scrollTop = context.reportScrollTop || 0;
        els.reportPanel.scrollLeft = context.reportScrollLeft || 0;
      }
    });
  }

  function scheduleFlowLayoutResize() {
    window.requestAnimationFrame(sizeFlowLayouts);
    window.setTimeout(sizeFlowLayouts, 80);
  }

  function sizeFlowLayouts() {
    document.querySelectorAll(".flow-detail-layout").forEach((layout) => {
      if (layout.offsetParent === null) return;
      const rect = layout.getBoundingClientRect();
      clearFlowLayoutInlineSizing(layout);
      logFlowScrollDiagnostics(layout, rect);
    });
  }

  function clearFlowLayoutInlineSizing(layout) {
    layout.style.removeProperty("--flow-layout-height");
    layout.style.removeProperty("height");
    layout.style.removeProperty("max-height");
    layout.querySelectorAll(".flow-tree-panel, .flow-detail-panel").forEach((panel) => {
      panel.style.removeProperty("--flow-layout-height");
      panel.style.removeProperty("height");
      panel.style.removeProperty("max-height");
      panel.style.removeProperty("overflow-y");
      panel.style.removeProperty("overflow-x");
    });
  }

  function logFlowScrollDiagnostics(layout, rect) {
    if (!DEBUG_FLOW_SCROLL || !window.console) return;
    const tree = layout.querySelector(".flow-tree-panel");
    const detail = layout.querySelector(".flow-detail-panel");
    const panelInfo = (node) => {
      if (!node) return null;
      const style = window.getComputedStyle(node);
      return {
        className: node.className,
        clientHeight: node.clientHeight,
        scrollHeight: node.scrollHeight,
        offsetHeight: node.offsetHeight,
        hasVerticalOverflow: node.scrollHeight > node.clientHeight,
        overflowY: style.overflowY,
        cssHeight: style.height,
        inlineHeight: node.style.height || "",
        maxHeight: style.maxHeight
      };
    };
    const parentChain = [];
    let parent = layout.parentElement;
    while (parent && parentChain.length < 6) {
      const style = window.getComputedStyle(parent);
      parentChain.push({
        tag: parent.tagName.toLowerCase(),
        id: parent.id || "",
        className: parent.className || "",
        clientHeight: parent.clientHeight,
        scrollHeight: parent.scrollHeight,
        hasVerticalOverflow: parent.scrollHeight > parent.clientHeight,
        overflowY: style.overflowY,
        cssHeight: style.height
      });
      parent = parent.parentElement;
    }
    console.groupCollapsed("[case-workbench] flow scroll diagnostics");
    console.warn("当前问题描述：流程树和右侧详情应该各自滚动；如果下表中 tree/detail 的 hasVerticalOverflow=false，说明该列内容未超过自身高度，不会出现滚动条；如果父级 hasVerticalOverflow=true，说明外层仍被内容撑开，滚动落到了外层。");
    console.table({
      view: state.view,
      detailMode: state.detailMode,
      layoutTop: Math.round(rect.top),
      viewportHeight: window.innerHeight,
      layoutClientHeight: layout.clientHeight,
      layoutScrollHeight: layout.scrollHeight,
      layoutInlineHeight: layout.style.height || "",
      tree: panelInfo(tree),
      detail: panelInfo(detail)
    });
    console.table(parentChain);
    console.groupEnd();
  }

  function renderViewShell() {
    const isDetail = state.view === "detail";
    const isReport = ["reports", "runReports", "caseReports", "reportDetail"].includes(state.view);
    els.listPage.hidden = isDetail || isReport;
    els.detailLayout.hidden = !isDetail;
    els.detailContentGrid.hidden = !isDetail || state.detailMode === "raw";
    els.rawArea.hidden = !isDetail || state.detailMode !== "raw";
    els.reportLayout.hidden = !isReport;
    if (els.reportPanel) els.reportPanel.classList.toggle("report-detail-panel", state.view === "reportDetail");
    els.viewCasesBtn.classList.toggle("active", !isReport);
    els.viewReportsBtn.classList.toggle("active", isReport);
    if (els.caseViewDirectoryBtn) els.caseViewDirectoryBtn.classList.toggle("active", state.caseView === "directory");
    if (els.caseViewApiBtn) els.caseViewApiBtn.classList.toggle("active", state.caseView === "api");
    if (els.caseViewScenarioBtn) els.caseViewScenarioBtn.classList.toggle("active", state.caseView === "scenario");
    [els.searchInput, els.typeFilter, els.priorityFilter, els.tagFilter].forEach((node) => {
      if (node) node.hidden = state.view !== "list";
    });
    [els.validateCurrentBtn, els.validateAllBtn, els.saveCurrentBtn, els.saveAllBtn].forEach((node) => {
      if (node) node.hidden = isReport;
    });
    if (els.detailVisualBtn) els.detailVisualBtn.classList.toggle("active", state.detailMode === "visual");
    if (els.detailStructuredBtn) els.detailStructuredBtn.classList.toggle("active", state.detailMode === "structured");
    if (els.detailRawBtn) els.detailRawBtn.classList.toggle("active", state.detailMode === "raw");
  }

  function renderHeader() {
    determineMode();
    els.modeBadge.textContent = modeText();
    els.modeBadge.className = "badge " + state.mode;
    els.projectBadge.textContent = state.projectRootName ? state.projectRootName + " | " + modeDescription() : "未打开项目";
    els.metadataCount.textContent = "metadata " + metadataCount();
    els.listCountBadge.textContent = state.caseEntries.length + " 个 case";
  }

  function renderListPage() {
    renderRuntimeSummary();
    renderCaseTable();
  }

  function renderRuntimeSummary() {
    if (!state.runtimeIssues.length) {
      els.runtimeSummary.innerHTML = "";
      return;
    }
    const lines = state.runtimeIssues.slice(0, 5).map((item) => `<div class="note-line"><strong>${escapeHtml(item.message)}</strong>${item.detail ? `<br>${escapeHtml(item.detail)}` : ""}</div>`).join("");
    const more = state.runtimeIssues.length > 5 ? `<div class="note-line">其余 ${state.runtimeIssues.length - 5} 项已省略，请打开控制台查看详细日志。</div>` : "";
    els.runtimeSummary.innerHTML = `<div class="message bad"><strong>工作台运行提示</strong><br>当前存在 ${state.runtimeIssues.length} 项读取/解析异常。${lines}${more}</div>`;
  }
  function renderCaseTable() {
    const treeScrollTop = els.caseTree ? els.caseTree.scrollTop : 0;
    const treeScrollLeft = els.caseTree ? els.caseTree.scrollLeft : 0;
    const entries = entriesForCurrentCaseView();
    const tree = buildCaseNavigationTree(entries);
    syncSelectedListTreeNode(tree);
    renderCaseNavigationTree(tree, { scrollTop: treeScrollTop, scrollLeft: treeScrollLeft });
    const selection = selectedListTreeSelection(tree, entries);
    if (els.treeCountBadge) els.treeCountBadge.textContent = tree.visibleNodeCount + " 个节点";
    if (els.caseListTitle) els.caseListTitle.textContent = selection.title;
    if (els.caseListSubtitle) els.caseListSubtitle.textContent = selection.subtitle;
    if (els.caseListCountBadge) els.caseListCountBadge.textContent = selection.entries.length + " 个 case";
    if (!selection.entries.length) {
      els.caseTable.innerHTML = `<div class="hint case-list-row-empty">当前分类下没有匹配的 case。</div>`;
      return;
    }
    els.caseTable.innerHTML = renderCaseListTable(selection.entries);
    els.caseTable.querySelectorAll("[data-action='open-detail']").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedEntryId = node.dataset.entryId;
        state.view = "detail";
        state.detailMode = "visual";
        state.selectedCaseFlowNode = null;
        renderAll();
      });
    });
    els.caseTable.querySelectorAll("[data-action='open-case-reports']").forEach((node) => {
      node.addEventListener("click", () => {
        state.caseReportsBackContext = captureViewContext("list");
        state.selectedReportCaseId = node.dataset.caseId;
        state.reportMode = "case";
        state.selectedReportRunId = null;
        state.reportDetailBackView = "caseReports";
        state.view = "caseReports";
        renderAll();
      });
    });
  }

  function renderCaseRow(entry) {
    const result = caseValidation(entry);
    const statusClass = result.errors.length ? "status-bad" : result.warnings.length ? "status-warn" : "status-ok";
    const file = getFileRecord(entry.fileId);
    return `<article class="case-row">
      <div class="case-row-main">
        <div class="case-row-title"><span class="status-dot ${statusClass}"></span>${escapeHtml(entry.title || "(未命名用例)")}</div>
        <div class="case-id">${escapeHtml(entry.caseId || "(无 caseId)")}</div>
        <div class="meta-line">${escapeHtml(entry.suite || "(无 suite)")} · ${escapeHtml(entry.path)}</div>
      </div>
      <div class="case-row-scope">${escapeHtml(entry.scope)}</div>
      <div class="tag-list compact">
        <span class="tag">${escapeHtml(entry.priority || "-")}</span>
        <span class="tag">${escapeHtml(entry.type || "-")}</span>
        <span class="tag">${escapeHtml(entry.caseNature || "-")}</span>
        ${entry.tags.slice(0, 4).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
        ${file && file.dirty ? '<span class="tag">未保存</span>' : ""}
      </div>
      <div class="case-row-prep">
        <div>${escapeHtml(baselineDisplayText())}</div>
        <small>${escapeHtml(entry.prepareSummary)}</small>
        <small class="case-row-report">${escapeHtml(latestCaseReportText(entry.caseId))}</small>
      </div>
      <div class="case-row-actions">
        <button class="mini-btn primary-light" data-action="open-detail" data-entry-id="${entry.entryId}">详情</button>
        <button class="mini-btn" data-action="open-case-reports" data-case-id="${escapeHtml(entry.caseId)}" ${caseReportsFor(entry.caseId).length ? "" : "disabled"}>测试报告</button>
      </div>
    </article>`;
  }

  function caseReportsFor(caseId) {
    return state.reportCases
      .filter((item) => item.caseId === caseId)
      .sort((a, b) => text(b.startedAt).localeCompare(text(a.startedAt)));
  }

  function latestCaseReportText(caseId) {
    const reports = caseReportsFor(caseId);
    if (!reports.length) return "最近执行：无报告";
    const latest = reports[0];
    return `最近执行：${latest.status || "-"} · ${latest.stage || "-"} · ${latest.startedAt || latest.runId}`;
  }

  function renderDetailSummary() {
    var entry = getSelectedEntry();
    if (!entry) {
      if (els.detailHeaderTitle) els.detailHeaderTitle.textContent = "未选中用例";
      if (els.detailHeaderScope) els.detailHeaderScope.textContent = "";
      if (els.detailHeaderDot) els.detailHeaderDot.className = "status-dot";
      return;
    }
    var validation = caseValidation(entry);
    var statusClass = validation.errors.length ? "status-bad" : validation.warnings.length ? "status-warn" : "status-ok";
    if (els.detailHeaderDot) els.detailHeaderDot.className = "status-dot " + statusClass;
    if (els.detailHeaderTitle) els.detailHeaderTitle.textContent = (entry.title || "(未命名用例)") + "  ·  " + (entry.caseId || "");
    if (els.detailHeaderScope) els.detailHeaderScope.textContent = entry.scope || "";
  }

  function renderCaseItem(entry) {
    const result = caseValidation(entry);
    const statusClass = result.errors.length ? "status-bad" : result.warnings.length ? "status-warn" : "status-ok";
    const file = getFileRecord(entry.fileId);
    return `
      <div class="case-item ${entry.entryId === state.selectedEntryId ? "active" : ""}" data-entry-id="${entry.entryId}">
        <div class="case-item-head">
          <div>
            <div class="case-title">${escapeHtml(entry.title || "(未命名用例)")}</div>
            <div class="case-id">${escapeHtml(entry.caseId || "(无 caseId)")}</div>
          </div>
          <span class="status-dot ${statusClass}"></span>
        </div>
        <div class="meta-line">${escapeHtml(entry.operation || "(未设置 operation)")}</div>
        <div class="tag-list">
          <span class="tag">${escapeHtml(entry.type || "-")}</span>
          <span class="tag">${escapeHtml(entry.priority || "-")}</span>
          ${entry.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
          ${file && file.dirty ? '<span class="tag">未保存</span>' : ""}
        </div>
      </div>
    `;
  }

  function renderEditor() {
    const entry = getSelectedEntry();
    const file = getSelectedFile();
    const caseDefinition = getSelectedCase();
    if (!entry || !file || !caseDefinition) {
      els.editorPanel.innerHTML = `<div class="empty">先打开目录，再选择一个 case。工作台会自动识别包含 cases[] 的 YAML / JSON 文件。</div>`;
      els.currentFileBadge.textContent = "未选中 case";
      if (els.editorPanelTitle) els.editorPanelTitle.textContent = "结构化编辑区";
      if (els.editorValidationBadge) els.editorValidationBadge.innerHTML = "";
      return;
    }
    els.currentFileBadge.textContent = file.path;
    const validation = caseValidation(entry);
    if (els.editorValidationBadge) {
      els.editorValidationBadge.innerHTML = state.detailMode === "structured" ? renderValidationBadge(validation) : "";
    }
    if (els.editorPanelTitle) {
      els.editorPanelTitle.textContent = state.detailMode === "structured" ? "结构化编辑区" : "流程可视化";
    }
    const flow = buildCaseTree(caseDefinition, validation);
    if (state.detailMode === "visual") {
      if (state.selectedCaseFlowNode && !flow.nodes.some((item) => item.key === state.selectedCaseFlowNode)) {
        state.selectedCaseFlowNode = null;
      }
    } else if (!state.selectedCaseFlowNode || !flow.nodes.some((item) => item.key === state.selectedCaseFlowNode)) {
      state.selectedCaseFlowNode = preferredTreeNode(flow) ? preferredTreeNode(flow).key : null;
    }
    const selectedNode = flow.nodes.find((item) => item.key === state.selectedCaseFlowNode) || null;
    const fullConfigBody = `
      <div class="card-stack">
        ${renderBasicCard(file, caseDefinition)}
        ${renderPrepareCard(caseDefinition)}
        ${renderRequestCard(caseDefinition)}
        ${renderStepsCard(caseDefinition)}
        ${renderCaptureCard(caseDefinition)}
        ${renderAssertionsCard(caseDefinition, "assertions", "断言")}
        ${renderAssertionsCard(caseDefinition, "finalAssert", "最终断言")}
      </div>
    `;
    els.editorPanel.classList.toggle("editor-structured", state.detailMode === "structured");
    els.editorPanel.classList.toggle("editor-visual", state.detailMode !== "structured");
    els.editorPanel.innerHTML = state.detailMode === "structured"
      ? `<div class="structured-workbench">${fullConfigBody}</div>`
      : `<div class="flow-workbench">${renderFlowTreeWorkbench(flow, state.selectedCaseFlowNode, selectedNode ? renderTreeNodeDetail(selectedNode, "case") : renderCaseVisualOverview(flow, "case"))}</div>`;
    els.editorPanel.querySelectorAll("[data-flow-node]").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedCaseFlowNode = node.dataset.flowNode;
        renderAllPreservingScroll(els.editorPanel);
      });
    });
    bindEditor(file, caseDefinition);
  }

  function buildCaseFlow(caseDefinition, validation) {
    const phases = [
      { key: "prepare", title: "前置准备", nodes: [] },
      { key: "steps", title: "测试步骤", nodes: [] },
      { key: "final", title: "最终断言", nodes: [] }
    ];
    ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions).forEach((action, index) => {
      const meta = findFixtureMeta(text(action.action));
      const bad = !text(action.action).trim();
      const warn = !bad && state.mode !== "basic" && !meta;
      phases[0].nodes.push({
        key: "prepare:" + index,
        phase: "prepare",
        type: "prepare",
        title: (meta && meta.title) || action.action || "未设置 action",
        subtitle: action.saveAs ? "保存为 " + action.saveAs : "无 saveAs",
        status: bad ? "bad" : warn ? "warn" : "ok",
        data: action,
        meta
      });
    });
    caseExecutionSteps(caseDefinition).forEach((step, index) => {
      const meta = findOperationMeta(text(step.operation));
      const assertions = normalizeAssertionBlock(step.assertions);
      const assertionCount = ensureArray(assertions.response).length + ensureArray(assertions.db).length;
      const bad = !text(step.operation).trim();
      const warn = !bad && state.mode !== "basic" && !meta;
      phases[1].nodes.push({
        key: "step:" + index,
        phase: "steps",
        type: "step",
        title: (meta && meta.title) || step.stepId || ("Step " + (index + 1)),
        subtitle: (step.operation || "未设置 operation") + " · 断言 " + assertionCount,
        status: bad ? "bad" : warn ? "warn" : "ok",
        data: step,
        meta
      });
    });
    const finalAssert = normalizeAssertionBlock(caseDefinition.finalAssert);
    const finalCount = ensureArray(finalAssert.response).length + ensureArray(finalAssert.db).length;
    phases[2].nodes.push({
      key: "final:0",
      phase: "final",
      type: "finalAssert",
      title: "最终断言",
      subtitle: finalCount ? "断言 " + finalCount : "未配置最终断言",
      status: finalCount ? "ok" : "warn",
      data: finalAssert,
      meta: null
    });
    if (!phases[0].nodes.length) phases[0].nodes.push(emptyFlowNode("prepare:empty", "prepare", "无前置动作"));
    if (!phases[1].nodes.length) phases[1].nodes.push(emptyFlowNode("step:empty", "steps", "无测试步骤"));
    return { phases, nodes: phases.flatMap((phase) => phase.nodes), validation };
  }

  function emptyFlowNode(key, phase, title) {
    return { key, phase, type: "empty", title, subtitle: "当前阶段没有配置节点", status: "skipped", data: {}, meta: null };
  }

  function renderCaseFlowOverview(flow, selectedKey) {
    return `<section class="phase-overview">${flow.phases.map((phase) => `
      <div class="phase-card">
        <div class="phase-card-head">
          <div class="phase-name">${escapeHtml(phase.title)}</div>
          <div class="phase-count">${phase.nodes.filter((item) => item.type !== "empty").length} 项</div>
        </div>
        <div class="flow-node-list">${phase.nodes.map((node) => renderFlowNode(node, selectedKey)).join("")}</div>
      </div>
    `).join("")}</section>`;
  }

  function renderFlowNode(node, selectedKey) {
    const dotClass = node.status === "bad" || node.status === "failed" ? "status-bad" : node.status === "warn" || node.status === "warning" ? "status-warn" : node.status === "ok" || node.status === "passed" ? "status-ok" : "";
    return `<button class="flow-node status-${escapeHtml(node.status)} ${node.key === selectedKey ? "active" : ""}" data-flow-node="${escapeHtml(node.key)}" title="${escapeHtml(node.subtitle || "")}">
      <span class="status-dot ${dotClass}"></span>
      <span class="flow-node-main">
        <span class="flow-node-title">${escapeHtml(node.title)}</span>
        <span class="flow-node-meta">${escapeHtml(node.subtitle || "")}</span>
      </span>
    </button>`;
  }

  function renderCaseNodeDetail(node) {
    if (!node) return `<div class="empty">当前没有可展示的流程节点。</div>`;
    const summaryRows = [
      ["阶段", phaseTitle(node.phase)],
      ["类型", node.type],
      ["状态", node.status],
      ["主键", node.key]
    ];
    if (node.type === "prepare") {
      summaryRows.push(["action", node.data.action || "-"], ["saveAs", node.data.saveAs || "-"]);
    } else if (node.type === "step") {
      const assertions = normalizeAssertionBlock(node.data.assertions);
      summaryRows.push(["operation", node.data.operation || "-"], ["断言数", String(ensureArray(assertions.response).length + ensureArray(assertions.db).length)]);
    }
    const metaHtml = node.meta
      ? renderKeyValues([["名称", node.meta.title || node.meta.operationId || node.meta.actionId || ""], ["说明", node.meta.description || node.meta.purpose || ""], ["入口", node.meta.entryName || node.meta.entryType || ""]])
      : `<div class="note-line">当前节点没有匹配到 metadata，仍可按原始配置查看和编辑。</div>`;
    return `<section class="card">
      <div class="card-header">
        <div class="card-heading">
          <div class="card-title">当前节点：${escapeHtml(node.title)}</div>
          <div class="collapse-summary">${escapeHtml(node.subtitle || "")}</div>
        </div>
        <span class="badge">${escapeHtml(phaseTitle(node.phase))}</span>
      </div>
      <div class="card-body node-detail-grid">
        <div class="metadata-section"><div class="metadata-title">核心配置</div>${renderKeyValues(summaryRows)}${renderRawDetails("查看节点原始配置", node.data)}</div>
        <div class="metadata-section"><div class="metadata-title">辅助信息</div>${metaHtml}</div>
      </div>
    </section>`;
  }

  function phaseTitle(phase) {
    if (phase === "prepare") return "前置准备";
    if (phase === "steps") return "测试步骤";
    if (phase === "final") return "最终断言";
    return phase || "-";
  }

  function buildCaseTree(caseDefinition, validation) {
    const roots = [
      treePhase("case:prepare", "前置准备"),
      treePhase("case:steps", "测试步骤"),
      treePhase("case:final", "最终断言")
    ];
    const prepareActions = ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions);
    prepareActions.forEach((action, index) => {
      const meta = findFixtureMeta(text(action.action));
      const status = !text(action.action).trim() ? "bad" : state.mode !== "basic" && !meta ? "warn" : "ok";
      roots[0].children.push(buildCasePrepareNode(action, index, meta, status));
    });
    caseExecutionSteps(caseDefinition).forEach((step, index) => {
      const meta = findOperationMeta(text(step.operation));
      const status = !text(step.operation).trim() ? "bad" : state.mode !== "basic" && !meta ? "warn" : "ok";
      roots[1].children.push(buildCaseStepNode(step, index, meta, status));
    });
    roots[2].children.push(buildCaseFinalNode(caseDefinition));
    if (!roots[0].children.length) roots[0].children.push(emptyTreeNode("case:prepare:empty", "无前置动作", "skipped", "empty"));
    if (!roots[1].children.length) roots[1].children.push(emptyTreeNode("case:step:empty", "无测试步骤", "skipped", "empty"));
    refreshPhaseStatuses(roots);
    return { roots, nodes: flattenTree(roots), validation };
  }

  function buildCasePrepareNode(action, index, meta, status) {
    const key = "case:prepare:" + index;
    const target = inferExecutionTarget({ kind: "prepare", action, meta });
    const children = [
      treeLeaf(key + ":target", "执行对象", target.summary, status, "target", { target, source: action, meta }),
      treeLeaf(key + ":args", "入参", jsonShapeSummary(action.args || {}), hasContent(action.args) ? status : "skipped", "request", { payload: action.args || {}, rows: [["action", action.action], ["saveAs", action.saveAs || "-"]] })
    ];
    if (action.saveAs) children.push(treeLeaf(key + ":output", "输出变量", "保存为 " + action.saveAs, "skipped", "result", { payload: { saveAs: action.saveAs } }));
    return treeBranch(key, (meta && meta.title) || action.action || "未设置 action", target.summary, status, "prepare", { source: action, target, meta }, children);
  }

  function buildCaseStepNode(step, index, meta, status) {
    const key = "case:step:" + index;
    const assertions = normalizeAssertionBlock(step.assertions);
    const assertionCount = ensureArray(assertions.response).length + ensureArray(assertions.db).length;
    const target = inferExecutionTarget({ kind: "step", step, meta });
    const requestPayload = buildCaseRequestPayload(step);
    const children = [
      treeLeaf(key + ":target", "执行对象", target.summary, status, "target", { target, source: step, meta }),
      treeLeaf(key + ":request", "入参", jsonShapeSummary(requestPayload), hasContent(requestPayload) ? status : "skipped", "request", { payload: requestPayload, rows: [["dtoType", step.request && step.request.dtoType || "-"], ["args", jsonShapeSummary(step.args || {})]] }),
      treeLeaf(key + ":response", "响应", "执行后由报告生成", "skipped", "response", { payload: null, emptyText: "用例定义中没有真实响应；执行后会在测试报告里展示实际响应。" }),
      treeLeaf(key + ":assertions", "断言", assertionCount ? assertionCount + " 条断言" : "未配置断言", assertionCount ? status : "warn", "assertions", { assertions, mode: "case" })
    ];
    const capture = ensureArray(step.capture);
    if (capture.length) children.push(treeLeaf(key + ":capture", "捕获变量", capture.length + " 项", status, "result", { payload: capture }));
    return treeBranch(key, (meta && meta.title) || step.stepId || ("Step " + (index + 1)), target.summary, status, "step", { source: step, target, meta }, children);
  }

  function buildCaseFinalNode(caseDefinition) {
    const finalAssert = caseDefinition && caseDefinition.finalAssert;
    const assertions = normalizeAssertionBlock(finalAssert);
    const count = ensureArray(assertions.response).length + ensureArray(assertions.db).length;
    const caseAssertions = normalizeAssertionBlock(caseDefinition && caseDefinition.assertions);
    const caseAssertionCount = ensureArray(caseAssertions.response).length + ensureArray(caseAssertions.db).length;
    const apiStepAssertionsOnly = !count && caseAssertionCount > 0 && text(caseDefinition && caseDefinition.type) === "api";
    const status = count ? "ok" : apiStepAssertionsOnly ? "skipped" : "warn";
    const summary = count ? count + " 条断言" : apiStepAssertionsOnly ? "顶层断言已并入测试步骤" : "未配置最终断言";
    return treeBranch("case:final:0", "最终断言", summary, status, "finalAssert", { assertions, mode: "case" }, [
      treeLeaf("case:final:0:assertions", "断言", summary, status, "assertions", {
        assertions,
        mode: "case",
        skipped: apiStepAssertionsOnly,
        emptyText: apiStepAssertionsOnly ? "当前 API 用例没有单独的 finalAssert；顶层 assertions 已在“测试步骤”阶段展示。" : ""
      })
    ]);
  }

  function buildReportTree(data, caseDefinition) {
    const roots = [
      treePhase("report:prepare", "前置准备"),
      treePhase("report:steps", "测试步骤"),
      treePhase("report:final", "最终断言")
    ];
    const casePrepare = ensureArray(caseDefinition && caseDefinition.prepare && caseDefinition.prepare.actions);
    const reportPrepare = ensureArray(data.prepareActions);
    const preparePlan = casePrepare.length ? casePrepare : reportPrepare;
    preparePlan.forEach((planned, index) => {
      const actual = reportPrepare[index] || reportPrepare.find((item) => item.action === planned.action);
      roots[0].children.push(buildReportPrepareNode(planned, actual, index));
    });
    if (!preparePlan.length) roots[0].children.push(emptyTreeNode("report:prepare:empty", "无前置执行", "skipped", "empty"));

    const caseSteps = caseDefinition ? caseExecutionSteps(caseDefinition) : [];
    const reportSteps = ensureArray(data.steps);
    const stepPlan = caseSteps.length ? caseSteps : reportSteps;
    const matchedStepIndexes = new Set();
    stepPlan.forEach((planned, index) => {
      const actual = findMatchingReportStep(planned, reportSteps, index, matchedStepIndexes);
      if (actual) matchedStepIndexes.add(reportSteps.indexOf(actual));
      roots[1].children.push(buildReportStepNode(planned, actual, index, data));
    });
    reportSteps.forEach((actual, index) => {
      if (!matchedStepIndexes.has(index)) {
        roots[1].children.push(buildReportStepNode(actual, actual, "extra-" + index, data, true));
      }
    });
    if (!stepPlan.length && !reportSteps.length) roots[1].children.push(emptyTreeNode("report:step:empty", "无步骤执行", "skipped", "empty"));

    roots[2].children.push(buildReportFinalNode(caseDefinition && caseDefinition.finalAssert, data.finalAssertions, data));
    refreshPhaseStatuses(roots);
    return { roots, nodes: flattenTree(roots) };
  }

  function buildReportPrepareNode(planned, actual, index) {
    const source = actual || planned || {};
    const status = actual ? reportStatusClass(actual.status) : "skipped";
    const key = "report:prepare:" + index;
    const meta = findFixtureMeta(text(source.action));
    const target = inferExecutionTarget({ kind: "prepare", action: source, meta });
    const argsPayload = hasContent(actual && actual.args) ? actual.args : hasContent(planned && planned.args) ? planned.args : {};
    const children = [
      treeLeaf(key + ":target", "执行对象", target.summary, status, "target", { target, source, meta }),
      treeLeaf(key + ":request", "入参", jsonShapeSummary(argsPayload), hasContent(argsPayload) ? status : "skipped", "request", { payload: argsPayload })
    ];
    if (actual) {
      children.push(treeLeaf(key + ":result", "输出", jsonShapeSummary(actual.result || {}), hasContent(actual.result) ? status : "skipped", "result", { payload: actual.result || {} }));
      if (actual.error) children.push(treeLeaf(key + ":error", "错误信息", actual.error.message || "执行失败", "failed", "error", { error: actual.error }));
    } else {
      children.push(treeLeaf(key + ":not-run", "执行结果", "未执行", "skipped", "notRun", { reason: "报告中没有该前置动作的执行记录。" }));
    }
    return treeBranch(key, (meta && meta.title) || source.action || "prepare action", actual ? statusText(actual.status, actual.durationMs) : "未执行", status, "prepare", { source, actual, target, meta }, children);
  }

  function buildReportStepNode(planned, actual, index, data, extra) {
    const source = actual || planned || {};
    const status = actual ? reportStatusClass(actual.status) : "skipped";
    const key = "report:step:" + index;
    const meta = findOperationMeta(text(source.operation));
    const target = inferExecutionTarget({ kind: "step", step: source, meta });
    const requestPayload = hasContent(actual && actual.request) ? actual.request : hasContent(actual && actual.args) ? actual.args : buildCaseRequestPayload(planned);
    const assertions = actual ? ensureArray(actual.assertions) : normalizeAssertionBlock(planned && planned.assertions);
    const children = [
      treeLeaf(key + ":target", "执行对象", target.summary, status, "target", { target, source, meta }),
      treeLeaf(key + ":request", "入参", jsonShapeSummary(requestPayload), hasContent(requestPayload) ? status : "skipped", "request", { payload: requestPayload }),
      treeLeaf(key + ":response", "响应", actual && hasContent(actual.response) ? responseSummary(actual.response) : "未产生响应", actual && hasContent(actual.response) ? status : "skipped", "response", { payload: actual && actual.response, emptyText: actual ? "该步骤没有记录响应。" : "该步骤未执行，因此没有响应。" }),
      treeLeaf(key + ":assertions", "断言", assertionSummary(assertions, actual ? "report" : "case"), assertionStatus(assertions, status), "assertions", { assertions, mode: actual ? "report" : "case" })
    ];
    const captures = actual ? actual.captures || [] : planned && planned.capture || [];
    if (ensureArray(captures).length) children.push(treeLeaf(key + ":capture", actual ? "捕获结果" : "捕获变量", ensureArray(captures).length + " 项", status, "result", { payload: captures }));
    if (actual && actual.error) children.push(treeLeaf(key + ":error", "错误信息", actual.error.message || "执行失败", "failed", "error", { error: actual.error }));
    if (!actual) children.push(treeLeaf(key + ":not-run", "执行结果", data.status === "FAILED" ? "前序失败后未执行" : "未记录", "skipped", "notRun", { reason: data.status === "FAILED" ? "前序步骤失败，执行器中断，报告中未生成该步骤记录。" : "报告中没有该步骤执行记录。" }));
    return treeBranch(key, (meta && meta.title) || source.stepId || ("Step " + (Number(index) + 1 || index)), extra ? "报告额外节点 · " + target.summary : actual ? statusText(actual.status, actual.durationMs) : "未执行 · " + target.summary, status, "step", { source, actual, target, meta }, children);
  }

  function buildReportFinalNode(finalAssert, finalAssertions, data) {
    const caseAssertions = normalizeAssertionBlock(finalAssert);
    const reportAssertions = ensureArray(finalAssertions);
    const hasReport = reportAssertions.length > 0;
    const assertions = hasReport ? reportAssertions : caseAssertions;
    const status = hasReport ? assertionStatus(reportAssertions, "passed") : data.status === "FAILED" ? "skipped" : assertionStatus(caseAssertions, "warning");
    return treeBranch("report:final:0", "最终断言", hasReport ? assertionSummary(reportAssertions, "report") : data.status === "FAILED" ? "前序失败后未执行" : assertionSummary(caseAssertions, "case"), status, "finalAssert", { assertions, mode: hasReport ? "report" : "case" }, [
      treeLeaf("report:final:0:assertions", "断言", hasReport ? assertionSummary(reportAssertions, "report") : assertionSummary(caseAssertions, "case"), status, "assertions", { assertions, mode: hasReport ? "report" : "case", skipped: !hasReport && data.status === "FAILED" })
    ]);
  }

  function renderFlowTreeWorkbench(tree, selectedKey, detailHtml) {
    return `<section class="flow-detail-layout">
      <aside class="flow-tree-panel">
        <div class="flow-tree-title">流程树</div>
        <div class="flow-tree">${tree.roots.map((node) => renderTreeNode(node, selectedKey, 0)).join("")}</div>
      </aside>
      <div class="flow-detail-panel">${detailHtml}</div>
    </section>`;
  }

  function renderCaseExplorer(entries) {
    const groups = groupCaseEntries(entries);
    return `<div class="case-explorer">${groups.map((group) => `
      <section class="case-group">
        <div class="case-group-header">
          <div>
            <div class="case-group-title">${escapeHtml(group.title)}</div>
            <div class="meta-line">${escapeHtml(group.subtitle)}</div>
          </div>
          <span class="badge">${group.entries.length} 个 case</span>
        </div>
        <div class="case-table-head">
          <div>用例</div>
          <div>测试范围</div>
          <div>属性</div>
          <div>前置</div>
          <div>操作</div>
        </div>
        ${group.entries.map((entry) => renderCaseRow(entry)).join("")}
      </section>
    `).join("")}</div>`;
  }

  function groupCaseEntries(entries) {
    const map = new Map();
    entries.forEach((entry) => {
      const group = caseGroupKey(entry);
      if (!map.has(group.key)) map.set(group.key, { ...group, entries: [] });
      map.get(group.key).entries.push(entry);
    });
    return Array.from(map.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }

  function caseGroupKey(entry) {
    if (state.caseView === "api") {
      const entryClass = entry.entryClass || "(未识别接口类)";
      const entryMethod = entry.entryMethod || "(未识别方法)";
      const nature = entry.caseNature || "unknown";
      return {
        key: ["api", entryClass, entryMethod, nature].join("|"),
        sortKey: ["api", entryClass, entryMethod, nature].join("/"),
        title: entryClass + "." + entryMethod + " · " + nature,
        subtitle: entry.entryOperation || entry.primaryOperation || "未识别 operation"
      };
    }
    if (state.caseView === "scenario") {
      const domain = entry.businessDomain || "(未识别业务域)";
      const flow = entry.businessFlow || "(未识别业务流)";
      const nature = entry.caseNature || "unknown";
      return {
        key: ["scenario", domain, flow, nature].join("|"),
        sortKey: ["scenario", domain, flow, nature].join("/"),
        title: domain + " / " + flow + " · " + nature,
        subtitle: entry.primaryOperation || entry.coveredOperations.join(" -> ") || "未识别主 operation"
      };
    }
    return {
      key: "path|" + entry.path,
      sortKey: entry.path,
      title: entry.path,
      subtitle: entry.suite || "按文件路径分组"
    };
  }

  function renderTreeNode(node, selectedKey, depth) {
    const children = ensureArray(node.children);
    const dotClass = treeStatusDotClass(node.status);
    const collapseKey = "tree-expand::" + node.key;
    const defaultCollapsed = depth >= 1;
    if (state.collapsed[collapseKey] === undefined) state.collapsed[collapseKey] = defaultCollapsed;
    const collapsed = isCollapsed(collapseKey);
    const toggleBtn = children.length
      ? `<button class="tree-toggle-btn" data-action="toggle-collapse" data-collapse-key="${escapeHtml(collapseKey)}" title="${collapsed ? "展开" : "折叠"}">${collapsed ? "&#9654;" : "&#9660;"}</button>`
      : '<span class="tree-toggle-spacer"></span>';
    return `<div class="tree-node-wrap">
      <div class="tree-node-row">
        ${toggleBtn}
        <button class="tree-node status-${escapeHtml(node.status)} ${node.key === selectedKey ? "active" : ""}" data-flow-node="${escapeHtml(node.key)}" style="--depth:${depth}">
          <span class="status-dot ${dotClass}"></span>
          <span class="tree-node-main">
            <span class="tree-node-title">${escapeHtml(node.title)}</span>
            <span class="tree-node-meta">${escapeHtml(node.subtitle || "")}</span>
          </span>
        </button>
      </div>
      ${children.length && !collapsed ? `<div class="tree-children">${children.map((child) => renderTreeNode(child, selectedKey, depth + 1)).join("")}</div>` : ""}
    </div>`;
  }

  function renderTreeNodeDetail(node, mode) {
    if (!node) return `<div class="empty">当前没有可展示的流程节点。</div>`;
    var children = ensureArray(node.children);
    if (!children.length) return renderSingleNodeDetail(node, mode);
    var overviewHtml = renderBranchOverview(node, mode);
    var childrenHtml = children.map(function(child) {
      var childBody = renderChildBody(child);
      return renderCollapsibleSection(child.key, child.title, child.subtitle, child.status, childBody);
    }).join("");
    return overviewHtml + childrenHtml;
  }

  function renderSingleNodeDetail(node, mode) {
    if (node.detailType === "target") return renderTargetDetail(node);
    if (node.detailType === "request") return renderPayloadDetail(node, "入参");
    if (node.detailType === "response") return renderPayloadDetail(node, "响应");
    if (node.detailType === "assertions") return renderAssertionsDetail(node);
    if (node.detailType === "error") return renderErrorDetail(node);
    if (node.detailType === "result") return renderPayloadDetail(node, node.title);
    if (node.detailType === "notRun") return renderNotRunDetail(node);
    if (node.detailType === "phase") return renderPhaseDetail(node, mode);
    return renderExecutionNodeDetail(node, mode);
  }

  function renderCaseVisualOverview(flow, mode) {
    const roots = ensureArray(flow && flow.roots);
    const phaseNodes = roots.reduce((sum, node) => sum + ensureArray(node.children).filter((child) => child.detailType !== "empty").length, 0);
    return `<section class="card">
      <div class="card-header">
        <div class="card-heading">
          <div class="card-title">用例总览</div>
          <div class="collapse-summary">按阶段汇总展示当前 case 的可视化结构</div>
        </div>
        <span class="badge">${phaseNodes} 个节点</span>
      </div>
      <div class="card-body">
        <div class="report-summary-grid">
          ${roots.map((node) => renderMetric(node.title, ensureArray(node.children).filter((child) => child.detailType !== "empty").length)).join("")}
        </div>
      </div>
    </section>` + roots.map((node) => renderPhaseDetail(node, mode)).join("");
  }

  function renderBranchOverview(node, mode) {
    const detail = node.detail || {};
    const source = detail.source || {};
    const actual = detail.actual;
    const rows = [["阶段", phaseTitle(node.phase)], ["类型", node.detailType]];
    if (node.detailType === "step") {
      rows.push(["stepId", source.stepId || "-"], ["operation", source.operation || "-"]);
    } else if (node.detailType === "prepare") {
      rows.push(["action", source.action || "-"]);
    }
    rows.push(["状态", statusLabel(node.status)]);
    if (actual) rows.push(["耗时", String(actual.durationMs || 0) + " ms"], ["开始", actual.startedAt || "-"], ["结束", actual.finishedAt || "-"]);
    const notRunHtml = !actual && node.status === "skipped" && node.detailType === "step"
      ? `<div class="message warn">该步骤未执行。通常是前序节点失败后执行器中断，报告中没有生成该步骤的实际调用记录。</div>` : "";
    const errorHtml = actual && actual.error ? `<div class="message bad"><strong>失败摘要</strong><br>${escapeHtml(actual.error.message || "执行失败")}</div>` : "";
    return `<section class="card"><div class="card-body">${renderNodeOverviewBar(rows)}${errorHtml}${notRunHtml}</div></section>`;
  }

  function renderChildBody(node) {
    if (!node) return "";
    const detail = node.detail || {};
    if (node.detailType === "target") {
      return renderTargetSummary(detail.target, detail.source);
    }
    if (node.detailType === "request" || node.detailType === "response") {
      const label = node.detailType === "request" ? "入参" : "响应";
      const payload = detail.payload;
      const emptyText = detail.emptyText || ("当前节点没有记录" + label + "。");
      return (detail.rows ? `<div class="metadata-section">${renderKeyValues(detail.rows)}</div>` : "")
        + (payload == null || !hasContent(payload) ? `<div class="empty">${escapeHtml(emptyText)}</div>` : `<div class="json-viewer">${escapeHtml(prettyJson(payload))}</div>`);
    }
    if (node.detailType === "result") {
      const payload = detail.payload;
      return (detail.rows ? `<div class="metadata-section">${renderKeyValues(detail.rows)}</div>` : "")
        + (payload == null || !hasContent(payload) ? '<div class="empty">无数据</div>' : `<div class="json-viewer">${escapeHtml(prettyJson(payload))}</div>`);
    }
    if (node.detailType === "assertions") {
      return renderCompactAssertionList(detail.assertions, detail.mode || "case", detail.skipped);
    }
    if (node.detailType === "error") {
      const error = ensureObject(detail.error);
      return `<div class="message bad"><strong>${escapeHtml(error.className || error.type || "执行失败")}</strong><br>${escapeHtml(error.message || "未记录错误信息")}</div>`
        + (error.stackTrace ? `<details class="raw-details"><summary>查看堆栈</summary><div class="node-json">${escapeHtml(error.stackTrace)}</div></details>` : "");
    }
    if (node.detailType === "notRun") {
      return `<div class="message warn">${escapeHtml(detail.reason || "该节点未执行。")}</div>`;
    }
    return "";
  }

  function renderCollapsibleSection(key, title, subtitle, status, bodyHtml) {
    var collapseKey = "child-detail::" + key;
    if (state.collapsed[collapseKey] === undefined) state.collapsed[collapseKey] = false;
    var collapsed = isCollapsed(collapseKey);
    var dotClass = treeStatusDotClass(status);
    return '<div class="child-section' + (collapsed ? " collapsed" : "") + '">' +
      '<div class="child-section-header" data-action="toggle-collapse" data-collapse-key="' + escapeHtml(collapseKey) + '">' +
        '<div class="child-section-title"><span class="status-dot ' + dotClass + '"></span> ' + escapeHtml(title) +
          (subtitle ? ' <span class="child-section-sub">' + escapeHtml(subtitle) + '</span>' : '') +
        '</div>' +
        '<span class="child-section-arrow">' + (collapsed ? "&#9654;" : "&#9660;") + '</span>' +
      '</div>' +
      (collapsed ? "" : '<div class="child-section-body">' + bodyHtml + '</div>') +
    '</div>';
  }

  function renderCompactAssertionList(assertions, mode, skipped, emptyText) {
    var items = buildGroupedAssertions(assertions, mode);
    if (!items.length) return '<div class="empty">' + escapeHtml(emptyText || "当前节点没有配置断言。") + '</div>';
    var skippedHtml = skipped ? '<div class="message warn">前序失败后未执行最终断言。</div>' : '';
    return skippedHtml + '<div class="assertion-compact">' + items.map(renderCompactAssertionItem).join('') + '</div>';
  }

  function renderCompactAssertionItem(item) {
    var status = item.passed === false ? "failed" : item.passed === true ? "passed" : "warning";
    var dotClass = treeStatusDotClass(status);
    var html = '<div class="assertion-row status-' + status + '">' +
      '<span class="status-dot ' + dotClass + '"></span>' +
      '<span class="assertion-label">' + escapeHtml(item.sentence) + '</span>';
    if (item.passed === false && (item.actual != null || item.expected != null)) {
      html += '<div class="assertion-diff">' +
        '<span>期望 <code>' + escapeHtml(prettyInline(item.expected)) + '</code></span>' +
        '<span>实际 <code>' + escapeHtml(prettyInline(item.actual)) + '</code></span>' +
      '</div>';
    }
    html += '</div>';
    if (item.checks && item.checks.length) {
      html += '<div class="assertion-checks">';
      item.checks.forEach(function(check) {
        var cStatus = check.passed === false ? "failed" : check.passed === true ? "passed" : "warning";
        html += '<div class="assertion-row sub status-' + cStatus + '">' +
          '<span class="status-dot ' + treeStatusDotClass(cStatus) + '"></span>' +
          '<span class="assertion-label">' + escapeHtml(check.sentence) + '</span>';
        if (check.passed === false && (check.actual != null || check.expected != null)) {
          html += '<div class="assertion-diff">' +
            '<span>期望 <code>' + escapeHtml(prettyInline(check.expected)) + '</code></span>' +
            '<span>实际 <code>' + escapeHtml(prettyInline(check.actual)) + '</code></span>' +
          '</div>';
        }
        html += '</div>';
      });
      html += '</div>';
    }
    if (item.message) {
      html += '<div class="message ' + (item.passed === false ? 'bad' : 'warn') + '" style="margin-left:20px;font-size:11px">' + escapeHtml(item.message) + '</div>';
    }
    if (item.querySql) {
      html += '<details class="raw-details" style="margin-left:20px"><summary>查看查询 SQL</summary><div class="node-json">' + escapeHtml(item.querySql) + '</div></details>';
    }
    if (item.queryResult != null || ensureArray(item.queryResults).length) {
      html += '<details class="raw-details" style="margin-left:20px"><summary>查看查询结果</summary><div class="node-json">' + escapeHtml(formatQueryResult(item)) + '</div></details>';
    }
    return html;
  }

  function formatQueryResult(item) {
    const results = ensureArray(item.queryResults);
    if (results.length) return prettyJson(results);
    return prettyJson(item.queryResult);
  }

  function renderExecutionNodeDetail(node, mode) {
    const target = node.detail && node.detail.target;
    const actual = node.detail && node.detail.actual;
    const source = node.detail && node.detail.source || {};
    const rows = [
      ["阶段", phaseTitle(node.phase)],
      ["类型", node.detailType],
      ["状态", statusLabel(node.status)],
      ["执行对象", target ? target.summary : source.operation || source.action || "-"]
    ];
    if (actual) rows.push(["耗时", String(actual.durationMs || 0) + " ms"], ["开始", actual.startedAt || "-"], ["结束", actual.finishedAt || "-"]);
    const notRunHtml = !actual && node.status === "skipped" && node.detailType === "step"
      ? `<div class="message warn">该步骤未执行。通常是前序节点失败后执行器中断，报告中没有生成该步骤的实际调用记录。</div>`
      : "";
    return `<section class="card">
      ${renderDetailHeader(node)}
      <div class="card-body node-detail-grid">
        ${renderNodeOverviewBar(rows)}
        ${notRunHtml}${actual && actual.error ? `<div class="message bad"><strong>失败摘要</strong><br>${escapeHtml(actual.error.message || "执行失败")}</div>` : ""}
        <div class="metadata-section"><div class="metadata-title">执行对象</div>${renderTargetSummary(target, source)}</div>
      </div>
    </section>`;
  }

  function renderTargetDetail(node) {
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body node-detail-grid">
        <div class="metadata-section"><div class="metadata-title">执行对象</div>${renderTargetSummary(node.detail.target, node.detail.source)}</div>
      </div>
    </section>`;
  }

  function renderPayloadDetail(node, label) {
    const payload = node.detail && node.detail.payload;
    const emptyText = node.detail && node.detail.emptyText || "当前节点没有记录" + label + "。";
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body">
        ${node.detail && node.detail.rows ? `<div class="metadata-section">${renderKeyValues(node.detail.rows)}</div>` : ""}
        ${payload == null || !hasContent(payload) ? `<div class="empty">${escapeHtml(emptyText)}</div>` : `<div class="json-viewer">${escapeHtml(prettyJson(payload))}</div>`}
      </div>
    </section>`;
  }

  function renderAssertionsDetail(node) {
    const assertions = node.detail && node.detail.assertions;
    const mode = node.detail && node.detail.mode || "case";
    const skipped = node.detail && node.detail.skipped;
    const emptyText = node.detail && node.detail.emptyText;
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body">
        ${renderCompactAssertionList(assertions, mode, skipped, emptyText)}
      </div>
    </section>`;
  }

  function renderErrorDetail(node) {
    const error = ensureObject(node.detail && node.detail.error);
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body">
        <div class="message bad"><strong>${escapeHtml(error.className || error.type || "执行失败")}</strong><br>${escapeHtml(error.message || "未记录错误信息")}</div>
        ${error.stackTrace ? `<details class="raw-details"><summary>查看堆栈</summary><div class="node-json">${escapeHtml(error.stackTrace)}</div></details>` : ""}
      </div>
    </section>`;
  }

  function renderNotRunDetail(node) {
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body"><div class="message warn">${escapeHtml(node.detail && node.detail.reason || "该节点未执行。")}</div></div>
    </section>`;
  }

  function renderPhaseDetail(node, mode) {
    const children = ensureArray(node.children);
    const actualChildren = children.filter((item) => item.detailType !== "empty");
    const detailsHtml = actualChildren.length
      ? actualChildren.map((child) => renderCollapsibleSection("phase-detail::" + child.key, child.title, child.subtitle, child.status, renderTreeNodeDetail(child, mode))).join("")
      : `<div class="empty">当前阶段没有可展示的节点。</div>`;
    return `<section class="card">${renderDetailHeader(node)}
      <div class="card-body">
        <div class="report-summary-grid">
          ${renderMetric("节点数", children.length)}
          ${renderMetric("失败", children.filter((item) => item.status === "failed" || item.status === "bad").length)}
          ${renderMetric("通过", children.filter((item) => item.status === "passed" || item.status === "ok").length)}
          ${renderMetric("未执行", children.filter((item) => item.status === "skipped").length)}
        </div>
        ${detailsHtml}
      </div>
    </section>`;
  }

  function renderDetailHeader(node) {
    return `<div class="card-header">
      <div class="card-heading">
        <div class="card-title">${escapeHtml(node.title)}</div>
        <div class="collapse-summary">${escapeHtml(node.subtitle || "")}</div>
      </div>
      <span class="badge">${escapeHtml(statusLabel(node.status))}</span>
    </div>`;
  }

  function renderTargetSummary(target, source) {
    if (!target) return `<div class="note-line">${escapeHtml(source && (source.operation || source.action) || "未识别执行对象")}</div>`;
    const endpoint = target.endpoint && target.endpoint !== "-" ? target.endpoint : "";
    const tables = target.tables && target.tables.length ? target.tables.join(", ") : "";
    const targetRows = [
      ["名称", target.name],
      [tables ? "数据库表" : "接口/方法", tables || endpoint || "-"],
      ["描述", target.description || target.summary || "-"]
    ];
    const fallback = target.source !== "metadata"
      ? `<div class="note-line target-fallback">基础模式回显：未匹配 metadata，当前按 operation/action、请求与断言配置推导执行对象。</div>`
      : "";
    return `<div class="target-summary">${renderKeyValues(targetRows)}${fallback}</div>`;
  }

  function renderNodeOverviewBar(rows) {
    return `<div class="node-overview-bar"><span class="node-overview-title">节点概览</span>${rows.map(([key, value]) => `<span class="node-overview-item"><strong>${escapeHtml(key)}</strong>${escapeHtml(value || "-")}</span>`).join("")}</div>`;
  }

  function treePhase(key, title) {
    return treeBranch(key, title, "", "skipped", "phase", {}, []);
  }

  function treeBranch(key, title, subtitle, status, detailType, detail, children) {
    return { key, title, subtitle, status, detailType, detail: detail || {}, children: children || [], phase: phaseFromKey(key) };
  }

  function treeLeaf(key, title, subtitle, status, detailType, detail) {
    return treeBranch(key, title, subtitle, status, detailType, detail, []);
  }

  function emptyTreeNode(key, title, status, detailType) {
    return treeLeaf(key, title, "当前阶段没有节点", status, detailType, {});
  }

  function flattenTree(nodes) {
    return ensureArray(nodes).flatMap((node) => [node].concat(flattenTree(node.children)));
  }

  function preferredTreeNode(tree) {
    return tree.nodes.find((item) => !["phase", "empty"].includes(item.detailType) && (item.status === "failed" || item.status === "bad"))
      || tree.nodes.find((item) => !["phase", "empty"].includes(item.detailType))
      || tree.nodes[0] || null;
  }

  function refreshPhaseStatuses(roots) {
    roots.forEach((root) => {
      const children = ensureArray(root.children);
      if (children.some((item) => item.status === "failed" || item.status === "bad")) root.status = "failed";
      else if (children.some((item) => item.status === "warn" || item.status === "warning")) root.status = "warning";
      else if (children.some((item) => item.status === "ok" || item.status === "passed")) root.status = "passed";
      else root.status = "skipped";
      root.subtitle = children.filter((item) => item.detailType !== "empty").length + " 项";
    });
  }

  function phaseFromKey(key) {
    if (String(key).includes(":prepare")) return "prepare";
    if (String(key).includes(":step")) return "steps";
    if (String(key).includes(":final")) return "final";
    return "";
  }

  function treeStatusDotClass(status) {
    if (status === "failed" || status === "bad") return "status-bad";
    if (status === "warn" || status === "warning") return "status-warn";
    if (status === "ok" || status === "passed") return "status-ok";
    return "";
  }

  function statusLabel(status) {
    const labels = { ok: "配置正常", passed: "通过", failed: "失败", bad: "配置错误", warn: "需确认", warning: "需确认", skipped: "未执行" };
    return labels[status] || status || "-";
  }

  function statusText(status, durationMs) {
    return (status || "-") + " · " + (durationMs || 0) + "ms";
  }

  function hasContent(value) {
    if (value == null) return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object") return Object.keys(value).length > 0;
    return String(value) !== "";
  }

  function buildCaseRequestPayload(step) {
    const request = ensureObject(step && step.request);
    const payload = {};
    if (request.dtoType) payload.dtoType = request.dtoType;
    if (hasContent(step && step.args)) payload.args = step.args;
    if (hasContent(request.body)) payload.body = request.body;
    return payload;
  }

  function findMatchingReportStep(planned, reportSteps, index, matchedIndexes) {
    const used = matchedIndexes || new Set();
    if (!planned) return used.has(index) ? null : reportSteps[index];
    if (planned.stepId && !planned.virtualCaseLevelStep) {
      const stepIndex = reportSteps.findIndex((item, itemIndex) => !used.has(itemIndex) && item.stepId === planned.stepId);
      return stepIndex >= 0 ? reportSteps[stepIndex] : null;
    }
    if (reportSteps[index] && !used.has(index)) return reportSteps[index];
    const operationIndex = reportSteps.findIndex((item, itemIndex) => !used.has(itemIndex) && planned.operation && item.operation === planned.operation);
    return operationIndex >= 0 ? reportSteps[operationIndex] : null;
  }

  function inferExecutionTarget({ kind, action, step, meta }) {
    const source = step || action || {};
    const operation = text(source.operation || source.action);
    const tables = extractTablesFromNode(source);
    const endpoint = firstDefined(meta && (meta.url || meta.path || meta.endpoint || meta.requestPath), meta && meta.methodName, operation);
    const method = firstDefined(meta && (meta.httpMethod || meta.method), "");
    const type = tables.length && operation === "fixture.sql" ? "db" : method || /\/.+/.test(endpoint) ? "http" : kind === "prepare" ? "fixture/action" : "operation";
    const name = firstDefined(meta && (meta.title || meta.operationId || meta.actionId || meta.name), operation, "-");
    const description = firstDefined(meta && (meta.description || meta.purpose || meta.implementationSummary || meta.businessMeaning), operation, "");
    const hints = [];
    if (method) hints.push(method);
    if (source.request && source.request.dtoType) hints.push(source.request.dtoType);
    return {
      type,
      name,
      endpoint: method ? method + " " + endpoint : endpoint,
      tables,
      source: meta ? "metadata" : "case/report",
      description,
      summary: [method, endpoint].filter(Boolean).join(" ") || (tables.length ? tables.join(", ") : operation || "-"),
      hints
    };
  }

  function extractTablesFromNode(source) {
    const tables = new Set();
    ensureArray(source && source.args && source.args.statements).forEach((sql) => extractTablesFromSql(sql).forEach((table) => tables.add(table)));
    const assertions = normalizeAssertionBlock(source && source.assertions);
    ensureArray(assertions.db).forEach((item) => item.table && tables.add(item.table));
    return Array.from(tables);
  }

  function extractTablesFromSql(sql) {
    const value = text(sql);
    const tables = new Set();
    const patterns = [
      /\b(?:from|join|update|into|table)\s+([a-zA-Z_][\w.]*)/gi,
      /table_name\s*=\s*'([^']+)'/gi
    ];
    patterns.forEach((pattern) => {
      let match;
      while ((match = pattern.exec(value)) !== null) tables.add(match[1]);
    });
    return Array.from(tables).slice(0, 12);
  }

  function responseSummary(response) {
    const obj = ensureObject(response);
    return ["code", "status", "success"].map((key) => obj[key] != null ? key + "=" + obj[key] : "").filter(Boolean).join(" · ") || jsonShapeSummary(obj);
  }

  function assertionSummary(assertions, mode) {
    const items = buildGroupedAssertions(assertions, mode);
    if (!items.length) return "无断言";
    const allItems = items.flatMap((item) => [item].concat(item.checks || []));
    const failed = allItems.filter((item) => item.passed === false).length;
    const total = allItems.length;
    const grouped = items.some((item) => ensureArray(item.checks).length) ? items.length + " 组 / " + total + " 项" : total + " 条";
    return failed ? failed + " failed / " + grouped : grouped + "断言";
  }

  function assertionStatus(assertions, fallback) {
    const items = buildGroupedAssertions(assertions, "report");
    const allItems = items.flatMap((item) => [item].concat(item.checks || []));
    if (!allItems.length) return fallback || "skipped";
    if (allItems.some((item) => item.passed === false)) return "failed";
    if (allItems.every((item) => item.passed === true)) return "passed";
    return fallback || "warning";
  }

  function buildGroupedAssertions(assertions, mode) {
    if (Array.isArray(assertions)) return groupReportAssertions(assertions);
    const block = normalizeAssertionBlock(assertions);
    const items = [];
    ensureArray(block.response).forEach((item) => {
      items.push(Object.assign(normalizeCaseResponseAssertion(item), { checks: [] }));
    });
    ensureArray(block.db).forEach((item) => {
      const checks = ensureArray(item.checks).map((check) => ({
        scope: "db", sentence: (check.column || "-") + " 应等于 " + prettyInline(check.equals),
        expected: check.equals, actual: null, passed: null, message: "", querySql: null
      }));
      items.push({
        scope: "db",
        sentence: "数据库 " + (item.table || "-") + " where " + (item.where || "-") + " 应有 " + (item.count == null ? "-" : item.count) + " 条",
        expected: item.count, actual: null, passed: null, message: "", querySql: null, checks
      });
    });
    return items;
  }

  function groupReportAssertions(assertions) {
    const items = [];
    const dbGroups = new Map();
    ensureArray(assertions).forEach((raw) => {
      const item = ensureObject(raw);
      const type = item.assertionType || (item.table ? "db" : "response");
      const isDb = type === "db" || type === "db-count" || type === "db-row" || type === "db-column";
      if (!isDb) {
        items.push(Object.assign(normalizeReportAssertion(item), { checks: [] }));
        return;
      }
      const key = [item.scope || "", item.table || "", item.whereClause || ""].join("|");
      if (!dbGroups.has(key)) {
        dbGroups.set(key, {
          scope: "db",
          sentence: "数据库查询 " + (item.table || "-") + " where " + (item.whereClause || "-"),
          expected: null,
          actual: null,
          passed: true,
          message: "",
          querySql: "",
          queryResults: [],
          checks: []
        });
        items.push(dbGroups.get(key));
      }
      const group = dbGroups.get(key);
      const check = normalizeReportDbCheck(item, type);
      group.checks.push(check);
      if (item.querySql && !text(group.querySql).includes(item.querySql)) {
        group.querySql = [group.querySql, item.querySql].filter(Boolean).join("\n\n");
      }
      if (item.queryResult != null) {
        const resultKey = item.querySql || type;
        if (!group.queryResults.some((entry) => entry.sql === resultKey)) {
          group.queryResults.push({ sql: resultKey, result: item.queryResult });
        }
      }
    });
    dbGroups.forEach((group) => {
      if (group.checks.some((check) => check.passed === false)) group.passed = false;
      else if (group.checks.length && group.checks.every((check) => check.passed === true)) group.passed = true;
      else group.passed = null;
    });
    return items;
  }

  function normalizeReportDbCheck(item, type) {
    if (type === "db-count") {
      return {
        scope: "db-count",
        sentence: "命中行数 应等于 " + prettyInline(item.expected),
        expected: item.expected,
        actual: item.actual,
        passed: item.passed,
        message: item.message || "",
        querySql: item.querySql || null,
        queryResult: item.queryResult
      };
    }
    if (type === "db-row") {
      return {
        scope: "db-row",
        sentence: "查询结果 应存在记录",
        expected: item.expected,
        actual: item.actual,
        passed: item.passed,
        message: item.message || "",
        querySql: item.querySql || null,
        queryResult: item.queryResult
      };
    }
    if (type === "db-column") {
      return {
        scope: "db-column",
        sentence: "字段 " + (item.column || "-") + " 应等于 " + prettyInline(item.expected),
        expected: item.expected,
        actual: item.actual,
        passed: item.passed,
        message: item.message || "",
        querySql: item.querySql || null,
        queryResult: item.queryResult
      };
    }
    return normalizeReportAssertion(item);
  }

  function normalizeReportAssertion(item) {
    const type = item.assertionType || (item.table ? "db" : "response");
    const isDb = type === "db" || type === "db-count" || type === "db-row" || type === "db-column";
    const target = isDb ? [item.table, item.whereClause, item.column].filter(Boolean).join(" / ") : item.path;
    let sentence = item.displayName || "";
    if (!sentence && type === "db-count") {
      sentence = `数据库 ${item.table || "-"} where ${item.whereClause || "-"} 应有 ${prettyInline(item.expected)} 条`;
    } else if (!sentence && type === "db-row") {
      sentence = `数据库 ${item.table || "-"} where ${item.whereClause || "-"} 应存在记录`;
    } else if (!sentence && type === "db-column") {
      sentence = `数据库 ${item.table || "-"}.${item.column || "-"} where ${item.whereClause || "-"} 应等于 ${prettyInline(item.expected)}`;
    } else if (!sentence && isDb) {
      sentence = `数据库 ${target || "-"} 应满足断言`;
    } else if (!sentence) {
      sentence = `响应 ${item.path || "-"} 应等于 ${prettyInline(item.expected)}`;
    }
    return {
      scope: isDb ? "db" : type,
      sentence,
      expected: item.expected,
      actual: item.actual,
      passed: item.passed,
      message: item.message,
      querySql: item.querySql,
      queryResult: item.queryResult
    };
  }

  function normalizeCaseResponseAssertion(item) {
    return {
      scope: "response",
      sentence: `响应 ${item.path || "-"} 应等于 ${prettyInline(item.equals)}`,
      expected: item.equals,
      actual: null,
      passed: null,
      message: "",
      querySql: null
    };
  }



  function runtimeDiffSummary(runtimeDiff) {
    const diff = ensureObject(runtimeDiff);
    return [
      "新增 " + ensureArray(diff.addedKeys).length,
      "变更 " + ensureArray(diff.changedKeys).length,
      "移除 " + ensureArray(diff.removedKeys).length
    ].join(" / ");
  }

  function pickKnownMeta(meta) {
    return {
      title: meta.title,
      operationId: meta.operationId,
      actionId: meta.actionId,
      entryType: meta.entryType,
      entryName: meta.entryName,
      method: meta.method || meta.httpMethod,
      url: meta.url || meta.path || meta.endpoint || meta.requestPath,
      dtoType: meta.dtoType,
      description: meta.description || meta.purpose
    };
  }

  function renderReportPage() {
    if (!els.reportPanel) return;
    if (state.view === "reports") renderRunReportList();
    else if (state.view === "runReports") renderRunReportDetail();
    else if (state.view === "caseReports") renderCaseReportHistory();
    else if (state.view === "reportDetail") renderSingleReportDetail();
  }

  function renderRunReportList() {
    els.reportBackBtn.hidden = true;
    els.reportPageTitle.className = "panel-title";
    els.reportPageTitle.textContent = "执行报告";
    els.reportCountBadge.textContent = state.reportRuns.length + " 次执行";
    if (!state.reportRuns.length && !state.reportCases.length) {
      els.reportPanel.innerHTML = `<div class="empty">当前目录没有扫描到 <code>doc/temp/test-reports/runs</code> 下的结构化报告。<br>如果你只打开了 <code>src/test/resources</code>，浏览器无法读取同级 <code>target</code>；请打开模块根目录，或点击顶部 <strong>追加报告</strong> 并选择 <code>target/doc/temp/test-reports</code>。</div>`;
      return;
    }
    const runs = orderedReportRuns();
    const latest = runs[0] || null;
    const latestRunId = latest && latest.data && latest.data.runId || "";
    const passed = runs.filter((item) => item.data.status === "PASSED").length;
    const failed = runs.filter((item) => item.data.status === "FAILED").length;
    els.reportPanel.innerHTML = `<div class="report-center">
      <section class="report-summary-grid">
        ${renderMetric("执行批次", runs.length)}
        ${renderMetric("最新 run 用例", latest ? String(runTotalCases(latest.data, caseReportsForRun(latest.data.runId))) : "0")}
        ${renderMetric("通过批次", passed)}
        ${renderMetric("失败批次", failed)}
      </section>
      ${renderRunBoundaryNotice(latest, runs.length)}
      <section class="report-list report-run-list">
        ${runs.length ? runs.map((item) => renderRunRow(item, latestRunId)).join("") : `<div class="hint">只扫描到了 case detail，未扫描到 run-summary.js。</div>`}
      </section>
    </div>`;
    els.reportPanel.querySelectorAll("[data-action='open-run']").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedReportRunId = node.dataset.runId;
        state.reportCaseFilter = "";
        state.reportStatusFilter = "";
        state.view = "runReports";
        renderAll();
      });
    });
  }

  function renderRunReportDetail() {
    const run = state.reportRuns.find((item) => item.data.runId === state.selectedReportRunId);
    const cases = caseReportsForRun(state.selectedReportRunId);
    els.reportBackBtn.hidden = false;
    els.reportPageTitle.className = "panel-title report-detail-title";
    els.reportPageTitle.innerHTML = renderRunTitle(run && run.data, state.selectedReportRunId);
    els.reportCountBadge.textContent = cases.length + " 个用例";
    const filtered = filterRunCases(cases);
    els.reportPanel.innerHTML = `<div class="report-center">
      ${renderRunSummary(run && run.data, cases)}
      <section class="report-toolbar">
        <input data-report-filter="search" type="search" placeholder="搜索 caseId / 标题" value="${escapeHtml(state.reportCaseFilter)}">
        <select data-report-filter="status">
          <option value="" ${state.reportStatusFilter ? "" : "selected"}>全部状态</option>
          <option value="FAILED" ${state.reportStatusFilter === "FAILED" ? "selected" : ""}>失败</option>
          <option value="PASSED" ${state.reportStatusFilter === "PASSED" ? "selected" : ""}>通过</option>
          <option value="SKIPPED" ${state.reportStatusFilter === "SKIPPED" ? "selected" : ""}>跳过</option>
        </select>
      </section>
      <section class="report-list report-case-list">
        ${filtered.length ? filtered.map(renderRunCaseRow).join("") : `<div class="empty">没有匹配的用例执行记录。</div>`}
      </section>
    </div>`;
    els.reportPanel.querySelectorAll("[data-report-filter]").forEach((node) => {
      node.addEventListener(node.tagName === "SELECT" ? "change" : "input", () => {
        if (node.dataset.reportFilter === "search") state.reportCaseFilter = node.value;
        if (node.dataset.reportFilter === "status") state.reportStatusFilter = node.value;
        renderAll();
      });
    });
    els.reportPanel.querySelectorAll("[data-action='open-report-detail']").forEach((node) => {
      node.addEventListener("click", () => {
        state.reportDetailBackContext = captureViewContext("runReports");
        state.selectedReportPath = node.dataset.path;
        state.selectedReportCaseId = node.dataset.caseId || null;
        state.selectedReportFlowNode = null;
        state.rawReportTab = "case";
        state.reportDetailBackView = "runReports";
        state.view = "reportDetail";
        renderAll();
      });
    });
  }

  function entriesForCurrentCaseView() {
    return filteredEntries().filter((entry) => {
      if (state.caseView === "api") return entry.type === "api";
      if (state.caseView === "scenario") return entry.type === "scenario";
      return true;
    });
  }

  function createNavNode(key, label, subtitle, entries, children, depth) {
    return {
      key,
      label,
      subtitle: subtitle || "",
      entries: entries || [],
      children: children || [],
      depth: depth || 0
    };
  }

  function buildCaseNavigationTree(entries) {
    const root = state.caseView === "api"
      ? buildApiNavigationTree(entries)
      : state.caseView === "scenario"
        ? buildScenarioNavigationTree(entries)
        : buildDirectoryNavigationTree(entries);
    return {
      root,
      nodes: flattenCaseNavNodes(root.children),
      visibleNodeCount: countVisibleNavNodes(root.children)
    };
  }

  function flattenCaseNavNodes(nodes) {
    return ensureArray(nodes).flatMap((node) => [node].concat(flattenCaseNavNodes(node.children)));
  }

  function countVisibleNavNodes(nodes) {
    return ensureArray(nodes).reduce((sum, node) => sum + 1 + countVisibleNavNodes(node.children), 0);
  }

  function groupEntriesBy(entries, keyFn) {
    const map = new Map();
    entries.forEach((entry) => {
      const key = keyFn(entry);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    });
    return Array.from(map.entries()).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  }

  function buildApiNavigationTree(entries) {
    const classNodes = groupEntriesBy(entries, (entry) => entry.entryClass || "(未识别接口类)").map(([entryClass, classEntries]) => {
      const methodNodes = groupEntriesBy(classEntries, (entry) => entry.entryMethod || "(未识别方法)").map(([entryMethod, methodEntries]) => {
        const natureNodes = groupEntriesBy(methodEntries, (entry) => entry.caseNature || "unknown").map(([nature, natureEntries]) =>
          createNavNode(["api", entryClass, entryMethod, nature].join("|"), nature, summarizeOperations(natureEntries), natureEntries, [], 3)
        );
        return createNavNode(["api", entryClass, entryMethod].join("|"), entryMethod, summarizeOperations(methodEntries), methodEntries, natureNodes, 2);
      });
      return createNavNode(["api", entryClass].join("|"), entryClass, classEntries.length + " 个 case", classEntries, methodNodes, 1);
    });
    return createNavNode("api-root", "接口", "按入口类 / 方法 / 场景类型浏览", entries, classNodes, 0);
  }

  function buildScenarioNavigationTree(entries) {
    const domainNodes = groupEntriesBy(entries, (entry) => entry.businessDomain || "(未识别业务域)").map(([domain, domainEntries]) => {
      const flowNodes = groupEntriesBy(domainEntries, (entry) => entry.businessFlow || "(未识别业务流)").map(([flow, flowEntries]) => {
        const natureNodes = groupEntriesBy(flowEntries, (entry) => entry.caseNature || "unknown").map(([nature, natureEntries]) =>
          createNavNode(["scenario", domain, flow, nature].join("|"), nature, summarizeOperations(natureEntries), natureEntries, [], 3)
        );
        return createNavNode(["scenario", domain, flow].join("|"), flow, summarizeOperations(flowEntries), flowEntries, natureNodes, 2);
      });
      return createNavNode(["scenario", domain].join("|"), domain, domainEntries.length + " 个 case", domainEntries, flowNodes, 1);
    });
    return createNavNode("scenario-root", "场景", "按业务域 / 业务流 / 场景类型浏览", entries, domainNodes, 0);
  }

  function buildDirectoryNavigationTree(entries) {
    const root = createNavNode("directory-root", "目录", "按物理文件组织浏览", entries, [], 0);
    entries.forEach((entry) => {
      const normalized = normalizePath(entry.path);
      const parts = normalized.split("/").filter(Boolean);
      const caseIndex = parts.lastIndexOf("cases");
      const scopedParts = caseIndex >= 0 ? parts.slice(caseIndex + 1) : parts;
      let children = root.children;
      let parentKey = "directory";
      scopedParts.forEach((part, index) => {
        const key = parentKey + "|" + part;
        let node = children.find((item) => item.key === key);
        if (!node) {
          node = createNavNode(key, part, "", [], [], index + 1);
          children.push(node);
          children.sort((a, b) => a.label.localeCompare(b.label));
        }
        node.entries.push(entry);
        node.subtitle = node.entries.length + " 个 case";
        children = node.children;
        parentKey = key;
      });
    });
    return root;
  }

  function summarizeOperations(entries) {
    const operations = [...new Set(entries.map((entry) => entry.primaryOperation || entry.operation).filter(Boolean))];
    if (!operations.length) return entries.length + " 个 case";
    return operations.slice(0, 2).join(" / ") + (operations.length > 2 ? " 等" : "");
  }

  function syncSelectedListTreeNode(tree) {
    const exists = tree.nodes.some((node) => node.key === state.selectedListTreeNode);
    if (exists) return;
    state.selectedListTreeNode = tree.nodes[0] ? tree.nodes[0].key : null;
  }

  function selectedListTreeSelection(tree, entries) {
    const selectedNode = tree.nodes.find((node) => node.key === state.selectedListTreeNode) || null;
    if (!selectedNode) return {
      title: state.caseView === "api" ? "接口清单" : state.caseView === "scenario" ? "场景清单" : "目录清单",
      subtitle: "当前没有可展示的分类节点",
      entries
    };
    return {
      title: selectedNode.label,
      subtitle: selectedNode.subtitle || selectedNode.entries.length + " 个 case",
      entries: selectedNode.entries.slice().sort((a, b) => String(a.caseId).localeCompare(String(b.caseId)))
    };
  }

  function renderCaseNavigationTree(tree, scrollState) {
    if (!els.caseTree) return;
    if (!tree.nodes.length) {
      els.caseTree.innerHTML = `<div class="hint">当前没有可展示的分类节点。</div>`;
      return;
    }
    els.caseTree.innerHTML = tree.root.children.map((node) => renderCaseNavNode(node)).join("");
    els.caseTree.querySelectorAll("[data-case-nav-key]").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedListTreeNode = node.dataset.caseNavKey;
        renderListPage();
      });
    });
    els.caseTree.querySelectorAll("[data-case-nav-collapse]").forEach((node) => {
      node.addEventListener("click", (event) => {
        event.stopPropagation();
        const key = node.dataset.caseNavCollapse;
        state.collapsed[key] = !state.collapsed[key];
        renderListPage();
      });
    });
    if (scrollState) {
      els.caseTree.scrollTop = scrollState.scrollTop || 0;
      els.caseTree.scrollLeft = scrollState.scrollLeft || 0;
    }
  }

  function renderCaseNavNode(node) {
    const collapseKey = "case-nav::" + node.key;
    if (state.collapsed[collapseKey] === undefined) state.collapsed[collapseKey] = node.depth >= 2;
    const collapsed = isCollapsed(collapseKey);
    const hasChildren = !!ensureArray(node.children).length;
    const indent = node.depth * 14;
    return `<div class="case-nav-node-wrap">
      <div class="case-nav-node-row" style="padding-left:${indent}px">
        ${hasChildren ? `<button class="case-nav-toggle" data-case-nav-collapse="${escapeHtml(collapseKey)}">${collapsed ? "▶" : "▼"}</button>` : '<span class="case-nav-spacer"></span>'}
        <button class="case-nav-node ${state.selectedListTreeNode === node.key ? "active" : ""}" data-case-nav-key="${escapeHtml(node.key)}">
          <span class="case-nav-node-main">
            <span class="case-nav-node-title">${escapeHtml(node.label)}</span>
            <span class="case-nav-node-meta">${escapeHtml(node.subtitle || "")}</span>
          </span>
          <span class="case-nav-node-count">${node.entries.length}</span>
        </button>
      </div>
      ${hasChildren && !collapsed ? `<div class="case-nav-children">${node.children.map((child) => renderCaseNavNode(child)).join("")}</div>` : ""}
    </div>`;
  }

  function renderCaseListTable(entries) {
    return `<div class="case-list-table-head">
      <div>用例</div>
      <div>测试范围</div>
      <div>类型</div>
      <div>优先级</div>
      <div>场景类型</div>
      <div>步骤/断言</div>
      <div>前置</div>
      <div>操作</div>
    </div>${entries.map((entry) => renderCaseListRow(entry)).join("")}`;
  }

  function renderCaseListRow(entry) {
    const result = caseValidation(entry);
    const statusClass = result.errors.length ? "status-bad" : result.warnings.length ? "status-warn" : "status-ok";
    return `<article class="case-list-row">
      <div class="case-list-row-title">
        <div class="case-list-row-title-main"><span class="status-dot ${statusClass}"></span>${escapeHtml(entry.title || "(未命名用例)")}</div>
        <div class="case-id">${escapeHtml(entry.caseId || "(无 caseId)")}</div>
        <div class="meta-line">${escapeHtml(entry.suite || "-")} · ${escapeHtml(entry.path)}</div>
      </div>
      <div class="case-list-row-operation">${escapeHtml(entry.scope || "-")}</div>
      <div class="case-list-row-ops">${escapeHtml(entry.type || "-")}</div>
      <div class="case-list-row-ops">${escapeHtml(entry.priority || "-")}</div>
      <div class="case-list-row-ops">${escapeHtml(entry.caseNature || "-")}</div>
      <div class="case-list-row-stats">${entry.stepCount} 步 / ${entry.assertionCount} 断言</div>
      <div class="case-list-row-stats">${entry.prepareCount} 项</div>
      <div class="case-list-row-actions">
        <button class="mini-btn primary-light" data-action="open-detail" data-entry-id="${entry.entryId}">详情</button>
        <button class="mini-btn" data-action="open-case-reports" data-case-id="${escapeHtml(entry.caseId)}" ${caseReportsFor(entry.caseId).length ? "" : "disabled"}>测试报告</button>
      </div>
    </article>`;
  }

  function renderCaseReportHistory() {
    const reports = caseReportsFor(state.selectedReportCaseId);
    const latestRunId = latestReportRunId();
    els.reportBackBtn.hidden = false;
    els.reportPageTitle.className = "panel-title";
    els.reportPageTitle.textContent = "Case 测试报告：" + (state.selectedReportCaseId || "-");
    els.reportCountBadge.textContent = reports.length + " 条记录";
    if (!reports.length) {
      els.reportPanel.innerHTML = `<div class="empty">当前 case 暂无结构化执行记录。</div>`;
      return;
    }
    els.reportPanel.innerHTML = `<div class="report-center">
      <div class="report-boundary-note">这里展示的是单个 case 的跨 run 历史。标记为 <strong>历史</strong> 的记录是保留的旧 run，不属于最新 run 范围。</div>
      <section class="report-list">${reports.map((item) => renderCaseReportRow(item, latestRunId)).join("")}</section>
    </div>`;
    els.reportPanel.querySelectorAll("[data-action='open-report-detail']").forEach((node) => {
      node.addEventListener("click", () => {
        state.reportDetailBackContext = captureViewContext("caseReports");
        state.selectedReportPath = node.dataset.path;
        state.selectedReportFlowNode = null;
        state.rawReportTab = "case";
        state.reportDetailBackView = "caseReports";
        state.view = "reportDetail";
        renderAll();
      });
    });
  }

  function renderSingleReportDetail() {
    const report = state.reportCases.find((item) => item.path === state.selectedReportPath);
    if (!report) {
      els.reportPanel.innerHTML = `<div class="empty">未找到选中的测试报告。</div>`;
      return;
    }
    const data = report.data;
    const caseEntry = state.caseEntries.find((item) => item.caseId === data.caseId);
    const caseFile = caseEntry ? getFileRecord(caseEntry.fileId) : null;
    const caseDefinition = caseFile && caseEntry ? caseFile.data.cases[caseEntry.caseIndex] : null;
    const flow = buildReportTree(data, caseDefinition);
    if (!state.selectedReportFlowNode || !flow.nodes.some((item) => item.key === state.selectedReportFlowNode)) {
      const preferred = preferredTreeNode(flow);
      state.selectedReportFlowNode = preferred ? preferred.key : null;
    }
    const selectedNode = flow.nodes.find((item) => item.key === state.selectedReportFlowNode) || preferredTreeNode(flow) || null;
    els.reportBackBtn.hidden = false;
    els.reportPageTitle.className = "panel-title report-detail-title";
    els.reportPageTitle.innerHTML = renderReportTitle(data);
    els.reportCountBadge.textContent = data.status || "-";
    els.reportPanel.innerHTML = `<div class="report-detail-workbench">
      ${renderReportFailure(data)}
      ${renderFlowTreeWorkbench(flow, state.selectedReportFlowNode, renderTreeNodeDetail(selectedNode, "report"))}
    </div>`;
    els.reportPanel.querySelectorAll("[data-flow-node]").forEach((node) => {
      node.addEventListener("click", () => {
        state.selectedReportFlowNode = node.dataset.flowNode;
        renderAllPreservingScroll(els.reportPanel);
      });
    });
    els.reportPanel.querySelectorAll("[data-raw-tab]").forEach((node) => {
      node.addEventListener("click", () => {
        state.rawReportTab = node.dataset.rawTab;
        renderAll();
      });
    });
    els.reportPanel.querySelectorAll("[data-action='toggle-collapse']").forEach((node) => {
      node.addEventListener("click", () => {
        const key = node.dataset && node.dataset.collapseKey;
        if (key) state.collapsed[key] = !state.collapsed[key];
        renderAllPreservingScroll(els.reportPanel);
      });
    });
  }

  function renderMetric(label, value) {
    return `<div class="metric-card"><div class="metric-label">${escapeHtml(label)}</div><div class="metric-value">${escapeHtml(value)}</div></div>`;
  }

  function renderRunRow(item, latestRunId) {
    const data = item.data;
    const cases = caseReportsForRun(data.runId);
    const failedCases = cases.filter((item) => item.status === "FAILED").length;
    const title = data.suiteDisplayName || data.suiteName || data.suiteClass || data.runId || "执行批次";
    const latest = text(data.runId) === text(latestRunId);
    return `<article class="report-row report-run-row ${latest ? "latest-run" : "history-run"}">
      <div class="report-row-main">
        <div class="report-title"><span class="status-dot ${statusDotClass(data.status)}"></span> ${latest ? '<span class="run-scope-badge latest">最新 run</span>' : '<span class="run-scope-badge history">历史</span>'} ${escapeHtml(title)}</div>
        <div class="meta-line">${escapeHtml(formatReportTime(data.startedAt))} · ${escapeHtml(String(data.durationMs || 0))} ms · Run ${escapeHtml(data.runId || "-")}</div>
      </div>
      <div class="report-status">${escapeHtml(String(data.passedCases || cases.filter((item) => item.status === "PASSED").length))} 通过 / ${escapeHtml(String(data.failedCases || failedCases))} 失败 / ${escapeHtml(String(data.totalCases || cases.length))} 总计</div>
      <div class="meta-line">${failedCases ? "失败用例 " + failedCases + " 个" : "未发现失败用例"}</div>
      <button class="mini-btn primary-light" data-action="open-run" data-run-id="${escapeHtml(data.runId || "")}" ${cases.length ? "" : "disabled"}>查看本次执行</button>
    </article>`;
  }

  function renderCaseReportRow(item, latestRunId) {
    const latest = text(item.runId) === text(latestRunId);
    return `<article class="report-row ${latest ? "latest-run" : "history-run"}">
      <div class="report-row-main">
        <div class="report-title"><span class="status-dot ${statusDotClass(item.status)}"></span> ${latest ? '<span class="run-scope-badge latest">最新 run</span>' : '<span class="run-scope-badge history">历史</span>'} ${escapeHtml(item.title || item.caseId)}</div>
        <div class="meta-line">${escapeHtml(item.runId)} · ${escapeHtml(item.path)}</div>
      </div>
      <div class="meta-line">${escapeHtml(item.startedAt || "-")}<br>${escapeHtml(String(item.durationMs || 0))} ms</div>
      <div class="report-status">${escapeHtml(item.status || "-")} · ${escapeHtml(item.stage || "-")}</div>
      <button class="mini-btn primary-light" data-action="open-report-detail" data-path="${escapeHtml(item.path)}">详情</button>
    </article>`;
  }

  function renderReportTitle(data) {
    return `<span class="report-detail-title-main">${escapeHtml(data.title || data.caseId || "测试报告")}</span>
      <span class="report-detail-title-meta">${escapeHtml(data.caseId || "")} · ${escapeHtml(data.startedAt || "-")} · ${escapeHtml(String(data.durationMs || 0))} ms · Run ${escapeHtml(data.runId || "-")}</span>`;
  }

  function renderRunCaseRow(item) {
    const failure = firstFailureSummary(item.data || item);
    return `<article class="report-row report-case-row">
      <div class="report-row-main">
        <div class="report-title"><span class="status-dot ${statusDotClass(item.status)}"></span> ${escapeHtml(item.title || item.caseId)}</div>
        <div class="meta-line">${escapeHtml(item.caseId || "-")} · ${escapeHtml(formatReportTime(item.startedAt))} · ${escapeHtml(String(item.durationMs || 0))} ms</div>
      </div>
      <div class="report-status">${escapeHtml(item.status || "-")} · ${escapeHtml(item.stage || "-")}</div>
      <div class="meta-line">${escapeHtml(failure || "无失败摘要")}</div>
      <button class="mini-btn primary-light" data-action="open-report-detail" data-path="${escapeHtml(item.path)}" data-case-id="${escapeHtml(item.caseId || "")}">查看详情</button>
    </article>`;
  }

  function renderRunTitle(data, runId) {
    const title = data && (data.suiteDisplayName || data.suiteName || data.suiteClass) || "单次执行";
    return `<span class="report-detail-title-main">${escapeHtml(title)}</span><span class="report-detail-title-meta">${escapeHtml(formatReportTime(data && data.startedAt))} · Run ${escapeHtml(runId || data && data.runId || "-")}</span>`;
  }

  function renderRunSummary(data, cases) {
    const total = runTotalCases(data, cases);
    const passed = data && data.passedCases || cases.filter((item) => item.status === "PASSED").length;
    const failed = data && data.failedCases || cases.filter((item) => item.status === "FAILED").length;
    return `<section class="report-summary-grid">
      ${renderMetric("总用例", String(total))}
      ${renderMetric("通过", String(passed))}
      ${renderMetric("失败", String(failed))}
      ${renderMetric("耗时", String(data && data.durationMs || 0) + " ms")}
    </section>`;
  }

  function orderedReportRuns() {
    return state.reportRuns.slice().sort((a, b) => {
      const byStartedAt = text(b.data && b.data.startedAt).localeCompare(text(a.data && a.data.startedAt));
      if (byStartedAt) return byStartedAt;
      return text(b.data && b.data.runId).localeCompare(text(a.data && a.data.runId));
    });
  }

  function latestReportRun() {
    return orderedReportRuns()[0] || null;
  }

  function latestReportRunId() {
    const latest = latestReportRun();
    return latest && latest.data ? text(latest.data.runId) : "";
  }

  function runTotalCases(data, cases) {
    const value = data && Number(data.totalCases);
    return Number.isFinite(value) && value >= 0 ? value : cases.length;
  }

  function renderRunBoundaryNotice(latest, runCount) {
    if (!latest || !latest.data) return "";
    const cases = caseReportsForRun(latest.data.runId);
    return `<div class="report-boundary-note"><strong>最新 run：</strong>${escapeHtml(latest.data.runId || "-")}，本次范围 ${escapeHtml(String(runTotalCases(latest.data, cases)))} 个 case。更早的记录仍保留用于回放和排查，但不属于最新 run 范围；当前保留 ${escapeHtml(String(runCount))} 个 run。</div>`;
  }

  function caseReportsForRun(runId) {
    return state.reportCases.filter((item) => item.runId === runId).sort((a, b) => text(a.startedAt).localeCompare(text(b.startedAt)));
  }

  function filterRunCases(cases) {
    const keyword = text(state.reportCaseFilter).trim().toLowerCase();
    return cases.filter((item) => {
      if (state.reportStatusFilter && item.status !== state.reportStatusFilter) return false;
      if (!keyword) return true;
      return [item.caseId, item.title, item.stage].some((value) => text(value).toLowerCase().includes(keyword));
    });
  }

  function firstFailureSummary(data) {
    if (!data) return "";
    if (data.error && (data.error.message || data.error.className)) return data.error.message || data.error.className;
    const failedStep = ensureArray(data.steps).find((step) => step.status === "FAILED" || step.error);
    if (failedStep) return (failedStep.stepId || failedStep.operation || "步骤失败") + (failedStep.error && failedStep.error.message ? "：" + failedStep.error.message : "");
    const failedAssertion = ensureArray(data.finalAssertions).find((item) => item.passed === false);
    return failedAssertion ? failedAssertion.message || failedAssertion.assertionType || "最终断言失败" : "";
  }

  function formatReportTime(value) {
    return text(value || "-").replace("T", " ").replace(/\.\d+([+-]\d\d:\d\d)?$/, "$1");
  }

  function renderReportFailure(data) {
    if (!data.error) return "";
    return `<div class="message bad"><strong>失败摘要</strong><br>${escapeHtml(data.error.message || data.error.className || "执行失败")}<br><span class="meta-line">${escapeHtml(data.error.className || "")}</span></div>`;
  }

  function buildReportFlow(data) {
    const phases = [
      { key: "prepare", title: "前置准备", nodes: [] },
      { key: "steps", title: "测试步骤", nodes: [] },
      { key: "final", title: "最终断言", nodes: [] }
    ];
    ensureArray(data.prepareActions).forEach((action, index) => {
      const meta = findFixtureMeta(text(action.action));
      phases[0].nodes.push({
        key: "prepare:" + index,
        phase: "prepare",
        type: "prepare",
        title: (meta && meta.title) || action.action || "prepare action",
        subtitle: (action.status || "-") + " · " + (action.durationMs || 0) + "ms",
        status: reportStatusClass(action.status),
        data: action,
        meta
      });
    });
    ensureArray(data.steps).forEach((step, index) => {
      const meta = findOperationMeta(text(step.operation));
      phases[1].nodes.push({
        key: "step:" + index,
        phase: "steps",
        type: "step",
        title: (meta && meta.title) || step.stepId || ("Step " + (index + 1)),
        subtitle: (step.operation || "-") + " · " + (step.status || "-") + " · " + (step.durationMs || 0) + "ms",
        status: reportStatusClass(step.status),
        data: step,
        meta
      });
    });
    const finalAssertions = ensureArray(data.finalAssertions);
    phases[2].nodes.push({
      key: "final:0",
      phase: "final",
      type: "finalAssert",
      title: "最终断言",
      subtitle: finalAssertions.length ? finalAssertions.filter((item) => item.passed === false).length + " failed / " + finalAssertions.length + " total" : "无最终断言",
      status: finalAssertions.some((item) => item.passed === false) ? "failed" : finalAssertions.length ? "passed" : "skipped",
      data: { assertions: finalAssertions },
      meta: null
    });
    if (!phases[0].nodes.length) phases[0].nodes.push(emptyFlowNode("prepare:empty", "prepare", "无前置执行"));
    if (!phases[1].nodes.length) phases[1].nodes.push(emptyFlowNode("step:empty", "steps", "无步骤执行"));
    return { phases, nodes: phases.flatMap((phase) => phase.nodes) };
  }

  function reportStatusClass(status) {
    const value = text(status).toUpperCase();
    if (value === "PASSED") return "passed";
    if (value === "FAILED" || value === "ERROR") return "failed";
    if (value === "SKIPPED") return "skipped";
    return "warning";
  }

  function statusDotClass(status) {
    const value = reportStatusClass(status);
    if (value === "passed") return "status-ok";
    if (value === "failed") return "status-bad";
    if (value === "warning") return "status-warn";
    return "";
  }

  function renderReportNodeDetail(node) {
    if (!node) return `<div class="empty">当前没有可展示的执行节点。</div>`;
    const assertions = node.type === "step" ? ensureArray(node.data.assertions) : ensureArray(node.data.assertions);
    const errorHtml = node.data.error ? `<div class="message bad"><strong>节点错误</strong><br>${escapeHtml(node.data.error.message || node.data.error.className || "失败")}</div>` : "";
    const assertionsHtml = assertions.length ? `<div class="metadata-section"><div class="metadata-title">断言结果</div>${assertions.map(renderAssertionResult).join("<hr>")}</div>` : "";
    return `<section class="card">
      <div class="card-header">
        <div class="card-heading">
          <div class="card-title">当前执行节点：${escapeHtml(node.title)}</div>
          <div class="collapse-summary">${escapeHtml(node.subtitle || "")}</div>
        </div>
        <span class="badge">${escapeHtml(node.status)}</span>
      </div>
      <div class="card-body node-detail-grid">
        <div class="metadata-section"><div class="metadata-title">执行明细</div>${errorHtml}${renderKeyValues([["阶段", phaseTitle(node.phase)], ["类型", node.type], ["状态", node.data.status || node.status], ["耗时", String(node.data.durationMs || 0) + " ms"], ["operation/action", node.data.operation || node.data.action || "-"]])}${assertionsHtml}</div>
        <div class="metadata-section"><div class="metadata-title">原始数据</div>${renderRawDetails("查看节点原始 JSON", node.data)}</div>
      </div>
    </section>`;
  }

  function renderRawDetails(summary, payload) {
    return `<details class="raw-details"><summary>${escapeHtml(summary)}</summary><div class="node-json">${escapeHtml(prettyJson(payload))}</div></details>`;
  }

  function renderAssertionResult(item) {
    const ok = item.passed === true;
    return `<div class="note-line"><span class="status-dot ${ok ? "status-ok" : "status-bad"}"></span> <strong>${escapeHtml(item.assertionType || "assertion")}</strong><br>${escapeHtml(item.message || "")}<br>${escapeHtml([item.path, item.table, item.column].filter(Boolean).join(" / "))}<br>expected: ${escapeHtml(prettyInline(item.expected))}<br>actual: ${escapeHtml(prettyInline(item.actual))}</div>`;
  }

  function prettyInline(value) {
    if (value == null) return "";
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  }

  function renderReportDiagnostics(data) {
    return `<section class="card">
      <div class="card-header"><div class="card-title">诊断信息</div><span class="badge">diagnostics</span></div>
      <div class="card-body node-detail-grid">
        <div class="metadata-section"><div class="metadata-title">环境</div>${renderKeyValues(Object.entries(ensureObject(data.environment)).slice(0, 12))}</div>
        <div class="metadata-section"><div class="metadata-title">扩展诊断 / Stub 调用</div>${renderRawDetails("查看扩展诊断 JSON", { diagnostics: data.diagnostics || {}, stubInvocations: data.stubInvocations || [] })}</div>
      </div>
    </section>`;
  }

  function renderRawReportViewer(data) {
    const run = state.reportRuns.find((item) => item.data.runId === data.runId);
    const payload = state.rawReportTab === "run" ? (run ? run.data : {}) : state.rawReportTab === "env" ? ensureObject(data.environment) : data;
    return `<details class="card raw-viewer raw-report-details">
      <summary class="raw-report-summary">原始报告</summary>
      <div class="card-body">
        <div class="raw-tabs">
          <button class="mini-btn ${state.rawReportTab === "case" ? "primary-light" : ""}" data-raw-tab="case">case json</button>
          <button class="mini-btn ${state.rawReportTab === "run" ? "primary-light" : ""}" data-raw-tab="run">run-summary</button>
          <button class="mini-btn ${state.rawReportTab === "env" ? "primary-light" : ""}" data-raw-tab="env">environment</button>
        </div>
        <div class="node-json">${escapeHtml(prettyJson(payload))}</div>
      </div>
    </details>`;
  }

  function renderValidationMessage(validation) {
    if (!validation.errors.length && !validation.warnings.length) return `<div class="validation-strip good">校验通过</div>`;
    const errors = validation.errors.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    const warnings = validation.warnings.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    return `<details class="validation-strip ${validation.errors.length ? "bad" : "warn"}">
      <summary>${validation.errors.length ? "错误 " + validation.errors.length : ""}${validation.errors.length && validation.warnings.length ? " / " : ""}${validation.warnings.length ? "警告 " + validation.warnings.length : ""}</summary>
      <div class="validation-body">
        ${validation.errors.length ? `<strong>错误</strong><ul>${errors}</ul>` : ""}
        ${validation.warnings.length ? `<strong>警告</strong><ul>${warnings}</ul>` : ""}
      </div>
    </details>`;
  }

  function renderValidationBadge(validation) {
    if (!validation.errors.length && !validation.warnings.length) {
      return `<span class="validation-badge good">校验通过</span>`;
    }
    const errors = validation.errors.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    const warnings = validation.warnings.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    return `<details class="validation-badge ${validation.errors.length ? "bad" : "warn"}">
      <summary>${validation.errors.length ? "错误 " + validation.errors.length : ""}${validation.errors.length && validation.warnings.length ? " / " : ""}${validation.warnings.length ? "警告 " + validation.warnings.length : ""}</summary>
      <div class="validation-popover">
        ${validation.errors.length ? `<strong>错误</strong><ul>${errors}</ul>` : ""}
        ${validation.warnings.length ? `<strong>警告</strong><ul>${warnings}</ul>` : ""}
      </div>
    </details>`;
  }

  function editorCollapseKey(part) {
    const entry = getSelectedEntry();
    const base = entry ? [entry.path, entry.caseIndex].join("#") : "case";
    return base + "::" + part;
  }

  function isCollapsed(key) {
    return !!state.collapsed[key];
  }

  function renderCollapseButton(key, collapsed) {
    return `<button class="mini-btn collapse-toggle" data-action="toggle-collapse" data-collapse-key="${escapeHtml(key)}">${collapsed ? "展开" : "折叠"}</button>`;
  }

  function renderCollapsibleCard(keyPart, title, summary, toolsHtml, bodyHtml) {
    const key = editorCollapseKey(keyPart);
    const collapsed = isCollapsed(key);
    const tools = [toolsHtml || "", renderCollapseButton(key, collapsed)].filter(Boolean).join("");
    return `<section class="card ${collapsed ? "collapsed" : ""}">
      <div class="card-header">
        <div class="card-heading">
          <div class="card-title">${escapeHtml(title)}</div>
          <div class="collapse-summary">${escapeHtml(summary || "")}</div>
        </div>
        <div class="mini-actions">${tools}</div>
      </div>
      ${collapsed ? "" : `<div class="card-body">${bodyHtml}</div>`}
    </section>`;
  }

  function jsonShapeSummary(value) {
    const obj = ensureObject(value);
    const keys = Object.keys(obj);
    if (!keys.length) return "空对象";
    return keys.slice(0, 4).join("、") + (keys.length > 4 ? "等 " + keys.length + " 个字段" : "，共 " + keys.length + " 个字段");
  }

  function listCountSummary(list, label) {
    const items = ensureArray(list);
    return items.length ? `${items.length} ${label}` : `无${label.replace(/^个/, "")}`;
  }

  function renderBasicCard(file, caseDefinition) {
    const tags = ensureArray(caseDefinition.tags);
    const summary = `${caseDefinition.caseId || "(无 caseId)"} · ${caseDefinition.type || "-"} · ${caseDefinition.priority || "-"}${tags.length ? " · " + tags.slice(0, 3).join(" / ") : ""}`;
    const body = `<div class="form-grid">
      <div class="field"><label>suite</label><input data-field="root.suite" value="${escapeHtml(file.data.suite || "")}"></div>
      <div class="field"><label>caseId</label><input data-field="case.caseId" value="${escapeHtml(caseDefinition.caseId || "")}"></div>
      <div class="field"><label>title</label><input data-field="case.title" value="${escapeHtml(caseDefinition.title || "")}"></div>
      <div class="field"><label>type</label><select data-field="case.type">${renderOptionList(["api", "scenario"], caseDefinition.type)}</select></div>
      <div class="field"><label>operation</label>${renderOperationControl("case.operation", caseDefinition.operation)}</div>
      <div class="field"><label>priority</label><select data-field="case.priority">${renderOptionList(["", "P0", "P1", "P2"], caseDefinition.priority)}</select></div>
      <div class="field"><label>caseNature</label><select data-field="case.caseNature">${renderOptionList(["", "success", "failure", "edge"], caseDefinition.caseNature)}</select></div>
      <div class="field"><label>entryClass</label><input data-field="case.entryClass" value="${escapeHtml(caseDefinition.entryClass || "")}"></div>
      <div class="field"><label>entryMethod</label><input data-field="case.entryMethod" value="${escapeHtml(caseDefinition.entryMethod || "")}"></div>
      <div class="field"><label>businessDomain</label><input data-field="case.businessDomain" value="${escapeHtml(caseDefinition.businessDomain || "")}"></div>
      <div class="field"><label>businessFlow</label><input data-field="case.businessFlow" value="${escapeHtml(caseDefinition.businessFlow || "")}"></div>
      <div class="field"><label>scenarioVariant</label><input data-field="case.scenarioVariant" value="${escapeHtml(caseDefinition.scenarioVariant || "")}"></div>
      <div class="field"><label>primaryOperation</label>${renderOperationControl("case.primaryOperation", caseDefinition.primaryOperation)}</div>
    </div>
    <div class="field"><label>coveredOperations（逗号分隔）</label><input data-field="case.coveredOperations" value="${escapeHtml(ensureArray(caseDefinition.coveredOperations).join(", "))}"></div>
    <div class="field"><label>tags（逗号分隔）</label><input data-field="case.tags" value="${escapeHtml(tags.join(", "))}"></div>`;
    return renderCollapsibleCard("basic", "基本信息", summary, `<span class="badge">${escapeHtml(file.data.suite || "(无 suite)")}</span>`, body);
  }

  function renderPrepareCard(caseDefinition) {
    const actions = ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions);
    const summary = actions.length ? derivePrepareSummary(caseDefinition).replace(/^Case 前置：/, "") : "无 case 级前置动作";
    const body = actions.length ? `<div class="list-stack">${actions.map((action, index) => renderPrepareItem(action, index)).join("")}</div>` : `<div class="hint">当前没有 prepare.actions。基础模式下也可以直接新增。</div>`;
    return renderCollapsibleCard("prepare", "前置动作", summary, `<button class="mini-btn" data-action="add-prepare">新增 action</button>`, body);
  }

  function renderPrepareItem(action, index) {
    const meta = findFixtureMeta(text(action.action));
    const hint = meta
      ? [meta.title || meta.actionId, meta.description, meta.args.length ? "参数：" + meta.args.join("、") : "", meta.returns.length ? "返回：" + meta.returns.join("、") : ""].filter(Boolean).join(" | ")
      : "当前未在 metadata 中找到该 action，将按自由结构编辑。";
    const key = editorCollapseKey("prepare." + index);
    const collapsed = isCollapsed(key);
    const summary = prepareActionSummary(action, meta);
    return `<div class="list-item ${collapsed ? "collapsed" : ""}">
      <div class="list-item-head">
        <div>
          <div class="list-item-title">Action #${index + 1}</div>
          <div class="collapse-summary">${escapeHtml(summary)}</div>
        </div>
        <div class="mini-actions">${renderCollapseButton(key, collapsed)}<button class="mini-btn" data-action="move-prepare-up" data-index="${index}">上移</button><button class="mini-btn" data-action="move-prepare-down" data-index="${index}">下移</button><button class="mini-btn" data-action="delete-prepare" data-index="${index}">删除</button></div>
      </div>
      ${collapsed ? "" : `<div class="list-item-body"><div class="form-grid"><div class="field"><label>action</label>${renderFixtureControl(`prepare.${index}.action`, action.action)}</div><div class="field"><label>saveAs</label><input data-field="prepare.${index}.saveAs" value="${escapeHtml(action.saveAs || "")}"></div></div>${renderExplanationPanel("这个 action 在做什么", actionInstanceExplanation(action, meta))}<div class="field"><label>args（JSON）</label><textarea data-field="prepare.${index}.args">${escapeHtml(prettyJson(action.args))}</textarea></div><div class="hint">${escapeHtml(hint)}</div></div>`}
    </div>`;
  }

  function renderRequestCard(caseDefinition) {
    const request = normalizeRequest(caseDefinition.request);
    const dtoMeta = findDtoMeta(text(request.dtoType));
    const bodyTools = dtoMeta ? `<button class="mini-btn" data-action="fill-case-request-body">按 DTO 补齐缺失字段</button>` : "";
    const summary = requestSummary(request, dtoMeta, caseDefinition.operation);
    const body = `<div class="form-grid"><div class="field"><label>dtoType</label>${renderDtoControl("request.dtoType", request.dtoType)}</div><div class="field"><label>DTO 说明</label><input value="${escapeHtml(dtoMeta ? (dtoMeta.javaClass || dtoMeta.dtoType || "已在 metadata 中定义") : "基础模式下按自由结构编辑")}" disabled></div></div>${renderDtoSchemaSummary(dtoMeta)}<div class="field"><label>body（JSON）</label><textarea data-field="request.body">${escapeHtml(prettyJson(request.body))}</textarea><small>页面默认用 JSON 结构化方式编辑请求体，保存时仍写回原始 YAML / JSON 文件。</small></div>`;
    return renderCollapsibleCard("request", "请求", summary, `<span class="badge">${escapeHtml(caseDefinition.operation || "(未设置 operation)")}</span>${bodyTools}`, body);
  }
  function renderStepsCard(caseDefinition) {
    const steps = caseExecutionSteps(caseDefinition);
    const summary = steps.length ? `${steps.length} 个执行步骤：${steps.map((step) => text(step.stepId || step.operation)).filter(Boolean).slice(0, 3).join(" -> ")}${steps.length > 3 ? " -> ..." : ""}` : "无执行步骤";
    const body = steps.length ? `<div class="list-stack">${steps.map((step, index) => step.virtualCaseLevelStep ? renderCaseLevelStepItem(step) : renderStepItem(step, index)).join("")}</div>` : `<div class="hint">当前没有 steps。对于 scenario case，建议至少维护一条长场景链路。</div>`;
    return renderCollapsibleCard("steps", "步骤", summary, `<button class="mini-btn" data-action="add-step">新增 step</button>`, body);
  }

  function renderCaseLevelStepItem(step) {
    const meta = findOperationMeta(text(step.operation));
    const request = normalizeRequest(step.request);
    const dtoMeta = findDtoMeta(text(request.dtoType));
    const summary = stepSummary(step, meta, dtoMeta);
    return `<div class="list-item">
      <div class="list-item-head">
        <div>
          <div class="list-item-title">顶层 API 调用 · ${escapeHtml(step.operation || "未设置 operation")}</div>
          <div class="collapse-summary">${escapeHtml(summary)}</div>
        </div>
        <div class="mini-actions"><span class="badge">由顶层 operation/request/assertions 推导</span></div>
      </div>
      <div class="list-item-body">
        <div class="operation-card ${meta ? "known" : "unknown"}">${meta ? `<strong>${escapeHtml(meta.title || meta.operationId)}</strong><span>${escapeHtml(meta.entryType || "")}</span><span>${escapeHtml(meta.dtoType || "")}</span>` : "当前 operation 未在 metadata 中登记"}</div>
        ${renderExplanationPanel("这个 API 调用在做什么", stepInstanceExplanation(step, meta))}
        <div class="form-grid"><div class="field"><label>request.dtoType</label><input value="${escapeHtml(request.dtoType || "")}" disabled></div><div class="field"><label>operation 说明</label><input value="${escapeHtml(meta ? (meta.title || meta.description || "已在 metadata 中登记") : "当前未在 metadata 中登记")}" disabled></div></div>
        ${renderDtoSchemaSummary(dtoMeta)}
        <div class="field"><label>request.body（JSON）</label><textarea disabled>${escapeHtml(prettyJson(request.body))}</textarea></div>
        <div class="field"><label>capture（JSON 数组）</label><textarea disabled>${escapeHtml(prettyJson(ensureArray(step.capture)))}</textarea></div>
        ${renderAssertionExplanation(step.assertions)}
        <div class="field"><label>assertions（JSON 对象）</label><textarea disabled>${escapeHtml(prettyJson(normalizeAssertionBlock(step.assertions)))}</textarea></div>
      </div>
    </div>`;
  }

  function renderStepItem(step, index) {
    const meta = findOperationMeta(text(step.operation));
    const request = normalizeRequest(step.request);
    const dtoMeta = findDtoMeta(text(request.dtoType));
    const bodyTools = dtoMeta ? `<button class="mini-btn" data-action="fill-step-request-body" data-index="${index}">按 DTO 补齐缺失字段</button>` : "";
    const key = editorCollapseKey("step." + index);
    const collapsed = isCollapsed(key);
    const summary = stepSummary(step, meta, dtoMeta);
    return `<div class="list-item ${collapsed ? "collapsed" : ""}">
      <div class="list-item-head">
        <div>
          <div class="list-item-title">Step #${index + 1}${step.stepId ? " · " + escapeHtml(step.stepId) : ""}</div>
          <div class="collapse-summary">${escapeHtml(summary)}</div>
        </div>
        <div class="mini-actions">${renderCollapseButton(key, collapsed)}${bodyTools}<button class="mini-btn" data-action="move-step-up" data-index="${index}">上移</button><button class="mini-btn" data-action="move-step-down" data-index="${index}">下移</button><button class="mini-btn" data-action="delete-step" data-index="${index}">删除</button></div>
      </div>
      ${collapsed ? "" : `<div class="list-item-body"><div class="form-grid"><div class="field"><label>stepId</label><input data-field="step.${index}.stepId" value="${escapeHtml(step.stepId || "")}"></div><div class="field"><label>operation</label>${renderOperationControl(`step.${index}.operation`, step.operation)}</div></div><div class="operation-card ${meta ? "known" : "unknown"}">${meta ? `<strong>${escapeHtml(meta.title || meta.operationId)}</strong><span>${escapeHtml(meta.entryType || "")}</span><span>${escapeHtml(meta.dtoType || "")}</span>` : "当前 operation 未在 metadata 中登记"}</div>${renderExplanationPanel("这个 step 在做什么", stepInstanceExplanation(step, meta))}<div class="field"><label>args（JSON）</label><textarea data-field="step.${index}.args">${escapeHtml(prettyJson(step.args || {}))}</textarea></div><div class="form-grid"><div class="field"><label>request.dtoType</label>${renderDtoControl(`step.${index}.request.dtoType`, request.dtoType)}</div><div class="field"><label>operation 说明</label><input value="${escapeHtml(meta ? (meta.title || meta.description || "已在 metadata 中登记") : "当前未在 metadata 中登记")}" disabled></div></div>${renderDtoSchemaSummary(dtoMeta)}<div class="field"><label>request.body（JSON）</label><textarea data-field="step.${index}.request.body">${escapeHtml(prettyJson(request.body))}</textarea></div><div class="field"><label>capture（JSON 数组）</label><textarea data-field="step.${index}.capture">${escapeHtml(prettyJson(ensureArray(step.capture)))}</textarea></div>${renderAssertionExplanation(step.assertions)}<div class="field"><label>assertions（JSON 对象）</label><textarea data-field="step.${index}.assertions">${escapeHtml(prettyJson(normalizeAssertionBlock(step.assertions)))}</textarea></div></div>`}
    </div>`;
  }

  function renderCaptureCard(caseDefinition) {
    const capture = ensureArray(caseDefinition.capture);
    const summary = capture.length ? capture.map((item) => text(item.as || item.from)).filter(Boolean).slice(0, 3).join("、") : "无顶层 capture";
    return renderCollapsibleCard("capture", "顶层变量捕获", summary, "", `<div class="field"><label>capture（JSON 数组）</label><textarea data-field="case.capture">${escapeHtml(prettyJson(capture))}</textarea></div>`);
  }

  function renderAssertionsCard(caseDefinition, key, title) {
    const block = normalizeAssertionBlock(caseDefinition[key]);
    const summary = `${listCountSummary(block.response, "个响应断言")}，${listCountSummary(block.db, "个数据库断言")}`;
    return renderCollapsibleCard(key, title, summary, "", `${renderAssertionExplanation(caseDefinition[key])}<div class="field"><label>${title}（JSON 对象）</label><textarea data-field="case.${key}">${escapeHtml(prettyJson(block))}</textarea></div>`);
  }

  function prepareActionSummary(action, meta) {
    const base = meta && (meta.title || meta.description) ? (meta.title || meta.description) : text(action.action || "(未设置 action)");
    const parts = [base];
    if (action.saveAs) parts.push("保存为 " + action.saveAs);
    parts.push("args " + jsonShapeSummary(action.args));
    if (!meta && state.mode !== "basic") parts.push("metadata 未登记");
    return parts.join(" · ");
  }

  function requestSummary(request, dtoMeta, operation) {
    const parts = [];
    if (operation) parts.push("operation " + operation);
    if (dtoMeta) parts.push((dtoMeta.javaClass || dtoMeta.dtoType || "DTO") + "，" + ensureArray(dtoMeta.fields).length + " 个字段");
    else parts.push(request.dtoType ? request.dtoType + "（未登记）" : "未设置 dtoType");
    parts.push("body " + jsonShapeSummary(request.body));
    return parts.join(" · ");
  }

  function stepSummary(step, meta, dtoMeta) {
    const request = normalizeRequest(step.request);
    const parts = [];
    parts.push(meta && (meta.title || meta.description) ? (meta.title || meta.description) : text(step.operation || "(未设置 operation)"));
    if (meta && meta.entryType) parts.push(meta.entryType);
    if (dtoMeta) parts.push((dtoMeta.javaClass || dtoMeta.dtoType || "DTO") + "，" + ensureArray(dtoMeta.fields).length + " 个字段");
    else if (request.dtoType) parts.push(request.dtoType + "（未登记）");
    parts.push("args " + jsonShapeSummary(step.args));
    parts.push("capture " + ensureArray(step.capture).length);
    const assertions = normalizeAssertionBlock(step.assertions);
    parts.push("断言 " + (ensureArray(assertions.response).length + ensureArray(assertions.db).length));
    return parts.join(" · ");
  }

  function renderExplanationPanel(title, sections) {
    const lines = ensureArray(sections).filter((item) => item && (item.text || ensureArray(item.items).length));
    if (!lines.length) return "";
    return `<div class="explain-panel"><div class="explain-title">${escapeHtml(title)}</div>${lines.map((item) => `<div class="explain-row"><div class="explain-label">${escapeHtml(item.label || "说明")}</div><div class="explain-content">${item.text ? `<p>${escapeHtml(item.text)}</p>` : ""}${ensureArray(item.items).length ? `<ul>${item.items.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>` : ""}</div></div>`).join("")}</div>`;
  }

  function actionInstanceExplanation(action, meta) {
    const args = ensureObject(action.args);
    const lines = [];
    if (meta) {
      lines.push({ label: "目的", text: meta.purpose || meta.businessMeaning || meta.description });
      lines.push({ label: "内部逻辑", text: meta.implementationSummary, items: meta.behavior });
      lines.push({ label: "影响", items: meta.sideEffects });
      lines.push({ label: "运行时", items: runtimeLines(action, meta) });
      if (meta.caution) lines.push({ label: "边界", text: meta.caution });
    }
    const concrete = concreteActionMeaning(text(action.action), args, action.saveAs);
    if (concrete) lines.unshift({ label: "当前配置", text: concrete });
    return lines;
  }

  function concreteActionMeaning(actionId, args, saveAs) {
    if (actionId === "fixture.variables") return "把 YAML 中的静态变量写入 runtime" + (saveAs ? "，后续可通过 ${" + saveAs + ".*} 引用。" : "。");
    if (actionId === "fixture.sql") return "执行当前 action 配置的内联 SQL；本次配置包含 " + ensureArray(args.statements).length + " 条 statement。";
    if (actionId === "fixture.stubResponse") return "为 " + text(args.client || "指定 client") + "." + text(args.method || "指定 method") + " 配置 " + (args.sequence ? "顺序 stub 响应" : "单次 stub 响应") + "。";
    return "";
  }

  function runtimeLines(action, meta) {
    const lines = [];
    if (action.saveAs) lines.push("结果保存为 " + action.saveAs + "，可在后续使用 ${" + action.saveAs + ".*} 引用");
    ensureArray(meta && meta.runtimeEffects).forEach((item) => lines.push(item));
    return [...new Set(lines)];
  }

  function stepInstanceExplanation(step, meta) {
    const lines = [];
    if (meta) {
      lines.push({ label: "目的", text: meta.purpose || meta.businessMeaning || meta.description });
      lines.push({ label: "内部逻辑", text: meta.implementationSummary, items: meta.behavior });
      lines.push({ label: "影响", items: meta.sideEffects });
      lines.push({ label: "运行时", items: stepRuntimeLines(step, meta) });
      if (meta.caution) lines.push({ label: "边界", text: meta.caution });
    }
    const concrete = concreteStepMeaning(text(step.operation), ensureObject(step.args), ensureObject(step.request && step.request.body));
    if (concrete) lines.unshift({ label: "当前配置", text: concrete });
    return lines;
  }

  function concreteStepMeaning(operationId, args, body) {
    if (operationId && body && Object.keys(body).length) return "调用已登记 operation，并使用 request.body 作为入参执行被测入口。";
    if (operationId && Object.keys(args).length) return "调用已登记 operation，并使用 args 组装事件或驱动型输入。";
    return "";
  }

  function stepRuntimeLines(step, meta) {
    const lines = [];
    ensureArray(step.capture).forEach((capture) => {
      if (capture.as) lines.push("捕获 " + text(capture.from) + " 为 ${" + capture.as + "}");
    });
    ensureArray(meta && meta.runtimeEffects).forEach((item) => lines.push(item));
    return [...new Set(lines)];
  }

  function renderAssertionExplanation(block) {
    const normalized = normalizeAssertionBlock(block);
    const responseItems = ensureArray(normalized.response);
    const dbItems = ensureArray(normalized.db);
    const sections = [];
    if (responseItems.length) {
      const meta = state.metadata.assertions.find((item) => item.type === "response");
      sections.push({
        label: "响应断言",
        text: meta && (meta.purpose || meta.description || meta.notes),
        items: responseItems.map((item) => "读取 response." + text(item.path) + "，期望等于 " + text(item.equals))
      });
    }
    if (dbItems.length) {
      const meta = state.metadata.assertions.find((item) => item.type === "db");
      sections.push({
        label: "数据库断言",
        text: meta && (meta.purpose || meta.description || meta.notes),
        items: dbItems.map((item) => dbAssertionMeaning(item))
      });
    }
    return renderExplanationPanel("这些断言在验证什么", sections);
  }

  function dbAssertionMeaning(assertion) {
    const checks = ensureArray(assertion.checks);
    const checkText = checks.length ? "，并检查 " + checks.map((item) => text(item.column) + "=" + text(item.equals)).join("、") : "";
    return "查询 " + text(assertion.table) + " where " + text(assertion.where) + "，期望命中 " + text(assertion.count == null ? "指定" : assertion.count) + " 行" + checkText;
  }

  function renderMetadata() {
    const caseDefinition = getSelectedCase();
    if (!caseDefinition) {
      els.metadataPanel.innerHTML = `<div class="empty">右侧会根据当前 case 与 metadata 自动展示 operation、DTO、fixture action、变量和断言说明。</div>`;
      return;
    }
    const selectedNode = currentCaseSelectedNode(caseDefinition);
    const operationRefs = collectOperationRefs(caseDefinition);
    const dtoRefs = collectDtoRefs(caseDefinition);
    const actions = ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions).map((item) => findFixtureMeta(text(item.action))).filter(Boolean);
    const variables = deriveVariables(caseDefinition);
    const filter = text(state.metadataFilter).trim().toLowerCase();
    const sections = [
      { key: "selected", title: "当前节点相关", open: true, body: renderSelectedMetadata(selectedNode) },
      { key: "ops", title: "Operation", open: true, body: renderOperationRefs(operationRefs) },
      { key: "dto", title: "DTO", open: true, body: renderDtoRefs(dtoRefs) },
      { key: "fixtures", title: "前置动作", open: false, body: actions.length ? actions.map((item) => `<div class="note-line"><strong>${escapeHtml(item.title || item.actionId || "")}</strong><br>${escapeHtml(item.purpose || item.description || "")}${item.implementationSummary ? `<br>实现：${escapeHtml(item.implementationSummary)}` : ""}${item.args.length ? `<br>参数：${escapeHtml(item.args.join("、"))}` : ""}${item.returns.length ? `<br>返回：${escapeHtml(item.returns.join("、"))}` : ""}</div>`).join("<hr>") : `<div class="note-line">当前 case 没有匹配到可展示的 fixture action 说明。</div>` },
      { key: "vars", title: "可引用变量", open: false, body: variables.length ? variables.map((item) => `<div class="note-line">${escapeHtml(item)}</div>`).join("") : `<div class="note-line">当前还没有显式 saveAs / capture.as 变量。</div>` },
      { key: "assertions", title: "断言能力", open: false, body: `<div class="note-line">运行器主能力：response / db</div>${state.metadata.assertions.length ? state.metadata.assertions.map((item) => `<div class="note-line"><strong>${escapeHtml(item.title || item.type || "")}</strong>${item.purpose ? `<br>${escapeHtml(item.purpose)}` : ""}${item.operators.length ? `<br>操作符：${escapeHtml(item.operators.join("、"))}` : ""}${item.fields.length ? `<br>字段：${escapeHtml(item.fields.join("、"))}` : ""}</div>`).join("") : `<div class="note-line">metadata 未提供更多断言说明。</div>`}` },
      { key: "baseline", title: "Baseline", open: false, body: renderBaselineMetadataBody() }
    ].filter((section) => !filter || (section.title + " " + stripHtml(section.body)).toLowerCase().includes(filter));
    els.metadataPanel.innerHTML = `<div class="metadata-block metadata-sidebar">
      <input class="metadata-search" data-action="metadata-filter" type="search" placeholder="搜索 metadata / DTO / operation" value="${escapeHtml(state.metadataFilter)}">
      <div class="message ${state.mode === "basic" ? "warn" : "good"}">${escapeHtml(modeDescription())}</div>
      ${sections.length ? sections.map((section) => renderMetadataAccordion(section)).join("") : `<div class="empty">没有匹配的 metadata。</div>`}
    </div>`;
    const input = els.metadataPanel.querySelector("[data-action='metadata-filter']");
    if (input) input.addEventListener("input", () => { state.metadataFilter = input.value; renderMetadata(); });
    els.metadataPanel.querySelectorAll("[data-action='toggle-collapse']").forEach((node) => {
      node.addEventListener("click", () => {
        const key = node.dataset && node.dataset.collapseKey;
        if (key) state.collapsed[key] = !state.collapsed[key];
        renderMetadata();
      });
    });
  }

  function currentCaseSelectedNode(caseDefinition) {
    if (!caseDefinition) return null;
    const validation = getSelectedEntry() ? caseValidation(getSelectedEntry()) : { errors: [], warnings: [] };
    const flow = buildCaseTree(caseDefinition, validation);
    return flow.nodes.find((item) => item.key === state.selectedCaseFlowNode) || preferredTreeNode(flow) || null;
  }

  function renderSelectedMetadata(node) {
    if (!node) return `<div class="note-line">未选中流程节点。</div>`;
    if (node.detailType === "step" || node.type === "step") {
      const source = node.detail && node.detail.source || node.data || {};
      const meta = node.detail && node.detail.meta || node.meta || findOperationMeta(text(source.operation));
      const request = normalizeRequest(source.request);
      const dtoMeta = request.dtoType ? findDtoMeta(request.dtoType) : meta && meta.dtoType ? findDtoMeta(meta.dtoType) : null;
      return `<div class="note-line"><strong>${escapeHtml(meta && meta.title || source.stepId || source.operation || "测试步骤")}</strong><br>${escapeHtml(source.operation || "")}</div>${meta ? renderKeyValues([["目的", meta.purpose || meta.description || ""], ["入口", meta.entryName || meta.entryType || ""], ["DTO", meta.dtoType || request.dtoType || ""]]) : `<div class="note-line">当前 operation 未在 metadata 中登记。</div>`}${dtoMeta ? renderDtoMeta(dtoMeta) : ""}`;
    }
    if (node.detailType === "prepare" || node.type === "prepare") {
      const source = node.detail && node.detail.source || node.data || {};
      const meta = node.detail && node.detail.meta || node.meta || findFixtureMeta(text(source.action));
      return `<div class="note-line"><strong>${escapeHtml(meta && meta.title || source.action || "前置动作")}</strong><br>${escapeHtml(source.action || "")}</div>${meta ? renderKeyValues([["目的", meta.purpose || meta.description || ""], ["实现", meta.implementationSummary || ""], ["参数", ensureArray(meta.args).join("、")], ["返回", ensureArray(meta.returns).join("、")]]) : `<div class="note-line">当前 action 未在 metadata 中登记。</div>`}`;
    }
    return `<div class="note-line">${escapeHtml(node.title || "当前节点")} 没有专属 metadata。</div>`;
  }

  function renderMetadataAccordion(section) {
    const key = "metadata::" + section.key;
    if (state.collapsed[key] === undefined) state.collapsed[key] = !section.open;
    const collapsed = isCollapsed(key);
    return `<section class="metadata-accordion ${collapsed ? "collapsed" : ""}">
      <button class="metadata-accordion-head" data-action="toggle-collapse" data-collapse-key="${escapeHtml(key)}" type="button">
        <span>${escapeHtml(section.title)}</span><span>${collapsed ? "展开" : "收起"}</span>
      </button>
      ${collapsed ? "" : `<div class="metadata-accordion-body">${section.body}</div>`}
    </section>`;
  }

  function renderBaselineMetadataBody() {
    if (!state.baselineFiles.length) return `<div class="note-line">当前未扫描到 baseline SQL。系统级预置数据不会写入 case YAML；如需要，请查看或补充 moduletest/baseline 目录。</div>`;
    return `<div class="note-line">执行当前 case 前，测试环境会先具备这些系统级预置数据。</div>${state.baselineFiles.map((item) => `<div class="note-line"><strong>${escapeHtml(item.fileName)}</strong><br>${escapeHtml(item.path)}</div>`).join("<hr>")}`;
  }

  function stripHtml(html) {
    return text(html).replace(/<[^>]*>/g, " ");
  }

  function renderBaselineMetadataSection() {
    if (!state.baselineFiles.length) {
      return `<div class="metadata-section"><div class="metadata-title">Baseline 预置 SQL</div><div class="note-line">当前未扫描到 baseline SQL。系统级预置数据不会写入 case YAML；如需要，请查看或补充 moduletest/baseline 目录。</div></div>`;
    }
    return `<div class="metadata-section"><div class="metadata-title">Baseline 预置 SQL</div><div class="note-line">执行当前 case 前，测试环境会先具备这些系统级预置数据。</div>${state.baselineFiles.map((item) => `<div class="note-line"><strong>${escapeHtml(item.fileName)}</strong><br>${escapeHtml(item.path)}</div>`).join("<hr>")}</div>`;
  }

  const renderKeyValues = (lines) => lines.map(([key, value]) => `<div class="kv"><div class="kv-key">${escapeHtml(key)}</div><div>${escapeHtml(value || "-")}</div></div>`).join("");

  function renderOperationRefs(refs) {
    if (!refs.length) return `<div class="note-line">当前 case 未设置 operation；scenario 用例请在 steps 中维护 operation。</div>`;
    return refs.map((ref) => {
      if (!ref.meta) return `<div class="note-line"><strong>${escapeHtml(ref.label)}</strong><br>${escapeHtml(ref.operationId)}<br>未在 metadata 中登记。</div>`;
      return `<div class="note-line"><strong>${escapeHtml(ref.label)}</strong><br>${renderKeyValues([["operationId", ref.meta.operationId], ["标题", ref.meta.title || ""], ["入口", ref.meta.entryName || ref.meta.entryType || ""], ["DTO", ref.meta.dtoType || ""], ["目的", ref.meta.purpose || ref.meta.description || ""], ["实现", ref.meta.implementationSummary || ""]])}</div>`;
    }).join("<hr>");
  }

  function renderDtoRefs(refs) {
    if (!refs.length) return `<div class="note-line">当前 case 未设置 request.dtoType；scenario 用例请在 steps 中维护 request.dtoType。</div>`;
    return refs.map((ref) => {
      if (!ref.meta) return `<div class="note-line"><strong>${escapeHtml(ref.label)}</strong><br>${escapeHtml(ref.dtoType)}<br>当前没有可用 DTO schema，请按基础模式自由编辑。</div>`;
      return `<div class="note-line"><strong>${escapeHtml(ref.label)}</strong><br>${renderDtoMeta(ref.meta)}</div>`;
    }).join("<hr>");
  }

  function renderDtoMeta(dtoMeta) {
    const fields = ensureArray(dtoMeta.fields).slice(0, 8);
    return renderKeyValues([["dtoType", dtoMeta.dtoType || ""], ["Java 类", dtoMeta.javaClass || ""], ["状态", dtoMeta.status || ""], ["字段数", String(ensureArray(dtoMeta.fields).length)]]) + (fields.length ? "<hr>" + fields.map((field) => `<div class="note-line"><strong>${escapeHtml(field.name || "")}</strong> · ${escapeHtml(field.type || "")}${field.required ? " · required" : ""}<br>${escapeHtml(field.description || "")}</div>`).join("<hr>") : "");
  }

  function deriveVariables(caseDefinition) {
    const values = [];
    ensureArray(caseDefinition.prepare && caseDefinition.prepare.actions).forEach((action) => { if (text(action.saveAs).trim()) values.push("${" + action.saveAs + ".*}"); });
    ensureArray(caseDefinition.capture).forEach((capture) => { if (text(capture.as).trim()) values.push("${" + capture.as + "}"); });
    caseExecutionSteps(caseDefinition).forEach((step) => ensureArray(step.capture).forEach((capture) => { if (text(capture.as).trim()) values.push("${" + capture.as + "}"); }));
    values.push("${random.requestId:prefix}", "${random.reference:seed}");
    return [...new Set(values)];
  }

  const renderOptionList = (values, current) => values.map((value) => `<option value="${escapeHtml(value)}" ${value === current ? "selected" : ""}>${escapeHtml(value || "(空)")}</option>`).join("");

  function renderMetaSelect(field, current, items, valueKey, titleKey) {
    const currentValue = text(current);
    if (!items.length) return `<input data-field="${escapeHtml(field)}" value="${escapeHtml(currentValue)}">`;
    const values = new Set(items.map((item) => text(item[valueKey])));
    const currentOption = currentValue && !values.has(currentValue) ? `<option value="${escapeHtml(currentValue)}" selected>${escapeHtml(currentValue)}（未登记）</option>` : "";
    const options = items.map((item) => {
      const value = text(item[valueKey]);
      const title = text(item[titleKey]);
      const label = title && title !== value ? value + " - " + title : value;
      return `<option value="${escapeHtml(value)}" ${value === currentValue ? "selected" : ""}>${escapeHtml(label)}</option>`;
    }).join("");
    return `<select data-field="${escapeHtml(field)}"><option value="">(空)</option>${currentOption}${options}</select>`;
  }

  const renderOperationControl = (field, current) => renderMetaSelect(field, current, state.metadata.operations, "operationId", "title");
  const renderFixtureControl = (field, current) => renderMetaSelect(field, current, state.metadata.fixtures, "actionId", "title");
  const renderDtoControl = (field, current) => renderMetaSelect(field, current, Object.values(state.metadata.dtoSchemas), "dtoType", "javaClass");

  function renderDtoSchemaSummary(dtoMeta) {
    if (!dtoMeta) return "";
    const fields = ensureArray(dtoMeta.fields);
    if (!fields.length) return "";
    return `<div class="schema-panel"><div class="schema-title">${escapeHtml(dtoMeta.dtoType || dtoMeta.javaClass || "DTO schema")}</div><div class="schema-grid">${fields.map(renderSchemaField).join("")}</div></div>`;
  }

  function renderSchemaField(field) {
    const enumHint = field.enumRef ? enumValues(field.enumRef).slice(0, 6).map((item) => item.code).join(" / ") : "";
    return `<div class="schema-field"><div><strong>${escapeHtml(field.name || "")}</strong>${field.required ? '<span class="required-dot">必填</span>' : ""}</div><div>${escapeHtml(field.type || "")}${field.enumRef ? ` · ${escapeHtml(field.enumRef)}` : ""}</div>${field.description ? `<div>${escapeHtml(field.description)}</div>` : ""}${enumHint ? `<div>候选：${escapeHtml(enumHint)}</div>` : ""}</div>`;
  }

  function enumValues(enumName) {
    return state.metadata.enums.filter((item) => item.enumName === enumName);
  }

  function bodySkeleton(dtoMeta, depth) {
    const result = {};
    if (!dtoMeta || depth > 2) return result;
    ensureArray(dtoMeta.fields).forEach((field) => {
      result[field.name] = defaultFieldValue(field, depth);
    });
    return result;
  }

  function defaultFieldValue(field, depth) {
    const type = text(field.type);
    if (field.enumRef) return "";
    if (/^List</.test(type)) return [];
    if (/^Map</.test(type)) return {};
    if (/Boolean/i.test(type)) return false;
    if (/BigDecimal|Long|Integer|int|long|number/i.test(type)) return 0;
    const nested = findDtoMeta(type);
    if (nested) return bodySkeleton(nested, depth + 1);
    if (/DTO$/.test(type)) return {};
    return "";
  }

  function fillMissingByDto(target, dtoType) {
    const dtoMeta = findDtoMeta(dtoType);
    if (!dtoMeta) return target;
    const next = ensureObject(clone(target));
    const skeleton = bodySkeleton(dtoMeta, 0);
    Object.keys(skeleton).forEach((key) => {
      if (next[key] === undefined) next[key] = skeleton[key];
    });
    return next;
  }

  function bindEditor(file, caseDefinition) {
    els.editorPanel.querySelectorAll("[data-field]").forEach((node) => {
      const eventName = node.tagName === "SELECT" ? "change" : "change";
      node.addEventListener(eventName, () => {
        try { applyFieldValue(node.dataset.field, node.value, file, caseDefinition); }
        catch (error) { window.alert("字段更新失败：" + error.message); }
      });
    });
    els.editorPanel.querySelectorAll("[data-action]").forEach((node) => {
      node.addEventListener("click", () => handleEditorAction(node.dataset.action, Number(node.dataset.index), file, caseDefinition, node.dataset));
    });
  }

  function applyFieldValue(path, rawValue, file, caseDefinition) {
    if (path === "root.suite") file.data.suite = rawValue;
    else if (path === "case.caseId") caseDefinition.caseId = rawValue;
    else if (path === "case.title") caseDefinition.title = rawValue;
    else if (path === "case.type") caseDefinition.type = rawValue;
    else if (path === "case.operation") {
      caseDefinition.operation = rawValue;
      const meta = findOperationMeta(rawValue);
      if (meta && meta.dtoType && meta.entryType === "feign") {
        caseDefinition.request = normalizeRequest(caseDefinition.request);
        if (!caseDefinition.request.dtoType) caseDefinition.request.dtoType = meta.dtoType;
      }
    }
    else if (path === "case.priority") caseDefinition.priority = rawValue;
    else if (path === "case.caseNature") caseDefinition.caseNature = rawValue;
    else if (path === "case.entryClass") caseDefinition.entryClass = rawValue;
    else if (path === "case.entryMethod") caseDefinition.entryMethod = rawValue;
    else if (path === "case.businessDomain") caseDefinition.businessDomain = rawValue;
    else if (path === "case.businessFlow") caseDefinition.businessFlow = rawValue;
    else if (path === "case.scenarioVariant") caseDefinition.scenarioVariant = rawValue;
    else if (path === "case.primaryOperation") caseDefinition.primaryOperation = rawValue;
    else if (path === "case.coveredOperations") caseDefinition.coveredOperations = rawValue.split(",").map((item) => item.trim()).filter(Boolean);
    else if (path === "case.tags") caseDefinition.tags = rawValue.split(",").map((item) => item.trim()).filter(Boolean);
    else if (path === "request.dtoType") { caseDefinition.request = normalizeRequest(caseDefinition.request); caseDefinition.request.dtoType = rawValue; }
    else if (path === "request.body") { caseDefinition.request = normalizeRequest(caseDefinition.request); caseDefinition.request.body = parseJsonArea(rawValue, {}); }
    else if (path === "case.capture") caseDefinition.capture = parseJsonArea(rawValue, []);
    else if (path === "case.assertions") caseDefinition.assertions = parseJsonArea(rawValue, {});
    else if (path === "case.finalAssert") caseDefinition.finalAssert = parseJsonArea(rawValue, {});
    else if (path.startsWith("prepare.")) {
      caseDefinition.prepare = normalizePrepare(caseDefinition.prepare);
      const [, indexText, field] = path.split(".");
      const target = caseDefinition.prepare.actions[Number(indexText)];
      if (!target) return;
      if (field === "action") target.action = rawValue;
      if (field === "saveAs") target.saveAs = rawValue;
      if (field === "args") target.args = parseJsonArea(rawValue, {});
    } else if (path.startsWith("step.")) {
      caseDefinition.steps = ensureArray(caseDefinition.steps).map(normalizeStep);
      const parts = path.split(".");
      const step = caseDefinition.steps[Number(parts[1])];
      if (!step) return;
      if (parts[2] === "stepId") step.stepId = rawValue;
      if (parts[2] === "operation") {
        step.operation = rawValue;
        const meta = findOperationMeta(rawValue);
        if (meta && meta.dtoType && meta.entryType === "feign") {
          step.request = normalizeRequest(step.request);
          if (!step.request.dtoType) step.request.dtoType = meta.dtoType;
        }
      }
      if (parts[2] === "args") step.args = parseJsonArea(rawValue, {});
      if (parts[2] === "capture") step.capture = parseJsonArea(rawValue, []);
      if (parts[2] === "assertions") step.assertions = parseJsonArea(rawValue, {});
      if (parts[2] === "request") {
        step.request = normalizeRequest(step.request);
        if (parts[3] === "dtoType") step.request.dtoType = rawValue;
        if (parts[3] === "body") step.request.body = parseJsonArea(rawValue, {});
      }
    }
    markDirty(file);
  }
  function handleEditorAction(action, index, file, caseDefinition, dataset) {
    if (action === "toggle-collapse") {
      const key = dataset && dataset.collapseKey;
      if (key) state.collapsed[key] = !state.collapsed[key];
      renderAllPreservingScroll(els.editorPanel);
      return;
    }
    if (action === "add-prepare") {
      caseDefinition.prepare = normalizePrepare(caseDefinition.prepare);
      caseDefinition.prepare.actions.push({ action: "", saveAs: "", args: {} });
    } else if (action === "delete-prepare") {
      caseDefinition.prepare.actions.splice(index, 1);
    } else if (action === "move-prepare-up") {
      moveItem(caseDefinition.prepare.actions, index, index - 1);
    } else if (action === "move-prepare-down") {
      moveItem(caseDefinition.prepare.actions, index, index + 1);
    } else if (action === "add-step") {
      caseDefinition.steps = ensureArray(caseDefinition.steps);
      caseDefinition.steps.push(normalizeStep({ stepId: "step_" + (caseDefinition.steps.length + 1), operation: "", args: {}, request: { dtoType: "", body: {} }, capture: [], assertions: { response: [], db: [] } }));
    } else if (action === "delete-step") {
      caseDefinition.steps.splice(index, 1);
    } else if (action === "move-step-up") {
      moveItem(caseDefinition.steps, index, index - 1);
    } else if (action === "move-step-down") {
      moveItem(caseDefinition.steps, index, index + 1);
    } else if (action === "fill-case-request-body") {
      caseDefinition.request = normalizeRequest(caseDefinition.request);
      caseDefinition.request.body = fillMissingByDto(caseDefinition.request.body, caseDefinition.request.dtoType);
    } else if (action === "fill-step-request-body") {
      caseDefinition.steps = ensureArray(caseDefinition.steps).map(normalizeStep);
      const step = caseDefinition.steps[index];
      if (step) {
        step.request = normalizeRequest(step.request);
        step.request.body = fillMissingByDto(step.request.body, step.request.dtoType);
      }
    }
    markDirty(file);
  }

  function moveItem(list, fromIndex, toIndex) {
    if (!Array.isArray(list) || fromIndex < 0 || toIndex < 0 || fromIndex >= list.length || toIndex >= list.length) return;
    const [item] = list.splice(fromIndex, 1);
    list.splice(toIndex, 0, item);
  }

  function markDirty(file) {
    file.data = normalizeCaseFileData(file.data);
    file.currentText = stringifyByFormat(file.data, file.format);
    file.dirty = true;
    rebuildEntries();
    validateAllCases();
    syncRawEditor();
    renderAll();
  }

  function syncRawEditor() {
    const file = getSelectedFile();
    if (!file) {
      els.rawEditor.value = "";
      els.applyRawBtn.disabled = true;
      els.rawHint.textContent = "当前没有可编辑文件";
      return;
    }
    els.rawEditor.value = file.currentText;
    els.rawHint.textContent = "当前显示文件：" + file.path + (state.usingHandleSave ? "（可直接写回）" : "（导入模式，仅可导出）");
    els.applyRawBtn.disabled = false;
  }

  function refreshButtons() {
    const hasCase = Boolean(getSelectedEntry());
    els.rescanBtn.disabled = !(state.directoryHandle || state.caseFiles.length);
    els.validateCurrentBtn.disabled = !hasCase;
    els.validateAllBtn.disabled = !state.caseFiles.length;
    els.saveCurrentBtn.disabled = !hasCase;
    els.saveAllBtn.disabled = !state.caseFiles.length;
    els.applyRawBtn.disabled = !getSelectedFile();
  }

  async function openFolder() {
    if (!window.showDirectoryPicker) { els.fallbackInput.click(); return; }
    try {
      const handle = await window.showDirectoryPicker({ mode: "readwrite" });
      await loadFromDirectoryHandle(handle);
    } catch (error) {
      if (error && error.name !== "AbortError") window.alert("打开目录失败：" + error.message);
    }
  }

  async function loadFromDirectoryHandle(handle) {
    const collected = [];
    await collectHandleFiles(handle, "", collected);
    const files = [];
    for (const item of collected) {
      const file = await item.handle.getFile();
      files.push({ path: item.path, text: await file.text(), handle: item.handle });
    }
    state.directoryHandle = handle;
    state.projectRootName = handle.name || "";
    state.usingHandleSave = true;
    loadProjectFiles(files);
  }

  async function collectHandleFiles(directoryHandle, prefix, collected) {
    for await (const [name, handle] of directoryHandle.entries()) {
      const path = prefix ? prefix + "/" + name : name;
      if (handle.kind === "directory") await collectHandleFiles(handle, path, collected);
      else if (isWorkbenchReadablePath(path)) collected.push({ path, handle });
    }
  }

  async function loadFromFallbackFiles(fileList) {
    const files = [];
    for (const file of Array.from(fileList)) {
      const path = file.webkitRelativePath || file.name;
      if (!isWorkbenchReadablePath(path)) continue;
      files.push({ path, text: await file.text(), handle: null });
    }
    state.directoryHandle = null;
    state.projectRootName = files[0] ? files[0].path.split(/[\\/]/)[0] : "";
    state.usingHandleSave = false;
    loadProjectFiles(files);
  }

  async function appendReportsFromFallbackFiles(fileList) {
    const files = [];
    for (const file of Array.from(fileList)) {
      const path = file.webkitRelativePath || file.name;
      if (!isReportPath(path)) continue;
      files.push({ path, text: await file.text(), handle: null });
    }
    appendReportFiles(files);
  }

  async function saveCurrent() {
    const file = getSelectedFile();
    if (!file) return;
    await saveFile(file);
  }

  async function saveAll() {
    for (const file of state.caseFiles) if (file.dirty) await saveFile(file);
    renderAll();
  }

  async function saveFile(file) {
    file.currentText = stringifyByFormat(file.data, file.format);
    if (state.usingHandleSave && file.handle) {
      const writable = await file.handle.createWritable();
      await writable.write(file.currentText);
      await writable.close();
    } else {
      downloadText(file.currentText, file.path.split(/[\\/]/).pop() || ("case." + file.format), file.format === "json" ? "application/json" : "text/yaml");
    }
    file.dirty = false;
    file.originalText = file.currentText;
    validateAllCases();
    renderAll();
  }

  function downloadText(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function applyRawChanges() {
    const file = getSelectedFile();
    if (!file) return;
    try {
      const parsed = parseByFormat(els.rawEditor.value, file.format);
      file.data = normalizeCaseFileData(parsed);
      file.currentText = stringifyByFormat(file.data, file.format);
      file.dirty = true;
      rebuildEntries();
      validateAllCases();
      renderAll();
    } catch (error) {
      window.alert("原始文本解析失败：" + error.message);
    }
  }

  function validateCurrent() {
    const entry = getSelectedEntry();
    if (!entry) return;
    const result = caseValidation(entry);
    if (result.errors.length) window.alert("当前 case 校验失败：\n\n" + result.errors.join("\n"));
    else if (result.warnings.length) window.alert("当前 case 校验通过，但有警告：\n\n" + result.warnings.join("\n"));
    else window.alert("当前 case 校验通过。");
    renderAll();
  }

  function validateAllAndReport() {
    validateAllCases();
    let errors = 0;
    let warnings = 0;
    state.caseEntries.forEach((entry) => {
      const result = caseValidation(entry);
      errors += result.errors.length;
      warnings += result.warnings.length;
    });
    window.alert("全量校验完成：错误 " + errors + "，警告 " + warnings + "。");
    renderAll();
  }

  els.openFolderBtn.addEventListener("click", openFolder);
  els.rescanBtn.addEventListener("click", async () => {
    if (state.directoryHandle) await loadFromDirectoryHandle(state.directoryHandle);
    else window.alert("导入模式下无法自动重扫，请重新导入目录。");
  });
  els.fallbackInput.addEventListener("change", async (event) => {
    if (event.target.files && event.target.files.length) await loadFromFallbackFiles(event.target.files);
  });
  els.reportInput.addEventListener("change", async (event) => {
    if (event.target.files && event.target.files.length) await appendReportsFromFallbackFiles(event.target.files);
    event.target.value = "";
  });
  els.searchInput.addEventListener("input", (event) => { state.filters.search = event.target.value; renderListPage(); });
  els.typeFilter.addEventListener("change", (event) => { state.filters.type = event.target.value; renderListPage(); });
  els.priorityFilter.addEventListener("change", (event) => { state.filters.priority = event.target.value; renderListPage(); });
  els.tagFilter.addEventListener("input", (event) => { state.filters.tag = event.target.value; renderListPage(); });
  els.validateCurrentBtn.addEventListener("click", validateCurrent);
  els.validateAllBtn.addEventListener("click", validateAllAndReport);
  els.saveCurrentBtn.addEventListener("click", saveCurrent);
  els.saveAllBtn.addEventListener("click", saveAll);
  els.applyRawBtn.addEventListener("click", applyRawChanges);
  els.backListBtn.addEventListener("click", () => { state.view = "list"; renderAll(); });
  els.viewCasesBtn.addEventListener("click", () => { state.view = "list"; renderAll(); });
  els.viewReportsBtn.addEventListener("click", () => { state.view = "reports"; state.reportMode = "runs"; renderAll(); });
  if (els.caseViewDirectoryBtn) els.caseViewDirectoryBtn.addEventListener("click", () => { state.caseView = "directory"; renderAll(); });
  if (els.caseViewApiBtn) els.caseViewApiBtn.addEventListener("click", () => { state.caseView = "api"; renderAll(); });
  if (els.caseViewScenarioBtn) els.caseViewScenarioBtn.addEventListener("click", () => { state.caseView = "scenario"; renderAll(); });
  els.detailVisualBtn.addEventListener("click", () => { state.detailMode = "visual"; renderAll(); });
  els.detailStructuredBtn.addEventListener("click", () => { state.detailMode = "structured"; renderAll(); });
  els.detailRawBtn.addEventListener("click", () => { state.detailMode = "raw"; renderAll(); });
  els.reportBackBtn.addEventListener("click", () => {
    if (state.view === "reportDetail" && state.reportDetailBackContext) {
      const context = state.reportDetailBackContext;
      state.reportDetailBackContext = null;
      restoreViewContext(context);
      return;
    }
    if (state.view === "caseReports" && state.caseReportsBackContext) {
      const context = state.caseReportsBackContext;
      state.caseReportsBackContext = null;
      restoreViewContext(context);
      return;
    }
    if (state.view === "reportDetail" && state.reportDetailBackView) state.view = state.reportDetailBackView;
    else if (state.view === "runReports") state.view = "reports";
    else if (state.view === "reportDetail" && state.selectedReportCaseId) state.view = "caseReports";
    else state.view = "reports";
    renderAll();
  });
  window.addEventListener("resize", scheduleFlowLayoutResize);

  autoLoadDefaultWorkbench().then((loaded) => {
    if (!loaded) renderAll();
  });
})();
