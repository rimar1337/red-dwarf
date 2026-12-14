import { Dialog, Popover } from "radix-ui";
import * as React from "react";

/**
 * Short option lists go to a bottom sheet on mobile and an anchored menu on
 * desktop. Radix owns focus, esc and outside click, so dismissal isn't
 * reimplemented here.
 */

type ActionSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: React.ReactNode;
  title: string;
  hideTitle?: boolean;
  header?: React.ReactNode;
  /** When false, drag-to-dismiss is off. Escape, outside click and onOpenChange still fire. */
  dismissible?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  footerClassName?: string;
  /** Full height on mobile, at least 400px on desktop; lifts above the keyboard. For the composer. */
  fullHeight?: boolean;
  topAligned?: boolean;
  size?: keyof typeof MODAL_WIDTH;
  showClose?: boolean;
  bodyRef?: React.Ref<HTMLDivElement>;
};

const ActionSheetCloseContext = React.createContext<{ close: () => void }>({
  close: () => {},
});

export function ActionSheet(props: ActionSheetProps) {
  return useIsDesktop() ? (
    <DesktopMenu {...props} />
  ) : (
    <BottomSheet {...props} />
  );
}

/** Dialog presentation at every breakpoint, for forms and confirmations. */
export function ModalSheet(props: ActionSheetProps) {
  return <BottomSheet {...props} modal />;
}

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = React.useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(min-width: 640px)").matches
      : false,
  );

  React.useEffect(() => {
    const query = window.matchMedia("(min-width: 640px)");
    const onChange = () => setIsDesktop(query.matches);
    onChange();
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return isDesktop;
}

const BASE_PANEL =
  "rd-sheet-panel fixed inset-x-0 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl outline-none dark:bg-[var(--column-bg-dark)]";
const MODAL_PANEL = "sm:inset-0 sm:m-auto sm:h-fit sm:w-full sm:rounded-[28px]";
const TOP_ALIGNED_MODAL_PANEL =
  "sm:inset-x-0 sm:top-16 sm:bottom-auto sm:mx-auto sm:h-fit sm:w-full sm:rounded-[28px]";
const MODAL_WIDTH = {
  sm: "sm:max-w-[420px]",
  md: "sm:max-w-[600px]",
  lg: "sm:max-w-[760px]",
} as const;

function useSheetDrag(open: boolean, close: () => void, enabled: boolean) {
  const [dragY, setDragY] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const startY = React.useRef<number | null>(null);
  const offset = React.useRef(0);
  const movedBy = React.useRef(0);

  React.useEffect(() => {
    if (!open) {
      setDragY(0);
      setDragging(false);
      startY.current = null;
      offset.current = 0;
      movedBy.current = 0;
    }
  }, [open]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enabled) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(min-width: 640px)").matches
    ) {
      return;
    }
    startY.current = e.clientY;
    offset.current = 0;
    movedBy.current = 0;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startY.current === null) return;
    const next = Math.max(0, e.clientY - startY.current);
    offset.current = next;
    movedBy.current = next;
    setDragY(next);
  };

  const onPointerEnd = () => {
    if (startY.current === null) return;
    startY.current = null;
    setDragging(false);
    if (offset.current > 110) {
      // Close on the next task so the click still lands on the overlay while
      // it is mounted, instead of falling through to the page behind it.
      window.setTimeout(close, 0);
    } else {
      setDragY(0);
    }
    offset.current = 0;
  };

  return {
    style: {
      transform: dragY ? `translateY(${dragY}px)` : undefined,
      transition: dragging ? "none" : undefined,
    } satisfies React.CSSProperties,
    handleProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
    overlayProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!enabled || movedBy.current > 8) return;
        close();
      },
    },
  };
}

function readKeyboardInset(): { bottom: number; maxHeight: number } | null {
  if (typeof window === "undefined" || !window.visualViewport) return null;
  const vv = window.visualViewport;
  const bottom = window.innerHeight - vv.height - vv.offsetTop;
  if (bottom <= 80) return null;
  return { bottom, maxHeight: vv.height };
}

