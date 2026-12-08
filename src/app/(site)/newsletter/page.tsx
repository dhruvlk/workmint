import { redirect } from "next/navigation";

/** /newsletter has no page of its own: send readers to the sign-up section on the homepage. */
export default function NewsletterPage() {
  redirect("/#newsletter");
}
