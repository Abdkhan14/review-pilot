import { layoutClass } from "@/app/tokens";
import { replayUnmaskProps } from "@/lib/telemetry/sdk-options";

export default function ScanLayout({ children }: { children: React.ReactNode }) {
  return <div className={layoutClass.column} {...replayUnmaskProps}>{children}</div>;
}
