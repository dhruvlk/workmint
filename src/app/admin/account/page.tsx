import { requirePage } from "@/lib/auth";
import { AdminPageTitle } from "@/components/admin/page-title";
import { AccountForms } from "@/components/admin/user-admin";

export const metadata = { title: "Your account" };

export default async function AccountPage() {
  const staff = await requirePage();
  return (
    <>
      <AdminPageTitle title="Your account" />
      <AccountForms name={staff.name} avatar={staff.avatarUrl} email={staff.email} />
    </>
  );
}
