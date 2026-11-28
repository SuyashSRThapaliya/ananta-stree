import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./SettingsForm";

export default async function SettingsPage() {
  const s = await getSettings();
  const zones = Intl.supportedValuesOf("timeZone");
  return (
    <>
      <div className="dash-head"><h1>Settings</h1></div>
      <SettingsForm initial={s} zones={zones} />
    </>
  );
}
