(function () {
    "use strict";
    if (window !== window.top) {
        return;
    }

    const FIX_VERSION = 2;
    if (window._bcLcePortraitDialogFixVersion === FIX_VERSION) {
        if (typeof window._bcLcePortraitDialogFixRefresh === "function") {
            window._bcLcePortraitDialogFixRefresh();
        }
        return;
    }
    if (typeof window._bcLcePortraitDialogFixCleanup === "function") {
        try {
            window._bcLcePortraitDialogFixCleanup();
        } catch (e) {
            /* Ignored intentionally: best-effort cleanup of prior hotfix instance */
        }
    }
    window._bcLcePortraitDialogFixLoaded = true;
    window._bcLcePortraitDialogFixVersion = FIX_VERSION;

    const LCE_EXCLUDED_SEL = ".dialog-root, #color-picker, #layering, #chat-room-wrapper, #chat-room-div, .screen, #online-profile-screen";
    const HL_PANEL_ID = "HeartLockDOMPanel";
    const HL_PICKER_ID = "HL_DatePicker";
    const CHAT_FIX_STYLE_ID = "bc-lce-chat-layout-fix";
    const LANDSCAPE_CHAT_ATTR = "bcLceLandscapeChat";
    const LCE_CR_VARS = ["--lce-cr-top", "--lce-cr-height", "--lce-cr-menu-h"];

    function ensureChatLayoutStyle() {
        if (document.getElementById(CHAT_FIX_STYLE_ID)) {
            return;
        }
        const target = document.head || document.documentElement;
        if (!target) {
            return;
        }
        const style = document.createElement("style");
        style.id = CHAT_FIX_STYLE_ID;
        style.textContent = [
            "html[data-bc-lce-landscape-chat=\"1\"] #chat-room-div:not([hidden]) {",
            "  display: flex;",
            "  flex-direction: column;",
            "  height: 100%;",
            "  max-height: 100%;",
            "  min-height: 0;",
            "  box-sizing: border-box;",
            "  overflow: hidden;",
            "}",
            "html[data-bc-lce-landscape-chat=\"1\"] #chat-room-div:not([hidden]) > :not(#TextAreaChatLog) {",
            "  flex: 0 0 auto;",
            "}",
            "html[data-bc-lce-landscape-chat=\"1\"] #chat-room-div:not([hidden]) > #TextAreaChatLog:not([hidden]) {",
            "  flex: 1 1 0;",
            "  min-height: 0;",
            "  overflow-y: auto;",
            "}"
        ].join("\n");
        target.appendChild(style);
    }

    function getLceVerticalState() {
        const lce = window.Liko && window.Liko.LCE && window.Liko.LCE.Vertical;
        return lce && typeof lce.getState === "function" ? lce.getState() : null;
    }

    function isExcludedFromDialogRemap(el) {
        if (!el || el.nodeType !== 1) {
            return true;
        }
        if (typeof el.matches === "function" && el.matches(LCE_EXCLUDED_SEL)) {
            return true;
        }
        if (typeof el.closest === "function" && el.closest(LCE_EXCLUDED_SEL)) {
            return true;
        }
        return false;
    }

    function getVerticalDialogRect() {
        if (window.CurrentScreen !== "ChatRoom" || !window.CurrentCharacter) {
            return null;
        }
        const st = getLceVerticalState();
        if (st && st.active && st.mode === "dialog" && st.dialogRect) {
            return st.dialogRect;
        }
        if (!document.getElementById("lce-v-dr")) {
            return null;
        }
        const vh = window.innerHeight;
        const vw = window.innerWidth;
        if (vw <= 0 || vh <= 0) {
            return null;
        }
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
        if (window.CurrentScreen !== "ChatRoom" || !window.CurrentCharacter) {
            return false;
        }
        const vw = window.innerWidth;
        const cv = document.getElementById("MainCanvas");
        if (!cv || vw <= 0) {
            return false;
        }
        const r = cv.getBoundingClientRect();
        return r.width > 0 && (r.left + r.width * 0.55) >= (vw - 20);
    }

    function clearRemapMarkers(el) {
        if (el && el.dataset && el.dataset.bcLceRemapped === "1") {
            el.style.removeProperty("z-index");
            el.style.removeProperty("pointer-events");
            delete el.dataset.bcLceRemapped;
        }
    }

    function remapElementToDialogRect(el, x) {
        if (!el || !el.style || isExcludedFromDialogRemap(el)) {
            return;
        }
        const d = getVerticalDialogRect();
        if (!d) {
            clearRemapMarkers(el);
            return;
        }
        if (typeof x !== "number" || x < 1000) {
            return;
        }

        const cv = document.getElementById("MainCanvas");
        if (!cv) {
            return;
        }
        const cvRect = cv.getBoundingClientRect();
        if (cvRect.width <= 0 || cvRect.height <= 0) {
            return;
        }

        const cvScaleX = cvRect.width / 2000;
        const cvScaleY = cvRect.height / 1000;
        if (cvScaleX <= 0 || cvScaleY <= 0) {
            return;
        }

        const ratioX = d.scale / cvScaleX;
        const ratioY = d.scale / cvScaleY;

        const origLeft = parseFloat(el.style.left);
        const origTop = parseFloat(el.style.top);
        const origW = parseFloat(el.style.width);
        const origH = parseFloat(el.style.height);

        if (!Number.isFinite(origLeft) || !Number.isFinite(origTop)) {
            return;
        }

        el.style.left = (d.left + (origLeft - cvRect.left) * ratioX - 1000 * d.scale) + "px";
        el.style.top = (d.top + (origTop - cvRect.top) * ratioY) + "px";
        if (Number.isFinite(origW) && Math.abs(ratioX - 1) > 0.01) {
            el.style.width = (origW * ratioX) + "px";
        }
        if (Number.isFinite(origH) && Math.abs(ratioY - 1) > 0.01) {
            el.style.height = (origH * ratioY) + "px";
        }
        el.style.zIndex = "10";
        el.style.pointerEvents = "auto";
        if (el.dataset) {
            el.dataset.bcLceRemapped = "1";
        }
    }

    function resolveElement(elementOrId) {
        if (typeof window.ElementWrap === "function") {
            return window.ElementWrap(elementOrId);
        }
        return typeof elementOrId === "string" ? document.getElementById(elementOrId) : elementOrId;
    }

    function hookElementPositioning() {
        let hookedPos = false;
        let hookedSetPos = false;

        if (typeof window.ElementPosition === "function") {
            const basePos = window.ElementPosition._bcLceOrig || (!window.ElementPosition._bcLceFixHooked ? window.ElementPosition : null);
            if (basePos) {
                const wrappedElementPosition = function (ElementOrID, X) {
                    const res = basePos.apply(this, arguments);
                    try {
                        remapElementToDialogRect(resolveElement(ElementOrID), X);
                    } catch (e) {
                        /* Ignored intentionally: never disrupt game ElementPosition calls */
                    }
                    return res;
                };
                wrappedElementPosition._bcLceFixHooked = true;
                wrappedElementPosition._bcLceOrig = basePos;
                window.ElementPosition = wrappedElementPosition;
            }
            hookedPos = true;
        }

        if (typeof window.ElementSetPosition === "function") {
            const baseSetPos = window.ElementSetPosition._bcLceOrig || (!window.ElementSetPosition._bcLceFixHooked ? window.ElementSetPosition : null);
            if (baseSetPos) {
                const wrappedElementSetPosition = function (elementOrId, xPos, yPos, anchorPosition) {
                    const res = baseSetPos.apply(this, arguments);
                    try {
                        const anchor = anchorPosition || "top-left";
                        if (anchor === "top-left") {
                            remapElementToDialogRect(resolveElement(elementOrId), xPos);
                        }
                    } catch (e) {
                        /* Ignored intentionally: never disrupt game ElementSetPosition calls */
                    }
                    return res;
                };
                wrappedElementSetPosition._bcLceFixHooked = true;
                wrappedElementSetPosition._bcLceOrig = baseSetPos;
                window.ElementSetPosition = wrappedElementSetPosition;
            }
            hookedSetPos = true;
        }

        return hookedPos && hookedSetPos;
    }

    let isSyncingChat = false;
    let wasVerticalMode = false;
    let observedCanvas = null;
    let canvasResizeObserver = null;

    function observeMainCanvas() {
        if (typeof ResizeObserver !== "function") {
            return;
        }
        const cv = document.getElementById("MainCanvas");
        if (!cv || cv === observedCanvas) {
            return;
        }
        if (!canvasResizeObserver) {
            canvasResizeObserver = new ResizeObserver(() => scheduleAdapt(true));
        } else if (observedCanvas) {
            try {
                canvasResizeObserver.unobserve(observedCanvas);
            } catch (e) {
                /* Ignored intentionally: previous canvas detached */
            }
        }
        observedCanvas = cv;
        canvasResizeObserver.observe(cv);
    }

    function clearLeakedVerticalChatStyles(hasCrStyle, shouldStripInlineChatBox) {
        let cleaned = false;
        const rootStyle = document.documentElement && document.documentElement.style;
        if (!hasCrStyle && rootStyle) {
            for (let i = 0; i < LCE_CR_VARS.length; i++) {
                if (rootStyle.getPropertyValue(LCE_CR_VARS[i])) {
                    rootStyle.removeProperty(LCE_CR_VARS[i]);
                    cleaned = true;
                }
            }
        }

        const chatDiv = document.getElementById("chat-room-div");
        if (chatDiv && chatDiv.style && shouldStripInlineChatBox) {
            if (chatDiv.style.getPropertyValue("top")) {
                chatDiv.style.removeProperty("top");
                cleaned = true;
            }
            if (chatDiv.style.getPropertyValue("height")) {
                chatDiv.style.removeProperty("height");
                cleaned = true;
            }
        }
        return { chatDiv, cleaned };
    }

    function triggerChatLogResize(wasAtBottom) {
        const inputChat = document.getElementById("InputChat");
        if (inputChat) {
            if (typeof window.ChatRoomInputResize === "function") {
                window.ChatRoomInputResize(inputChat);
            } else {
                if ("ChatRoomDivInputPrevHeight" in window) {
                    window.ChatRoomDivInputPrevHeight = NaN;
                }
                inputChat.dispatchEvent(new Event("input"));
            }
        }
        if (wasAtBottom) {
            const chatLog = document.getElementById("TextAreaChatLog");
            if (chatLog) {
                chatLog.scrollTop = chatLog.scrollHeight;
            }
        }
    }

    function isWrapperDesyncedFromCanvas(wrapper, cv) {
        const wLeft = parseFloat(wrapper.style.left);
        const wTop = parseFloat(wrapper.style.top);
        const wWidth = parseFloat(wrapper.style.width);
        const wHeight = parseFloat(wrapper.style.height);
        if (!Number.isFinite(wWidth) || !Number.isFinite(wHeight)) {
            return true;
        }
        return (
            Math.abs(wWidth - cv.clientWidth) > 2 ||
            Math.abs(wHeight - cv.clientHeight) > 2 ||
            (Number.isFinite(wLeft) && Math.abs(wLeft - cv.offsetLeft) > 2) ||
            (Number.isFinite(wTop) && Math.abs(wTop - cv.offsetTop) > 2)
        );
    }

    function applyLandscapeKeyboardClamp(wrapper, cv) {
        const vv = window.visualViewport;
        const activeEl = document.activeElement;
        const isChatFocused = Boolean(activeEl && activeEl.id === "InputChat");
        const vvScale = vv && Number.isFinite(vv.scale) ? vv.scale : 1;
        if (isChatFocused && vv && vvScale <= 1.05 && Number.isFinite(vv.height)) {
            const vvBottom = (Number.isFinite(vv.offsetTop) ? vv.offsetTop : 0) + vv.height;
            const cvBottom = cv.offsetTop + cv.clientHeight;
            if (vvBottom < cvBottom - 40) {
                const availH = Math.max(120, Math.floor(vvBottom - cv.offsetTop));
                wrapper.style.maxHeight = availH + "px";
                return;
            }
        }
        if (wrapper.style.getPropertyValue("max-height")) {
            wrapper.style.removeProperty("max-height");
        }
    }

    function syncChatRoomLayout() {
        if (isSyncingChat) {
            return;
        }
        ensureChatLayoutStyle();
        observeMainCanvas();

        const st = getLceVerticalState();
        const hasCrStyle = Boolean(document.getElementById("lce-v-cr"));
        const hasDrStyle = Boolean(document.getElementById("lce-v-dr"));
        const hasMplCr = Boolean(document.getElementById("liko-mpl-cr"));
        const vCrActive = hasCrStyle && (!st || (st.active && st.mode === "chatroom"));
        const vAnyActive = vCrActive || hasDrStyle || hasMplCr || Boolean(st && st.active);
        const keyboardLocked = Boolean(st && st.keyboardLocked);

        const { chatDiv, cleaned } = clearLeakedVerticalChatStyles(hasCrStyle, (!vCrActive && !hasMplCr) || keyboardLocked);
        const wrapper = document.getElementById("chat-room-wrapper");
        const rootData = document.documentElement && document.documentElement.dataset;
        const inLandscapeChat = !vAnyActive && window.CurrentScreen === "ChatRoom" && Boolean(chatDiv);

        if (rootData) {
            if (inLandscapeChat) {
                rootData[LANDSCAPE_CHAT_ATTR] = "1";
            } else if (rootData[LANDSCAPE_CHAT_ATTR]) {
                delete rootData[LANDSCAPE_CHAT_ATTR];
            }
        }

        const transitionedFromVertical = wasVerticalMode && !vAnyActive;
        wasVerticalMode = vAnyActive;

        if (!inLandscapeChat) {
            if (wrapper && wrapper.style && wrapper.style.getPropertyValue("max-height")) {
                wrapper.style.removeProperty("max-height");
            }
            return;
        }

        const cv = document.getElementById("MainCanvas");
        if (!cv || !wrapper || wrapper.hasAttribute("hidden") || cv.clientWidth <= 0 || cv.clientHeight <= 0) {
            return;
        }

        applyLandscapeKeyboardClamp(wrapper, cv);

        const chatLog = document.getElementById("TextAreaChatLog");
        const chatBot = document.getElementById("chat-room-bot");
        const divRect = chatDiv.getBoundingClientRect();
        const botOverflow = Boolean(chatBot && divRect.height > 0 && chatBot.getBoundingClientRect().bottom > divRect.bottom + 2);
        const needsResize = cleaned || transitionedFromVertical || isWrapperDesyncedFromCanvas(wrapper, cv) || botOverflow;

        if (!needsResize) {
            return;
        }

        const wasAtBottom = Boolean(
            chatLog && (chatLog.scrollHeight - chatLog.scrollTop - chatLog.clientHeight <= 24)
        );

        isSyncingChat = true;
        try {
            if (typeof window.ChatRoomResize === "function") {
                window.ChatRoomResize(false);
            }
            triggerChatLogResize(wasAtBottom);
        } catch (e) {
            /* Ignored intentionally: prevent game crash if ChatRoom state is mid-transition */
        } finally {
            isSyncingChat = false;
        }
    }

    function adaptExternalPanels() {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        if (vw <= 0 || vh <= 0) {
            return;
        }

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

    function runAllFixes() {
        syncChatRoomLayout();
        adaptExternalPanels();
    }

    let pendingRaf = false;
    let followUpTimer = null;

    function scheduleAdapt(withFollowUp) {
        if (!pendingRaf) {
            pendingRaf = true;
            requestAnimationFrame(() => {
                pendingRaf = false;
                runAllFixes();
            });
        }
        if (withFollowUp) {
            if (followUpTimer) {
                clearTimeout(followUpTimer);
            }
            // ponytail: second pass after BC-LCE's 100ms orientationchange & portrait_adapter rAF settle
            followUpTimer = setTimeout(() => {
                followUpTimer = null;
                runAllFixes();
            }, 140);
        }
    }

    window._bcLcePortraitDialogFixRefresh = function () {
        hookElementPositioning();
        runAllFixes();
    };

    let hookTimer = null;
    if (!hookElementPositioning()) {
        let attempts = 0;
        hookTimer = setInterval(() => {
            attempts++;
            if (hookElementPositioning() || attempts >= 100) {
                clearInterval(hookTimer);
                hookTimer = null;
            }
        }, 250);
    }

    function isRelevantHeadNode(node) {
        return Boolean(
            node &&
            node.nodeType === 1 &&
            (node.id === "lce-v-cr" || node.id === "lce-v-dr" || node.id === "liko-mpl-cr")
        );
    }

    function isRelevantBodyNode(node) {
        return Boolean(
            node &&
            node.nodeType === 1 &&
            (node.id === HL_PANEL_ID ||
                node.id === HL_PICKER_ID ||
                node.id === "chat-room-wrapper" ||
                node.id === "chat-room-div" ||
                node.id === "MainCanvas")
        );
    }

    const headObserver = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
            const m = mutations[i];
            for (let j = 0; j < m.addedNodes.length; j++) {
                if (isRelevantHeadNode(m.addedNodes[j])) {
                    scheduleAdapt(true);
                    return;
                }
            }
            for (let j = 0; j < m.removedNodes.length; j++) {
                if (isRelevantHeadNode(m.removedNodes[j])) {
                    scheduleAdapt(true);
                    return;
                }
            }
        }
    });

    const bodyObserver = new MutationObserver((mutations) => {
        for (let i = 0; i < mutations.length; i++) {
            const added = mutations[i].addedNodes;
            for (let j = 0; j < added.length; j++) {
                if (isRelevantBodyNode(added[j])) {
                    runAllFixes();
                    scheduleAdapt(true);
                    return;
                }
            }
        }
    });

    function startObservers() {
        if (document.head) {
            headObserver.observe(document.head, { childList: true });
        }
        if (document.body) {
            bodyObserver.observe(document.body, { childList: true });
            runAllFixes();
        } else {
            setTimeout(startObservers, 100);
        }
    }
    startObservers();

    const onResize = () => scheduleAdapt(true);
    const onOrientationChange = () => scheduleAdapt(true);
    const onFocusChange = (e) => {
        if (e && e.target && e.target.id === "InputChat") {
            scheduleAdapt(true);
        }
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientationChange);
    document.addEventListener("focusin", onFocusChange, true);
    document.addEventListener("focusout", onFocusChange, true);
    if (window.visualViewport) {
        window.visualViewport.addEventListener("resize", onResize);
    }

    window._bcLcePortraitDialogFixCleanup = function () {
        if (hookTimer) {
            clearInterval(hookTimer);
            hookTimer = null;
        }
        if (followUpTimer) {
            clearTimeout(followUpTimer);
            followUpTimer = null;
        }
        headObserver.disconnect();
        bodyObserver.disconnect();
        if (canvasResizeObserver) {
            canvasResizeObserver.disconnect();
            canvasResizeObserver = null;
            observedCanvas = null;
        }
        window.removeEventListener("resize", onResize);
        window.removeEventListener("orientationchange", onOrientationChange);
        document.removeEventListener("focusin", onFocusChange, true);
        document.removeEventListener("focusout", onFocusChange, true);
        if (window.visualViewport) {
            window.visualViewport.removeEventListener("resize", onResize);
        }
    };

    console.log("BC Desktop Hotfix: LCE Portrait/Wide Layout & Dialog Fix v2 active.");
})();
