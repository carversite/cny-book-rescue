const navToggle = document.querySelector(".nav-toggle");
const navMenu = document.querySelector(".nav-menu");
const navLinks = document.querySelectorAll(".nav-menu a, .button[href^='#']");
const pickupForm = document.querySelector("#pickup-form");
const successMessage = document.querySelector("#form-success");
const errorMessage = document.querySelector("#form-error");
const currentYear = document.querySelector("#current-year");
const thirdPartyAuthority = document.querySelector("#thirdPartyAuthority");
const authorityRelationshipField = document.querySelector("#authorityRelationshipField");
const authorityRelationship = document.querySelector("#authorityRelationship");
const formUtils = window.CNYFormUtils;

if (currentYear) currentYear.textContent = new Date().getFullYear();

document.querySelectorAll(".service-area-groups ul[id]").forEach((list) => {
  const extraTowns = Array.from(list.children).slice(8);
  if (!extraTowns.length) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "service-area-toggle";
  button.setAttribute("aria-controls", list.id);

  function setExpanded(isExpanded) {
    extraTowns.forEach((town) => { town.hidden = !isExpanded; });
    button.setAttribute("aria-expanded", String(isExpanded));
    button.textContent = isExpanded ? "\u2212 Show fewer" : "+ Show all communities";
  }

  setExpanded(false);
  button.addEventListener("click", () => setExpanded(button.getAttribute("aria-expanded") !== "true"));
  list.after(button);
});

function trackEvent(eventName, parameters = {}) {
  if (typeof window.gtag === "function") window.gtag("event", eventName, parameters);
}

function closeMobileMenu() {
  if (!navToggle || !navMenu) return;
  navToggle.setAttribute("aria-expanded", "false");
  navToggle.setAttribute("aria-label", "Open navigation menu");
  navMenu.classList.remove("is-open");
  document.body.classList.remove("nav-open");
}

function toggleMobileMenu() {
  const isOpen = navToggle.getAttribute("aria-expanded") === "true";
  navToggle.setAttribute("aria-expanded", String(!isOpen));
  navToggle.setAttribute("aria-label", isOpen ? "Open navigation menu" : "Close navigation menu");
  navMenu.classList.toggle("is-open", !isOpen);
  document.body.classList.toggle("nav-open", !isOpen);
}

