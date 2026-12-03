import { offsetWithin } from "$lib/utils";
import { reducedMotion } from "$lib/transitions";
import { quintOut } from "svelte/easing";
import { springSmall } from "$lib/springs";

/** `use:indicator` on the list: one `<span data-indicator>` slides behind the active item. Style it with `className` or `[&>[data-indicator]]:…`. */
export type IndicatorOptions = {
	/**
	 * Selector of the active item, relative to the list. With `:hover` or `:focus-visible` in it, the
	 * indicator also follows the pointer and the focus (no attribute changes for those).
	 */
	active?: string;
	/** Classes for the indicator. */
	className?: string;
	/** Extra attributes to watch, beyond those named in `active`. */
	attributes?: string[];
	/** `spring` (default) for selections; `smooth` (no overshoot) for highlights that follow the pointer or arrow keys. */
	curve?: "spring" | "smooth";
};

/** Highlight that follows the pointer and keyboard in menus. */
export const menuHighlight: IndicatorOptions = {
	active: '[data-highlighted], [data-state="open"][data-slot$="sub-trigger"]',
	curve: "smooth",
};

const BASE = "pointer-events-none absolute top-0 left-0 z-0";
const attrsIn = (selector: string) => [...selector.matchAll(/\[([\w-]+)/g)].map((m) => m[1]!);

export const indicator = (list: HTMLElement, options: IndicatorOptions = {}) => {
	let {
		active = '[data-state="active"], [data-state="on"], [aria-current="page"]',
		className = "glass-neutral rounded-md",
		attributes = [],
		curve = "spring",
	} = options;
	const ind = document.createElement("span");
	ind.dataset.indicator = "";
	ind.setAttribute("aria-hidden", "true");
	ind.className = `${BASE} ${className}`;
	ind.style.opacity = "0";
	ind.style.transition = "opacity 150ms";
	if (getComputedStyle(list).position === "static") list.style.position = "relative";
	list.prepend(ind);

	let box = { x: 0, y: 0, w: 0, h: 0 };
	let first = true;
	let raf = 0;
	let hideTimer: ReturnType<typeof setTimeout> | undefined;
	let shown: HTMLElement | null = null;
	const paint = (b: typeof box) => {
		ind.style.translate = `${b.x}px ${b.y}px`;
		ind.style.width = `${b.w}px`;
		ind.style.height = `${b.h}px`;
	};

	const hideNow = () => {
		clearTimeout(hideTimer);
		shown = null;
		ind.style.transition = "none";
		ind.style.opacity = "0";
		requestAnimationFrame(() => (ind.style.transition = "opacity 150ms"));
	};

	let moving = false;
	const place = (animate: boolean) => {
		const el = list.querySelector<HTMLElement>(active);
		if (el && el !== ind && el.getClientRects().length === 0) return hideNow();
		if (!el || el === ind) {
			clearTimeout(hideTimer);
			shown = null;
			hideTimer = setTimeout(() => (ind.style.opacity = "0"), 120);
			return;
		}
		clearTimeout(hideTimer);
		shown = el;
		const target = { ...offsetWithin(el, list), w: el.offsetWidth, h: el.offsetHeight };
		const hidden = ind.style.opacity === "0";
		ind.style.opacity = "1";
		cancelAnimationFrame(raf);
		// A resize mid-slide (the list reflows when the page behind the active
		// link changes) retargets the slide instead of snapping to the end.
		if ((!animate && !moving) || first || hidden || reducedMotion.current) {
			first = false;
			moving = false;
			box = target;
			return paint(box);
		}
		const from = box;
		const t0 = performance.now();
		const step = (t: number) => {
			// rAF passes the frame's start time, which can precede t0 when place()
			// runs late in a busy frame (a page loading): k < 0 sent the easing
			// backwards and the indicator flew the wrong way first.
			const k = Math.min(1, Math.max(0, (t - t0) / (curve === "smooth" ? 300 : 350)));
			const e = curve === "smooth" ? quintOut(k) : springSmall(k);
			box = {
				x: from.x + (target.x - from.x) * e,
				y: from.y + (target.y - from.y) * e,
				w: from.w + (target.w - from.w) * e,
				h: from.h + (target.h - from.h) * e,
			};
			paint(box);
			moving = k < 1;
			if (moving) raf = requestAnimationFrame(step);
		};
		moving = true;
		raf = requestAnimationFrame(step);
	};

	const leave = () => {
		if (!list.querySelector(active)) hideNow();
	};
	list.addEventListener("pointerleave", leave);

	let followRaf = 0;
	const follow = () => {
		cancelAnimationFrame(followRaf);
		followRaf = requestAnimationFrame(() => {
			if (list.querySelector(active) !== shown) place(true);
		});
	};
	const followEvents = ["pointerover", "pointerout", "focusin", "focusout"] as const;
	const mo = new MutationObserver(() => place(true));
	const watch = () => {
		const on = /:hover|:focus/.test(active);
		for (const ev of followEvents)
			list[on ? "addEventListener" : "removeEventListener"](ev, follow);
		mo.disconnect();
		mo.observe(list, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				"data-state",
				"aria-current",
				"aria-pressed",
				...attrsIn(active),
				...attributes,
			],
		});
	};
	watch();
	const ro = new ResizeObserver(() => place(false));
	ro.observe(list);
	place(false);

	return {
		update(o: IndicatorOptions = {}) {
			if (o.active && o.active !== active) {
				active = o.active;
				watch();
			}
			if (o.className) ind.className = `${BASE} ${o.className}`;
			place(true);
		},
		destroy() {
			cancelAnimationFrame(raf);
			cancelAnimationFrame(followRaf);
			clearTimeout(hideTimer);
			list.removeEventListener("pointerleave", leave);
			for (const ev of followEvents) list.removeEventListener(ev, follow);
			mo.disconnect();
			ro.disconnect();
			ind.remove();
		},
	};
};
