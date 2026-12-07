import { useNavigate } from "react-router-dom";
import {
  ActivityIcon,
  BookOpenIcon,
  LayersIcon,
  LogOutIcon,
  UserIcon,
} from "lucide-react";
import { useSession } from "@/auth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function NavUser() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();

  const displayName = user?.is_anonymous
    ? "Guest analyst"
    : user?.email?.split("@")[0] ?? "Local analyst";
  const displayEmail = user?.is_anonymous
    ? "Anonymous session"
    : user?.email ?? "Auth disabled";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full p-0"
          aria-label="Account menu"
        >
          <Avatar className="size-8">
            <AvatarFallback className="text-xs font-medium text-foreground">
              {initial}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="pointer-events-none flex items-center gap-2.5 py-1.5">
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="text-xs font-medium text-foreground">
                {initial}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="truncate font-medium text-foreground">
                {displayName}
              </div>
              <div className="truncate font-mono text-xs font-normal text-muted-foreground">
                {displayEmail}
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => navigate("/profile")}>
            <UserIcon />
            Profile &amp; Alias
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/model")}>
            <LayersIcon />
            Model card
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => navigate("/how-it-works")}>
            <BookOpenIcon />
            How it works
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate("/status")}>
            <ActivityIcon />
            Platform status
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {user && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => {
                  void signOut().then(() => navigate("/login"));
                }}
              >
                <LogOutIcon />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
