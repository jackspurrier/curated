import { BackButton } from "./BackButton";

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="safe-top px-5 pt-2">
      <BackButton />
      <h1 className="mt-2 font-display text-[34px] leading-tight">{title}</h1>
      {children && <p className="text-sm text-mute">{children}</p>}
    </header>
  );
}
