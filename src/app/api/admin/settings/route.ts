import { NextRequest, NextResponse } from "next/server";
import {
  hashPassword,
  isAdminAuthenticated,
  verifyAdminPassword,
} from "@/lib/auth";
import {
  getSalonSettingsInternal,
  getSalonSettingsPublic,
  updateSalonSettings,
} from "@/lib/db";
import type { SalonSettings } from "@/types/booking";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await getSalonSettingsPublic();
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load settings.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<SalonSettings> & {
      currentPassword?: string;
      newPassword?: string;
    };

    const updates: Partial<SalonSettings> = {};
    if (body.salonName !== undefined) updates.salonName = body.salonName.trim();
    if (body.whatsappNumber !== undefined) {
      updates.whatsappNumber = body.whatsappNumber.replace(/\D/g, "");
    }
    if (body.phoneDisplay !== undefined) {
      updates.phoneDisplay = body.phoneDisplay.trim();
    }
    if (body.email !== undefined) updates.email = body.email.trim();
    if (body.addressLine1 !== undefined) {
      updates.addressLine1 = body.addressLine1.trim();
    }
    if (body.addressLine2 !== undefined) {
      updates.addressLine2 = body.addressLine2.trim();
    }
    if (body.openingHoursSummary !== undefined) {
      updates.openingHoursSummary = body.openingHoursSummary.trim();
    }
    if (body.pendingAutoReleaseMinutes !== undefined) {
      updates.pendingAutoReleaseMinutes = Math.max(
        0,
        Math.round(Number(body.pendingAutoReleaseMinutes) || 0)
      );
    }
    if (body.ownerEmail !== undefined && body.ownerEmail.trim().includes("@")) {
      updates.ownerEmail = body.ownerEmail.trim().toLowerCase();
    }

    if (body.newPassword) {
      if (body.newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      const internal = await getSalonSettingsInternal();
      const check = verifyAdminPassword(
        body.currentPassword || "",
        internal.ownerPasswordHash
      );
      if (!check.ok) {
        return NextResponse.json(
          { error: check.error || "Current password is incorrect." },
          { status: 400 }
        );
      }
      updates.ownerPasswordHash = hashPassword(body.newPassword);
    }

    const settings = await updateSalonSettings(updates);
    return NextResponse.json({ settings });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save settings.",
      },
      { status: 400 }
    );
  }
}
