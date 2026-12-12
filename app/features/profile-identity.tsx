import Image from "next/image";
import type { State } from "../data/types";
export function ownProfile(data: State) {
  const user = data.user;
  if (!user) return { name: "", photo: "" };
  return user.role === "business"
    ? { name: String(data.workspaceSettings.name || data.profiles[user.id]?.name || data.onboarding.name || user.name), photo: String(data.workspaceSettings.logo || data.profiles[user.id]?.settings.logo || "") }
    : { name: String(data.settings.displayName || user.name), photo: String(data.settings.profilePhoto || "") };
}
export function ProfileAvatar({ name, photo, className = "" }: { name: string; photo?: string; className?: string }) {
  const src = photo && (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(photo) || /^\/(?![\\/])[A-Za-z0-9_.\/-]+$/.test(photo)) ? photo : "";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  return <span aria-hidden="true" className={className + " profile-avatar"}>{src ? <Image src={src} alt="" width={44} height={44} unoptimized /> : initials || "?"}</span>;
}
