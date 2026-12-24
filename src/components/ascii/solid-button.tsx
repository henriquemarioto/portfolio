/** Lies over the solid of a sea scene. The scene places it and makes the solid jump on click. */
export function SolidButton({ label }: { label: string }) {
  return <button type="button" data-solid hidden aria-label={label} className="absolute" />;
}