function scrollToTarget(targetId) {
  document.querySelector(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function getCanonicalUrl() {
  return document.querySelector("link[rel='canonical']")?.href || window.location.href.split("#")[0];
}

async function copyText(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const fallback = document.createElement("textarea");
  fallback.value = value;
  fallback.setAttribute("readonly", "");
  fallback.style.position = "fixed";
  fallback.style.opacity = "0";
  document.body.append(fallback);
  fallback.select();
  const copied = document.execCommand("copy");
  fallback.remove();
  if (!copied) throw new Error("Copy failed");
}

function addSocialSharing() {
  const footer = document.querySelector(".site-footer");
  if (!footer || document.querySelector(".share-section")) return;

  const section = document.createElement("section");
  section.className = "share-section";
  section.setAttribute("aria-labelledby", "share-title");
  section.innerHTML = `
    <div class="section-inner">
      <div class="share-inner">
        <h2 id="share-title">Help Spread the Word!</h2>
        <div class="share-controls" aria-label="Share this page">
          <button class="share-button" type="button" data-share-platform="facebook"><span class="share-icon" aria-hidden="true">f</span><span>Facebook</span></button>
          <button class="share-button" type="button" data-share-platform="nextdoor"><span class="share-icon" aria-hidden="true">N</span><span>Nextdoor</span></button>
          <button class="share-button" type="button" data-share-platform="instagram"><span class="share-icon" aria-hidden="true">IG</span><span>Instagram</span></button>
          <button class="share-button" type="button" data-share-platform="email"><span class="share-icon" aria-hidden="true">@</span><span>Email</span></button>
          <button class="share-button" type="button" data-share-platform="copy_link"><span class="share-icon" aria-hidden="true">L</span><span>Copy Link</span></button>
          <button class="share-button" type="button" data-share-platform="native_share"><span class="share-icon" aria-hidden="true">S</span><span>Share</span></button>
        </div>
      </div>
      <p class="share-status" role="status" aria-live="polite"></p>
    </div>`;
  footer.before(section);

  const status = section.querySelector(".share-status");
  const pageUrl = getCanonicalUrl();
  const trackedPageUrl = pageUrl.split(/[?#]/)[0];
  const facebookShareUrl = (url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const pageTitle = document.title;
  const shareText = document.querySelector("meta[name='description']")?.content || "Learn about free book and media pickup from CNY Book Rescue.";

  section.querySelectorAll("[data-share-platform]").forEach((button) => {
    button.addEventListener("click", async () => {
      const platform = button.dataset.sharePlatform;
      status.textContent = "";
      try {
        if (platform === "facebook") {
          trackEvent("social_share_click", { platform, link_url: facebookShareUrl(trackedPageUrl) });
          const popup = window.open(facebookShareUrl(pageUrl), "facebook-share", "width=720,height=620,noopener,noreferrer");
          if (!popup) throw new Error("The Facebook sharing window was blocked.");
          return;
        }
        if (platform === "email") {
          const subject = encodeURIComponent(`${pageTitle} | CNY Book Rescue`);
          const body = encodeURIComponent(`${shareText}\n\n${pageUrl}`);
          const trackedBody = encodeURIComponent(`${shareText}\n\n${trackedPageUrl}`);
          trackEvent("social_share_click", { platform, link_url: `mailto:?subject=${subject}&body=${trackedBody}` });
          window.location.href = `mailto:?subject=${subject}&body=${body}`;
          return;
        }
        if (platform === "native_share" && navigator.share) {
          await navigator.share({ title: pageTitle, text: shareText, url: pageUrl });
          status.textContent = "The share menu was completed.";
          trackEvent("social_share_click", { platform, link_url: trackedPageUrl });
          return;
        }

        await copyText(pageUrl);
        status.textContent = platform === "nextdoor"
          ? "Link copied. Paste it into a Nextdoor post."
          : platform === "instagram"
            ? "Link copied. Paste it into Instagram where links are supported."
            : platform === "native_share"
              ? "Sharing is not available in this browser, so the link was copied."
              : "Link copied to your clipboard.";
        trackEvent("social_share_click", { platform, link_url: trackedPageUrl });
      } catch (error) {
        if (error?.name === "AbortError") {
          status.textContent = "Sharing was canceled.";
        } else {
          status.textContent = error?.message || "The sharing action could not be completed.";
        }
      }
    });
  });
}

addSocialSharing();

if (navToggle && navMenu) navToggle.addEventListener("click", toggleMobileMenu);

navLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    const href = link.getAttribute("href");
    if (!href || !href.startsWith("#")) return;
    event.preventDefault();
    if (link.dataset.analyticsEvent) {
      trackEvent(link.dataset.analyticsEvent, { link_text: link.textContent.trim(), link_url: href });
    }
    closeMobileMenu();
    scrollToTarget(href);
  });
});

document.querySelectorAll("a[href^='tel:'], a[href^='mailto:'], a[href^='sms:']").forEach((link) => {
  link.addEventListener("click", () => {
    const href = link.getAttribute("href") || "";
    const eventName = href.startsWith("tel:") ? "phone_click" : href.startsWith("mailto:") ? "email_click" : "sms_click";
    trackEvent(eventName, { link_text: link.textContent.trim(), link_url: href });
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMobileMenu();
});

if (pickupForm && formUtils) {
  const pickupFields = pickupForm.querySelector("#pickup-fields");
  const requestTypeInputs = pickupForm.querySelectorAll("[name='requestType']");
  const pickupPolicy = document.querySelector(".pickup-policy-note");
  const contactTitle = document.querySelector("#contact-title");
  const contactIntroText = document.querySelector(".contact-intro > p:last-child");
  const pickupIntro = contactIntroText.cloneNode(true);
  const comments = pickupForm.elements.comments;
  const pickupPlaceholder = comments.placeholder;
  const commentsLabel = document.querySelector("#comments-label");
  const privacyNote = pickupForm.querySelector(".privacy-note");
  const cityTown = pickupForm.elements.cityTown;
  const zipCode = pickupForm.elements.zipCode;
  const pickupCounty = pickupForm.elements.pickupCounty;
  const pickupCountyField = document.querySelector("#pickupCountyField");
  const serviceAreaMessage = document.querySelector("#service-area-message");
  const minimumMessage = document.querySelector("#minimum-message");
  const bookEstimate = pickupForm.elements.bookEstimate;
  const boxEstimate = pickupForm.elements.boxEstimate;
  const submitButton = pickupForm.querySelector("button[type='submit']");
  const donationDialog = document.querySelector("#donation-confirmation-dialog");
  const confirmDonation = document.querySelector("#confirm-donation");
  const cancelDonation = document.querySelector("#cancel-donation");
  let zipIndex = null;
  let zipDataLoadError = null;
  let currentLocation = null;
  let isSubmitting = false;
  let returnFocusElement = null;

  const zipDataPromise = fetch("data/service-area-zips.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("Service area data could not be loaded.");
      return response.json();
    })
    .then((data) => {
      zipIndex = formUtils.buildZipIndex(data);
      if (getRequestType() === "pickup" && (zipCode.value || cityTown.value)) updateLocationFeedback();
      return zipIndex;
    })
    .catch((error) => {
      zipDataLoadError = error;
      return null;
    });

  function getRequestType() {
    return pickupForm.elements.requestType.value;
  }

  function setFieldError(field, message) {
    const errorElement = document.querySelector(`#${field.id}-error`);
    const container = field.closest(".field, .checkbox-field, fieldset");
    field.classList.toggle("is-invalid", Boolean(message));
    field.setAttribute("aria-invalid", String(Boolean(message)));
    container?.classList.toggle("has-error", Boolean(message));
    if (errorElement) {
      errorElement.textContent = message;
      const describedBy = [field.getAttribute("data-hint-id"), message ? errorElement.id : ""].filter(Boolean).join(" ");
      if (describedBy) field.setAttribute("aria-describedby", describedBy);
      else field.removeAttribute("aria-describedby");
    }
  }

  pickupCounty.setAttribute("data-hint-id", "pickupCounty-hint");

  function clearAllErrors() {
    pickupForm.querySelectorAll(".is-invalid").forEach((field) => setFieldError(field, ""));
    errorMessage.hidden = true;
  }

  function syncAuthorityRelationship() {
    if (!thirdPartyAuthority || !authorityRelationshipField || !authorityRelationship) return;
    authorityRelationshipField.hidden = !thirdPartyAuthority.checked;
    if (!thirdPartyAuthority.checked) {
      authorityRelationship.value = "";
      setFieldError(authorityRelationship, "");
    }
  }

  function setPickupControlsEnabled(enabled) {
    pickupFields.hidden = !enabled;
    pickupFields.querySelectorAll("input, select, textarea").forEach((field) => {
      field.disabled = !enabled;
    });
  }

  function syncRequestType() {
    const isPickup = getRequestType() === "pickup";
    setPickupControlsEnabled(isPickup);
    pickupPolicy.hidden = !isPickup;
    comments.required = !isPickup;
    commentsLabel.innerHTML = isPickup ? "Additional Information" : "Message <span aria-hidden='true'>*</span>";
    comments.placeholder = isPickup
      ? pickupPlaceholder
      : "How can CNY Book Rescue help?";
    submitButton.textContent = isPickup ? "Submit Pickup Request" : "Send Message";
    contactTitle.textContent = isPickup ? "Request a Book Pickup" : "Contact CNY Book Rescue";
    if (isPickup) {
      contactIntroText.replaceChildren(...pickupIntro.cloneNode(true).childNodes);
    } else {
      contactIntroText.textContent = "Send us your question and we'll follow up by email.";
    }
    privacyNote.textContent = isPickup
      ? "Information submitted through this form is used to respond to your pickup request, coordinate service, and maintain internal records related to items received by CNY Book Rescue. We do not sell your contact information."
      : "Information submitted through this form is used to respond to your question. We do not sell your contact information.";
    successMessage.hidden = true;
    clearAllErrors();
    syncAuthorityRelationship();
    if (isPickup) updateLocationFeedback();
  }

  function setCountyOptions(serviceCounties) {
    const previousValue = pickupCounty.value;
    pickupCounty.replaceChildren(new Option("Select the physical pickup county", ""));
    serviceCounties.forEach((county) => pickupCounty.add(new Option(`${county} County`, county)));
    pickupCounty.value = serviceCounties.includes(previousValue) ? previousValue : "";
    pickupCountyField.hidden = false;
    pickupCounty.disabled = false;
    pickupCounty.required = true;
  }

  function hideCountySelector() {
    pickupCountyField.hidden = true;
    pickupCounty.required = false;
    pickupCounty.disabled = true;
    pickupCounty.value = "";
    setFieldError(pickupCounty, "");
  }

  function showOutOfAreaMessage() {
    serviceAreaMessage.replaceChildren();
    serviceAreaMessage.classList.add("is-outside");
    serviceAreaMessage.append("Sorry, this ZIP code is outside our current service area. We may be able to accommodate pickups outside our regular service area on a case-by-case basis. Please select ");
    const inquiryButton = document.createElement("button");
    inquiryButton.type = "button";
    inquiryButton.textContent = "Ask a Question";
    inquiryButton.addEventListener("click", () => {
      pickupForm.elements.requestType.value = "inquiry";
      syncRequestType();
      comments.focus();
    });
    serviceAreaMessage.append(inquiryButton, " above to submit a general inquiry about pickup availability in your area.");
    serviceAreaMessage.hidden = false;
  }

  function updateLocationFeedback(showErrors = false) {
    currentLocation = null;
    minimumMessage.hidden = true;
    serviceAreaMessage.hidden = true;
    serviceAreaMessage.classList.remove("is-outside");
    const isIthaca = formUtils.isIthacaPickup(zipCode.value, cityTown.value);
    bookEstimate.closest(".field").hidden = isIthaca;
    bookEstimate.disabled = isIthaca;
    bookEstimate.required = !isIthaca;
    boxEstimate.closest(".field").hidden = !isIthaca;
    boxEstimate.disabled = !isIthaca;
    boxEstimate.required = isIthaca;
    setFieldError(isIthaca ? bookEstimate : boxEstimate, "");

    if (!zipIndex && !isIthaca) {
      hideCountySelector();
      if (showErrors) setFieldError(zipCode, "Service area validation is temporarily unavailable. Please select Ask a Question or try again later.");
      return { status: zipDataLoadError ? "data_unavailable" : "data_loading" };
    }

    const result = formUtils.getLocationStatus(zipCode.value, pickupCounty.value, zipIndex, cityTown.value);
    if (result.status === "invalid_format") {
      hideCountySelector();
      if (showErrors || zipCode.value.length === 5) setFieldError(zipCode, "Please enter a valid 5-digit ZIP code.");
      return result;
    }
    if (result.status === "outside_service_area") {
      hideCountySelector();
      setFieldError(zipCode, "This ZIP code is outside our current service area.");
      showOutOfAreaMessage();
      return result;
    }

    setFieldError(zipCode, "");
    if (result.status === "county_unresolved") {
      setCountyOptions(result.serviceCounties);
      serviceAreaMessage.textContent = result.allCounties.some((county) => !result.serviceCounties.includes(county))
        ? "This ZIP also extends outside our regular service area. Select a listed county only if the physical pickup address is in that county; otherwise use Ask a Question."
        : "This ZIP crosses county boundaries. Select the county where the physical pickup address is located.";
      serviceAreaMessage.hidden = false;
      if (showErrors) setFieldError(pickupCounty, "Please select the county where the pickup address is physically located.");
      return result;
    }

    if (result.allCounties?.length > 1) {
      setCountyOptions(result.serviceCounties);
    } else {
      hideCountySelector();
    }
    currentLocation = result;
    if (result.unit !== "boxes") {
      minimumMessage.textContent = `Minimum for your pickup location: ${result.minimum} items.`;
      minimumMessage.hidden = false;
    }
    return result;
  }

  function validateEmail() {
    const email = pickupForm.elements.email;
    const message = !email.value.trim() ? "Please enter your email address." : formUtils.isPracticalEmail(email.value) ? "" : "Please enter a valid email address.";
    setFieldError(email, message);
    return !message;
  }

  function validateRequiredText(field, message) {
    const error = field.value.trim() ? "" : message;
    setFieldError(field, error);
    return !error;
  }

  function validateForm() {
    let validationReason = "";
    const rememberReason = (reason) => { validationReason ||= reason; };
    if (!validateRequiredText(pickupForm.elements.firstName, "Please enter your first name.")) rememberReason("required_field_missing");
    if (!validateRequiredText(pickupForm.elements.lastName, "Please enter your last name.")) rememberReason("required_field_missing");
    if (!validateEmail()) rememberReason(pickupForm.elements.email.value.trim() ? "email_invalid_format" : "required_field_missing");

    if (getRequestType() === "inquiry") {
      if (!validateRequiredText(comments, "Please enter your message.")) rememberReason("required_field_missing");
      return { valid: !validationReason, reason: validationReason };
    }

    if (!validateRequiredText(pickupForm.elements.pickupStreetAddress, "Please enter the pickup street address.")) rememberReason("required_field_missing");
    if (!validateRequiredText(pickupForm.elements.cityTown, "Please enter the pickup city.")) rememberReason("required_field_missing");
    if (!pickupForm.elements.pickupState.value) {
      setFieldError(pickupForm.elements.pickupState, "Please select the pickup state.");
      rememberReason("required_field_missing");
    } else setFieldError(pickupForm.elements.pickupState, "");

    const locationResult = updateLocationFeedback(true);
    if (locationResult.status === "invalid_format") rememberReason("zip_invalid_format");
    if (locationResult.status === "outside_service_area") rememberReason("zip_outside_service_area");
    if (locationResult.status === "county_unresolved") rememberReason("county_unresolved");
    if (["data_unavailable", "data_loading"].includes(locationResult.status)) rememberReason("service_area_data_unavailable");

    if (!boxEstimate.disabled) {
      if (!boxEstimate.value) {
        setFieldError(boxEstimate, "Please enter an estimated number of boxes.");
        rememberReason("required_field_missing");
      } else if (locationResult.status === "valid" && !formUtils.boxCountMeetsMinimum(boxEstimate.value, locationResult.minimum)) {
        setFieldError(boxEstimate, `Please enter a whole number of at least ${locationResult.minimum} boxes for this pickup location.`);
        rememberReason("quantity_below_minimum");
      } else setFieldError(boxEstimate, "");
    } else if (!bookEstimate.value) {
      setFieldError(bookEstimate, "Please select an estimated quantity.");
      rememberReason("required_field_missing");
    } else if (locationResult.status === "valid" && !formUtils.quantityMeetsMinimum(bookEstimate.value, locationResult.minimum)) {
      setFieldError(bookEstimate, `Please select an estimate of at least ${locationResult.minimum} items for this pickup location.`);
      rememberReason("quantity_below_minimum");
    } else setFieldError(bookEstimate, "");

    if (!pickupForm.elements.ownershipTransferConfirmed.checked) {
      setFieldError(pickupForm.elements.ownershipTransferConfirmed, "Please check this box to confirm you are authorized to donate these materials.");
      rememberReason("ownership_acknowledgment_missing");
    } else setFieldError(pickupForm.elements.ownershipTransferConfirmed, "");

    return { valid: !validationReason, reason: validationReason };
  }

  function showValidationSummary(reason) {
    const firstInvalid = pickupForm.querySelector(".is-invalid:not([disabled])");
    const fieldError = firstInvalid ? document.querySelector(`#${firstInvalid.id}-error`)?.textContent.trim() : "";
    errorMessage.textContent = fieldError ? `Please fix the highlighted field: ${fieldError}` : "Please fix the highlighted fields before submitting.";
    errorMessage.hidden = false;
    trackEvent("invalid_form_submission", { form_type: getRequestType(), validation_reason: reason || "required_field_missing", page_path: window.location.pathname });
    if (firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
      firstInvalid.focus({ preventScroll: true });
    } else errorMessage.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function checkboxValue(fieldName) {
    return pickupForm.elements[fieldName]?.checked ? "Yes" : "No";
  }

  function createRequestId() {
    return window.crypto?.randomUUID?.() || `cny-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function buildPayload(agreement = null) {
    const formData = new FormData(pickupForm);
    const firstName = String(formData.get("firstName") || "").trim();
    const lastName = String(formData.get("lastName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const phone = String(formData.get("cellNumber") || "").trim();
    const messageText = String(formData.get("comments") || "").trim();
    const requestType = getRequestType();
    const common = {
      _subject: requestType === "pickup" ? "[CNY Book Rescue — Pickup Request] New request" : "[CNY Book Rescue — General Inquiry] New message",
      _template: "table",
      _honey: String(formData.get("_honey") || "").trim(),
      submission_type: requestType,
      name: `${firstName} ${lastName}`,
      email,
      "First Name": firstName,
      "Last Name": lastName,
      "Email Address": email,
      "Phone Number": phone || "Not provided"
    };
    if (requestType === "inquiry") return { ...common, message: messageText, Message: messageText };

    const estimateLabels = { "25-49": "25-49 items", "50-100": "50-100 items", "101-500": "101-500 items", "501-1000": "501-1,000 items", "1001-plus": "More than 1,000 items" };
    const pickupDetails = {
      "Pickup Request ID": agreement?.requestId || createRequestId(),
      "Pickup Street Address": String(formData.get("pickupStreetAddress") || "").trim(),
      "Pickup City": String(formData.get("cityTown") || "").trim(),
      "Pickup State": String(formData.get("pickupState") || "").trim(),
      "Pickup ZIP Code": String(formData.get("zipCode") || "").trim(),
      "Pickup County": currentLocation?.county || String(formData.get("pickupCounty") || "").trim(),
      "Applicable Minimum": `${currentLocation?.minimum || "Unknown"} ${currentLocation?.unit || "items"}`,
      ...(currentLocation?.unit === "boxes"
        ? { "Estimated Number of Boxes": String(formData.get("boxEstimate") || "") }
        : { "Estimated Number of Books & Media": estimateLabels[String(formData.get("bookEstimate") || "")] || "Not provided" }),
      "Large Collection": checkboxValue("largeCollection"),
      "Unwanted Clothing Pickup": checkboxValue("clothingPickup"),
      "Additional Information": messageText || "Not provided",
      "Ownership Transfer Confirmed": checkboxValue("ownershipTransferConfirmed"),
      "Ownership Confirmation Text": "I confirm that I own, or have authority to dispose of, the books and/or media I am offering to CNY Book Rescue. I understand that any items accepted and picked up by CNY Book Rescue are voluntarily transferred to CNY Book Rescue.",
      "Third-Party Authority": checkboxValue("thirdPartyAuthority"),
      "Authority / Relationship": String(formData.get("authorityRelationship") || "").trim() || "Not provided",
      "Donation Agreement Accepted": agreement ? "Yes" : "No",
      "Donation Agreement Version": agreement?.version || "Not accepted",
      "Donation Agreement Accepted At": agreement?.acceptedAt || "Not accepted"
    };
    const message = Object.entries(pickupDetails).map(([label, value]) => `${label}: ${value}`).join("\n");
    return { ...common, message, ...pickupDetails };
  }

  async function sendPayload(payload) {
    const endpoint = pickupForm.getAttribute("action");
    if (!endpoint) throw new Error("The form submission service is not configured.");
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(payload) });
    let data = {};
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok || data.success === false) throw new Error(data.message || "Something went wrong while sending your request. Please try again in a moment.");
    return data;
  }

  async function performSubmission(agreement = null) {
    if (isSubmitting) return;
    isSubmitting = true;
    const originalButtonText = submitButton.textContent;
    submitButton.disabled = true;
    confirmDonation.disabled = true;
    submitButton.textContent = "Sending...";
    errorMessage.hidden = true;
    try {
      const requestType = getRequestType();
      const payload = buildPayload(agreement);
      const result = await sendPayload(payload);
      if (requestType === "pickup" && !payload._honey && (result?.success === true || result?.success === "true")) {
        trackEvent("generate_lead", { page_location: `${window.location.origin}${window.location.pathname}` });
      }
      trackEvent(requestType === "pickup" ? "pickup_request_submit" : "general_inquiry_submit", { form_type: requestType, page_path: window.location.pathname });
      if (donationDialog.open) donationDialog.close();
      pickupForm.reset();
      pickupForm.elements.requestType.value = "pickup";
      hideCountySelector();
      currentLocation = null;
      minimumMessage.hidden = true;
      serviceAreaMessage.hidden = true;
      syncRequestType();
      successMessage.innerHTML = requestType === "pickup"
        ? "<strong>Thank You for Contacting CNY Book Rescue!</strong><br>Your pickup request has been received.<br><strong>Please monitor your email inbox, including your spam or junk folder, for scheduling information.</strong><br>Your pickup is not confirmed until CNY Book Rescue contacts you to arrange an appointment."
        : "<strong>Thank You for Contacting CNY Book Rescue!</strong><br>Your message has been received.<br><strong>Please monitor your email inbox, including your spam or junk folder, for our response.</strong>";
      successMessage.hidden = false;
      successMessage.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch (error) {
      console.warn(error);
      if (donationDialog.open) donationDialog.close();
      errorMessage.textContent = error?.message || "Something went wrong while sending your request. Please try again in a moment.";
      errorMessage.hidden = false;
      errorMessage.scrollIntoView({ behavior: "smooth", block: "center" });
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
      confirmDonation.disabled = false;
      submitButton.textContent = originalButtonText;
    }
  }

  requestTypeInputs.forEach((input) => input.addEventListener("change", syncRequestType));
  if (thirdPartyAuthority) thirdPartyAuthority.addEventListener("change", syncAuthorityRelationship);
  pickupForm.querySelectorAll("input, select, textarea").forEach((field) => {
    const clearOnEdit = () => { if (field.classList.contains("is-invalid")) setFieldError(field, ""); };
    field.addEventListener("input", clearOnEdit);
    field.addEventListener("change", clearOnEdit);
  });
  pickupForm.elements.email.addEventListener("blur", validateEmail);
  comments.addEventListener("blur", () => { if (getRequestType() === "inquiry") validateRequiredText(comments, "Please enter your message."); });
  cityTown.addEventListener("input", () => updateLocationFeedback());
  zipCode.addEventListener("input", () => {
    zipCode.value = formUtils.normalizeFiveDigitZip(zipCode.value);
    updateLocationFeedback(false);
  });
  zipCode.addEventListener("blur", () => updateLocationFeedback(true));
  pickupCounty.addEventListener("change", () => {
    const result = updateLocationFeedback(true);
    if (result.status === "valid" && bookEstimate.value) {
      setFieldError(bookEstimate, formUtils.quantityMeetsMinimum(bookEstimate.value, result.minimum) ? "" : `Please select an estimate of at least ${result.minimum} items for this pickup location.`);
    }
  });
  bookEstimate.addEventListener("change", () => {
    if (!bookEstimate.disabled && currentLocation && !formUtils.quantityMeetsMinimum(bookEstimate.value, currentLocation.minimum)) {
      setFieldError(bookEstimate, `Please select an estimate of at least ${currentLocation.minimum} items for this pickup location.`);
    }
  });
  pickupForm.elements.ownershipTransferConfirmed.addEventListener("change", () => {
    if (pickupForm.elements.ownershipTransferConfirmed.checked) setFieldError(pickupForm.elements.ownershipTransferConfirmed, "");
  });
  cancelDonation.addEventListener("click", () => {
    donationDialog.close();
    returnFocusElement?.focus();
  });
  confirmDonation.addEventListener("click", () => {
    performSubmission({ version: "2026-11-21", acceptedAt: new Date().toISOString(), requestId: createRequestId() });
  });
  pickupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    successMessage.hidden = true;
    errorMessage.hidden = true;
    if (!zipIndex && !zipDataLoadError && getRequestType() === "pickup" && !formUtils.isIthacaPickup(zipCode.value, cityTown.value)) await zipDataPromise;
    const validation = validateForm();
    if (!validation.valid) {
      showValidationSummary(validation.reason);
      return;
    }
    if (getRequestType() === "pickup") {
      returnFocusElement = submitButton;
      donationDialog.showModal();
      confirmDonation.focus();
      return;
    }
    performSubmission();
  });

  syncRequestType();
  syncAuthorityRelationship();
}
