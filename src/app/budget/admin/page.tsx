import { redirect } from "next/navigation";

export default function AdminIndexPage() {
  redirect("/budget/admin/categories");
}
