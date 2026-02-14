import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const profile = await prisma.userProfile.findFirst();
  const hasName = profile?.displayName && profile.displayName.trim() !== "";
  const goalCount = await prisma.goal.count();

  // Send new users to onboarding, returning users to dashboard
  if (!hasName && goalCount === 0) {
    redirect("/onboarding");
  }

  redirect("/dashboard");
}
