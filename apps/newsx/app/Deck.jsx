import { useEffect, useImperativeHandle, useRef } from "preact/hooks";
import { forwardRef } from "preact/compat";
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** A column of full-height cards that the browser's own scrolling snaps into place. */
export const Deck = forwardRef(function Deck(
  { count, start, onIndex, nudge, children },
  ref,
) {
  const box = useRef(),
    frame = useRef(0),
    at = useRef(0);
  const pitch = () => {
    const [a, b] = box.current.children;
    return b ? b.offsetTop - a.offsetTop : box.current.clientHeight;
  };
  const to = (i, smooth = true) =>
    box.current?.scrollTo({
      top: Math.max(0, Math.min(count, i)) * pitch(),
      behavior: smooth && !calm() ? "smooth" : "instant",
    });
  useImperativeHandle(ref, () => ({ to, by: (n) => to(at.current + n) }));
  // A new edition starts at its first card.
  useEffect(() => {
    at.current = 0;
    to(0, false);
  }, [start]);
  // Turning the phone changes the card height. Stay on the same story.
  useEffect(() => {
    const keep = () => to(at.current, false);
    addEventListener("resize", keep);
    return () => removeEventListener("resize", keep);
  });
  return (
    <div
      className={nudge ? "deck nudge" : "deck"}
      ref={box}
      tabIndex={0}
      role="feed"
      aria-label="Stories"
      onScroll={() => {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          if (!box.current) return;
          const i = Math.min(
            count,
            Math.round(box.current.scrollTop / pitch()),
          );
          if (i !== at.current) onIndex(i, at.current);
          at.current = i;
        });
      }}
    >
      {children}
    </div>
  );
});
