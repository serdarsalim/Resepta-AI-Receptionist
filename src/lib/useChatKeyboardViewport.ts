"use client";

import { useLayoutEffect, type MouseEvent } from "react";

// Nudge 3237ef60: the phone keyboard used to push the WhatsApp thread out of
// view. While composing, the shell follows the visible viewport above the
// keyboard (globals.css, [data-chat-keyboard-open]).
//
// WebKit's normal focus reveals the field by scrolling and sometimes zooming
// the whole page. Own the first tap so it can open the keyboard at the
// current scale. Later taps keep the browser's caret and selection behavior.
export function focusChatComposer(event: MouseEvent<HTMLTextAreaElement>) {
  const field = event.currentTarget;
  if (
    event.button !== 0 ||
    document.activeElement === field ||
    !window.matchMedia("(pointer: coarse)").matches
  ) return;

  event.preventDefault();
  field.focus({ preventScroll: true });
}

export function useChatKeyboardViewport(shell: HTMLDivElement | null) {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!shell || !viewport) return;

    const clear = () => {
      shell.removeAttribute("data-chat-keyboard-open");
      shell.style.removeProperty("--chat-keyboard-height");
      shell.style.removeProperty("--chat-keyboard-top");
    };

    const fit = () => {
      // Browser bars can change the visible height too. Leave manual pinch
      // zoom alone and only fit when the keyboard takes significant space.
      if (Math.abs(viewport.scale - 1) > 0.01 || window.innerHeight - viewport.height < 80) {
        clear();
        return;
      }

      const active = document.activeElement;
      const composing = active instanceof HTMLTextAreaElement &&
        active.hasAttribute("data-chat-composer") && shell.contains(active);
      if (!composing) {
        if (active?.matches("input, textarea, [contenteditable=true]")) clear();
        return;
      }

      shell.style.setProperty("--chat-keyboard-height", `${viewport.height}px`);
      shell.style.setProperty("--chat-keyboard-top", `${viewport.offsetTop}px`);
      shell.setAttribute("data-chat-keyboard-open", "true");
    };

    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    shell.addEventListener("focusin", fit);
    fit();
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      shell.removeEventListener("focusin", fit);
      clear();
    };
  }, [shell]);
}
