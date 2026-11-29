import type { Metadata } from "next";
import { RosePageFrame } from "@/components/cinematic/RosePageFrame";
import { ColourShop } from "@/components/cinematic/ColourShop";
import { routeLang, seoAlternates } from "@/lib/seoLang";
import { tr } from "@/lib/words";

// «تسوّق باللون»: products by a colour the shopper picks (components/cinematic/ColourShop.tsx).
type SP = Record<string, string | string[] | undefined>;

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const lang = routeLang(await props.params);
  return { title: tr(lang, "تسوّق باللون", "Shop by colour"), description: tr(lang, "اختار لون وشوف القطع اللي فيه", "Pick a colour and see the pieces in it"), alternates: await seoAlternates("/colour", lang) };
}

export default async function ColourPage(props: { searchParams: Promise<SP> }) {
  const sp = await props.searchParams;
  const c = typeof sp.c === "string" ? sp.c : null;
  return (
    <main id="main-content" tabIndex={-1}>
      <RosePageFrame className="rose-shop">
        <ColourShop initial={c} />
      </RosePageFrame>
    </main>
  );
}