function useKeyboardInset(enabled: boolean) {
  const [inset, setInset] = React.useState(() =>
    enabled ? readKeyboardInset() : null,
  );

  React.useEffect(() => {
    if (!enabled) return;
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => setInset(readKeyboardInset());
    const frame = window.requestAnimationFrame(update);
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);

    return () => {
      window.cancelAnimationFrame(frame);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [enabled]);

  return inset;
}

function BottomSheet({
  open,
  onOpenChange,
  trigger,
  title,
  children,
  footer,
  size = "sm",
  modal = false,
  hideTitle = false,
  header,
  footerClassName,
  fullHeight = false,
  topAligned = false,
  dismissible = true,
  showClose = false,
  bodyRef,
}: ActionSheetProps & { modal?: boolean }) {
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const drag = useSheetDrag(open, close, dismissible);
  const keyboardInset = useKeyboardInset(fullHeight && open);
  const heightClass = `${fullHeight ? "h-dvh max-h-dvh" : "max-h-[85dvh]"}${fullHeight ? " sm:min-h-[400px]" : ""}${topAligned ? " sm:max-h-[calc(100dvh_-_128px)]" : ""}`;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal>
        <Dialog.Overlay
          className="rd-sheet-overlay fixed inset-0 z-50 touch-none bg-black/40 dark:bg-black/60"
          {...drag.overlayProps}
        />
        <Dialog.Content
          aria-label={title}
          aria-describedby={undefined}
          className={`${BASE_PANEL} ${heightClass} ${modal ? `rd-sheet-modal ${topAligned ? TOP_ALIGNED_MODAL_PANEL : MODAL_PANEL} ${MODAL_WIDTH[size]}` : ""}`}
          style={{
            ...drag.style,
            ...(keyboardInset
              ? {
                  bottom: keyboardInset.bottom,
                  maxHeight: keyboardInset.maxHeight,
                }
              : {}),
          }}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          onFocusOutside={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {dismissible ? (
            <div
              className={`flex shrink-0 touch-none justify-center pt-5 pb-1 ${modal ? "sm:hidden" : ""}`}
              aria-hidden="true"
              {...drag.handleProps}
            >
              <div className="rd-sheet-handle h-1 w-8 rounded-full" />
            </div>
          ) : null}

          {header ? (
            <div className="shrink-0">{header}</div>
          ) : hideTitle ? null : (
            <div className="flex min-h-[60px] shrink-0 items-center justify-between gap-4 px-6 py-3">
              <div className="text-[22px] leading-7 text-gray-900 dark:text-gray-100">
                {title}
              </div>
              {showClose ? (
                <button
                  type="button"
                  aria-label="Close"
                  onClick={close}
                  className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 sm:flex dark:text-gray-300 dark:hover:bg-gray-800"
                >
                  <IconMdiClose className="h-5 w-5" />
                </button>
              ) : null}
            </div>
          )}

          <SheetBody close={close} bodyRef={bodyRef}>
            {children}
          </SheetBody>

          {footer ? (
            <div
              className={`shrink-0 ${footerClassName ?? "px-6 py-4"}`}
              style={{
                paddingBottom: "max(1rem, env(safe-area-inset-bottom, 1rem))",
              }}
            >
              {footer}
            </div>
          ) : (
            <div
              className="shrink-0"
              style={{ height: "env(safe-area-inset-bottom, 0px)" }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DesktopMenu({
  open,
  onOpenChange,
  trigger,
  title,
  children,
  footer,
}: ActionSheetProps) {
  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Popover.Trigger asChild>{trigger}</Popover.Trigger> : null}
      <Popover.Portal>
        <Popover.Content
          aria-label={title}
          align="start"
          sideOffset={4}
          collisionPadding={8}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          className="rd-menu-panel z-50 flex max-h-[70vh] min-w-[200px] max-w-[280px] flex-col overflow-hidden rounded-[4px] bg-white py-2 outline-none dark:bg-gray-900"
        >
          <SheetBody close={close}>{children}</SheetBody>
          {footer ? (
            <div className="mt-1 shrink-0 border-t border-gray-200 px-3 py-2 dark:border-gray-800">
              {footer}
            </div>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function SheetBody({
  close,
  children,
  bodyRef,
}: {
  close: () => void;
  children: React.ReactNode;
  bodyRef?: React.Ref<HTMLDivElement>;
}) {
  return (
    <ActionSheetCloseContext value={{ close }}>
      <div
        ref={bodyRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-7 sm:pb-0"
      >
        {children}
      </div>
    </ActionSheetCloseContext>
  );
}

//todo: the menu item sizes seem to be too large
//todo: i dont like how these radio / checkbox equivalent dropdowns look they barely look like they can be selected and what the behavior actually is
export function ActionSheetItem({
  label,
  description,
  icon,
  onSelect,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  onSelect?: () => void;
}) {
  const { close } = React.use(ActionSheetCloseContext);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.();
        close();
      }}
      className="flex min-h-14 w-full items-center gap-4 px-6 py-3 text-left text-base text-gray-900 transition-colors hover:bg-black/8 focus-visible:bg-black/8 focus-visible:outline-none sm:min-h-12 sm:gap-3 sm:px-3 sm:py-2 dark:text-gray-100 dark:hover:bg-white/8 dark:focus-visible:bg-white/8"
    >
      {icon ? (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center text-gray-600 dark:text-gray-400">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate leading-6">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-sm leading-4 text-gray-600 sm:text-xs dark:text-gray-400">
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}
