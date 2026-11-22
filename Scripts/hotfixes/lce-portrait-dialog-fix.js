(function () {
    "use strict";
    if (window !== window.top) return;
    if (window._bcLcePortraitDialogFixLoaded) {
        if (typeof window._bcLcePortraitDialogFixRefresh === "function") {
            window._bcLcePortraitDialogFixRefresh();
        }
        return;
    }
    window._bcLcePortraitDialogFixLoaded = true;

    const LCE_NATIVE_DIALOG_SEL = ".dialog-root, #color-picker, #layering";
    const HL_PANEL_ID = "HeartLockDOMPanel";
    const HL_PICKER_ID = "HL_DatePicker";

    function isManagedByLce(el) {
        if (!el || el.nodeType !== 1) return false;
        if (typeof el.matches === "function" && el.matches(LCE_NATIVE_DIALOG_SEL)) return true;
        if (typeof el.closest === "function" && el.closest(LCE_NATIVE_DIALOG_SEL)) return true;
        return false;
    }

    function getVerticalDialogRect() {
        const lce = window.Liko && window.Liko.LCE && window.Liko.LCE.Vertical;
        const st = lce && typeof lce.getState === "function" ? lce.getState() : null;
        if (st && st.active && st.mode === "dialog" && st.dialogRect) {
            return st.dialogRect;
        }
        if (!document.getElementById("lce-v-dr")) return null;
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        if (vw <= 0 || vh <= 0) return null;
        const half = Math.round(vh / 2);
        const size = Math.min(vw, half);
        return {
            left: (vw - size) / 2,
            top: half + (half - size) / 2,
            width: size,
            height: size,
            scale: size / 1000,
        };
    }

    function isRightHalfOffscreen() {
        const vw = window.innerWidth;
        const cv = document.getElementById("MainCanvas");
        if (!cv || vw <= 0) return false;
        const r = cv.getBoundingClientRect();
        return r.width > 0 && (r.left + r.width * 0.55) >= (vw - 20);
    }

    function remapElementToDialogRect(el, x) {
        if (!el || !el.style || isManagedByLce(el)) return;
        const d = getVerticalDialogRect();
        if (!d) {
            if (el.dataset && el.dataset.bcLceRemapped === "1") {
                el.style.removeProperty("z-index");
                el.style.removeProperty("pointer-events");
                delete el.dataset.bcLceRemapped;
            }
            return;
        }
        if (typeof x !== "number" || x < 1000) return;

        const cv = document.getElementById("MainCanvas");
        if (!cv) return;
        const cvRect = cv.getBoundingClientRect();
        if (cvRect.width <= 0 || cvRect.height <= 0) return;

        const cvScaleX = cvRect.width / 2000;
        const cvScaleY = cvRect.height / 1000;
        if (cvScaleX <= 0 || cvScaleY <= 0) return;

        const ratioX = d.scale / cvScaleX;
        const ratioY = d.scale / cvScaleY;

        const origLeft = parseFloat(el.style.left);
        const origTop = parseFloat(el.style.top);
        const origW = parseFloat(el.style.width);
        const origH = parseFloat(el.style.height);

        if (Number.isFinite(origLeft) && Number.isFinite(origTop)) {
            const newLeft = d.left + (origLeft - cvRect.left) * ratioX - 1000 * d.scale;
            const newTop = d.top + (origTop - cvRect.top) * ratioY;
            el.style.left = newLeft + "px";
            el.style.top = newTop + "px";
            if (Number.isFinite(origW) && Math.abs(ratioX - 1) > 0.01) {
                el.style.width = (origW * ratioX) + "px";
            }
            if (Number.isFinite(origH) && Math.abs(ratioY - 1) > 0.01) {
                el.style.height = (origH * ratioY) + "px";
            }
            el.style.zIndex = "10";
            el.style.pointerEvents = "auto";
            if (el.dataset) el.dataset.bcLceRemapped = "1";
        }
    }

    function hookElementPositioning() {
        let hookedPos = false;
        let hookedSetPos = false;

        if (typeof window.ElementPosition === "function") {
            if (!window.ElementPosition._bcLceFixHooked) {
                const origElementPosition = window.ElementPosition;
                const wrappedElementPosition = function (ElementOrID, X, Y, W, H) {
                    const res = origElementPosition.apply(this, arguments);
                    try {
                        const el = typeof window.ElementWrap === "function"
                            ? window.ElementWrap(ElementOrID)
                            : (typeof ElementOrID === "string" ? document.getElementById(ElementOrID) : ElementOrID);
                        remapElementToDialogRect(el, X);
                    } catch (e) {}
                    return res;
                };
                wrappedElementPosition._bcLceFixHooked = true;
                window.ElementPosition = wrappedElementPosition;
            }
            hookedPos = true;
        }

        if (typeof window.ElementSetPosition === "function") {
            if (!window.ElementSetPosition._bcLceFixHooked) {
                const origElementSetPosition = window.ElementSetPosition;
                const wrappedElementSetPosition = function (elementOrId, xPos, yPos, anchorPosition) {
                    const res = origElementSetPosition.apply(this, arguments);
                    try {
                        const anchor = anchorPosition || "top-left";
                        if (anchor === "top-left") {
                            const el = typeof window.ElementWrap === "function"
                                ? window.ElementWrap(elementOrId)
                                : (typeof elementOrId === "string" ? document.getElementById(elementOrId) : elementOrId);
                            remapElementToDialogRect(el, xPos);
                        }
                    } catch (e) {}
                    return res;
                };
                wrappedElementSetPosition._bcLceFixHooked = true;
                window.ElementSetPosition = wrappedElementSetPosition;
            }
            hookedSetPos = true;
        }

        return hookedPos && hookedSetPos;
    }

    function adaptExternalPanels() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (vw <= 0 || vh <= 0) return;

        const d = getVerticalDialogRect();
        const offscreenHalf = isRightHalfOffscreen();

        const hlPanel = document.getElementById(HL_PANEL_ID);
        if (hlPanel) {
            const rect = hlPanel.getBoundingClientRect();
            const panelOffscreen = rect.left >= vw - 40 || rect.right > vw + 16;
            if (d || offscreenHalf || panelOffscreen) {
                const topBase = d ? Math.max(0, Math.round(d.top)) : Math.round(vh * 0.5);
                const targetWidth = Math.max(240, vw - 12);
                const targetHeight = Math.max(200, vh - topBase - 8);
                const fontSize = Math.max(13, Math.min(16, Math.round(targetWidth / 26)));

                hlPanel.dataset.bcLceHlAdapted = "1";
                hlPanel.style.position = "fixed";
                hlPanel.style.left = "6px";
                hlPanel.style.top = topBase + "px";
                hlPanel.style.width = targetWidth + "px";
                hlPanel.style.height = targetHeight + "px";
                hlPanel.style.maxWidth = "calc(100vw - 12px)";
                hlPanel.style.maxHeight = "calc(100vh - 16px)";
                hlPanel.style.fontSize = fontSize + "px";
                hlPanel.style.zIndex = "10000";
                hlPanel.style.pointerEvents = "auto";
            } else if (hlPanel.dataset.bcLceHlAdapted === "1") {
                delete hlPanel.dataset.bcLceHlAdapted;
                hlPanel.style.removeProperty("max-width");
                hlPanel.style.removeProperty("max-height");
                hlPanel.style.removeProperty("pointer-events");
            }
        }

        const hlPicker = document.getElementById(HL_PICKER_ID);
        if (hlPicker) {
            const pr = hlPicker.getBoundingClientRect();
            const pickerW = Math.min(pr.width > 0 ? pr.width : 290, vw - 16);
            const pickerH = pr.height > 0 ? pr.height : 320;
            const outOfBounds = pr.left < 4 || pr.right > vw - 4 || pr.top < 4 || pr.bottom > vh - 4;
            if (d || offscreenHalf || outOfBounds) {
                const targetLeft = Math.max(8, Math.round((vw - pickerW) / 2));
                const targetTop = Math.max(8, Math.min(vh - pickerH - 8, Math.round((vh - pickerH) / 2)));
                hlPicker.style.position = "fixed";
                hlPicker.style.left = targetLeft + "px";
                hlPicker.style.top = targetTop + "px";
                hlPicker.style.maxWidth = "calc(100vw - 16px)";
                hlPicker.style.maxHeight = "calc(100vh - 16px)";
                hlPicker.style.overflowY = "auto";
                hlPicker.style.zIndex = "1000000";
            }
        }
    }

    let pendingRaf = false;
    function scheduleAdapt() {
        if (pendingRaf) return;
        pendingRaf = true;
        requestAnimationFrame(() => {
            pendingRaf = false;
            adaptExternalPanels();
        });
    }

    window._bcLcePortraitDialogFixRefresh = function () {
        hookElementPositioning();
        adaptExternalPanels();
    };

    if (!hookElementPositioning()) {
        let attempts = 0;
        const hookTimer = setInterval(() => {
            attempts++;
            if (hookElementPositioning() || attempts >= 100) {
                clearInterval(hookTimer);
            }
        }, 250);
    }

    const observer = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
            const added = mutations[i].addedNodes;
            for (let j = 0; j < added.length; j++) {
                const node = added[j];
                if (node && node.nodeType === 1 && (node.id === HL_PANEL_ID || node.id === HL_PICKER_ID)) {
                    adaptExternalPanels();
                    scheduleAdapt();
                    return;
                }
            }
        }
    });

    const startObserver = () => {
        if (document.body) {
            observer.observe(document.body, { childList: true });
            adaptExternalPanels();
        } else {
            setTimeout(startObserver, 100);
        }
    };
    startObserver();

    window.addEventListener("resize", scheduleAdapt);
    window.addEventListener("orientationchange", () => setTimeout(scheduleAdapt, 120));

    console.log("BC Desktop Hotfix: LCE Portrait Dialog & HeartLock Fix active.");
})();
