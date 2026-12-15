/**
 * ============================================================================
 * 2-DAY GRAND RAAH E RAHMAT CONFERENCE - ORGANISING COMMITTEE ID PORTAL
 * ============================================================================
 * Features:
 *   - Live Seat Quotas via Google Apps Script getLiveSeatCounts() (doGet)
 *   - 2-Step Guided Workflow (Details & Category -> Passport Photo & Live ID Preview)
 *   - 23 Andhra Pradesh Districts in alphabetical order (Vijayawada City)
 *   - Strict Category, Designation, District & Conditional Shoora Rules
 *   - Gallery-Only Studio Passport Photo Upload (NO capture="user")
 *   - Aspect Ratio (> 1.05x landscape rejected) & Resolution (>= 350px) Validation
 *   - Interactive Circular Framing / Zoom / Pan Preview matching 56mm x 86mm Card
 *   - Smart Canvas Resizing (> 800px -> 800x800px JPEG 0.90; <= 800px preserved)
 *   - Real-Time 3-Line Conference ID Card Preview
 *   - Post-Submission Confirmation & A4 Downloadable PDF Slip (html2pdf.js)
 * ============================================================================
 */

(function () {
  "use strict";

  // Replace with your deployed Google Apps Script Web App exec URL after deploying Code.gs
  var SCRIPT_URL = "https://script.google.com/macros/s/AKfycbz6hy54L9IZq-LqFbZR4gXw0OlxgU1dzwmMY8qQf3jxoxy7I9hoXRfHhvzqYPaFY8fq/exec";

  var STATE_ORG_LINE = "SUBAI JAMIAT AHLE HADEES, ANDHRA PRADESH";

  // All 23 Andhra Pradesh districts in strict alphabetical order (NTR replaced with Vijayawada City)
  var AP_DISTRICTS = [
    "Ananthapuramu",
    "Annamayya",
    "Bapatla",
    "Chittoor",
    "Dr. B.R. Ambedkar Konaseema",
    "East Godavari",
    "Eluru",
    "Guntur",
    "Kakinada",
    "Krishna",
    "Kurnool",
    "Nandyal",
    "Palnadu",
    "Prakasam",
    "Sri Potti Sriramulu Nellore",
    "Sri Sathya Sai",
    "Srikakulam",
    "Tirupati",
    "Vijayawada City",
    "Visakhapatnam",
    "Vizianagaram",
    "West Godavari",
    "YSR Kadapa"
  ];

  var CATEGORY_RULES = {
    "Cabinet": {
      requiresDistrict: false,
      designations: [
        { name: "President", cap: 1 },
        { name: "Secretary", cap: 1 },
        { name: "Treasurer", cap: 1 },
        { name: "Vice-President", cap: 3 },
        { name: "Joint Secretary", cap: 3 }
      ]
    },
    "Aamila Member": {
      requiresDistrict: true,
      designations: [
        { name: "President", cap: 1 },
        { name: "Secretary", cap: 1 },
        { name: "Treasurer", cap: 1 }
      ]
    },
    "Shoora Committee": {
      requiresDistrict: true,
      designations: [
        { name: "Shoora Member", cap: 5 }
      ]
    },
    "Shoba e Dawah": {
      requiresDistrict: false,
      designations: [
        { name: "Da'ee", cap: null }
      ]
    },
    "Office IT Staff": {
      requiresDistrict: false,
      designations: [
        { name: "Office Secretary", cap: null },
        { name: "IT Support Specialist", cap: null },
        { name: "Office Support Assistant", cap: null }
      ]
    }
  };

  // Application State
  var currentStep = 1;
  var totalSteps = 2;
  var liveSeats = null;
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
  var fullNameInput = document.getElementById("fullName");
  var categorySelect = document.getElementById("categorySelect");
  var groupDistrict = document.getElementById("groupDistrict");
  var districtSelect = document.getElementById("districtSelect");
  var designationSelect = document.getElementById("designationSelect");
  var shooraHelperBox = document.getElementById("shooraHelperBox");
  var groupAlsoShoora = document.getElementById("groupAlsoShoora");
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
  var previewLine4 = document.getElementById("previewLine4");
  var miniVerifyCategory = document.getElementById("miniVerifyCategory");
  var miniVerifyDistrictRow = document.getElementById("miniVerifyDistrictRow");
  var miniVerifyDistrict = document.getElementById("miniVerifyDistrict");
  var miniVerifyShooraRow = document.getElementById("miniVerifyShooraRow");
  var miniVerifyShoora = document.getElementById("miniVerifyShoora");
  var miniVerifyContact = document.getElementById("miniVerifyContact");

  // Confirmation & Modal Elements
  var btnDownloadSlipPdf = document.getElementById("btnDownloadSlipPdf");
  var btnRegisterAnother = document.getElementById("btnRegisterAnother");
  var heroTotalRegistered = document.getElementById("heroTotalRegistered");

  var seatModal = document.getElementById("seatModal");
  var openSeatModalBtn = document.getElementById("openSeatModalBtn");
  var closeSeatModalBtn = document.getElementById("closeSeatModalBtn");
  var modalCabinetList = document.getElementById("modalCabinetList");
  var modalDistrictList = document.getElementById("modalDistrictList");
  var districtSearchInput = document.getElementById("districtSearchInput");

  function isLiveBackendConfigured() {
    return !!(SCRIPT_URL && SCRIPT_URL.indexOf("YOUR_APPS_SCRIPT_EXEC_URL_HERE") === -1);
  }

  /**
   * Initialize empty seat counts matching Code.gs structure
   */
  function createDefaultSeatCounts() {
    var cabinet = {};
    CATEGORY_RULES["Cabinet"].designations.forEach(function (d) {
      cabinet[d.name] = { cap: d.cap, filled: 0, remaining: d.cap, isFull: false };
    });

    var aamila = {};
    var shoora = {};
    AP_DISTRICTS.forEach(function (dist) {
      aamila[dist] = {};
      CATEGORY_RULES["Aamila Member"].designations.forEach(function (d) {
        aamila[dist][d.name] = { cap: d.cap, filled: 0, remaining: d.cap, isFull: false };
      });
      shoora[dist] = { cap: 5, filled: 0, remaining: 5, isFull: false };
    });

    return {
      totalRegistered: 0,
      cabinet: cabinet,
      aamila: aamila,
      shoora: shoora,
      openCategories: {
        "Shoba e Dawah": { total: 0 },
        "Office IT Staff": { total: 0 }
      }
    };
  }

  function init() {
    liveSeats = createDefaultSeatCounts();
    initCustomSelects();
    setupEventListeners();
    fetchLiveSeatCounts();
    updateStepperUI();
    updateLiveIdCardPreview();
  }

  // Custom Emerald/Gold Dropdown Registry & Helpers
  var customSelectRegistry = {};

  function parseOptionDisplay(text, isDisabled) {
    var str = (text || "").trim();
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
      }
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

      // Highlight selected or first enabled option
      var options = Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option:not(:disabled)"));
      var selectedIdx = -1;
      options.forEach(function (btn, idx) {
        if (btn.classList.contains("is-selected")) selectedIdx = idx;
      });
      setHighlightedOption(inst, selectedIdx >= 0 ? selectedIdx : 0);
    } else {
      inst.wrapper.classList.remove("open");
      inst.trigger.setAttribute("aria-expanded", "false");
      if (inst.formGroup) inst.formGroup.classList.remove("dropdown-open");
      inst.highlightIndex = -1;
    }
  }

  function setHighlightedOption(inst, enabledIdx) {
    var enabledOpts = Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option:not(:disabled)"));
    enabledOpts.forEach(function (btn) { btn.classList.remove("is-highlighted"); });
    if (!enabledOpts.length) return;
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
    var enabledOpts = Array.prototype.slice.call(inst.menu.querySelectorAll(".custom-select-option:not(:disabled)"));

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

    if (e.key === "Home" && isOpen) {
      e.preventDefault();
      setHighlightedOption(inst, 0);
      return;
    }

    if (e.key === "End" && isOpen) {
      e.preventDefault();
      setHighlightedOption(inst, enabledOpts.length - 1);
      return;
    }

    if (e.key === "Enter" || e.key === " ") {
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

    // Single-letter type-ahead navigation
    if (e.key && e.key.length === 1 && /^[a-z0-9]$/i.test(e.key)) {
      var ch = e.key.toLowerCase();
      if (!isOpen) toggleCustomSelect(selectId, true);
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

    for (var i = 0; i < selectEl.options.length; i++) {
      var opt = selectEl.options[i];
      // Skip empty placeholder option inside dropdown menu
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
  }

  function initCustomSelects() {
    enhanceSelectToCustomDropdown(categorySelect);
    enhanceSelectToCustomDropdown(districtSelect);
    enhanceSelectToCustomDropdown(designationSelect);

    document.addEventListener("click", function (e) {
      if (!e.target.closest || !e.target.closest(".custom-select-wrapper")) {
        closeAllCustomSelects(null);
      }
    });
  }

  /**
   * Fetch live seat counts from Code.gs doGet(e) -> getLiveSeatCounts()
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
        if (json && json.status === "success" && json.cabinet && json.aamila && json.shoora) {
          liveSeats = json;
          refreshSeatDependentUI();
        }
      })
      .catch(function (err) {
        console.warn("Live seat counts fetch warning:", err.message);
        refreshSeatDependentUI();
      });
  }

  function refreshSeatDependentUI() {
    if (heroTotalRegistered && liveSeats) {
      heroTotalRegistered.textContent = (liveSeats.totalRegistered || 0) + " Registered";
    }
    var cat = categorySelect.value;
    if (cat && CATEGORY_RULES[cat] && CATEGORY_RULES[cat].requiresDistrict) {
      populateDistrictOptions(cat);
    }
    if (cat) {
      populateDesignationOptions(cat, districtSelect.value);
    }
    updateRoleStatusBox();
    renderSeatModal();
  }

  /**
   * Compute exact Organization Lines (Line 3 & Line 4)
   */
  function getOrganizationLines(category, district) {
    if ((category === "Aamila Member" || category === "Shoora Committee") && district) {
      if (district === "Vijayawada City") {
        return {
          line3: "SHEHRI JAMIAT AHLE HADEES",
          line4: "VIJAYAWADA CITY",
          combined: "SHEHRI JAMIAT AHLE HADEES\nVIJAYAWADA CITY"
        };
      }
      var upperDist = district.toString().trim().toUpperCase();
      return {
        line3: "DISTRICT JAMIAT AHLE HADEES",
        line4: upperDist,
        combined: "DISTRICT JAMIAT AHLE HADEES\n" + upperDist
      };
    }
    return {
      line3: STATE_ORG_LINE,
      line4: "",
      combined: STATE_ORG_LINE
    };
  }

  function getOrganizationLine(category, district) {
    return getOrganizationLines(category, district).combined;
  }

  /**
   * Look up seat info for a specific category / district / designation
   */
  function getSeatInfo(category, district, designation) {
    if (!category || !designation || !liveSeats) return null;

    if (category === "Cabinet" && liveSeats.cabinet[designation]) {
      return liveSeats.cabinet[designation];
    }
    if (category === "Aamila Member" && district && liveSeats.aamila[district] && liveSeats.aamila[district][designation]) {
      return liveSeats.aamila[district][designation];
    }
    if (category === "Shoora Committee" && district && liveSeats.shoora[district]) {
      return liveSeats.shoora[district];
    }
    return { cap: null, filled: 0, remaining: null, isFull: false };
  }

  /**
   * Check whether all Aamila seats in a district are full
   */
  function getDistrictAamilaRemainingTotal(district) {
    if (!liveSeats || !liveSeats.aamila[district]) return 3;
    var roles = liveSeats.aamila[district];
    var rem = 0;
    for (var r in roles) {
      rem += roles[r].remaining || 0;
    }
    return rem;
  }

  /**
   * Populate 23 AP Districts alphabetically with real-time seat availability
   */
  function populateDistrictOptions(category) {
    var prev = districtSelect.value;
    districtSelect.innerHTML = '<option value="" disabled ' + (prev ? "" : "selected") + '>Select District...</option>';

    AP_DISTRICTS.forEach(function (dist) {
      var opt = document.createElement("option");
      opt.value = dist;
      var hostTag = dist === "Vijayawada City" ? " ★" : "";

      if (category === "Shoora Committee") {
        var sInfo = liveSeats.shoora[dist] || { cap: 5, remaining: 5, isFull: false };
        if (sInfo.isFull || sInfo.remaining <= 0) {
          opt.textContent = dist + hostTag + " — [FULL - 0/5 seats]";
          opt.disabled = true;
        } else {
          opt.textContent = dist + hostTag + " (" + sInfo.remaining + "/5 Shoora seats left)";
        }
      } else if (category === "Aamila Member") {
        var aRem = getDistrictAamilaRemainingTotal(dist);
        if (aRem <= 0) {
          opt.textContent = dist + hostTag + " — [All 3 Aamila seats FULL]";
          opt.disabled = true;
        } else {
          opt.textContent = dist + hostTag + " (" + aRem + "/3 Aamila seats left)";
        }
      } else {
        opt.textContent = dist;
      }

      if (prev === dist && !opt.disabled) {
        opt.selected = true;
      }
      districtSelect.appendChild(opt);
    });
    syncCustomSelect(districtSelect);
  }

  /**
   * Populate Designations based on selected Category & District with live quota disabling
   */
  function populateDesignationOptions(category, district) {
    var rule = CATEGORY_RULES[category];
    if (!rule) {
      designationSelect.innerHTML = '<option value="" disabled selected>Select Category First...</option>';
      designationSelect.disabled = true;
      syncCustomSelect(designationSelect);
      return;
    }

    if (rule.requiresDistrict && !district) {
      designationSelect.innerHTML = '<option value="" disabled selected>Select District First...</option>';
      designationSelect.disabled = true;
      syncCustomSelect(designationSelect);
      return;
    }

    var prev = designationSelect.value;
    designationSelect.disabled = false;
    designationSelect.innerHTML = "";

    if (rule.designations.length > 1) {
      var placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.disabled = true;
      placeholder.selected = true;
      placeholder.textContent = "Select Designation...";
      designationSelect.appendChild(placeholder);
    }

    var selectableCount = 0;
    var singleAvailableValue = "";

    rule.designations.forEach(function (desig) {
      var opt = document.createElement("option");
      opt.value = desig.name;

      var info = getSeatInfo(category, district, desig.name);
      if (desig.cap !== null && info) {
        if (info.isFull || info.remaining <= 0) {
          opt.textContent = desig.name + " — [FULL - 0/" + desig.cap + " seats]";
          opt.disabled = true;
        } else {
          opt.textContent = desig.name + " (" + info.remaining + "/" + desig.cap + " seat" + (desig.cap > 1 ? "s" : "") + " available)";
          selectableCount++;
          singleAvailableValue = desig.name;
        }
      } else {
        opt.textContent = desig.name + " (Open Seats)";
        selectableCount++;
        singleAvailableValue = desig.name;
      }

      if (prev === desig.name && !opt.disabled) {
        opt.selected = true;
      }

      designationSelect.appendChild(opt);
    });

    // Auto-select single designation (Shoora Committee -> Shoora Member, Shoba e Dawah -> Da'ee)
    if (rule.designations.length === 1 && selectableCount === 1) {
      designationSelect.value = singleAvailableValue;
    }
    syncCustomSelect(designationSelect);
  }

  /**
   * Handle Category Change
   */
  function onCategoryChange() {
    var cat = categorySelect.value;
    var rule = CATEGORY_RULES[cat];

    toggleFieldError("groupCategory", "errorCategory", false);
    toggleFieldError("groupDistrict", "errorDistrict", false);
    toggleFieldError("groupDesignation", "errorDesignation", false);
    toggleFieldError("groupAlsoShoora", "errorAlsoShoora", false);

    if (!rule) {
      groupDistrict.style.display = "none";
      shooraHelperBox.style.display = "none";
      groupAlsoShoora.style.display = "none";
      roleStatusContainer.style.display = "none";
      designationSelect.innerHTML = '<option value="" disabled selected>Select Category First...</option>';
      designationSelect.disabled = true;
      syncCustomSelect(categorySelect);
      syncCustomSelect(districtSelect);
      syncCustomSelect(designationSelect);
      updateLiveIdCardPreview();
      return;
    }

    if (rule.requiresDistrict) {
      groupDistrict.style.display = "flex";
      populateDistrictOptions(cat);
    } else {
      groupDistrict.style.display = "none";
      districtSelect.value = "";
      syncCustomSelect(districtSelect);
    }

    shooraHelperBox.style.display = (cat === "Shoora Committee") ? "block" : "none";

    if (cat === "Aamila Member") {
      groupAlsoShoora.style.display = "flex";
    } else {
      groupAlsoShoora.style.display = "none";
      document.querySelectorAll('input[name="alsoShooraMember"]').forEach(function (r) {
        r.checked = false;
      });
    }

    populateDesignationOptions(cat, districtSelect.value);
    updateRoleStatusBox();
    updateLiveIdCardPreview();
  }

  function onDistrictChange() {
    toggleFieldError("groupDistrict", "errorDistrict", false);
    populateDesignationOptions(categorySelect.value, districtSelect.value);
    updateRoleStatusBox();
    updateLiveIdCardPreview();
  }

  function updateRoleStatusBox() {
    var cat = categorySelect.value;
    var dist = districtSelect.value;
    var desig = designationSelect.value;

    if (!cat || (CATEGORY_RULES[cat] && CATEGORY_RULES[cat].requiresDistrict && !dist) || !desig) {
      roleStatusContainer.style.display = "none";
      return;
    }

    roleStatusContainer.style.display = "flex";
    roleCategoryBadge.textContent = cat;
    rolePreviewTitle.textContent = desig + (dist ? " • " + dist : "");
    var orgInfo = getOrganizationLines(cat, dist);
    roleOrgLinePreview.textContent = "ID Card Organization: " + (orgInfo.line4 ? (orgInfo.line3 + " / " + orgInfo.line4) : orgInfo.line3);

    var info = getSeatInfo(cat, dist, desig);
    roleSeatBadge.className = "quota-indicator-pill";
    if (!info || info.cap === null) {
      roleSeatBadge.classList.add("available");
      roleSeatBadge.textContent = "Open Seats";
    } else if (info.isFull || info.remaining <= 0) {
      roleSeatBadge.classList.add("full");
      roleSeatBadge.textContent = "Seat Full (0/" + info.cap + ")";
    } else if (info.remaining === 1) {
      roleSeatBadge.classList.add("filling-fast");
      roleSeatBadge.textContent = "1 of " + info.cap + " Left";
    } else {
      roleSeatBadge.classList.add("available");
      roleSeatBadge.textContent = info.remaining + " of " + info.cap + " Left";
    }
  }

  /**
   * Sync Live 56mm x 86mm ID Card Preview with Form Values
   */
  function updateLiveIdCardPreview() {
    var rawName = (fullNameInput.value || "").replace(/\s+/g, " ").trim().toUpperCase();
    var cat = categorySelect.value;
    var dist = districtSelect.value;
    var desig = designationSelect.value;
    var orgInfo = getOrganizationLines(cat, dist);

    previewLine1.textContent = rawName || "YOUR FULL NAME";
    previewLine2.textContent = desig || "DESIGNATION";
    previewLine3.textContent = orgInfo.line3;
    if (previewLine4) {
      if (orgInfo.line4) {
        previewLine4.textContent = orgInfo.line4;
        previewLine4.style.display = "block";
      } else {
        previewLine4.textContent = "";
        previewLine4.style.display = "none";
      }
    }

    miniVerifyCategory.textContent = cat || "—";

    if (cat && CATEGORY_RULES[cat] && CATEGORY_RULES[cat].requiresDistrict) {
      miniVerifyDistrictRow.style.display = "flex";
      miniVerifyDistrict.textContent = dist || "—";
    } else {
      miniVerifyDistrictRow.style.display = "none";
    }

    if (cat === "Aamila Member") {
      miniVerifyShooraRow.style.display = "flex";
      var shooraEl = document.querySelector('input[name="alsoShooraMember"]:checked');
      miniVerifyShoora.textContent = shooraEl ? shooraEl.value : "—";
    } else {
      miniVerifyShooraRow.style.display = "none";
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

    // Auto-uppercase Full Name while preserving cursor position
    fullNameInput.addEventListener("input", function () {
      var start = this.selectionStart;
      var end = this.selectionEnd;
      var upper = this.value.toUpperCase();
      if (this.value !== upper) {
        this.value = upper;
        try { this.setSelectionRange(start, end); } catch (err) {}
      }
      if (document.getElementById("groupFullName").classList.contains("has-error")) {
        validateField("fullName");
      }
      updateLiveIdCardPreview();
    });
    fullNameInput.addEventListener("blur", function () {
      this.value = this.value.replace(/\s+/g, " ").trim().toUpperCase();
      validateField("fullName");
      updateLiveIdCardPreview();
    });

    categorySelect.addEventListener("change", onCategoryChange);
    districtSelect.addEventListener("change", onDistrictChange);
    designationSelect.addEventListener("change", function () {
      toggleFieldError("groupDesignation", "errorDesignation", false);
      updateRoleStatusBox();
      updateLiveIdCardPreview();
    });

    document.querySelectorAll('input[name="alsoShooraMember"]').forEach(function (r) {
      r.addEventListener("change", function () {
        validateField("alsoShooraMember");
        updateLiveIdCardPreview();
      });
    });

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
    districtSearchInput.addEventListener("input", renderDistrictModalList);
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
    if (!liveSeats) return;

    // 1. Render Cabinet Seats
    if (modalCabinetList) {
      modalCabinetList.innerHTML = "";
      CATEGORY_RULES["Cabinet"].designations.forEach(function (d) {
        var info = liveSeats.cabinet[d.name] || { cap: d.cap, remaining: d.cap, isFull: false };
        var badgeClass = info.isFull ? "full" : (info.remaining === 1 ? "filling-fast" : "available");
        var badgeText = info.isFull ? ("FULL (0/" + info.cap + ")") : (info.remaining + "/" + info.cap + " left");

        var card = document.createElement("div");
        card.className = "district-row-card";
        card.innerHTML =
          '<div>' +
            '<div class="district-row-name">' + d.name + '</div>' +
            '<div class="district-row-code">Cap: ' + info.cap + ' seat' + (info.cap > 1 ? 's' : '') + '</div>' +
          '</div>' +
          '<span class="quota-indicator-pill ' + badgeClass + '">' + badgeText + '</span>';
        modalCabinetList.appendChild(card);
      });
    }

    renderDistrictModalList();
  }

  function renderDistrictModalList() {
    if (!modalDistrictList || !liveSeats) return;
    var q = (districtSearchInput.value || "").toLowerCase().trim();
    modalDistrictList.innerHTML = "";

    var matched = 0;
    AP_DISTRICTS.forEach(function (dist) {
      if (q && dist.toLowerCase().indexOf(q) === -1) return;
      matched++;

      var aRem = getDistrictAamilaRemainingTotal(dist);
      var sInfo = liveSeats.shoora[dist] || { cap: 5, remaining: 5, isFull: false };
      var isHost = dist === "Vijayawada City";

      var allFull = aRem === 0 && sInfo.remaining === 0;
      var badgeClass = allFull ? "full" : ((aRem <= 1 || sInfo.remaining <= 1) ? "filling-fast" : "available");

      var card = document.createElement("div");
      card.className = "district-row-card" + (isHost ? " host-district-card" : "");
      card.innerHTML =
        '<div>' +
          '<div class="district-row-name">' + dist + (isHost ? ' <span class="host-pill-badge">Host City</span>' : '') + '</div>' +
          '<div class="district-row-code">Aamila: ' + aRem + '/3 &bull; Shoora: ' + sInfo.remaining + '/5</div>' +
        '</div>' +
        '<span class="quota-indicator-pill ' + badgeClass + '">' + (allFull ? "FULL" : (aRem + sInfo.remaining) + "/8 left") + '</span>';
      modalDistrictList.appendChild(card);
    });

    if (matched === 0) {
      modalDistrictList.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:1rem; color:var(--slate-500);">No Andhra Pradesh districts match your search.</div>';
    }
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
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, stageSize, stageSize);
    ctx.drawImage(sourceImage, rect.sx, rect.sy, rect.cropSide, rect.cropSide, 0, 0, stageSize, stageSize);

    // 2. Build final export JPEG (smart resize rules):
    //    - If <= 800px on both sides and default zoom/pan (1x, 0, 0): preserve original dimensions!
    //    - Otherwise: cap/resize to 800 x 800 px (or <= 800px square if source < 800px) at JPEG quality 0.90
    var isDefaultFraming = (Math.abs(cropState.zoom - 1) < 0.005) &&
                           (Math.abs(cropState.panX) < 0.005) &&
                           (Math.abs(cropState.panY) < 0.005);

    var outW, outH, drawSx, drawSy, drawSw, drawSh;

    if (sw <= 800 && sh <= 800 && isDefaultFraming) {
      outW = sw;
      outH = sh;
      drawSx = 0;
      drawSy = 0;
      drawSw = sw;
      drawSh = sh;
    } else {
      var targetSide = (sw > 800 || sh > 800) ? 800 : Math.min(800, Math.round(rect.cropSide));
      outW = targetSide;
      outH = targetSide;
      drawSx = rect.sx;
      drawSy = rect.sy;
      drawSw = rect.cropSide;
      drawSh = rect.cropSide;
    }

    var exportCanvas = document.createElement("canvas");
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    var eCtx = exportCanvas.getContext("2d");
    eCtx.fillStyle = "#ffffff";
    eCtx.fillRect(0, 0, outW, outH);
    eCtx.drawImage(sourceImage, drawSx, drawSy, drawSw, drawSh, 0, 0, outW, outH);

    exportPhotoBase64 = exportCanvas.toDataURL("image/jpeg", 0.90);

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

    if (fieldId === "fullName") {
      var nameVal = (fullNameInput.value || "").replace(/\s+/g, " ").trim();
      valid = nameVal.length >= 2;
      toggleFieldError("groupFullName", "errorFullName", !valid);
    }

    if (fieldId === "category") {
      valid = !!CATEGORY_RULES[categorySelect.value];
      toggleFieldError("groupCategory", "errorCategory", !valid);
    }

    if (fieldId === "district") {
      var cat = categorySelect.value;
      if (cat && CATEGORY_RULES[cat] && CATEGORY_RULES[cat].requiresDistrict) {
        var dist = districtSelect.value;
        var opt = districtSelect.options[districtSelect.selectedIndex];
        valid = !!dist && (!opt || !opt.disabled);
      } else {
        valid = true;
      }
      toggleFieldError("groupDistrict", "errorDistrict", !valid);
    }

    if (fieldId === "designation") {
      var desig = designationSelect.value;
      var dOpt = designationSelect.options[designationSelect.selectedIndex];
      valid = !!desig && (!dOpt || !dOpt.disabled);
      toggleFieldError("groupDesignation", "errorDesignation", !valid);
    }

    if (fieldId === "alsoShooraMember") {
      if (categorySelect.value === "Aamila Member") {
        valid = !!document.querySelector('input[name="alsoShooraMember"]:checked');
      } else {
        valid = true;
      }
      toggleFieldError("groupAlsoShoora", "errorAlsoShoora", !valid);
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
      var v1 = validateField("fullName");
      var v2 = validateField("category");
      var v3 = validateField("district");
      var v4 = validateField("designation");
      var v5 = validateField("alsoShooraMember");
      var v6 = validateField("mobileNumber");
      var v7 = validateField("whatsappNumber");
      return v1 && v2 && v3 && v4 && v5 && v6 && v7;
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
    var rule = CATEGORY_RULES[cat];

    var nameOk = (fullNameInput.value || "").replace(/\s+/g, " ").trim().length >= 2;
    var catOk = !!rule;
    var distOk = true;
    if (rule && rule.requiresDistrict) {
      var distOpt = districtSelect.options[districtSelect.selectedIndex];
      distOk = !!districtSelect.value && (!distOpt || !distOpt.disabled);
    }
    var desigOpt = designationSelect.options[designationSelect.selectedIndex];
    var desigOk = !!designationSelect.value && !designationSelect.disabled && (!desigOpt || !desigOpt.disabled);
    var shooraOk = (cat === "Aamila Member")
      ? !!document.querySelector('input[name="alsoShooraMember"]:checked')
      : true;
    var mobileOk = /^[6-9]\d{9}$/.test((mobileInput.value || "").replace(/\D/g, ""));
    var waOk = /^[6-9]\d{9}$/.test((whatsappInput.value || "").replace(/\D/g, ""));

    var step1Checks = [nameOk, catOk, desigOk, mobileOk, waOk];
    if (rule && rule.requiresDistrict) step1Checks.push(distOk);
    if (cat === "Aamila Member") step1Checks.push(shooraOk);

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
   * Render hidden full-resolution 300 DPI print-ready ID card (661 x 1016 px, exact 56mm x 86mm ratio)
   * Composites id-card-template.png, circular cropped portrait, and uppercase text lines (including 2-line Org layout) with NO watermark.
   */
  async function renderPrintReadyCardBase64(fullNamePrint, designationPrint, orgInfo) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    var templateImg = await loadIdCardTemplateImage();

    var W = 661;
    var H = 1016;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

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

    // 3. Draw uppercase text lines centered in the cream middle band (no watermark)
    var maxTextWidth = W * 0.86;
    var hasLine4 = !!(orgInfo && orgInfo.line4);
    var line1Layout = layoutCanvasTextBlock(ctx, fullNamePrint, maxTextWidth, "800", hasLine4 ? 32 : 34, 22, true);
    var line2Layout = layoutCanvasTextBlock(ctx, designationPrint, maxTextWidth, "800", hasLine4 ? 24 : 26, 18, false);
    var line3Layout = layoutCanvasTextBlock(ctx, orgInfo ? orgInfo.line3 : STATE_ORG_LINE, maxTextWidth, "700", hasLine4 ? 19 : 21, 14, !hasLine4);
    var line4Layout = hasLine4 ? layoutCanvasTextBlock(ctx, orgInfo.line4, maxTextWidth, "800", 20, 15, false) : null;

    var line1Step = Math.round(line1Layout.size * 1.12);
    var line2Step = Math.round(line2Layout.size * 1.12);
    var line3Step = Math.round(line3Layout.size * 1.15);
    var line4Step = line4Layout ? Math.round(line4Layout.size * 1.15) : 0;
    var gap12 = hasLine4 ? 8 : 10;
    var gap23 = hasLine4 ? 7 : 8;
    var gap34 = hasLine4 ? 4 : 0;

    var totalHeight = (line1Layout.lines.length * line1Step) + gap12 +
                      (line2Layout.lines.length * line2Step) + gap23 +
                      (line3Layout.lines.length * line3Step) +
                      (line4Layout ? (gap34 + line4Layout.lines.length * line4Step) : 0);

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

    // Line 3: Organization Header Line (Navy #052a47)
    ctx.fillStyle = "#052a47";
    ctx.font = "700 " + line3Layout.size + "px 'Plus Jakarta Sans', sans-serif";
    for (var i3 = 0; i3 < line3Layout.lines.length; i3++) {
      ctx.fillText(line3Layout.lines[i3], W / 2, curY, maxTextWidth);
      curY += line3Step;
    }

    // Line 4: District / City Name when applicable (Navy #052a47 bold)
    if (line4Layout) {
      curY += gap34;
      ctx.fillStyle = "#052a47";
      ctx.font = "800 " + line4Layout.size + "px 'Plus Jakarta Sans', sans-serif";
      for (var i4 = 0; i4 < line4Layout.lines.length; i4++) {
        ctx.fillText(line4Layout.lines[i4], W / 2, curY, maxTextWidth);
        curY += line4Step;
      }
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
    var requiresDist = CATEGORY_RULES[category].requiresDistrict;
    var district = requiresDist ? districtSelect.value : "—";
    var fullNamePrint = fullNameInput.value.replace(/\s+/g, " ").trim().toUpperCase();
    var designationPrint = designationSelect.value;
    var orgInfo = getOrganizationLines(category, district);
    var organizationLinePrint = orgInfo.combined;
    var shooraRadio = document.querySelector('input[name="alsoShooraMember"]:checked');
    var alsoShooraMember = category === "Aamila Member" ? (shooraRadio ? shooraRadio.value : "") : "N/A";
    var mobileNumber = mobileInput.value.replace(/\D/g, "");
    var whatsappNumber = whatsappInput.value.replace(/\D/g, "");

    setSubmitting(true);

    var cardBase64 = "";
    try {
      cardBase64 = await renderPrintReadyCardBase64(fullNamePrint, designationPrint, orgInfo);
    } catch (renderErr) {
      setSubmitting(false);
      showSubmitError("Unable to render print-ready ID card image (" + renderErr.message + "). Please try again.");
      return;
    }

    var payload = {
      fullName: fullNamePrint,
      category: category,
      district: district,
      designation: designationPrint,
      organizationLinePrint: organizationLinePrint,
      alsoShooraMember: alsoShooraMember,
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
          if (result && result.code === "SEAT_FULL") {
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

    var seatInfo = getSeatInfo(payload.category, payload.district, payload.designation);
    if (seatInfo && seatInfo.cap !== null && (seatInfo.isFull || seatInfo.remaining <= 0)) {
      showSubmitError("All " + seatInfo.cap + " seat(s) for this role have already been filled.");
      return;
    }

    localMockSequence += 1;
    var pad = function (n) { return (n < 10 ? "00" : (n < 100 ? "0" : "")) + n; };
    var committeeId = "RR-OC-" + pad(localMockSequence);

    localMockMobiles[payload.mobileNumber] = true;
    liveSeats.totalRegistered += 1;
    if (seatInfo && seatInfo.cap !== null) {
      seatInfo.filled += 1;
      seatInfo.remaining = Math.max(0, seatInfo.cap - seatInfo.filled);
      seatInfo.isFull = seatInfo.filled >= seatInfo.cap;
    }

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
        district: payload.district,
        fullNamePrint: payload.fullName,
        designationPrint: payload.designation,
        organizationLinePrint: payload.organizationLinePrint,
        alsoShooraMember: payload.alsoShooraMember,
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
    var district = d.district || payload.district || "—";
    var orgLine = d.organizationLinePrint || payload.organizationLinePrint;
    var alsoShoora = d.alsoShooraMember || payload.alsoShooraMember || "N/A";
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
    document.getElementById("slipDistrict").textContent = district;
    document.getElementById("slipAlsoShoora").textContent = alsoShoora;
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
    closeAllCustomSelects(null);
    whatsappInput.readOnly = false;
    resetPhotoState();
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
