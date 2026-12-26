import type { ReactNode } from "react";

/** Says plainly that the numbers below are samples, not the seller's real data. */
export default function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div role="note" style={{
      display: "flex", gap: 10, alignItems: "baseline", marginBottom: 20, padding: "12px 16px", borderRadius: 10,
      border: "1px solid var(--yellow)", background: "var(--surface)", fontSize: 13, lineHeight: 1.6,
    }}>
      <span className="badge badge-yellow" style={{ flexShrink: 0 }}>예시 데이터</span>
      <span>{children}</span>
    </div>
  );
}
