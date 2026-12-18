/**
 * ============================================================================
 * 2-DAY GRAND RAAH E RAHMAT CONFERENCE - ORGANISING COMMITTEE ID PORTAL
 * ============================================================================
 * Features:
 *   - State-Level 171-Member Approved Roster (approved_roster.json + Live Sync)
 *   - Cascading Custom Dropdowns (Category -> Designation -> Searchable Member)
 *   - Automatic (Already Registered) Disabling & Roster Phone Pre-fill
 *   - Gallery-Only Studio Passport Photo Upload (NO capture="user")
 *   - Interactive Circular Framing / Zoom / Pan Preview matching 56mm x 86mm Card
 *   - 600 DPI (1323 x 2031 px) Print-Ready ID Card Canvas Export
 *   - Post-Submission Confirmation & A4 Downloadable PDF Slip (html2pdf.js)
 * ============================================================================
 */

(function () {
  "use strict";

  // Live Google Apps Script Web App exec URL
  var SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz6hy54L9IZq-LqFbZR4gXw0OlxgU1dzwmMY8qQf3jxoxy7I9hoXRfHhvzqYPaFY8fq/exec";

  var STATE_ORG_LINE = "SUBAI JAMIAT AHLE HADEES, ANDHRA PRADESH";

  var CATEGORY_ORDER = [
    "Cabinet",
    "Aamila Member",
    "Shoora Committee",
    "Office IT Staff"
  ];

  var DESIGNATION_ORDER = {
    "Cabinet": ["President", "General Secretary", "Treasurer", "Vice-President", "Joint Secretary"],
    "Aamila Member": ["Aamila Member"],
    "Shoora Committee": ["Shoora Member"],
    "Office IT Staff": ["Office Secretary", "IT Support Specialist", "Education Wing Support", "Office Support Assistant"]
  };

  // Application State
  var currentStep = 1;
  var totalSteps = 2;
  var rosterList = [];
  var liveSummary = null;
  var totalSeats = 171;
  var totalRegistered = 0;
  var totalRemaining = 171;
  var selectedMember = null;
  var lastPrefilledPhone = "";
  var localMockMobiles = {};
  var localMockSequence = 0;
  var currentCommitteeId = "";

  // Photo & Cropper State
  var sourceImage = null;
  var cropState = {
    zoom: 1,
    panX: 0, // Normalized offset [-1, 1] within horizontal slack
    panY: 0, // Normalized offset [-1, 1] within vertical slack
    isDragging: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0
  };
  var exportPhotoBase64 = "";
  var exportMeta = { width: 0, height: 0, kb: 0 };

  // DOM Elements
  var form = document.getElementById("committeeForm");
  var stepperCard = document.getElementById("stepperCard");
  var formCard = document.getElementById("formCard");
  var confirmationScreen = document.getElementById("confirmationScreen");

  var stepperProgressBar = document.getElementById("stepperProgressBar");
  var stepCounterBadge = document.getElementById("stepCounterBadge");
  var stepTitleDisplay = document.getElementById("stepTitleDisplay");
  var progressPercentage = document.getElementById("progressPercentage");
  var stepNavPills = document.querySelectorAll(".step-nav-pill");

  var btnPrev = document.getElementById("btnPrev");
  var btnNext = document.getElementById("btnNext");
  var btnSubmit = document.getElementById("btnSubmit");
  var btnSubmitText = document.getElementById("btnSubmitText");
  var btnSubmitSpinner = document.getElementById("btnSubmitSpinner");
  var btnSubmitIcon = document.getElementById("btnSubmitIcon");
  var submitErrorBanner = document.getElementById("submitErrorBanner");
  var submitErrorMessage = document.getElementById("submitErrorMessage");

  // Step 1 Inputs
  var categorySelect = document.getElementById("categorySelect");
  var designationSelect = document.getElementById("designationSelect");
  var fullNameSelect = document.getElementById("fullNameSelect");
  var groupNameCorrection = document.getElementById("groupNameCorrection");
  var enableNameCorrectionCheckbox = document.getElementById("enableNameCorrection");
  var correctedNameWrap = document.getElementById("correctedNameWrap");
  var correctedFullNameInput = document.getElementById("correctedFullName");
  var roleStatusContainer = document.getElementById("roleStatusContainer");
  var roleCategoryBadge = document.getElementById("roleCategoryBadge");
  var rolePreviewTitle = document.getElementById("rolePreviewTitle");
  var roleOrgLinePreview = document.getElementById("roleOrgLinePreview");
  var roleSeatBadge = document.getElementById("roleSeatBadge");

  var mobileInput = document.getElementById("mobileNumber");
  var whatsappInput = document.getElementById("whatsappNumber");
  var sameAsMobileCheckbox = document.getElementById("sameAsMobile");

  // Step 2 Photo & Live ID Card Preview Elements
  var photoInput = document.getElementById("photoInput");
  var uploadPhotoBtn = document.getElementById("uploadPhotoBtn");
  var uploadBtnLabel = document.getElementById("uploadBtnLabel");
  var photoFilenameTag = document.getElementById("photoFilenameTag");
  var photoFilenameText = document.getElementById("photoFilenameText");
  var removePhotoBtn = document.getElementById("removePhotoBtn");

  var cropperStage = document.getElementById("cropperStage");
  var cropperCanvas = document.getElementById("cropperCanvas");
  var cropperPlaceholder = document.getElementById("cropperPlaceholder");
  var cropperFaceGuide = document.getElementById("cropperFaceGuide");
  var cropperDragHint = document.getElementById("cropperDragHint");
  var cropperControls = document.getElementById("cropperControls");
  var zoomSlider = document.getElementById("zoomSlider");
  var btnZoomOut = document.getElementById("btnZoomOut");
  var btnZoomIn = document.getElementById("btnZoomIn");
  var zoomValueTag = document.getElementById("zoomValueTag");
  var cropperDimBadge = document.getElementById("cropperDimBadge");
  var btnResetCrop = document.getElementById("btnResetCrop");
  var photoConfirmedCheckbox = document.getElementById("photoConfirmed");

  var liveIdCardMockup = document.getElementById("liveIdCardMockup");
  var idCardPreviewPhoto = document.getElementById("idCardPreviewPhoto");
  var idCardPhotoEmpty = document.getElementById("idCardPhotoEmpty");
  var cachedTemplateImg = null;
  var previewLine1 = document.getElementById("previewLine1");
  var previewLine2 = document.getElementById("previewLine2");
  var previewLine3 = document.getElementById("previewLine3");
  var miniVerifyCategory = document.getElementById("miniVerifyCategory");
  var miniVerifyDesignation = document.getElementById("miniVerifyDesignation");
  var miniVerifyContact = document.getElementById("miniVerifyContact");

  // Confirmation & Modal Elements
  var btnDownloadSlipPdf = document.getElementById("btnDownloadSlipPdf");
  var btnRegisterAnother = document.getElementById("btnRegisterAnother");
  var heroTotalRegistered = document.getElementById("heroTotalRegistered");

  var seatModal = document.getElementById("seatModal");
  var openSeatModalBtn = document.getElementById("openSeatModalBtn");
  var closeSeatModalBtn = document.getElementById("closeSeatModalBtn");
  var modalSummarySubtitle = document.getElementById("modalSummarySubtitle");
  var modalOverallPill = document.getElementById("modalOverallPill");
  var modalCategoryBreakdown = document.getElementById("modalCategoryBreakdown");

  function isLiveBackendConfigured() {
    return !!(SCRIPT_URL && SCRIPT_URL.indexOf("YOUR_APPS_SCRIPT_EXEC_URL_HERE") === -1);
  }

  /**
   * Build category & designation summary counts directly from a roster array
   */
  function buildSummaryFromRoster(list) {
    var summary = {};
    CATEGORY_ORDER.forEach(function (cat) {
      summary[cat] = { total: 0, filled: 0, remaining: 0, designations: {} };
      (DESIGNATION_ORDER[cat] || []).forEach(function (desig) {
        summary[cat].designations[desig] = { total: 0, filled: 0, remaining: 0 };
      });
    });

    (list || []).forEach(function (item) {
      var cat = item.category;
      var desig = item.designation;
      if (!summary[cat]) {
        summary[cat] = { total: 0, filled: 0, remaining: 0, designations: {} };
      }
      if (!summary[cat].designations[desig]) {
        summary[cat].designations[desig] = { total: 0, filled: 0, remaining: 0 };
      }
      summary[cat].total += 1;
      summary[cat].designations[desig].total += 1;
      if (item.isRegistered) {
        summary[cat].filled += 1;
        summary[cat].designations[desig].filled += 1;
      } else {
        summary[cat].remaining += 1;
        summary[cat].designations[desig].remaining += 1;
      }
    });

    return summary;
  }

  function loadInitialRosterJson() {
    return fetch("approved_roster.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (Array.isArray(data) && !rosterList.length) {
          rosterList = data.map(function (item) {
            return {
              sNo: item.sNo,
              category: item.category,
              designation: item.designation,
              name: item.name,
              printName: (item.printName || item.name || "").toUpperCase(),
              phone: (item.phone || "").replace(/\D/g, ""),
              isRegistered: false
            };
          });
          liveSummary = buildSummaryFromRoster(rosterList);
          totalSeats = rosterList.length || 171;
          totalRegistered = 0;
          totalRemaining = totalSeats;
          refreshSeatDependentUI();
        }
      })
      .catch(function (err) {
        console.warn("Initial approved_roster.json fetch warning:", err.message);
      });
  }

  function init() {
    liveSummary = buildSummaryFromRoster([]);
    initCustomSelects();
    setupEventListeners();
    loadInitialRosterJson().then(function () {
      fetchLiveSeatCounts();
    });
    updateStepperUI();
    updateLiveIdCardPreview();
  }

  // Custom Emerald/Gold Dropdown Registry & Helpers
  var customSelectRegistry = {};

  function parseOptionDisplay(text, isDisabled) {
    var str = (text || "").trim();
    var regMatch = str.match(/^(.*?)\s+\(Already Registered\)$/);
    if (regMatch) {
      return { label: regMatch[1], badge: "Already Registered", badgeType: "registered" };
    }
    var fullMatch = str.match(/^(.*?)\s+—\s+\[(.*)\]$/);
    if (fullMatch) {
      return { label: fullMatch[1], badge: fullMatch[2], badgeType: "full" };
    }
    var openMatch = str.match(/^(.*?)\s+\((Open Seats)\)$/);
    if (openMatch) {
      return { label: openMatch[1], badge: openMatch[2], badgeType: "open" };
    }
    var availMatch = str.match(/^(.*?)\s+\(([^()]+(?:left|available))\)$/);
    if (availMatch) {
      return { label: availMatch[1], badge: availMatch[2], badgeType: isDisabled ? "full" : "avail" };
    }
    return { label: str, badge: "", badgeType: "" };
  }

  function closeAllCustomSelects(exceptId) {
    for (var id in customSelectRegistry) {
      if (id === exceptId) continue;
      var inst = customSelectRegistry[id];
      if (inst && inst.wrapper.classList.contains("open")) {
        inst.wrapper.classList.remove("open");
        inst.trigger.setAttribute("aria-expanded", "false");
        if (inst.formGroup) inst.formGroup.classList.remove("dropdown-open");
        inst.highlightIndex = -1;
      }
    }
  }

  function getVisibleEnabledOptions(inst) {
    return Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option:not(:disabled)"))
      .filter(function (btn) {
        return btn.style.display !== "none";
      });
  }

  function filterSearchableCustomOptions(inst, query) {
    var q = (query || "").replace(/\s+/g, " ").trim().toLowerCase();
    var allBtns = Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option"));
    var visibleCount = 0;

    allBtns.forEach(function (btn) {
      var hay = (btn.getAttribute("data-search") || btn.getAttribute("data-label") || "").toLowerCase();
      var matches = !q || hay.indexOf(q) !== -1;
      btn.style.display = matches ? "flex" : "none";
      if (matches) visibleCount++;
    });

    if (inst.emptyEl) {
      inst.emptyEl.style.display = visibleCount === 0 ? "block" : "none";
    }

    var enabledVisible = getVisibleEnabledOptions(inst);
    if (enabledVisible.length) {
      setHighlightedOption(inst, 0);
    } else {
      allBtns.forEach(function (btn) { btn.classList.remove("is-highlighted"); });
      inst.highlightIndex = -1;
    }
  }

  function enhanceSelectToCustomDropdown(selectEl) {
    if (!selectEl || customSelectRegistry[selectEl.id]) return;

    selectEl.classList.add("custom-select-native");
    selectEl.setAttribute("tabindex", "-1");
    selectEl.setAttribute("aria-hidden", "true");

    var wrapper = document.createElement("div");
    wrapper.className = "custom-select-wrapper";

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.id = selectEl.id + "Trigger";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", selectEl.id + "Menu");

    var labelEl = document.querySelector('label[for="' + selectEl.id + '"]');
    if (labelEl) {
      if (!labelEl.id) labelEl.id = selectEl.id + "Label";
      trigger.setAttribute("aria-labelledby", labelEl.id);
      labelEl.addEventListener("click", function (e) {
        e.preventDefault();
        if (!trigger.disabled) {
          trigger.focus();
          toggleCustomSelect(selectEl.id);
        }
      });
    }

    var valueSpan = document.createElement("span");
    valueSpan.className = "custom-select-value is-placeholder";

    var chevronSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chevronSvg.setAttribute("class", "custom-select-chevron");
    chevronSvg.setAttribute("fill", "none");
    chevronSvg.setAttribute("stroke", "currentColor");
    chevronSvg.setAttribute("viewBox", "0 0 24 24");
    chevronSvg.setAttribute("aria-hidden", "true");
    var chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    chevronPath.setAttribute("stroke-linecap", "round");
    chevronPath.setAttribute("stroke-linejoin", "round");
    chevronPath.setAttribute("stroke-width", "2.2");
    chevronPath.setAttribute("d", "M19 9l-7 7-7-7");
    chevronSvg.appendChild(chevronPath);

    trigger.appendChild(valueSpan);
    trigger.appendChild(chevronSvg);

    var menu = document.createElement("div");
    menu.className = "custom-select-menu";
    menu.id = selectEl.id + "Menu";
    menu.setAttribute("role", "listbox");

    wrapper.appendChild(trigger);
    wrapper.appendChild(menu);
    selectEl.parentNode.insertBefore(wrapper, selectEl.nextSibling);

    var formGroup = selectEl.closest(".form-group");
    var inst = {
      select: selectEl,
      wrapper: wrapper,
      trigger: trigger,
      valueSpan: valueSpan,
      menu: menu,
      formGroup: formGroup,
      searchable: selectEl.getAttribute("data-searchable") === "true",
      searchInput: null,
      emptyEl: null,
      highlightIndex: -1
    };
    customSelectRegistry[selectEl.id] = inst;

    trigger.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleCustomSelect(selectEl.id);
    });

    trigger.addEventListener("keydown", function (e) {
      handleCustomSelectKeydown(selectEl.id, e);
    });

    menu.addEventListener("keydown", function (e) {
      handleCustomSelectKeydown(selectEl.id, e);
    });

    selectEl.addEventListener("change", function () {
      syncCustomSelect(selectEl);
    });

    syncCustomSelect(selectEl);
  }

  function toggleCustomSelect(selectId, forceState) {
    var inst = customSelectRegistry[selectId];
    if (!inst || inst.select.disabled) return;

    var willOpen = (typeof forceState === "boolean")
      ? forceState
      : !inst.wrapper.classList.contains("open");

    if (willOpen) {
      closeAllCustomSelects(selectId);
      inst.wrapper.classList.add("open");
      inst.trigger.setAttribute("aria-expanded", "true");
      if (inst.formGroup) inst.formGroup.classList.add("dropdown-open");

      if (inst.searchable && inst.searchInput) {
        inst.searchInput.value = "";
        filterSearchableCustomOptions(inst, "");
      }

      // Highlight selected or first enabled visible option
      var options = getVisibleEnabledOptions(inst);
      var selectedIdx = -1;
      options.forEach(function (btn, idx) {
        if (btn.classList.contains("is-selected")) selectedIdx = idx;
      });
      setHighlightedOption(inst, selectedIdx >= 0 ? selectedIdx : 0);

      if (inst.searchable && inst.searchInput) {
        setTimeout(function () {
          if (inst.wrapper.classList.contains("open") && inst.searchInput) {
            inst.searchInput.focus();
          }
        }, 15);
      }
    } else {
      inst.wrapper.classList.remove("open");
      inst.trigger.setAttribute("aria-expanded", "false");
      if (inst.formGroup) inst.formGroup.classList.remove("dropdown-open");
      inst.highlightIndex = -1;
    }
  }

  function setHighlightedOption(inst, enabledIdx) {
    var enabledOpts = getVisibleEnabledOptions(inst);
    Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option")).forEach(function (btn) {
      btn.classList.remove("is-highlighted");
    });
    if (!enabledOpts.length) {
      inst.highlightIndex = -1;
      return;
    }
    var clamped = Math.max(0, Math.min(enabledOpts.length - 1, enabledIdx));
    inst.highlightIndex = clamped;
    var targetBtn = enabledOpts[clamped];
    targetBtn.classList.add("is-highlighted");
    if (targetBtn.scrollIntoView) {
      targetBtn.scrollIntoView({ block: "nearest" });
    }
  }

  function selectCustomOption(selectId, value) {
    var inst = customSelectRegistry[selectId];
    if (!inst) return;
    inst.select.value = value;
    toggleCustomSelect(selectId, false);
    inst.trigger.focus();
    inst.select.dispatchEvent(new Event("change", { bubbles: true }));
    syncCustomSelect(inst.select);
  }

  function handleCustomSelectKeydown(selectId, e) {
    var inst = customSelectRegistry[selectId];
    if (!inst || inst.select.disabled) return;
    var isOpen = inst.wrapper.classList.contains("open");
    var isTypingSearch = !!(inst.searchInput && e.target === inst.searchInput);
    var enabledOpts = getVisibleEnabledOptions(inst);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) {
        toggleCustomSelect(selectId, true);
      } else {
        setHighlightedOption(inst, inst.highlightIndex + 1);
      }
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        toggleCustomSelect(selectId, true);
      } else {
        setHighlightedOption(inst, inst.highlightIndex - 1);
      }
      return;
    }

    if (e.key === "Home" && isOpen && !isTypingSearch) {
      e.preventDefault();
      setHighlightedOption(inst, 0);
      return;
    }

    if (e.key === "End" && isOpen && !isTypingSearch) {
      e.preventDefault();
      setHighlightedOption(inst, enabledOpts.length - 1);
      return;
    }

    if (e.key === "Enter" || (e.key === " " && !isTypingSearch)) {
      e.preventDefault();
      if (!isOpen) {
        toggleCustomSelect(selectId, true);
      } else if (inst.highlightIndex >= 0 && enabledOpts[inst.highlightIndex]) {
        selectCustomOption(selectId, enabledOpts[inst.highlightIndex].getAttribute("data-value"));
      }
      return;
    }

    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        toggleCustomSelect(selectId, false);
        inst.trigger.focus();
      }
      return;
    }

    if (e.key === "Tab") {
      if (isOpen) toggleCustomSelect(selectId, false);
      return;
    }

    // Single-letter type-ahead navigation (when not focused inside search input)
    if (!isTypingSearch && e.key && e.key.length === 1 && /^[a-z0-9]$/i.test(e.key)) {
      var ch = e.key.toLowerCase();
      if (!isOpen) toggleCustomSelect(selectId, true);
      enabledOpts = getVisibleEnabledOptions(inst);
      var start = inst.highlightIndex + 1;
      for (var offset = 0; offset < enabledOpts.length; offset++) {
        var idx = (start + offset) % enabledOpts.length;
        var labelTxt = (enabledOpts[idx].getAttribute("data-label") || "").toLowerCase();
        if (labelTxt.indexOf(ch) === 0) {
          setHighlightedOption(inst, idx);
          break;
        }
      }
    }
  }

  function syncCustomSelect(selectEl) {
    if (!selectEl) return;
    var inst = customSelectRegistry[selectEl.id];
    if (!inst) return;

    inst.trigger.disabled = !!selectEl.disabled;
    inst.menu.innerHTML = "";
    inst.searchInput = null;
    inst.emptyEl = null;

    var selectedOpt = selectEl.options[selectEl.selectedIndex];
    var hasValue = !!(selectEl.value && selectedOpt && !selectedOpt.disabled);

    if (hasValue) {
      var parsedSelected = parseOptionDisplay(selectedOpt.textContent, false);
      inst.valueSpan.textContent = parsedSelected.label;
      inst.valueSpan.classList.remove("is-placeholder");
    } else {
      var placeholderOpt = selectEl.querySelector('option[value=""]') || selectedOpt;
      inst.valueSpan.textContent = placeholderOpt ? placeholderOpt.textContent : "Select...";
      inst.valueSpan.classList.add("is-placeholder");
    }

    if (inst.searchable && !selectEl.disabled) {
      var searchWrap = document.createElement("div");
      searchWrap.className = "custom-select-search-wrap";
      searchWrap.addEventListener("click", function (e) { e.stopPropagation(); });

      var searchBox = document.createElement("div");
      searchBox.className = "custom-select-search-box";

      var searchIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      searchIcon.setAttribute("class", "custom-select-search-icon");
      searchIcon.setAttribute("fill", "none");
      searchIcon.setAttribute("stroke", "currentColor");
      searchIcon.setAttribute("viewBox", "0 0 24 24");
      searchIcon.setAttribute("aria-hidden", "true");
      var searchPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      searchPath.setAttribute("stroke-linecap", "round");
      searchPath.setAttribute("stroke-linejoin", "round");
      searchPath.setAttribute("stroke-width", "2.2");
      searchPath.setAttribute("d", "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z");
      searchIcon.appendChild(searchPath);

      var searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.className = "custom-select-search";
      searchInput.placeholder = "Search approved name...";
      searchInput.setAttribute("aria-label", "Search approved member name");
      searchInput.autocomplete = "off";
      searchInput.addEventListener("click", function (e) { e.stopPropagation(); });
      searchInput.addEventListener("input", function () {
        filterSearchableCustomOptions(inst, this.value);
      });

      searchBox.appendChild(searchIcon);
      searchBox.appendChild(searchInput);
      searchWrap.appendChild(searchBox);
      inst.menu.appendChild(searchWrap);
      inst.searchInput = searchInput;
    }

    for (var i = 0; i < selectEl.options.length; i++) {
      var opt = selectEl.options[i];
      if (opt.value === "") continue;

      var parsed = parseOptionDisplay(opt.textContent, opt.disabled);
      var isSelected = (opt.value === selectEl.value && !opt.disabled);

      var optBtn = document.createElement("button");
      optBtn.type = "button";
      optBtn.className = "custom-select-option" + (isSelected ? " is-selected" : "");
      optBtn.setAttribute("role", "option");
      optBtn.setAttribute("aria-selected", isSelected ? "true" : "false");
      optBtn.setAttribute("data-value", opt.value);
      optBtn.setAttribute("data-label", parsed.label);
      optBtn.setAttribute("data-search", (parsed.label + " " + (opt.getAttribute("data-print-name") || "")).toLowerCase());
      if (opt.disabled) {
        optBtn.disabled = true;
      }

      var labelSpan = document.createElement("span");
      labelSpan.className = "custom-option-label";
      labelSpan.textContent = parsed.label;
      optBtn.appendChild(labelSpan);

      if (parsed.badge || isSelected) {
        var rightWrap = document.createElement("span");
        rightWrap.className = "custom-option-right";

        if (parsed.badge) {
          var badgeSpan = document.createElement("span");
          badgeSpan.className = "custom-option-badge " + parsed.badgeType;
          badgeSpan.textContent = parsed.badge;
          rightWrap.appendChild(badgeSpan);
        }

        if (isSelected) {
          var checkSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          checkSvg.setAttribute("class", "custom-option-check");
          checkSvg.setAttribute("fill", "none");
          checkSvg.setAttribute("stroke", "currentColor");
          checkSvg.setAttribute("viewBox", "0 0 24 24");
          checkSvg.setAttribute("aria-hidden", "true");
          var checkPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
          checkPath.setAttribute("stroke-linecap", "round");
          checkPath.setAttribute("stroke-linejoin", "round");
          checkPath.setAttribute("stroke-width", "2.5");
          checkPath.setAttribute("d", "M5 13l4 4L19 7");
          checkSvg.appendChild(checkPath);
          rightWrap.appendChild(checkSvg);
        }

        optBtn.appendChild(rightWrap);
      }

      (function (optVal, isDis) {
        optBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          if (!isDis) {
            selectCustomOption(selectEl.id, optVal);
          }
        });
      })(opt.value, opt.disabled);

      inst.menu.appendChild(optBtn);
    }

    if (inst.searchable && !selectEl.disabled) {
      var emptyEl = document.createElement("div");
      emptyEl.className = "custom-select-empty";
      emptyEl.style.display = "none";
      emptyEl.textContent = "No matching approved member found.";
      inst.menu.appendChild(emptyEl);
      inst.emptyEl = emptyEl;
    }
  }

  function initCustomSelects() {
    enhanceSelectToCustomDropdown(categorySelect);
    enhanceSelectToCustomDropdown(designationSelect);
    enhanceSelectToCustomDropdown(fullNameSelect);

    document.addEventListener("click", function (e) {
      if (!e.target.closest || !e.target.closest(".custom-select-wrapper")) {
        closeAllCustomSelects(null);
      }
    });
  }

  /**
   * Fetch live roster & seat availability from Code.gs doGet(e)
   */
  function fetchLiveSeatCounts() {
    if (!isLiveBackendConfigured()) {
      refreshSeatDependentUI();
      return;
    }

    var sep = SCRIPT_URL.indexOf("?") !== -1 ? "&" : "?";
    var url = SCRIPT_URL + sep + "action=getLiveSeatCounts&t=" + Date.now();

    fetch(url, { method: "GET", mode: "cors" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        if (json && json.status === "success" && Array.isArray(json.roster)) {
          rosterList = json.roster.map(function (item) {
            return {
              sNo: item.sNo,
              category: item.category,
              designation: item.designation,
              name: item.name,
              printName: (item.printName || item.name || "").toUpperCase(),
              phone: (item.phone || "").replace(/\D/g, ""),
              isRegistered: !!item.isRegistered
            };
          });
          liveSummary = json.summary || buildSummaryFromRoster(rosterList);
          totalSeats = typeof json.totalSeats === "number" ? json.totalSeats : rosterList.length;
          totalRegistered = typeof json.totalRegistered === "number"
            ? json.totalRegistered
            : rosterList.filter(function (r) { return r.isRegistered; }).length;
          totalRemaining = typeof json.totalRemaining === "number"
            ? json.totalRemaining
            : Math.max(0, totalSeats - totalRegistered);
          refreshSeatDependentUI();
        }
      })
      .catch(function (err) {
        console.warn("Live roster sync warning:", err.message);
        refreshSeatDependentUI();
      });
  }

  function findRosterMember(category, designation, name) {
    if (!category || !designation || !name) return null;
    for (var i = 0; i < rosterList.length; i++) {
      var item = rosterList[i];
      if (item.category === category && item.designation === designation && item.name === name) {
        return item;
      }
    }
    return null;
  }

  function refreshSeatDependentUI() {
    if (heroTotalRegistered) {
      heroTotalRegistered.textContent = totalRegistered + " / " + totalSeats + " Registered";
    }
    populateCategoryOptions();
    var cat = categorySelect.value;
    populateDesignationOptions(cat);
    var desig = designationSelect.value;
    populateFullNameOptions(cat, desig);
    selectedMember = findRosterMember(cat, desig, fullNameSelect.value);
    if (!selectedMember) {
      resetNameCorrectionUI();
    }
    updateRoleStatusBox();
    updateLiveIdCardPreview();
    renderSeatModal();
  }

  function getDesignationSeatInfo(category, designation) {
    if (!category || !designation || !liveSummary || !liveSummary[category]) return null;
    var catObj = liveSummary[category];
    if (catObj.designations && catObj.designations[designation]) {
      return catObj.designations[designation];
    }
    return null;
  }

  /**
   * Populate Category dropdown with live remaining seat counts
   */
  function populateCategoryOptions() {
    var prev = categorySelect.value;
    categorySelect.innerHTML = '<option value="" disabled ' + (prev ? "" : "selected") + '>Select Committee Category...</option>';

    CATEGORY_ORDER.forEach(function (cat) {
      var opt = document.createElement("option");
      opt.value = cat;
      var info = liveSummary && liveSummary[cat] ? liveSummary[cat] : null;
      if (info && info.total > 0) {
        if (info.remaining <= 0) {
          opt.textContent = cat + " — [FULL - 0/" + info.total + " seats]";
          opt.disabled = true;
        } else {
          opt.textContent = cat + " (" + info.remaining + "/" + info.total + " seats left)";
        }
      } else {
        opt.textContent = cat;
      }
      if (prev === cat && !opt.disabled) {
        opt.selected = true;
      }
      categorySelect.appendChild(opt);
    });
    syncCustomSelect(categorySelect);
  }

  /**
   * Populate Designations filtered by selected Category with live remaining badges
   */
  function populateDesignationOptions(category) {
    var desigList = DESIGNATION_ORDER[category];
    if (!desigList || !desigList.length) {
      designationSelect.innerHTML = '<option value="" disabled selected>Select Category First...</option>';
      designationSelect.disabled = true;
      syncCustomSelect(designationSelect);
      return;
    }

    var prev = designationSelect.value;
    designationSelect.disabled = false;
    designationSelect.innerHTML = "";

    if (desigList.length > 1) {
      var placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.disabled = true;
      placeholder.selected = true;
      placeholder.textContent = "Select Designation...";
      designationSelect.appendChild(placeholder);
    }

    var selectableCount = 0;
    var singleAvailableValue = "";

    desigList.forEach(function (desig) {
      var opt = document.createElement("option");
      opt.value = desig;
      var info = getDesignationSeatInfo(category, desig);
      if (info && info.total > 0) {
        if (info.remaining <= 0) {
          opt.textContent = desig + " — [FULL - 0/" + info.total + " seats]";
          opt.disabled = true;
        } else {
          opt.textContent = desig + " (" + info.remaining + "/" + info.total + " seat" + (info.total > 1 ? "s" : "") + " available)";
          selectableCount++;
          singleAvailableValue = desig;
        }
      } else {
        opt.textContent = desig;
        selectableCount++;
        singleAvailableValue = desig;
      }

      if (prev === desig && !opt.disabled) {
        opt.selected = true;
      }
      designationSelect.appendChild(opt);
    });

    // Auto-select when category has a single designation (e.g. Aamila Member, Shoora Member)
    if (desigList.length === 1 && selectableCount === 1) {
      designationSelect.value = singleAvailableValue;
    }
    syncCustomSelect(designationSelect);
  }

  /**
   * Populate Searchable Full Name dropdown filtered by Category + Designation
   */
  function populateFullNameOptions(category, designation) {
    if (!category || !designation) {
      fullNameSelect.innerHTML = '<option value="" disabled selected>Select Designation First...</option>';
      fullNameSelect.disabled = true;
      syncCustomSelect(fullNameSelect);
      return;
    }

    var matches = rosterList.filter(function (item) {
      return item.category === category && item.designation === designation;
    });

    var prev = fullNameSelect.value;
    fullNameSelect.disabled = false;
    fullNameSelect.innerHTML = "";

    var placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = true;
    placeholder.textContent = matches.length
      ? ("Select Approved Member (" + matches.length + ")...")
      : "No members found for this role";
    fullNameSelect.appendChild(placeholder);

    matches.forEach(function (item) {
      var opt = document.createElement("option");
      opt.value = item.name;
      opt.setAttribute("data-print-name", item.printName);
      opt.setAttribute("data-phone", item.phone || "");
      opt.setAttribute("data-sno", String(item.sNo || ""));

      if (item.isRegistered) {
        opt.textContent = item.name + " (Already Registered)";
        opt.disabled = true;
      } else {
        opt.textContent = item.name;
      }

      if (prev === item.name && !opt.disabled) {
        opt.selected = true;
      }
      fullNameSelect.appendChild(opt);
    });

    syncCustomSelect(fullNameSelect);
  }

  function getEffectivePrintName() {
    if (!selectedMember) return "";
    var defaultPrint = (selectedMember.printName || selectedMember.name || "").toUpperCase();
    if (enableNameCorrectionCheckbox && enableNameCorrectionCheckbox.checked && correctedFullNameInput) {
      var edited = correctedFullNameInput.value.replace(/\s+/g, " ").trim().toUpperCase();
      if (edited) return edited;
    }
    return defaultPrint;
  }

  function resetNameCorrectionUI() {
    if (groupNameCorrection) groupNameCorrection.style.display = "none";
    if (enableNameCorrectionCheckbox) enableNameCorrectionCheckbox.checked = false;
    if (correctedNameWrap) correctedNameWrap.style.display = "none";
    if (correctedFullNameInput) correctedFullNameInput.value = "";
  }

  function onCategoryChange() {
    var cat = categorySelect.value;

    toggleFieldError("groupCategory", "errorCategory", false);
    toggleFieldError("groupDesignation", "errorDesignation", false);
    toggleFieldError("groupFullName", "errorFullName", false);

    selectedMember = null;
    resetNameCorrectionUI();
    if (lastPrefilledPhone && mobileInput.value === lastPrefilledPhone) {
      mobileInput.value = "";
      if (sameAsMobileCheckbox.checked) whatsappInput.value = "";
    }
    lastPrefilledPhone = "";

    populateDesignationOptions(cat);
    populateFullNameOptions(cat, designationSelect.value);
    updateRoleStatusBox();
    updateLiveIdCardPreview();
  }

  function onDesignationChange() {
    toggleFieldError("groupDesignation", "errorDesignation", false);
    toggleFieldError("groupFullName", "errorFullName", false);

    selectedMember = null;
    resetNameCorrectionUI();
    if (lastPrefilledPhone && mobileInput.value === lastPrefilledPhone) {
      mobileInput.value = "";
      if (sameAsMobileCheckbox.checked) whatsappInput.value = "";
    }
    lastPrefilledPhone = "";

    populateFullNameOptions(categorySelect.value, designationSelect.value);
    updateRoleStatusBox();
    updateLiveIdCardPreview();
  }

  function onFullNameChange() {
    var cat = categorySelect.value;
    var desig = designationSelect.value;
    var pickedName = fullNameSelect.value;
    selectedMember = findRosterMember(cat, desig, pickedName);

    validateField("fullName");

    if (selectedMember) {
      if (groupNameCorrection) groupNameCorrection.style.display = "flex";
      if (enableNameCorrectionCheckbox) enableNameCorrectionCheckbox.checked = false;
      if (correctedNameWrap) correctedNameWrap.style.display = "none";
      if (correctedFullNameInput) {
        correctedFullNameInput.value = (selectedMember.printName || "").toUpperCase();
      }
    } else {
      resetNameCorrectionUI();
    }

    if (selectedMember && selectedMember.phone) {
      var digits = selectedMember.phone.replace(/\D/g, "").slice(-10);
      mobileInput.value = digits;
      lastPrefilledPhone = digits;
      if (sameAsMobileCheckbox.checked) {
        whatsappInput.value = digits;
        validateField("whatsappNumber");
      }
      validateField("mobileNumber");
    } else {
      if (lastPrefilledPhone && mobileInput.value === lastPrefilledPhone) {
        mobileInput.value = "";
        if (sameAsMobileCheckbox.checked) {
          whatsappInput.value = "";
        }
      }
      lastPrefilledPhone = "";
    }

    updateRoleStatusBox();
    updateLiveIdCardPreview();
  }

  function updateRoleStatusBox() {
    var cat = categorySelect.value;
    var desig = designationSelect.value;

    if (!cat || !desig) {
      roleStatusContainer.style.display = "none";
      return;
    }

    roleStatusContainer.style.display = "flex";
    roleCategoryBadge.textContent = cat;
    var displayPrintName = getEffectivePrintName();
    rolePreviewTitle.textContent = displayPrintName
      ? (displayPrintName + " • " + desig)
      : desig;
    roleOrgLinePreview.textContent = "ID Card Line 3: " + STATE_ORG_LINE;

    var info = getDesignationSeatInfo(cat, desig);
    roleSeatBadge.className = "quota-indicator-pill";
    if (!info || !info.total) {
      roleSeatBadge.classList.add("available");
      roleSeatBadge.textContent = "Approved Roster";
    } else if (info.remaining <= 0) {
      roleSeatBadge.classList.add("full");
      roleSeatBadge.textContent = "Seat Full (0/" + info.total + ")";
    } else if (info.remaining === 1) {
      roleSeatBadge.classList.add("filling-fast");
      roleSeatBadge.textContent = "1 of " + info.total + " Left";
    } else {
      roleSeatBadge.classList.add("available");
      roleSeatBadge.textContent = info.remaining + " of " + info.total + " Left";
    }
  }

  /**
   * Sync Live 56mm x 86mm ID Card Preview with Selected Member Details
   */
  function updateLiveIdCardPreview() {
    var cat = categorySelect.value;
    var desig = designationSelect.value;
    var printName = getEffectivePrintName();

    previewLine1.textContent = printName || "APPROVED FULL NAME";
    previewLine2.textContent = desig ? desig.toUpperCase() : "DESIGNATION";
    previewLine3.textContent = STATE_ORG_LINE;

    miniVerifyCategory.textContent = cat || "—";
    if (miniVerifyDesignation) {
      miniVerifyDesignation.textContent = desig || "—";
    }

    var mob = mobileInput.value.replace(/\D/g, "");
    var wa = whatsappInput.value.replace(/\D/g, "");
    if (mob && wa) {
      miniVerifyContact.textContent = (mob === wa)
        ? ("+91 " + mob + " (Mobile & WA)")
        : ("+91 " + mob + " / WA: +91 " + wa);
    } else {
      miniVerifyContact.textContent = "—";
    }

    updateStepperUI();
  }

  /**
   * Setup Event Listeners
   */
  function setupEventListeners() {
    btnNext.addEventListener("click", onNextStep);
    btnPrev.addEventListener("click", onPrevStep);

    stepNavPills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        var targetStep = parseInt(this.getAttribute("data-step"), 10);
        if (targetStep < currentStep) {
          goToStep(targetStep);
        } else if (targetStep === currentStep + 1) {
          onNextStep();
        }
      });
    });

    form.addEventListener("submit", onFormSubmit);

    // Prevent accidental premature submission on Enter key in Step 1
    form.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.keyCode === 13) {
        var target = e.target;
        if (target && target.closest && target.closest(".custom-select-wrapper")) {
          return;
        }
        var isSubmitBtn = target === btnSubmit || (target && target.tagName === "BUTTON" && target.type === "submit");
        if (currentStep === 2 && isSubmitBtn) return;
        e.preventDefault();
        if (currentStep === 1) onNextStep();
      }
    });

    categorySelect.addEventListener("change", onCategoryChange);
    designationSelect.addEventListener("change", onDesignationChange);
    fullNameSelect.addEventListener("change", onFullNameChange);

    if (enableNameCorrectionCheckbox) {
      enableNameCorrectionCheckbox.addEventListener("change", function () {
        if (this.checked) {
          if (correctedNameWrap) correctedNameWrap.style.display = "flex";
          if (correctedFullNameInput && selectedMember && !correctedFullNameInput.value.trim()) {
            correctedFullNameInput.value = (selectedMember.printName || "").toUpperCase();
          }
          if (correctedFullNameInput) {
            correctedFullNameInput.focus();
          }
        } else {
          if (correctedNameWrap) correctedNameWrap.style.display = "none";
        }
        updateRoleStatusBox();
        updateLiveIdCardPreview();
      });
    }

    if (correctedFullNameInput) {
      // Never mutate input.value inside input listener to prevent mobile keyboard auto-erasing
      correctedFullNameInput.addEventListener("input", function () {
        updateRoleStatusBox();
        updateLiveIdCardPreview();
      });
    }

    // Mobile & WhatsApp numbers
    mobileInput.addEventListener("input", function () {
      this.value = this.value.replace(/\D/g, "").substring(0, 10);
      if (sameAsMobileCheckbox.checked) {
        whatsappInput.value = this.value;
        validateField("whatsappNumber");
      }
      if (document.getElementById("groupMobile").classList.contains("has-error")) {
        validateField("mobileNumber");
      }
      updateLiveIdCardPreview();
    });
    mobileInput.addEventListener("blur", function () { validateField("mobileNumber"); });

    whatsappInput.addEventListener("input", function () {
      this.value = this.value.replace(/\D/g, "").substring(0, 10);
      if (document.getElementById("groupWhatsapp").classList.contains("has-error")) {
        validateField("whatsappNumber");
      }
      updateLiveIdCardPreview();
    });
    whatsappInput.addEventListener("blur", function () { validateField("whatsappNumber"); });

    sameAsMobileCheckbox.addEventListener("change", function () {
      if (this.checked) {
        whatsappInput.value = mobileInput.value.replace(/\D/g, "").substring(0, 10);
        whatsappInput.readOnly = true;
        validateField("whatsappNumber");
      } else {
        whatsappInput.readOnly = false;
      }
      updateLiveIdCardPreview();
    });

    // Gallery-Only Photo Upload
    uploadPhotoBtn.addEventListener("click", function () {
      photoInput.value = "";
      photoInput.click();
    });

    removePhotoBtn.addEventListener("click", function () {
      photoInput.value = "";
      photoInput.click();
    });

    photoInput.addEventListener("change", handlePhotoSelection);

    // Interactive Circular Cropper Zoom & Pan Listeners
    zoomSlider.addEventListener("input", function () {
      cropState.zoom = parseFloat(this.value) || 1;
      zoomValueTag.textContent = cropState.zoom.toFixed(2) + "×";
      renderCropperAndSyncPreview();
    });

    btnZoomOut.addEventListener("click", function () {
      cropState.zoom = Math.max(1, +(cropState.zoom - 0.1).toFixed(2));
      zoomSlider.value = cropState.zoom;
      zoomValueTag.textContent = cropState.zoom.toFixed(2) + "×";
      renderCropperAndSyncPreview();
    });

    btnZoomIn.addEventListener("click", function () {
      cropState.zoom = Math.min(2.5, +(cropState.zoom + 0.1).toFixed(2));
      zoomSlider.value = cropState.zoom;
      zoomValueTag.textContent = cropState.zoom.toFixed(2) + "×";
      renderCropperAndSyncPreview();
    });

    btnResetCrop.addEventListener("click", function () {
      cropState.zoom = 1;
      cropState.panX = 0;
      cropState.panY = 0;
      zoomSlider.value = 1;
      zoomValueTag.textContent = "1.00×";
      renderCropperAndSyncPreview();
    });

    // Pointer Dragging for Panning inside Circular Stage
    cropperStage.addEventListener("pointerdown", onCropPointerDown);
    window.addEventListener("pointermove", onCropPointerMove);
    window.addEventListener("pointerup", onCropPointerUp);
    window.addEventListener("pointercancel", onCropPointerUp);

    photoConfirmedCheckbox.addEventListener("change", function () {
      validateField("photoConfirmed");
      updateStepperUI();
    });

    if (liveIdCardMockup) {
      ["contextmenu", "dragstart", "selectstart", "copy"].forEach(function (evtName) {
        liveIdCardMockup.addEventListener(evtName, function (e) {
          e.preventDefault();
        });
      });

      var setPreviewBlurred = function (blurred) {
        liveIdCardMockup.classList.toggle("is-blurred", !!blurred);
      };

      document.addEventListener("visibilitychange", function () {
        setPreviewBlurred(document.hidden);
      });
      window.addEventListener("blur", function () {
        setPreviewBlurred(true);
      });
      window.addEventListener("focus", function () {
        if (!document.hidden) {
          setPreviewBlurred(false);
        }
      });
    }

    // Post-submission actions
    btnDownloadSlipPdf.addEventListener("click", downloadConfirmationSlipPdf);
    btnRegisterAnother.addEventListener("click", resetPortalForAnother);

    // Seat Modal
    openSeatModalBtn.addEventListener("click", function () {
      seatModal.classList.add("active");
      seatModal.setAttribute("aria-hidden", "false");
      renderSeatModal();
    });
    closeSeatModalBtn.addEventListener("click", closeSeatModal);
    seatModal.addEventListener("click", function (e) {
      if (e.target === seatModal) closeSeatModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && seatModal.classList.contains("active")) {
        closeSeatModal();
      }
    });
  }

  function closeSeatModal() {
    seatModal.classList.remove("active");
    seatModal.setAttribute("aria-hidden", "true");
  }

  function renderSeatModal() {
    if (!liveSummary) return;

    if (modalSummarySubtitle) {
      modalSummarySubtitle.textContent =
        totalRegistered + " Registered • " + totalRemaining + " Remaining across " + totalSeats + " approved roster seats";
    }
    if (modalOverallPill) {
      modalOverallPill.className = "quota-indicator-pill " + (totalRemaining <= 0 ? "full" : "available");
      modalOverallPill.textContent = totalRemaining + " / " + totalSeats + " Left";
    }

    if (!modalCategoryBreakdown) return;
    modalCategoryBreakdown.innerHTML = "";

    CATEGORY_ORDER.forEach(function (cat) {
      var catInfo = liveSummary[cat] || { total: 0, filled: 0, remaining: 0, designations: {} };
      var block = document.createElement("div");
      block.className = "modal-category-block";

      var header = document.createElement("div");
      header.className = "modal-category-header";

      var h4 = document.createElement("h4");
      h4.className = "modal-subheading";
      h4.style.marginBottom = "0";
      h4.textContent = cat + " (" + catInfo.total + " Total Seats)";

      var catBadgeClass = catInfo.remaining <= 0 ? "full" : (catInfo.remaining === 1 ? "filling-fast" : "available");
      var catPill = document.createElement("span");
      catPill.className = "quota-indicator-pill " + catBadgeClass;
      catPill.textContent = catInfo.remaining <= 0
        ? ("FULL (0/" + catInfo.total + ")")
        : (catInfo.remaining + "/" + catInfo.total + " left");

      header.appendChild(h4);
      header.appendChild(catPill);
      block.appendChild(header);

      var grid = document.createElement("div");
      grid.className = "cabinet-quota-grid";

      (DESIGNATION_ORDER[cat] || []).forEach(function (desig) {
        var dInfo = (catInfo.designations && catInfo.designations[desig]) || { total: 0, filled: 0, remaining: 0 };
        var dClass = dInfo.remaining <= 0 ? "full" : (dInfo.remaining === 1 ? "filling-fast" : "available");
        var dText = dInfo.remaining <= 0
          ? ("FULL (0/" + dInfo.total + ")")
          : (dInfo.remaining + "/" + dInfo.total + " left");

        var card = document.createElement("div");
        card.className = "district-row-card";
        card.innerHTML =
          '<div>' +
            '<div class="district-row-name">' + desig + '</div>' +
            '<div class="district-row-code">' + dInfo.filled + ' registered of ' + dInfo.total + '</div>' +
          '</div>' +
          '<span class="quota-indicator-pill ' + dClass + '">' + dText + '</span>';
        grid.appendChild(card);
      });

      block.appendChild(grid);
      modalCategoryBreakdown.appendChild(block);
    });
  }

  /**
   * Gallery-Only Studio Photo Selection & Validation
   * - Accepts only JPEG / PNG
   * - Rejects landscape images (naturalWidth > naturalHeight * 1.05)
   * - Rejects low-res thumbnails (< 350px width or height)
   */
  function handlePhotoSelection(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;

    var errorEl = document.getElementById("errorPhoto");

    if (file.type !== "image/jpeg" && file.type !== "image/png") {
      showPhotoValidationError("Only JPEG or PNG studio passport photos are accepted.");
      return;
    }

    var objectUrl = URL.createObjectURL(file);
    var img = new Image();

    img.onload = function () {
      URL.revokeObjectURL(objectUrl);

      var nw = img.naturalWidth || img.width;
      var nh = img.naturalHeight || img.height;

      // Reject horizontal / landscape photos
      if (nw > nh * 1.05) {
        showPhotoValidationError(
          "Landscape/horizontal photos (" + nw + "×" + nh + "px) are not accepted. Please select a vertical or square studio passport portrait."
        );
        return;
      }

      // Reject low-resolution thumbnails
      if (nw < 350 || nh < 350) {
        showPhotoValidationError(
          "Image resolution is too low (" + nw + "×" + nh + "px). Please select a clear studio passport portrait at least 350 × 350 px."
        );
        return;
      }

      // Valid studio portrait loaded
      sourceImage = img;
      cropState.zoom = 1;
      cropState.panX = 0;
      cropState.panY = 0;
      zoomSlider.value = 1;
      zoomValueTag.textContent = "1.00×";

      toggleFieldError("groupPhoto", "errorPhoto", false);
      cropperPlaceholder.style.display = "none";
      cropperFaceGuide.style.display = "block";
      cropperControls.style.display = "flex";
      cropperDragHint.textContent = "Drag photo inside circle to center face & adjust zoom";
      uploadBtnLabel.textContent = "Change Passport Photo";

      renderCropperAndSyncPreview();
    };

    img.onerror = function () {
      URL.revokeObjectURL(objectUrl);
      showPhotoValidationError("Unable to read the selected image file. Please choose another JPEG or PNG photo.");
    };

    img.src = objectUrl;
  }

  function showPhotoValidationError(message) {
    resetPhotoState();
    var errorEl = document.getElementById("errorPhoto");
    errorEl.textContent = message;
    toggleFieldError("groupPhoto", "errorPhoto", true);
  }

  function resetPhotoState() {
    sourceImage = null;
    exportPhotoBase64 = "";
    exportMeta = { width: 0, height: 0, kb: 0 };
    if (photoInput) photoInput.value = "";

    var ctx = cropperCanvas.getContext("2d");
    ctx.clearRect(0, 0, cropperCanvas.width, cropperCanvas.height);

    cropperPlaceholder.style.display = "flex";
    cropperFaceGuide.style.display = "none";
    cropperControls.style.display = "none";
    cropperDragHint.textContent = "Select a portrait photo above to adjust framing";
    photoFilenameTag.style.display = "none";
    uploadBtnLabel.textContent = "Select Passport Photo from Gallery";

    idCardPreviewPhoto.src = "";
    idCardPreviewPhoto.style.display = "none";
    idCardPhotoEmpty.style.display = "flex";
    updateStepperUI();
  }

  /**
   * Compute source crop rectangle for the square/circular frame given zoom & normalized pan
   */
  function computeSquareCropRect(sw, sh, zoom, panX, panY) {
    var baseSide = Math.min(sw, sh);
    var cropSide = baseSide / zoom;
    var maxOffsetX = Math.max(0, (sw - cropSide) / 2);
    var maxOffsetY = Math.max(0, (sh - cropSide) / 2);

    var sx = ((sw - cropSide) / 2) - (panX * maxOffsetX);
    var sy = ((sh - cropSide) / 2) - (panY * maxOffsetY);

    sx = Math.max(0, Math.min(sw - cropSide, sx));
    sy = Math.max(0, Math.min(sh - cropSide, sy));

    return { sx: sx, sy: sy, cropSide: cropSide, maxOffsetX: maxOffsetX, maxOffsetY: maxOffsetY };
  }

  /**
   * Render interactive 220x220 circular preview and update Live ID Card Photo & Export JPEG
   */
  function renderCropperAndSyncPreview() {
    if (!sourceImage) return;

    var sw = sourceImage.naturalWidth || sourceImage.width;
    var sh = sourceImage.naturalHeight || sourceImage.height;
    var rect = computeSquareCropRect(sw, sh, cropState.zoom, cropState.panX, cropState.panY);

    // 1. Draw to interactive 220x220 stage canvas
    var stageSize = cropperCanvas.width;
    var ctx = cropperCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, stageSize, stageSize);
    ctx.drawImage(sourceImage, rect.sx, rect.sy, rect.cropSide, rect.cropSide, 0, 0, stageSize, stageSize);

    // 2. Export cropped portrait at 1200 x 1200 px (0.95 JPEG quality)
    var outW = 1200;
    var outH = 1200;

    var exportCanvas = document.createElement("canvas");
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    var eCtx = exportCanvas.getContext("2d");
    eCtx.imageSmoothingEnabled = true;
    eCtx.imageSmoothingQuality = "high";
    eCtx.fillStyle = "#ffffff";
    eCtx.fillRect(0, 0, outW, outH);
    eCtx.drawImage(sourceImage, rect.sx, rect.sy, rect.cropSide, rect.cropSide, 0, 0, outW, outH);

    exportPhotoBase64 = exportCanvas.toDataURL("image/jpeg", 0.95);

    // Compute approximate file size in KB
    var commaIdx = exportPhotoBase64.indexOf(",");
    var b64Len = commaIdx !== -1 ? (exportPhotoBase64.length - commaIdx - 1) : exportPhotoBase64.length;
    var approxKb = Math.round((b64Len * 0.75) / 1024);
    exportMeta = { width: outW, height: outH, kb: approxKb };

    cropperDimBadge.textContent = outW + " × " + outH + " px • " + approxKb + " KB";
    photoFilenameText.textContent = "Ready (" + outW + "×" + outH + ", " + approxKb + " KB)";
    photoFilenameTag.style.display = "inline-flex";

    // 3. Sync circular stage image directly into the Live 56mm x 86mm ID Card Preview
    idCardPreviewPhoto.src = cropperCanvas.toDataURL("image/jpeg", 0.92);
    idCardPreviewPhoto.style.display = "block";
    idCardPhotoEmpty.style.display = "none";
    updateStepperUI();
  }

  /**
   * Pointer Drag Handlers for Circular Framing Stage
   */
  function onCropPointerDown(e) {
    if (!sourceImage) return;
    cropState.isDragging = true;
    cropState.startX = e.clientX;
    cropState.startY = e.clientY;
    cropState.startPanX = cropState.panX;
    cropState.startPanY = cropState.panY;
    if (cropperStage.setPointerCapture) {
      try { cropperStage.setPointerCapture(e.pointerId); } catch (err) {}
    }
  }

  function onCropPointerMove(e) {
    if (!cropState.isDragging || !sourceImage) return;
    var sw = sourceImage.naturalWidth || sourceImage.width;
    var sh = sourceImage.naturalHeight || sourceImage.height;
    var rect = computeSquareCropRect(sw, sh, cropState.zoom, cropState.panX, cropState.panY);

    var dx = e.clientX - cropState.startX;
    var dy = e.clientY - cropState.startY;
    var stageSize = cropperStage.clientWidth || 220;

    // Convert pixel drag into normalized pan [-1, 1]
    var sensitivity = 1.5;
    if (rect.maxOffsetX > 0) {
      var deltaNormX = (dx / stageSize) * (rect.cropSide / rect.maxOffsetX) * sensitivity;
      cropState.panX = Math.max(-1, Math.min(1, cropState.startPanX + deltaNormX));
    }
    if (rect.maxOffsetY > 0) {
      var deltaNormY = (dy / stageSize) * (rect.cropSide / rect.maxOffsetY) * sensitivity;
      cropState.panY = Math.max(-1, Math.min(1, cropState.startPanY + deltaNormY));
    }

    renderCropperAndSyncPreview();
  }

  function onCropPointerUp() {
    if (cropState.isDragging) {
      cropState.isDragging = false;
    }
  }

  /**
   * Field Validation
   */
  function validateField(fieldId) {
    var valid = true;

    if (fieldId === "category") {
      valid = !!DESIGNATION_ORDER[categorySelect.value];
      toggleFieldError("groupCategory", "errorCategory", !valid);
    }

    if (fieldId === "designation") {
      var desig = designationSelect.value;
      var dOpt = designationSelect.options[designationSelect.selectedIndex];
      valid = !!desig && !designationSelect.disabled && (!dOpt || !dOpt.disabled);
      toggleFieldError("groupDesignation", "errorDesignation", !valid);
    }

    if (fieldId === "fullName") {
      var cat = categorySelect.value;
      var desigVal = designationSelect.value;
      var fOpt = fullNameSelect.options[fullNameSelect.selectedIndex];
      var member = findRosterMember(cat, desigVal, fullNameSelect.value);
      valid = !!(member && !member.isRegistered && !fullNameSelect.disabled && (!fOpt || !fOpt.disabled));
      toggleFieldError("groupFullName", "errorFullName", !valid);
    }

    if (fieldId === "mobileNumber") {
      var mob = (mobileInput.value || "").replace(/\D/g, "");
      valid = /^[6-9]\d{9}$/.test(mob);
      toggleFieldError("groupMobile", "errorMobile", !valid);
    }

    if (fieldId === "whatsappNumber") {
      var wa = (whatsappInput.value || "").replace(/\D/g, "");
      valid = /^[6-9]\d{9}$/.test(wa);
      toggleFieldError("groupWhatsapp", "errorWhatsapp", !valid);
    }

    if (fieldId === "photo") {
      valid = !!exportPhotoBase64 && !!sourceImage;
      if (!valid) {
        document.getElementById("errorPhoto").textContent =
          "Please upload a valid vertical/square studio passport photo (minimum 350px × 350px).";
      }
      toggleFieldError("groupPhoto", "errorPhoto", !valid);
    }

    if (fieldId === "photoConfirmed") {
      valid = !!photoConfirmedCheckbox.checked;
      toggleFieldError("groupPhotoConfirm", "errorPhotoConfirm", !valid);
    }

    return valid;
  }

  function toggleFieldError(groupId, errorId, show) {
    var group = document.getElementById(groupId);
    var err = document.getElementById(errorId);
    if (!group) return;
    if (show) {
      group.classList.add("has-error");
      if (err) err.style.display = "flex";
    } else {
      group.classList.remove("has-error");
      if (err) err.style.display = "none";
    }
  }

  function validateStep(stepNumber) {
    if (stepNumber === 1) {
      var v1 = validateField("category");
      var v2 = validateField("designation");
      var v3 = validateField("fullName");
      var v4 = validateField("mobileNumber");
      var v5 = validateField("whatsappNumber");
      return v1 && v2 && v3 && v4 && v5;
    }
    if (stepNumber === 2) {
      var p1 = validateField("photo");
      var p2 = validateField("photoConfirmed");
      return p1 && p2;
    }
    return true;
  }

  /**
   * 2-Step Wizard Navigation
   */
  function goToStep(step) {
    if (step < 1 || step > totalSteps) return;
    closeAllCustomSelects(null);
    for (var i = 1; i <= totalSteps; i++) {
      var pane = document.getElementById("stepPane" + i);
      if (pane) pane.classList.remove("active");
    }
    currentStep = step;
    document.getElementById("stepPane" + currentStep).classList.add("active");
    updateLiveIdCardPreview();
    updateStepperUI();
    window.scrollTo({ top: Math.max(0, formCard.offsetTop - 90), behavior: "smooth" });
  }

  function onNextStep() {
    if (!validateStep(1)) {
      var firstErr = document.querySelector("#stepPane1 .has-error");
      if (firstErr) firstErr.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    goToStep(2);
  }

  function onPrevStep() {
    if (currentStep > 1) {
      goToStep(currentStep - 1);
    }
  }

  function computeProgressState() {
    var cat = categorySelect.value;
    var catOk = !!DESIGNATION_ORDER[cat];
    var desigOpt = designationSelect.options[designationSelect.selectedIndex];
    var desigOk = !!designationSelect.value && !designationSelect.disabled && (!desigOpt || !desigOpt.disabled);
    var fOpt = fullNameSelect.options[fullNameSelect.selectedIndex];
    var member = findRosterMember(cat, designationSelect.value, fullNameSelect.value);
    var nameOk = !!(member && !member.isRegistered && !fullNameSelect.disabled && (!fOpt || !fOpt.disabled));
    var mobileOk = /^[6-9]\d{9}$/.test((mobileInput.value || "").replace(/\D/g, ""));
    var waOk = /^[6-9]\d{9}$/.test((whatsappInput.value || "").replace(/\D/g, ""));

    var step1Checks = [catOk, desigOk, nameOk, mobileOk, waOk];
    var step1Done = 0;
    for (var i = 0; i < step1Checks.length; i++) {
      if (step1Checks[i]) step1Done++;
    }
    var step1Complete = step1Done === step1Checks.length;
    var step1Percent = Math.round((step1Done / step1Checks.length) * 50);

    var photoOk = !!exportPhotoBase64 && !!sourceImage;
    var confirmOk = !!photoConfirmedCheckbox.checked;
    var step2Complete = photoOk && confirmOk;
    var step2Percent = (photoOk ? 30 : 0) + (confirmOk ? 20 : 0);

    return {
      percent: step1Percent + step2Percent,
      step1Complete: step1Complete,
      step2Complete: step2Complete
    };
  }

  function updateStepperUI() {
    var state = computeProgressState();
    stepperProgressBar.style.width = state.percent + "%";
    progressPercentage.textContent = state.percent + "% Completed";
    stepCounterBadge.textContent = "Step " + currentStep + " of " + totalSteps;
    stepTitleDisplay.textContent = currentStep === 1 ? "Details & Category" : "Passport Photo & Live ID Card Preview";

    stepNavPills.forEach(function (pill) {
      var s = parseInt(pill.getAttribute("data-step"), 10);
      pill.classList.remove("active", "completed");
      if (s === 1 && state.step1Complete && currentStep === 2) {
        pill.classList.add("completed");
      } else if (s === 2 && state.step1Complete && state.step2Complete) {
        pill.classList.add("completed");
      } else if (s === currentStep) {
        pill.classList.add("active");
      } else if (s < currentStep) {
        pill.classList.add("completed");
      }
    });

    btnPrev.style.visibility = currentStep === 1 ? "hidden" : "visible";
    btnNext.style.display = currentStep === 1 ? "inline-flex" : "none";
    btnSubmit.style.display = currentStep === 2 ? "inline-flex" : "none";
  }

  function loadIdCardTemplateImage() {
    if (cachedTemplateImg && cachedTemplateImg.complete && cachedTemplateImg.naturalWidth > 0) {
      return Promise.resolve(cachedTemplateImg);
    }
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        cachedTemplateImg = img;
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error("Failed to load id-card-template.png for 300 DPI ID card rendering."));
      };
      img.src = "id-card-template.png";
    });
  }

  function layoutCanvasTextBlock(ctx, text, maxWidth, fontWeight, maxSize, minSize, allowWrap) {
    var upper = (text || "").toString().replace(/\s+/g, " ").trim().toUpperCase();
    for (var size = maxSize; size >= minSize; size--) {
      ctx.font = fontWeight + " " + size + "px 'Plus Jakarta Sans', sans-serif";
      if (ctx.measureText(upper).width <= maxWidth) {
        return { size: size, lines: [upper] };
      }
    }

    ctx.font = fontWeight + " " + minSize + "px 'Plus Jakarta Sans', sans-serif";
    if (!allowWrap) {
      return { size: minSize, lines: [upper] };
    }

    var words = upper.split(" ");
    var lines = [];
    var currentLine = "";
    for (var i = 0; i < words.length; i++) {
      var testLine = currentLine ? (currentLine + " " + words[i]) : words[i];
      if (ctx.measureText(testLine).width <= maxWidth || !currentLine) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    if (currentLine) lines.push(currentLine);

    if (lines.length > 2) {
      lines = [lines[0], lines.slice(1).join(" ")];
    }
    return { size: minSize, lines: lines };
  }

  /**
   * Render hidden full-resolution 600 DPI print-ready ID card (1323 x 2031 px, exact 56mm x 86mm ratio)
   * Composites id-card-template.png, circular cropped portrait, and 3 uppercase text lines (NO watermark).
   */
  async function renderPrintReadyCardBase64(fullNamePrint, designationPrint, orgLine) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    var templateImg = await loadIdCardTemplateImage();

    var W = 1323;
    var H = 2031;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    // 1. Draw template background
    ctx.drawImage(templateImg, 0, 0, W, H);

    // 2. Draw circular cropped portrait inside center gold ring
    if (sourceImage) {
      var sw = sourceImage.naturalWidth || sourceImage.width;
      var sh = sourceImage.naturalHeight || sourceImage.height;
      var rect = computeSquareCropRect(sw, sh, cropState.zoom, cropState.panX, cropState.panY);

      var circleDiameter = W * 0.369;
      var circleRadius = circleDiameter / 2;
      var cx = W * 0.4992;
      var cy = (H * 0.2996) + circleRadius;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, circleRadius, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - circleRadius, cy - circleRadius, circleDiameter, circleDiameter);
      ctx.drawImage(
        sourceImage,
        rect.sx,
        rect.sy,
        rect.cropSide,
        rect.cropSide,
        cx - circleRadius,
        cy - circleRadius,
        circleDiameter,
        circleDiameter
      );
      ctx.restore();
    }

    // 3. Draw 3 uppercase text lines centered in the cream middle band (no watermark)
    var maxTextWidth = W * 0.86;
    var line1Layout = layoutCanvasTextBlock(ctx, fullNamePrint, maxTextWidth, "800", 68, 44, true);
    var line2Layout = layoutCanvasTextBlock(ctx, designationPrint, maxTextWidth, "800", 52, 36, false);
    var line3Layout = layoutCanvasTextBlock(ctx, orgLine || STATE_ORG_LINE, maxTextWidth, "700", 42, 28, true);

    var line1Step = Math.round(line1Layout.size * 1.12);
    var line2Step = Math.round(line2Layout.size * 1.12);
    var line3Step = Math.round(line3Layout.size * 1.15);
    var gap12 = 20;
    var gap23 = 16;

    var totalHeight = (line1Layout.lines.length * line1Step) + gap12 +
                      (line2Layout.lines.length * line2Step) + gap23 +
                      (line3Layout.lines.length * line3Step);

    var bandCenterY = H * (0.546 + (0.158 / 2)); // Midpoint of 54.6%..70.4% cream band
    var curY = bandCenterY - (totalHeight / 2);

    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    // Line 1: Full Name (Navy #052a47)
    ctx.fillStyle = "#052a47";
    ctx.font = "800 " + line1Layout.size + "px 'Plus Jakarta Sans', sans-serif";
    for (var i1 = 0; i1 < line1Layout.lines.length; i1++) {
      ctx.fillText(line1Layout.lines[i1], W / 2, curY);
      curY += line1Step;
    }
    curY += gap12;

    // Line 2: Designation (Gold #b4691e)
    ctx.fillStyle = "#b4691e";
    ctx.font = "800 " + line2Layout.size + "px 'Plus Jakarta Sans', sans-serif";
    for (var i2 = 0; i2 < line2Layout.lines.length; i2++) {
      ctx.fillText(line2Layout.lines[i2], W / 2, curY);
      curY += line2Step;
    }
    curY += gap23;

    // Line 3: Organization Line (Navy #052a47)
    ctx.fillStyle = "#052a47";
    ctx.font = "700 " + line3Layout.size + "px 'Plus Jakarta Sans', sans-serif";
    for (var i3 = 0; i3 < line3Layout.lines.length; i3++) {
      ctx.fillText(line3Layout.lines[i3], W / 2, curY, maxTextWidth);
      curY += line3Step;
    }

    return canvas.toDataURL("image/png");
  }

  /**
   * Handle Form Submission
   */
  async function onFormSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();

    if (currentStep !== 2) {
      onNextStep();
      return;
    }

    if (!validateStep(1)) {
      goToStep(1);
      return;
    }
    if (!validateStep(2)) {
      var errEl = document.querySelector("#stepPane2 .has-error");
      if (errEl) errEl.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    submitErrorBanner.style.display = "none";

    var category = categorySelect.value;
    var designationPrint = designationSelect.value;
    var member = findRosterMember(category, designationPrint, fullNameSelect.value);
    if (!member) {
      goToStep(1);
      validateField("fullName");
      return;
    }

    var selectedName = member.name;
    selectedMember = member;
    var fullNamePrint = getEffectivePrintName();
    var mobileNumber = mobileInput.value.replace(/\D/g, "");
    var whatsappNumber = whatsappInput.value.replace(/\D/g, "");

    setSubmitting(true);

    var cardBase64 = "";
    try {
      cardBase64 = await renderPrintReadyCardBase64(fullNamePrint, designationPrint, STATE_ORG_LINE);
    } catch (renderErr) {
      setSubmitting(false);
      showSubmitError("Unable to render print-ready ID card image (" + renderErr.message + "). Please try again.");
      return;
    }

    var payload = {
      category: category,
      designation: designationPrint,
      selectedName: selectedName,
      fullName: fullNamePrint,
      mobileNumber: mobileNumber,
      whatsappNumber: whatsappNumber,
      photoBase64: exportPhotoBase64,
      cardBase64: cardBase64,
      photoConfirmed: photoConfirmedCheckbox.checked
    };

    if (!isLiveBackendConfigured()) {
      setTimeout(function () {
        handleLocalSimulationSubmit(payload);
      }, 650);
      return;
    }

    fetch(SCRIPT_URL, {
      method: "POST",
      mode: "cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(function (result) {
        setSubmitting(false);
        if (result && result.status === "success") {
          onRegistrationSuccess(result, payload);
        } else {
          showSubmitError((result && result.message) || "Registration could not be completed. Please review your details.");
          if (result && (result.code === "SEAT_FULL" || result.code === "ALREADY_REGISTERED")) {
            fetchLiveSeatCounts();
          }
        }
      })
      .catch(function (err) {
        setSubmitting(false);
        showSubmitError("Network error while connecting to the registration server (" + err.message + "). Please check your internet connection and retry.");
      });
  }

  /**
   * Local Simulation Fallback (ONLY when SCRIPT_URL is unconfigured)
   */
  function handleLocalSimulationSubmit(payload) {
    setSubmitting(false);

    if (localMockMobiles[payload.mobileNumber]) {
      showSubmitError("A committee member with Mobile Number +91 " + payload.mobileNumber + " is already registered.");
      return;
    }

    var member = findRosterMember(payload.category, payload.designation, payload.selectedName);
    if (!member || member.isRegistered) {
      showSubmitError("This approved committee member has already completed registration.");
      return;
    }

    localMockSequence += 1;
    var pad = function (n) { return (n < 10 ? "00" : (n < 100 ? "0" : "")) + n; };
    var committeeId = "RR-OC-" + pad(localMockSequence);

    localMockMobiles[payload.mobileNumber] = true;
    member.isRegistered = true;
    liveSummary = buildSummaryFromRoster(rosterList);
    totalRegistered += 1;
    totalRemaining = Math.max(0, totalSeats - totalRegistered);

    var cleanCat = payload.category.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    var cleanName = payload.fullName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    var filename = committeeId + "_" + cleanCat + "_" + cleanName + ".jpg";
    var cardFilename = "ID_CARD_" + committeeId + "_" + cleanCat + "_" + cleanName + ".png";

    onRegistrationSuccess({
      status: "success",
      committeeId: committeeId,
      photoFilename: filename,
      idCardFilename: cardFilename,
      data: {
        committeeId: committeeId,
        category: payload.category,
        fullNamePrint: payload.fullName,
        designationPrint: payload.designation,
        organizationLinePrint: STATE_ORG_LINE,
        mobileNumber: payload.mobileNumber,
        whatsappNumber: payload.whatsappNumber,
        photoFilename: filename,
        idCardFilename: cardFilename
      }
    }, payload);
  }

  function setSubmitting(isSubmitting) {
    btnSubmit.disabled = isSubmitting;
    btnPrev.disabled = isSubmitting;
    btnSubmitSpinner.style.display = isSubmitting ? "inline-block" : "none";
    btnSubmitIcon.style.display = isSubmitting ? "none" : "inline-block";
    btnSubmitText.textContent = isSubmitting ? "Submitting Registration..." : "Confirm & Submit ID Registration";
  }

  function showSubmitError(msg) {
    submitErrorMessage.textContent = msg;
    submitErrorBanner.style.display = "flex";
    submitErrorBanner.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /**
   * Populate Post-Submission Greeting & A4 Slip
   */
  function onRegistrationSuccess(response, payload) {
    var d = response.data || {};
    var committeeId = response.committeeId || d.committeeId || "RR-OC-001";
    currentCommitteeId = committeeId;

    var fullNamePrint = d.fullNamePrint || payload.fullName;
    var designationPrint = d.designationPrint || payload.designation;
    var category = d.category || payload.category;
    var orgLine = d.organizationLinePrint || STATE_ORG_LINE;
    var mobile = d.mobileNumber || payload.mobileNumber;
    var whatsapp = d.whatsappNumber || payload.whatsappNumber;
    var photoFilename = response.photoFilename || d.photoFilename || (committeeId + ".jpg");

    document.getElementById("greetMemberName").textContent = fullNamePrint;
    document.getElementById("greetCommitteeId").textContent = committeeId;

    document.getElementById("slipCommitteeId").textContent = committeeId;
    document.getElementById("slipFullName").textContent = fullNamePrint;
    document.getElementById("slipDesignation").textContent = designationPrint;
    document.getElementById("slipCategory").textContent = category;
    document.getElementById("slipOrgLine").textContent = orgLine;
    document.getElementById("slipMobile").textContent = "+91 " + mobile;
    document.getElementById("slipWhatsapp").textContent = "+91 " + whatsapp;
    document.getElementById("slipPhotoFilename").textContent = photoFilename;

    var slipPhotoImg = document.getElementById("slipPhotoImg");
    if (slipPhotoImg && exportPhotoBase64) {
      slipPhotoImg.src = exportPhotoBase64;
    }

    var now = new Date();
    document.getElementById("slipIssuedDate").textContent =
      "Issued: " + now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

    formCard.style.display = "none";
    stepperCard.style.display = "none";
    var mainContent = document.querySelector(".main-content");
    if (mainContent) {
      mainContent.classList.add("confirmation-view");
      mainContent.style.marginTop = "2rem";
    }
    confirmationScreen.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /**
   * Download A4 Confirmation Slip via html2pdf.js
   */
  function downloadConfirmationSlipPdf() {
    var originalSlip = document.getElementById("registrationSlipCard");
    if (!originalSlip) return;

    var cId = currentCommitteeId || "RR-OC";
    var originalBtnHtml = btnDownloadSlipPdf.innerHTML;
    btnDownloadSlipPdf.innerHTML = '<span class="spinner"></span> Generating A4 PDF...';
    btnDownloadSlipPdf.disabled = true;

    var clone = originalSlip.cloneNode(true);
    clone.id = "registrationSlipCardClone";

    var origImg = originalSlip.querySelector("#slipPhotoImg");
    var cloneImg = clone.querySelector("#slipPhotoImg");
    if (origImg && cloneImg && origImg.src) {
      cloneImg.src = origImg.src;
    }

    var container = document.createElement("div");
    container.className = "pdf-export-container";
    container.appendChild(clone);
    document.body.appendChild(container);

    var prevX = window.pageXOffset || window.scrollX || 0;
    var prevY = window.pageYOffset || window.scrollY || 0;
    window.scrollTo(0, 0);

    function cleanup() {
      if (container && container.parentNode) {
        container.parentNode.removeChild(container);
      }
      window.scrollTo(prevX, prevY);
      btnDownloadSlipPdf.innerHTML = originalBtnHtml;
      btnDownloadSlipPdf.disabled = false;
    }

    if (typeof window.html2pdf === "function") {
      var opt = {
        margin: [10, 10, 10, 10],
        filename: "Rah_e_Rahmat_Committee_Slip_" + cId + ".pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, windowWidth: 794, backgroundColor: "#ffffff" },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["avoid-all"] }
      };

      window.html2pdf().set(opt).from(clone).save().then(function () {
        cleanup();
      }).catch(function (err) {
        console.warn("html2pdf error, falling back to print:", err);
        cleanup();
        window.print();
      });
    } else {
      cleanup();
      window.print();
    }
  }

  function resetPortalForAnother() {
    form.reset();
    selectedMember = null;
    lastPrefilledPhone = "";
    resetNameCorrectionUI();
    closeAllCustomSelects(null);
    whatsappInput.readOnly = false;
    resetPhotoState();
    categorySelect.value = "";
    onCategoryChange();
    syncCustomSelect(categorySelect);
    submitErrorBanner.style.display = "none";

    confirmationScreen.classList.remove("active");
    var mainContent = document.querySelector(".main-content");
    if (mainContent) {
      mainContent.classList.remove("confirmation-view");
      mainContent.style.marginTop = "";
    }
    formCard.style.display = "block";
    stepperCard.style.display = "block";

    fetchLiveSeatCounts();
    goToStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
