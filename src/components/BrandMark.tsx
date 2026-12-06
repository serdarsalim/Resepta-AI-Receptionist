// The product mark: Autotakt's arches (2026-12-06, when Resepta became
// Autotakt). Shared by the sign-in page, onboarding, the help center and the
// admin header so the glyph can never drift. The file lives under /images so
// the auth proxy lets a signed-out visitor load it.
export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/images/autotakt.png"
      alt=""
      aria-hidden="true"
      className={`shrink-0 ${small ? "h-7 w-7" : "h-8 w-8"}`}
    />
  );
}
