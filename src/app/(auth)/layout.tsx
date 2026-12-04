import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export const metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh bg-bg lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">{children}</div>
        </div>
        <p className="text-xs text-muted">Protected area for Workmint staff. <Link href="/" className="underline underline-offset-2 hover:text-ink">Back to the site</Link></p>
      </div>
      <div className="relative hidden p-3 lg:block">
        <div className="frame relative h-full">
          <Image src="/demo/hero-editorial.webp" alt="" fill priority sizes="55vw" className="object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-wm-navy/75 to-transparent p-10 pt-24">
            <p className="display text-[2.6rem] leading-[1.05] text-white">The <em className="italic">newsroom</em></p>
            <p className="mt-2 max-w-sm text-[15px] text-white/85">Write, edit and publish Workmint — from one calm studio.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
