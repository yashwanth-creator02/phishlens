import { Link } from "react-router-dom";
import {
  ChevronRightIcon,
  FileUpIcon,
  LayersIcon,
  ShieldAlertIcon,
  UserCheckIcon,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";

const actions = [
  {
    title: "Analyse email",
    description: "Upload an .eml or RFC-822 file.",
    to: "#upload-triage",
    isAnchor: true,
    icon: <FileUpIcon aria-hidden="true" />,
  },
  {
    title: "Review high risk",
    description: "Inspect HIGH-band flagged messages.",
    to: "/history?band=HIGH",
    isAnchor: false,
    icon: <ShieldAlertIcon aria-hidden="true" />,
  },
  {
    title: "Inspect model card",
    description: "Thresholds, metrics, and caveats.",
    to: "/model",
    isAnchor: false,
    icon: <LayersIcon aria-hidden="true" />,
  },
  {
    title: "Trusted baseline",
    description: "Forwarding alias and known-good mail.",
    to: "/profile",
    isAnchor: false,
    icon: <UserCheckIcon aria-hidden="true" />,
  },
] as const;

export function QuickActions() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick actions</CardTitle>
        <CardDescription>Shortcuts for triage workflows.</CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup className="gap-0">
          {actions.map((a) => (
            <Item asChild key={a.title} size="sm">
              {a.isAnchor ? (
                <a
                  href={a.to}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById("upload-triage")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  <ItemMedia variant="icon">{a.icon}</ItemMedia>
                  <ItemContent>
                    <ItemTitle>{a.title}</ItemTitle>
                    <ItemDescription className="line-clamp-1">
                      {a.description}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ChevronRightIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </ItemActions>
                </a>
              ) : (
                <Link to={a.to}>
                  <ItemMedia variant="icon">{a.icon}</ItemMedia>
                  <ItemContent>
                    <ItemTitle>{a.title}</ItemTitle>
                    <ItemDescription className="line-clamp-1">
                      {a.description}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <ChevronRightIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </ItemActions>
                </Link>
              )}
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}
