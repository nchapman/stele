import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SystemApiPayload } from "../types.js";

interface ParityViewProps {
  data: SystemApiPayload;
}

function statusVariant(
  status: string,
): "success" | "secondary" | "warning" | "destructive" | "outline" {
  switch (status) {
    case "stable":
      return "success";
    case "beta":
      return "secondary";
    case "divergent":
      return "warning";
    case "deprecated":
    case "missing":
      return "destructive";
    default:
      return "outline";
  }
}

export function ParityView({ data }: ParityViewProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Cross-Platform Parity Matrix</CardTitle>
        <CardDescription className="text-xs">
          Tracks real component coverage, native symbols, and version drift
          across all target platforms and Figma.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Component</TableHead>
              <TableHead>Canonical</TableHead>
              {data.config.platforms.map((p) => (
                <TableHead key={p.id}>{p.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.parity.map((row) => (
              <TableRow key={row.componentId}>
                <TableCell>
                  <div className="font-medium">{row.componentName}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {row.category}
                  </div>
                </TableCell>
                <TableCell className="font-mono text-muted-foreground">
                  v{row.canonicalVersion}
                </TableCell>
                {data.config.platforms.map((p) => {
                  const cell = row.platforms[p.id];
                  const status = cell?.status ?? "missing";
                  return (
                    <TableCell key={p.id}>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant={statusVariant(status)}
                            className="text-[10px]"
                          >
                            {status}
                          </Badge>
                          {cell?.behindCanonical && (
                            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                              v{cell.version} (behind)
                            </span>
                          )}
                        </div>
                        {cell?.symbol && (
                          <code className="text-[11px] text-muted-foreground">
                            {cell.symbol}
                          </code>
                        )}
                      </div>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
