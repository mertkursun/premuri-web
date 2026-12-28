import { Building2, HeartHandshake, House, type LucideIcon } from "lucide-react";
import type { EnterpriseType } from "../../../config/enterprise";

export const TYPE_ICONS: Readonly<Record<EnterpriseType, LucideIcon>> = { homeCare: House, careHome: Building2, nursingHome: HeartHandshake };
